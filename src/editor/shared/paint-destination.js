import { PAINT_PROPERTIES } from '../../config/paint-defaults.js';
import { getFiniteNumber, getPaintExplicitness, isValidGroupedPaintProperty, isValidLegacyBarPaintProperty,
  normalizeScaleConfig, INVALID_PAINT_OPACITY, PAINT_PROPERTY_SOURCES } from '../../config/normalize.js';
import { getResolvedScale } from '../../config/resolve.js';
import { BAR_PAINT, BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT, STACK_PAINT, COMPONENT_PAINT, RANGE_PAINT, resolveConfiguredDestination } from '../../view-model/paint-destinations.js';
import { createPaintBindings } from './paint-bindings.js';
import { cloneDeep, getPathValue, setPathValue, deletePathValue, isObject, removePathsFromTarget, pruneEmptyObjectsInTarget, serializeConfig, normalizeNumberValue } from './editor-config.js';
import { resolvePaintEditorPaint } from './paint-editor-paint.js';
import { INHERITED_PAINT_PRESET_VALUE } from './paint-editor.js';
import { getPaintPreviewScale } from './paint-swatch.js';
import { isUnchangedColorControl, normalizeEditorColorValue } from './editor-controls.js';

const cancelledPresetSelection = Symbol('cancelled-paint-preset-selection');
const owns = (object, property) => Object.prototype.hasOwnProperty.call(object ?? {}, property);
const paletteProperties = ['segments', 'gradient_stops'];

export function paintSourceSignature(config, destination) {
  const paint = getPathValue(config, destination.path);
  return serializeConfig([paint === null, paint === undefined, paint?.fill_style, paint?.preset,
    ...(destination.aliases.fill_style ?? []).map(path => getPathValue(config, path))]);
}

// Destination adapters declare shorthand promotion; transactions never discard
// a source or sibling while creating a nested Paint object.
function promote(target, destination) {
  let next = target;
  for (const { path, property, entityPath } of destination.shorthands ?? []) {
    const value = getPathValue(next, path);
    const entity = entityPath && getPathValue(next, entityPath);
    // Released Target scalar/entity companions form one source when promoted.
    if (!isObject(value) && (value != null || entity)) next = setPathValue(next, path, {
      [property]: entity ? { ...(value != null ? { fixed: value } : {}), entity } : value,
    });
  }
  return next;
}

function ownsProperty(config, destination, property) {
  return owns(getPathValue(config, destination.path), property)
    || (destination.aliases[property] ?? []).some(path => getPathValue(config, path) !== undefined)
    || (destination.shorthands ?? []).some(shorthand => shorthand.property === property
      && typeof getPathValue(config, shorthand.path) === 'string');
}

function malformedLegacyPalette(config, property) {
  return BAR_PAINT.aliases[property].some(path => {
    const raw = getPathValue(config, path);
    if (raw == null) return false;
    const key = path.at(-1);
    // Severity tolerates a nonnumeric end at runtime by inferring it.
    // Preserve that authored value until the user corrects or resets the list.
    return !isValidLegacyBarPaintProperty(property, key, raw)
      || (key === 'severity' && raw.some(row => row?.to != null && !Number.isFinite(row.to)));
  });
}

function barPaletteBlock(local, parent, property, resolve) {
  if (malformedLegacyPalette(local, property)) return 'local';
  if (!parent || !malformedLegacyPalette(parent, property)) return null;
  if (isValidGroupedPaintProperty(property, getPathValue(local, [...BAR_PAINT.path, property]))
    || BAR_PAINT.aliases[property].some(path => getPathValue(local, path) != null)) return null;
  return resolve().provenance[property] === 'Preset' ? null : 'inherited';
}

export function ownsDestinationProperty(context, scope, destination, property) {
  return ownsProperty(context.read(scope, []), destination, property);
}

export function hasDestinationConfiguration(context, scope, destination) {
  const config = context.read(scope, []);
  return getPathValue(config, destination.path) !== undefined
    || PAINT_PROPERTIES.some(property => ownsProperty(config, destination, property));
}

export function clearDestinationConfiguration(target, destination) {
  let next = removePathsFromTarget(target, [destination.path, ...Object.values(destination.aliases).flat()]);
  for (const { path, property } of destination.shorthands ?? []) {
    if (PAINT_PROPERTIES.includes(property) && typeof getPathValue(target, path) === 'string') {
      next = deletePathValue(next, path);
    }
  }
  return pruneEmptyObjectsInTarget(next, destination.path.slice(0, -1));
}

export function createDestinationBindings(context, scope, destination = BAR_PAINT) {
  return {
    ...createPaintBindings(context, { scope, path: destination.path }),
    hasOverride: property => ownsDestinationProperty(context, scope, destination, property),
    set(property, value, mutationOptions) {
      if (destination === BAR_PAINT && paletteProperties.includes(property)) {
        const local = context.read(scope, []);
        const parent = scope?.type === 'entity' ? context.read({ type: 'card' }, []) : null;
        if (barPaletteBlock(local, parent, property,
          () => resolveConfiguredDestination(local, parent, destination, context.paintPresetRegistry))) return false;
        if (property === 'segments' && Array.isArray(value) && barSegmentSpace(local, parent) === 'percent') {
          value = mapSegmentBoundaries(value, fixed => ({ fixed }));
        }
        if (BAR_PAINT.aliases[property].some(path => getPathValue(local, path) != null)
          && !isValidGroupedPaintProperty(property, value)) return false;
      }
      return context.mutate(scope, target => {
        let next = setPathValue(promote(target, destination), [...destination.path, property], cloneDeep(value));
        if (destination === BAR_PAINT && property === 'solid_fill') {
          const local = getPaintExplicitness(target);
          const parent = scope?.type === 'entity' ? context.read({ type: 'card' }, []) : null;
          // A sampling toggle makes the runtime consider the Bar explicitly
          // painted. Retain the Solid style inferred from a local color alone.
          if (local.color && !local.paint && !getPaintExplicitness(parent).paint) {
            const { presetReference } = resolveConfiguredDestination(target, parent, destination);
            if (presetReference == null) next = setPathValue(next, [...destination.path, 'fill_style'], 'solid');
          }
        }
        return removePathsFromTarget(next, destination.aliases[property] ?? []);
      }, mutationOptions);
    },
    clear(property, mutationOptions) {
      if (!ownsDestinationProperty(context, scope, destination, property)) return false;
      return context.mutate(scope, target => {
        const next = removePathsFromTarget(promote(target, destination),
          [[...destination.path, property], ...(destination.aliases[property] ?? [])]);
        // Overlay Clear preserves activation. Reset removes the destination.
        return destination !== BAR_PAINT && getPathValue(next, destination.path) === undefined
          ? setPathValue(next, destination.path, {}) : next;
      }, mutationOptions);
    },
  };
}

function barSegmentSpace(config, parent) {
  const local = config?.bar?.segment_space;
  return local === 'percent' || local === 'scale' ? local : parent?.bar?.segment_space;
}

function mapSegmentBoundaries(rows, convert) {
  return rows.map(row => {
    if (!isObject(row)) return row;
    const next = { ...row };
    for (const key of ['from', 'to']) {
      const number = getFiniteNumber(row[key]);
      if (number !== null) next[key] = convert(number);
    }
    return next;
  });
}

// Keep raw row metadata. Severity's ordered, inferred end and percent units
// come from the runtime reader before the rows can become a pinned edit base.
export function readBarPalette(config, property, parent) {
  const bar = BAR_PAINT.normalize(config ?? {});
  const source = bar.paint[PAINT_PROPERTY_SOURCES][property];
  if (!source) return undefined;
  if (source === 'severity' && malformedLegacyPalette(config, property)) return undefined;
  const rows = getPathValue(config, source.split('.'));
  if (!Array.isArray(rows)) return cloneDeep(rows);
  if (property === 'segments' && source.startsWith('bar.') && barSegmentSpace(config, parent) === 'percent') {
    return mapSegmentBoundaries(cloneDeep(rows), number => `${number}%`);
  }
  if (source !== 'severity') return cloneDeep(rows);
  const ordered = [...rows].sort((a, b) => a.from - b.from);
  return ordered.map((row, index) => {
    const next = { ...row, from: `${row.from}%` };
    if (Number.isFinite(row.to)) next.to = `${row.to}%`;
    else if (index === ordered.length - 1) next.to = `${bar.paint.segments.at(-1).to}%`;
    else delete next.to;
    return next;
  });
}

export function getDestinationEditorState(context, scope, destination = BAR_PAINT, paletteValues, registry = context.paintPresetRegistry) {
  const local = context.read(scope, []) ?? {};
  const parent = scope?.type === 'entity' ? context.read({ type: 'card' }, []) : null;
  const bindings = createDestinationBindings(context, scope, destination);
  const configured = hasDestinationConfiguration(context, scope, destination);
  const authored = Object.fromEntries(PAINT_PROPERTIES.map(property => [property, ownsProperty(local, destination, property)]));
  // The editor draft and the runtime both resolve through the same owner; the
  // editor supplies its current draft plus authored ownership for Clear/Reset.
  const resolved = resolveConfiguredDestination(local, parent, destination, registry);
  const blockedPalettes = destination === BAR_PAINT
    ? Object.fromEntries(paletteProperties.map(property => [property, barPaletteBlock(local, parent, property, () => resolved)]))
    : undefined;
  const malformedLocalPalette = blockedPalettes && Object.values(blockedPalettes).includes('local');
  const enabled = resolved.paint != null;
  // Disabled overlays still have an editor and Reset action; preview the same
  // defaults/inheritance that enabling them would use, without authoring it.
  const display = enabled ? resolved.paint : resolveConfiguredDestination(
    setPathValue(promote(local, destination), destination.path, {}), parent, destination, registry).paint;
  const paint = resolvePaintEditorPaint(display, paletteValues);
  // Clearing just the style may reveal a preset or a legacy color-only inference.
  const inheritedStyle = authored.fill_style ? resolveConfiguredDestination(
    removePathsFromTarget(local, [[...destination.path, 'fill_style'], ...(destination.aliases.fill_style ?? [])]),
    parent, destination, registry).paint?.fill_style : paint.fill_style;
  const ownPreset = context.read(scope, [...destination.path, 'preset']);
  const inheritedPreset = parent ? getPathValue(parent, [...destination.path, 'preset']) : undefined;
  const presetReference = ownPreset !== undefined ? ownPreset : inheritedPreset;
  const presetOptions = Object.keys(registry?.presets ?? {}).filter(name => name.trim()).map(name => ({
    value: name, label: name, ...(malformedLocalPalette ? { disabled: true } : {}),
  }));
  const presetName = String(presetReference ?? '');
  const conflictCount = registry?.conflicts && Object.hasOwn(registry.conflicts, presetName)
    ? registry.conflicts[presetName] : 0;
  if (presetReference !== undefined && presetReference !== null
    && !presetOptions.some(option => option.value === presetName)) {
    presetOptions.push({ value: presetName,
      label: `${String(presetName || '(empty name)')} (${conflictCount > 1 ? 'conflict' : 'unavailable'})` });
  }
  const sources = resolved.provenance;
  const scaleConfig = normalizeScaleConfig(local, parent);
  const { min, max } = getResolvedScale(context.hass, scaleConfig);
  const scale = { minValue: min, maxValue: max, scaleDirection: scaleConfig.direction };
  const diagnostics = resolved.diagnostics.map(diagnostic => diagnostic.code === 'paint_preset_conflict'
    && registry?.conflicts && Object.hasOwn(registry.conflicts, String(diagnostic.reference))
    ? { ...diagnostic, ownerCount: registry.conflicts[diagnostic.reference] }
    : diagnostic);
  if (owns(resolved.normalized, INVALID_PAINT_OPACITY)) diagnostics.push({
    code: 'paint_opacity_invalid', severity: 'warning', path: 'paint.opacity', reference: null, fallback: 'default_opacity',
  });
  const hasLocalOverrides = PAINT_PROPERTIES.some(property => authored[property]);
  const canReapplyPreset = typeof ownPreset === 'string' && ownPreset.trim() !== '' && hasLocalOverrides && !malformedLocalPalette;
  return { bindings, paint, enabled, inheritedStyle, authored: context.read(scope, destination.path), destination: destination.id, inherited: !!parent && !configured, resetDisabled: !configured,
    presetReference, presetInherited: scope?.type === 'entity' && ownPreset === undefined,
    presetEntity: scope?.type === 'entity', presetInheritedReference: inheritedPreset,
    presetOptions, overrides: authored, canReapplyPreset, sources, diagnostics, blockedPalettes, malformedLocalPalette,
    registryStatus: registry?.status ?? 'loading', scale, previewScale: getPaintPreviewScale(paint, scale) };
}

export function setDestinationEnabled(context, scope, destination, enabled) {
  context.clearPaintPaletteState?.(scope, destination);
  return context.mutate(scope, target => setPathValue(promote(clearDestinationConfiguration(target, destination), destination),
    destination.path, enabled ? {} : null));
}

export function resetDestinationPaint(context, scope, destination = BAR_PAINT) {
  if (!hasDestinationConfiguration(context, scope, destination)) return false;
  context.clearPaintPaletteState?.(scope, destination);
  return context.mutate(scope, target => clearDestinationConfiguration(target, destination),
    { rerender: true });
}

export function clearDestinationProperty(context, scope, destination, property) {
  if (!['preset', ...PAINT_PROPERTIES].includes(property)) return false;
  if (paletteProperties.includes(property)) {
    if (destination === BAR_PAINT && malformedLegacyPalette(context.read(scope, []), property)) return false;
    context.clearPaintPaletteState?.(scope, destination, property);
  }
  if (property === 'preset' && ownsDestinationProperty(context, scope, destination, property)) {
    context.invalidatePresetPaletteDrafts?.(scope, destination);
  }
  return createDestinationBindings(context, scope, destination).clear(property);
}

export function setDestinationProperty(context, scope, destination, property, rawValue) {
  if (!PAINT_PROPERTIES.includes(property)) return false;
  let value = rawValue;
  if (property === 'color') value = normalizeEditorColorValue(rawValue) || undefined;
  if (property === 'fill_style') value = String(rawValue ?? '').trim() || undefined;
  if (property === 'solid_fill') value = !!rawValue;
  if (property === 'opacity') {
    value = rawValue === '' || rawValue == null ? undefined : normalizeNumberValue(rawValue);
    if (value !== undefined && (!Number.isFinite(value) || value < 0 || value > 100)) return false;
  }
  return value === undefined ? clearDestinationProperty(context, scope, destination, property)
    : createDestinationBindings(context, scope, destination).set(property, value);
}

export function selectDestinationPreset(context, scope, destination, value, { confirm } = {}) {
  if (value === INHERITED_PAINT_PRESET_VALUE) return clearDestinationProperty(context, scope, destination, 'preset');
  const rawPaint = context.read(scope, destination.path);
  const hasLocalPreset = owns(rawPaint, 'preset');
  if ((value === '' || value === null) && hasLocalPreset && rawPaint.preset === null) return true;
  if (value === '' || value === null) {
    context.invalidatePresetPaletteDrafts?.(scope, destination);
    return context.mutate(scope, target => {
      const promotedTarget = promote(target, destination);
      const paint = getPathValue(promotedTarget, destination.path);
      return setPathValue(promotedTarget, destination.path, { ...(isObject(paint) ? paint : {}), preset: null });
    });
  }
  if (hasLocalPreset && rawPaint.preset === value) return true;
  const local = context.read(scope, []);
  if (destination === BAR_PAINT && paletteProperties.some(property => malformedLegacyPalette(local, property))) return false;
  const hasProperties = isObject(rawPaint) ? Object.keys(rawPaint).some(key => key !== 'preset') : rawPaint != null;
  if ((hasProperties || PAINT_PROPERTIES.some(property => ownsDestinationProperty(context, scope, destination, property))) && confirm?.(value) !== true) return false;
  context.clearPaintPaletteState?.(scope, destination);
  return context.mutate(scope, target => setPathValue(promote(clearDestinationConfiguration(target, destination), destination),
    destination.path, { preset: value }), { preservePaintViewport: true });
}

export function reapplyDestinationPreset(context, scope, destination, { confirm } = {}) {
  const paint = context.read(scope, destination.path);
  if (!isObject(paint) || typeof paint.preset !== 'string' || !paint.preset.trim()) return false;
  const local = context.read(scope, []);
  if (destination === BAR_PAINT && paletteProperties.some(property => malformedLegacyPalette(local, property))) return false;
  if (!PAINT_PROPERTIES.some(property => ownsDestinationProperty(context, scope, destination, property))) return false;
  if (confirm?.(paint.preset) !== true) return false;
  context.clearPaintPaletteState?.(scope, destination);
  return context.mutate(scope, target => setPathValue(promote(clearDestinationConfiguration(target, destination), destination),
    destination.path, { preset: paint.preset }), { preservePaintViewport: true });
}

function controlDestination(target) {
  const root = target?.closest?.('.paint-editor');
  const id = root?.dataset?.paintDestination;
  return [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT, STACK_PAINT, COMPONENT_PAINT, RANGE_PAINT]
    .find(destination => destination.id === id)
    ?? [...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT].find(destination => (target?.dataset?.field ?? target?.dataset?.kind)?.includes(`${destination.id}-paint-`))
    ?? BAR_PAINT;
}

function controlScope(context, target) {
  const resolved = context?.resolveControlScope?.(target);
  if (resolved) return resolved;
  const root = target?.closest?.('.paint-editor');
  if (root?.dataset?.scopeKind === 'component') {
    return { type: 'component', key: root.dataset.scopeKey, stackKey: root.dataset.stackKey };
  }
  if (root?.dataset?.scopeKind === 'stack') return { type: 'stack', key: root.dataset.scopeKey };
  return target?.dataset?.index === undefined ? { type: 'card' }
    : { type: 'entity', index: Number(target.dataset.index) };
}

export function handlePaintPresetControl(context, target, value, { eventType } = {}) {
  const field = target?.dataset?.field ?? target?.dataset?.kind;
  if (!field?.endsWith('paint-preset')) return false;
  const selection = String(value ?? '');
  const cancelled = target[cancelledPresetSelection];
  if (eventType === 'input') delete target[cancelledPresetSelection];
  else if (eventType === 'change' && cancelled) {
    delete target[cancelledPresetSelection];
    if (selection === cancelled.value || selection === cancelled.restored) {
      target.value = cancelled.restored;
      return true;
    }
  }
  const destination = controlDestination(target);
  const scope = controlScope(context, target);
  const rawPreset = context.read(scope, [...destination.path, 'preset']);
  if (rawPreset != null && selection === String(rawPreset)) return true;
  if (scope.type === 'card' && selection === '' && rawPreset === undefined) return true;
  const window = target.ownerDocument?.defaultView;
  const selected = selectDestinationPreset(context, scope, destination, value, {
    confirm: name => window?.confirm?.(`Applying paint preset “${name}” replaces local paint properties. Continue?`) === true,
  });
  // Inherited, None and named presets have separate selector values. The
  // active local reference always wins when the control is resynchronized.
  const state = context.destinationState?.(scope, destination)
    ?? getDestinationEditorState(context, scope, destination);
  const restored = state.presetInherited ? INHERITED_PAINT_PRESET_VALUE : String(state.presetReference ?? '');
  target.value = restored;
  if (eventType === 'input' && selected === false) {
    target[cancelledPresetSelection] = { value: selection, restored };
  }
  return true;
}

export function handlePaintPropertyControl(context, target, value) {
  const property = target?.dataset?.paintProperty;
  const activation = target?.dataset?.paintEnabled === 'true';
  if (!property && !activation) return false;
  // An unsupported style leaves the select without a selection. Clear uses
  // the property action, while the select can only author supported choices.
  if (property === 'fill_style' && value !== 'inherit' && !isValidGroupedPaintProperty(property, value)) return true;
  const destination = controlDestination(target);
  const scope = controlScope(context, target);
  const local = context.read(scope, []) ?? {};
  const parent = scope.type === 'entity' ? context.read({ type: 'card' }, []) : null;
  const paint = destination.repeated ? context.repeatedPaint?.(scope)
    : resolveConfiguredDestination(local, parent, destination, context.paintPresetRegistry).paint;
  if (property && ownsProperty(local, destination, property) && paint) {
    // Re-selecting a value already authored using a legacy alias is a no-op.
    if (property === 'fill_style' && value === paint.fill_style || property === 'solid_fill' && value === paint.solid_fill
      || property === 'color' && value === paint.color) return true;
  }
  if (activation) {
    if (!!value !== (paint != null)) setDestinationEnabled(context, scope, destination, !!value);
  } else if (paint || !destination.repeated) {
    if (property === 'fill_style' && value === 'inherit') clearDestinationProperty(context, scope, destination, property);
    else if (property !== 'color' || target.type !== 'color' ||
      !isUnchangedColorControl(target, value, paint?.color, '#4a9eff')) {
      setDestinationProperty(context, scope, destination, property, value);
    }
  }
  return true;
}

export function handlePaintAction(context, target) {
  const action = target?.dataset?.action;
  if (!['reset-paint', 'clear-paint-property', 'reapply-paint-preset'].includes(action)) return false;
  if (target.disabled) return true;
  const destination = controlDestination(target);
  const scope = controlScope(context, target);
  if (action === 'reapply-paint-preset') {
    reapplyDestinationPreset(context, scope, destination, {
      confirm: name => target.ownerDocument?.defaultView?.confirm?.(
        `Reapply “${name}”? This will discard your local Paint changes.`) === true,
    });
  } else if (action === 'clear-paint-property') {
    clearDestinationProperty(context, scope, destination, target.dataset.property);
  } else if (hasDestinationConfiguration(context, scope, destination)) {
    const message = scope.type === 'entity' ? 'Reset this Entity to Card paint?' : 'Reset paint to its default?';
    if (target.ownerDocument?.defaultView?.confirm?.(message) === true) resetDestinationPaint(context, scope, destination);
  }
  return true;
}

import {
  BAR_PAINT_DIAGNOSTICS, INVALID_PAINT_OPACITY, PAINT_PROPERTY_SOURCES, normalizeBarConfig, normalizePaintOpacity,
} from '../config/normalize.js';
import { DEFAULT_PAINT_COLOR, getDefaultPaintSegments, PAINT_PROPERTIES } from '../config/paint-defaults.js';
import { hasAbsolutePaintAnchors } from './paint-compiler.js';

const PRESET_PROPERTIES = new Set(['fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops', 'opacity']);
const PRESET_PATH = 'paint.preset';

function isRecord(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function cloneValue(value) {
  if (Array.isArray(value)) return value.map(cloneValue);
  if (!isRecord(value)) return value;
  const clone = {};
  for (const key of Object.keys(value)) {
    Object.defineProperty(clone, key, { value: cloneValue(value[key]), enumerable: true, writable: true, configurable: true });
  }
  return clone;
}

function normalizeDefinition(definition, { preset = false, canonical = false } = {}) {
  if (!isRecord(definition)) return { paint: null, issue: { property: null, reason: 'definition_must_be_object' } };
  if (preset) {
    const unsupported = Object.keys(definition).find(property => !PRESET_PROPERTIES.has(property));
    if (unsupported) return { paint: null, issue: { property: unsupported, reason: 'unsupported_preset_property' } };
  }

  const input = cloneValue(definition);
  if (preset && !Object.prototype.hasOwnProperty.call(input, 'segments')) {
    input.segments = getDefaultPaintSegments();
  }
  let normalizedOpacity = null;
  let presetOpacity = null;
  if ((preset || canonical) && Object.prototype.hasOwnProperty.call(input, 'opacity') && input.opacity !== undefined) {
    normalizedOpacity = normalizePaintOpacity({ opacity: input.opacity });
    if (preset) presetOpacity = {
      authored: true,
      value: normalizedOpacity.opacity,
      invalid: Object.prototype.hasOwnProperty.call(normalizedOpacity, INVALID_PAINT_OPACITY),
    };
    delete input.opacity;
  }
  if (canonical) {
    // Normalized paints include null inactive collections; omit them before
    // passing the remaining canonical fields through the raw normalizer.
    if (input.segments === null) delete input.segments;
    if (input.gradient_stops === null) delete input.gradient_stops;
  }
  const normalized = normalizeBarConfig({ bar: { paint: input } }, null, { isCardScope: true });
  const issues = normalized[BAR_PAINT_DIAGNOSTICS] ?? [];
  if (issues.length) {
    return { paint: null, issue: {
      property: issues[0].property ?? null,
      reason: 'invalid_paint_property',
    } };
  }
  if (normalizedOpacity) {
    normalized.paint.opacity = normalizedOpacity.opacity;
    if (Object.prototype.hasOwnProperty.call(normalizedOpacity, INVALID_PAINT_OPACITY)) {
      Object.defineProperty(normalized.paint, INVALID_PAINT_OPACITY, {
        value: normalizedOpacity[INVALID_PAINT_OPACITY],
      });
    }
  }
  return { paint: normalized.paint, issue: null, presetOpacity };
}

function cloneCanonicalDefinition(definition) {
  if (!isRecord(definition)) return { paint: null, issue: { property: null, reason: 'definition_must_be_object' } };
  const paint = cloneValue(definition);
  if (Object.prototype.hasOwnProperty.call(definition, INVALID_PAINT_OPACITY)) {
    Object.defineProperty(paint, INVALID_PAINT_OPACITY, { value: definition[INVALID_PAINT_OPACITY] });
  }
  return { paint, issue: null };
}

function inheritedOpacity(inheritedPaint) {
  return normalizePaintOpacity({ opacity: inheritedPaint?.opacity }).opacity;
}

function defaultPaint(themeAccent) {
  const color = typeof themeAccent === 'string' && themeAccent.trim()
    ? themeAccent
    : DEFAULT_PAINT_COLOR;
  return normalizeDefinition({ fill_style: 'bands', color, solid_fill: false, segments: getDefaultPaintSegments() }).paint;
}

/**
 * Runtime compatibility check for Paint presets in a given anchor space.
 * Proportional destinations (`anchorSpace === 'composition'`) accept only
 * presets whose normalized Paint has no absolute Scale anchors (D22).
 */
export function isPaintPresetCompatible(definition, anchorSpace = 'scale') {
  if (anchorSpace !== 'composition') return true;
  const parsed = normalizeDefinition(definition, { preset: true });
  if (!parsed.paint) return true;
  return !hasAbsolutePaintAnchors(parsed.paint);
}

/**
 * D22: proportional destinations accept percentage anchors only. A Paint
 * containing an absolute anchor falls back as a whole to the established
 * default Paint; composition geometry and all other Paint consumers are
 * untouched.
 */
function useDefaultProportionalPaint(record) {
  if (!hasAbsolutePaintAnchors(record.paint)) return record;
  const paint = defaultPaint();
  const provenance = Object.fromEntries(PAINT_PROPERTIES.map(property => [property, 'Default']));
  // The manual layer is resolved independently. A compatible manual Paint
  // remains available to descendants that explicitly opt out of the preset.
  const manual = record.manualPaint;
  const manualCompatible = manual != null && !hasAbsolutePaintAnchors(manual);
  const diagnostic = {
    code: 'paint_anchors_absolute_proportional',
    severity: 'warning',
    path: 'paint.segments',
    fallback: 'default',
    message: 'Only percentage-based Paint anchors are supported in proportional stacks.',
  };
  return {
    ...record,
    paint,
    manualPaint: manualCompatible ? manual : paint,
    presetApplied: false,
    ownDiagnostics: [...record.ownDiagnostics, diagnostic],
    diagnostics: [...record.diagnostics, diagnostic],
    provenance,
    manualProvenance: manualCompatible ? record.manualProvenance : { ...provenance },
  };
}

function getPresetMap(registry) {
  return isRecord(registry?.presets) ? registry.presets : null;
}

function localOverrides(localPaint) {
  const overrides = cloneValue(localPaint);
  delete overrides.preset;
  return overrides;
}

function mergeBase(base, overrides, opacity) {
  const result = { ...base, ...overrides, opacity };
  delete result.preset;
  // These compatibility mirrors are generated by normalizeBarConfig and are
  // recalculated from the effective fill properties below.
  delete result.color_mode;
  delete result.severity;
  return result;
}

function makeDiagnostic(code, reference, fallback, reason = null) {
  return {
    code,
    severity: 'warning',
    path: PRESET_PATH,
    reference,
    fallback,
    ...(reason ? { reason } : {}),
  };
}

function registryIsLoading(registry) {
  return registry == null || registry.status === 'loading';
}

function registryIsUnavailable(registry) {
  return registry?.status === 'error'
    || ['connection_unavailable', 'dashboard_unavailable', 'dashboard_config_unavailable']
      .includes(registry?.diagnostic?.code);
}

/** Resolve paint against a registry. canonicalPaint is used only for normalized
 * card/entity scopes; raw public paint definitions retain their normal path. */
export function resolvePaintPreset({ paint, registry, inheritedPaint = null, themeAccent, canonicalPaint = false } = {}) {
  const inherited = canonicalPaint
    ? cloneCanonicalDefinition(inheritedPaint)
    : normalizeDefinition(inheritedPaint, { canonical: true });
  const fallbackPaint = inherited.paint ?? defaultPaint(themeAccent);
  const diagnostics = [];
  const localIsRecord = isRecord(paint);
  const local = localIsRecord ? localOverrides(paint) : {};
  const hasReference = localIsRecord && Object.prototype.hasOwnProperty.call(paint, 'preset');
  const reference = hasReference ? paint.preset : null;
  const hasValidReference = typeof reference === 'string' && reference.trim() !== '';

  if (paint !== undefined && !localIsRecord) {
    diagnostics.push(makeDiagnostic('paint_definition_invalid', null, inherited.paint ? 'inherited' : 'default', 'definition_must_be_object'));
  }

  let base = fallbackPaint;
  let source = inherited.paint ? 'inherited' : 'default';
  let presetProperties;
  if (hasReference) {
    if (reference === null) {
      // Null is an explicit opt-out. Scoped resolution supplies a parent paint
      // with preset-derived fields removed, while local authored properties
      // continue to merge over that base.
      source = inherited.paint ? 'inherited' : 'default';
    } else if (!hasValidReference) {
      diagnostics.push(makeDiagnostic('paint_preset_reference_invalid', reference, inherited.paint ? 'inherited' : 'default', 'reference_must_be_nonempty_string'));
    } else if (registryIsLoading(registry)) {
      // Do not report a missing name until the dashboard read has completed.
    } else {
      const presets = getPresetMap(registry);
      if (registryIsUnavailable(registry)) {
        diagnostics.push(makeDiagnostic('paint_registry_unavailable', reference,
          inherited.paint ? 'inherited' : 'default', registry?.diagnostic?.code ?? 'registry_unavailable'));
      } else if (isRecord(registry?.conflicts) && Object.prototype.hasOwnProperty.call(registry.conflicts, reference)) {
        diagnostics.push(makeDiagnostic('paint_preset_conflict', reference, inherited.paint ? 'inherited' : 'default'));
      } else if (!presets || !Object.prototype.hasOwnProperty.call(presets, reference)) {
        diagnostics.push(makeDiagnostic('paint_preset_missing', reference, inherited.paint ? 'inherited' : 'default'));
      } else {
        const definition = presets[reference];
        const normalizedPreset = normalizeDefinition(definition, { preset: true });
        if (normalizedPreset.issue) {
          diagnostics.push(makeDiagnostic('paint_preset_invalid', reference, inherited.paint ? 'inherited' : 'default',
            normalizedPreset.issue.reason));
        } else {
          base = normalizedPreset.paint;
          source = 'preset';
          presetProperties = definition;
          if (normalizedPreset.presetOpacity?.invalid) {
            diagnostics.push({
              code: 'paint_opacity_invalid', severity: 'warning', path: 'paint.opacity',
              reference, fallback: 'default_opacity',
            });
          }
        }
      }
    }
  }

  let validLocalOverrides = true;
  if (Object.keys(local).length && !canonicalPaint) {
    // Opacity is independently recoverable. Validate the palette fields apart
    // from it so an invalid opacity cannot discard an otherwise valid preset.
    const localPalette = { ...local };
    delete localPalette.opacity;
    const checkedLocal = Object.keys(localPalette).length ? normalizeDefinition(localPalette) : { issue: null };
    if (checkedLocal.issue) {
      validLocalOverrides = false;
      diagnostics.push(makeDiagnostic('paint_definition_invalid', reference, inherited.paint ? 'inherited' : 'default',
        checkedLocal.issue.reason));
      base = fallbackPaint;
      source = inherited.paint ? 'inherited' : 'default';
    }
  }

  const overrides = validLocalOverrides ? local : Object.fromEntries(
    Object.prototype.hasOwnProperty.call(local, 'opacity') ? [['opacity', local.opacity]] : [],
  );
  const localOpacity = Object.prototype.hasOwnProperty.call(local, 'opacity') && local.opacity !== undefined;
  const opacity = localOpacity ? local.opacity : source === 'preset' ? base.opacity : inheritedOpacity(inheritedPaint);
  const effectivePaint = mergeBase(base, overrides, opacity);
  const effective = canonicalPaint
    ? cloneCanonicalDefinition(effectivePaint)
    : normalizeDefinition(effectivePaint, { canonical: true });
  const resultPaint = effective.paint ?? defaultPaint(themeAccent);

  if (!inherited.paint && inheritedPaint != null) {
    diagnostics.push(makeDiagnostic('inherited_paint_invalid', reference, 'default',
      inherited.issue?.reason ?? 'invalid_paint_definition'));
  }
  if (Object.prototype.hasOwnProperty.call(resultPaint, INVALID_PAINT_OPACITY)) {
    diagnostics.push({
      code: 'paint_opacity_invalid', severity: 'warning', path: 'paint.opacity',
      reference: hasValidReference ? reference : null, fallback: 'default_opacity',
    });
  }

  return {
    paint: resultPaint,
    diagnostics,
    source,
    ...(source === 'preset' ? { presetProperties } : {}),
  };
}

/** Resolve normalized card and entity paint layers using their authored-source metadata. */
function authoredPaintProperties(normalizedPaint) {
  return Object.fromEntries(
    Object.keys(normalizedPaint?.[PAINT_PROPERTY_SOURCES] ?? {})
      .filter(property => Object.prototype.hasOwnProperty.call(normalizedPaint, property))
      .map(property => [property, normalizedPaint[property]]),
  );
}

const owns = (object, property) => Object.prototype.hasOwnProperty.call(object ?? {}, property);

/** Resolve one canonical scope over the already resolved matching parent.
 * The manual layer always starts from the destination's canonical defaults. */
export function resolvePaintScope({ normalized, parent, registry, anchorSpace = 'scale' }) {
  // An omitted overlay can share its parent's canonical object.
  const authored = normalized === parent?.normalized ? undefined : normalized?.[PAINT_PROPERTY_SOURCES];
  const ownPreset = owns(authored, 'preset') ? normalized.preset : undefined;
  const presetReference = ownPreset !== undefined ? ownPreset : parent?.presetReference;
  const suppressParent = ownPreset === null;
  const active = normalized != null;
  const local = active && presetReference !== undefined ? authoredPaintProperties(authored ? normalized : null) : null;
  const hasOverrides = local && Object.keys(local).some(key => key !== 'preset');
  let manual;
  const manualPaint = () => {
    if (!active) return normalized;
    if (!local) return normalized;
    if (manual) return manual;
    if (parent?.paint == null) return manual = mergeBase(normalized, {}, normalized.opacity);
    const base = parent.manualPaint;
    return manual = hasOverrides ? mergeBase(base, local, local.opacity ?? base.opacity) : base;
  };

  const base = suppressParent ? parent?.manualPaint : parent?.paint;
  const resolution = local && ownPreset !== undefined && !suppressParent
    ? resolvePaintPreset({ paint: local, inheritedPaint: base ?? manualPaint(), registry, canonicalPaint: true })
    : null;
  const paint = resolution?.paint ?? (local && base != null && !suppressParent
    ? hasOverrides ? mergeBase(base, local, local.opacity ?? base.opacity) : base
    : manualPaint());
  const ownDiagnostics = resolution?.diagnostics ?? [];
  const diagnostics = active && !suppressParent && parent
    ? [...parent.diagnostics, ...ownDiagnostics] : ownDiagnostics;
  const preset = resolution?.presetProperties;

  const propertySources = manualOnly => {
    const selected = !manualOnly && preset;
    const inherited = selected ? null : manualOnly || suppressParent ? parent?.manualProvenance : parent?.provenance;
    return Object.fromEntries(PAINT_PROPERTIES.map(property => {
      if (!active) return [property, 'Default'];
      const localProperty = owns(authored, property);
      const invalid = property === 'opacity' && localProperty && owns(normalized, INVALID_PAINT_OPACITY);
      const fromPreset = owns(selected, property) && selected[property] !== undefined
        && !(property === 'opacity' && resolution.diagnostics.some(issue => issue.code === 'paint_opacity_invalid'));
      const fromParent = inherited?.[property] !== undefined && inherited[property] !== 'Default';
      return [property, invalid ? 'Default' : localProperty ? (fromPreset || fromParent ? 'Override' : 'Local')
        : fromPreset ? 'Preset' : fromParent ? 'Inherited' : 'Default'];
    }));
  };
  let provenance;
  let manualProvenance;
  const record = {
    normalized, paint, diagnostics, ownDiagnostics, presetReference,
    presetApplied: !!preset || (active && !suppressParent && parent?.presetApplied === true),
    get manualPaint() { return manualPaint(); },
    get provenance() { return provenance ??= propertySources(false); },
    get manualProvenance() { return manualProvenance ??= propertySources(true); },
  };
  return anchorSpace === 'composition' ? useDefaultProportionalPaint(record) : record;
}

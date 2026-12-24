import { normalizeBarConfig, normalizeBaselineDirectionConfig, normalizeTargetAboveConfig, normalizeTargetBelowConfig, getPaintExplicitness, BAR_PAINT_ALIASES, LEGACY_BASELINE_PAINT } from '../config/normalize.js';
import { resolvePaintScope } from './paint-preset-resolver.js';

export const BAR_PAINT = {
  id: 'bar', path: ['bar', 'paint'],
  aliases: BAR_PAINT_ALIASES,
  readNormalized(config) { return config.bar; },
  normalize(config, parent, inherited) {
    return normalizeBarConfig(config, parent ? { ...parent, bar: inherited } : null, {
      isCardScope: !parent, inheritedExplicitness: getPaintExplicitness(parent),
    });
  },
};

export const BASELINE_PAINTS = ['above', 'below'].map(side => ({
  id: `baseline-${side}`, path: ['baseline', side, 'paint'],
  aliases: { color: [['baseline', side, 'color']] },
  shorthands: [{ path: ['baseline'], property: 'at' }, { path: ['baseline', side], property: 'color' }],
  readNormalized(config) { return config.baseline?.[side]; },
  normalize(config, _parent, inherited) {
    return normalizeBaselineDirectionConfig(config.baseline?.[side], inherited);
  },
}));

export const TARGET_ABOVE_PAINT = {
  id: 'target-above', path: ['target', 'when_above', 'paint'],
  aliases: { color: [['target', 'when_exceeded', 'fill_color'], ['above_target_color']] },
  shorthands: [{ path: ['target'], property: 'at', entityPath: ['target_entity'] }],
  readNormalized(config) { return config.target_above; },
  normalize(config, parent, inherited) {
    return normalizeTargetAboveConfig(config, parent ? { _normalized: true, target_above: inherited } : null);
  },
};

export const TARGET_BELOW_PAINT = {
  id: 'target-below', path: ['target', 'when_below', 'paint'],
  aliases: {},
  shorthands: [{ path: ['target'], property: 'at', entityPath: ['target_entity'] }],
  readNormalized(config) { return config.target_below; },
  normalize(config, parent, inherited) {
    return normalizeTargetBelowConfig(config, parent ? { _normalized: true, target_below: inherited } : null);
  },
};

export const PAINT_DESTINATIONS = [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT];

export const RANGE_PAINT = {
  id: 'range', path: ['paint'], repeated: true, aliases: {},
  readNormalized(config) { return config; },
};

export const STACK_PAINT = {
  id: 'stack', path: ['paint'], parentId: 'bar', repeated: true, aliases: {},
  readNormalized(config) { return config; },
};

export const COMPONENT_PAINT = {
  id: 'component', path: ['paint'], parentId: 'stack', repeated: true, aliases: {},
  readNormalized(config) { return config; },
};

function normalizedPaint(container) {
  return container?.paint === undefined ? container?.[LEGACY_BASELINE_PAINT] : container.paint;
}

function createScope({
  type, config, destinations = PAINT_DESTINATIONS, validationPath, runtimePath = '',
  appearance = null, entity = null, parent = null, anchorSpace = 'scale',
}) {
  const entries = destinations.map(destination => {
    const container = destination.readNormalized(config);
    const parentEntry = parent?.destinations.find(entry =>
      entry.destination.id === (destination.parentId ?? destination.id));
    const path = destination.path.slice(0, -1);
    return {
      config, destination, container, paint: normalizedPaint(container), parent: parentEntry,
      validationPath: [validationPath, ...path].join('.'),
      runtimePath: [runtimePath, ...path].filter(Boolean).join('.'),
    };
  });
  return { type, config, entity, appearance, anchorSpace, destinations: entries };
}

/** Retain typed scopes and normalized destination inputs at configuration time. */
export function createPaintInventory(config, { feature = false, editor = false } = {}) {
  if (!config) return { scopes: [], usesPreset: false };
  const root = createScope({ type: feature ? 'feature' : 'card', config, validationPath: 'card' });
  const scopes = [root];
  if (!feature) {
    const addRanges = (owner, prefix) => {
      for (const range of owner.range_definitions ?? []) {
        // Even an invalid endpoint keeps its authored Paint in the Legend.
        const path = `${prefix}.ranges[${range.index}]`;
        scopes.push(createScope({ type: 'range', config: range, destinations: [RANGE_PAINT],
          validationPath: path, runtimePath: path }));
      }
    };
    if (config.range_definitions?.length && (editor || config.entities.some(row => row.ranges_inherited)
      || config.stacks.some(stack => stack.mode === 'actual' && stack.ranges_inherited))) addRanges(config, 'card');
    for (const [index, row] of (config.entities ?? []).entries()) {
      const path = `entities[${index}]`;
      const entity = row.entity ?? null;
      if (!row.ranges_inherited) addRanges(row, path);
      scopes.push(createScope({
        type: 'entity', config: row, appearance: row, entity, validationPath: path,
        runtimePath: entity ? `entities.${entity}` : path, parent: root,
      }));
    }
    for (const stack of config.stacks ?? []) {
      const path = `stacks[${stack.stack_index}]`;
      if (!stack.ranges_inherited) addRanges(stack, path);
      const anchorSpace = stack.mode === 'proportional' ? 'composition' : 'scale';
      const stackScope = createScope({
        type: 'stack', config: stack, destinations: [STACK_PAINT],
        validationPath: path, runtimePath: path, parent: root, anchorSpace,
      });
      scopes.push(stackScope);
      for (const component of stack.components) {
        const componentPath = `${path}.components[${component.index}]`;
        scopes.push(createScope({
          type: 'component', config: component, destinations: [COMPONENT_PAINT],
          validationPath: componentPath, runtimePath: componentPath, parent: stackScope,
          anchorSpace,
        }));
      }
    }
  }
  const usesPreset = scopes.some(scope => scope.destinations.some(({ paint, parent }) =>
    paint !== parent?.paint && typeof paint?.preset === 'string' && paint.preset.trim() !== ''));
  return { scopes, usesPreset };
}

function defaultFallback(diagnostic) {
  return diagnostic.fallback === 'inherited' ? { ...diagnostic, fallback: 'default' } : diagnostic;
}

function qualifyDiagnostics(record, entry, scope, parent) {
  // The parent already reports its own failures. A child override must not
  // re-label the same failure with a different fallback.
  return record.ownDiagnostics.map(diagnostic => {
    let fallback = diagnostic.fallback;
    if (fallback === 'inherited') {
      if (!parent && entry.destination === BAR_PAINT) fallback = 'bar';
      else if (!parent?.paint || (!parent.presetApplied
        && Object.values(parent.provenance).every(source => source === 'Default'))) fallback = 'default';
    }
    return { ...diagnostic, fallback, path: `${entry.runtimePath}.${diagnostic.path}`, entity: scope.entity };
  });
}

export function applyPreparedPaint(appearance, records) {
  if (!appearance) return null;
  const bar = records.get('bar');
  const baseline = appearance.baseline;
  const above = baseline.above.paint === undefined ? undefined : records.get('baseline-above').paint;
  const below = baseline.below.paint === undefined ? undefined : records.get('baseline-below').paint;
  return {
    ...appearance,
    bar: bar.paint === appearance.bar.paint ? appearance.bar : { ...appearance.bar, paint: bar.paint },
    baseline: above === baseline.above.paint && below === baseline.below.paint
      ? baseline
      : {
        ...baseline,
        above: { ...baseline.above, paint: above },
        below: { ...baseline.below, paint: below },
      },
    target_above: { ...appearance.target_above, paint: records.get('target-above').paint },
    target_below: { ...appearance.target_below, paint: records.get('target-below').paint },
  };
}

/** Resolve the retained inventory once for a registry snapshot. */
export function preparePaintState(inventory, registry) {
  let root = null;
  const scopes = new WeakMap();
  const diagnostics = [];
  for (const scope of inventory?.scopes ?? []) {
    const records = new Map();
    for (const entry of scope.destinations) {
      const parent = entry.parent;
      const parentRecord = parent && scopes.get(parent.config).records.get(parent.destination.id);
      const record = resolvePaintScope({
        normalized: entry.paint, parent: parentRecord, registry, anchorSpace: scope.anchorSpace,
      });
      if (entry.destination.repeated) {
        record.authored = entry.paint !== parent?.paint;
        record.path = `${entry.runtimePath}.paint`;
      }
      records.set(entry.destination.id, record);
      diagnostics.push(...qualifyDiagnostics(record, entry, scope, parentRecord));
    }
    const prepared = { records, appearance: applyPreparedPaint(scope.appearance, records) };
    scopes.set(scope.config, prepared);
    root ??= prepared;
  }
  return { root, scopes, diagnostics };
}

/** The editor normalizes its current draft, then uses the same record builder. */
export function resolveConfiguredDestination(config, parent, destination, registry, anchorSpace = 'scale') {
  const inherited = parent ? destination.normalize(parent) : null;
  const normalized = destination.normalize(config, parent, inherited);
  const inheritedPaint = normalizedPaint(inherited);
  const parentRecord = inherited
    ? resolvePaintScope({ normalized: inheritedPaint, registry, anchorSpace }) : null;
  const record = resolvePaintScope({
    normalized: normalizedPaint(normalized), parent: parentRecord, registry, anchorSpace,
  });
  if (!inheritedPaint) record.diagnostics = record.diagnostics.map(defaultFallback);
  return record;
}

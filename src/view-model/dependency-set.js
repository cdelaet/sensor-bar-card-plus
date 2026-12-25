// Configuration-time dependency compilation (DESIGN-v1.12 §12.5, M3).
//
// Compile per configuration generation, then select affected declarations
// from the compiled tables without walking configuration on each delivery.
//
// The set captures every source the card currently resolves from `hass`, plus
// the stack sources the quantity stage will consume: component values,
// capacity overrides, dynamic Scale bounds, generic marker sources and the
// unit metadata those sources report. Unit metadata is captured explicitly so
// a metadata-only change invalidates the card without a configuration edit
// (D26, Q27).

import { historicalMarkerSource } from '../history/marker-consumers.js';
import { getTargetSourceEntities } from '../config/directional-targets.js';
import { looksLikeEntityId } from '../config/values.js';
const UNIT_METADATA_ATTRIBUTE = 'unit_of_measurement';

/**
 * Config-derived Recorder dependencies: only rows whose Peak/Floor marker is
 * shown can produce a consumer, and only `window_entity` selects a window at
 * runtime. A helper-value change is the sole reason to rebuild the consumer map.
 */
export function compileHistoryDependencies(rows = []) {
  const watched = (Array.isArray(rows) ? rows : [])
    .filter((row) => row?.peak_marker?.show || row?.floor_marker?.show);
  const helperIds = [...new Set(watched
    .flatMap(row => [row.peak_marker, row.floor_marker].map(marker => marker?.show && marker.window_entity))
    .filter(Boolean))];
  return { rows: watched, helperIds };
}

function addKeyed(map, entityId, barKey) {
  if (typeof entityId !== 'string' || !looksLikeEntityId(entityId)) return;
  const id = entityId.trim();
  const keys = map.get(id);
  if (keys) keys.add(barKey);
  else map.set(id, new Set([barKey]));
}

function addAttribute(map, entityId, attribute, barKey) {
  if (typeof entityId !== 'string' || !looksLikeEntityId(entityId)) return;
  if (typeof attribute !== 'string' || !attribute.trim()) return;
  const id = entityId.trim();
  let attributes = map.get(id);
  if (!attributes) {
    attributes = new Map();
    map.set(id, attributes);
  }
  const keys = attributes.get(attribute);
  if (keys) keys.add(barKey);
  else attributes.set(attribute, new Set([barKey]));
}

function addEntitySource(compiled, source, barKey, { unitMetadata = false } = {}) {
  if (!source || !source.entity) return;
  // Stack sources carry an explicit `kind`; generic marker sources use the
  // released resolvable shape and are entity-backed when `entity` is present.
  if (source.kind !== undefined && source.kind !== 'entity') return;
  addKeyed(compiled.stateIds, source.entity, barKey);
  if (source.attribute) addAttribute(compiled.attributeIds, source.entity, source.attribute, barKey);
  if (unitMetadata) {
    addAttribute(compiled.attributeIds, source.entity, UNIT_METADATA_ATTRIBUTE, barKey);
    addKeyed(compiled.unitIds, source.entity, barKey);
  }
}

function compileEntityBar(compiled, bar) {
  const config = bar.config ?? {};
  addKeyed(compiled.stateIds, config.entity, bar.key);
  if (config.attribute) addAttribute(compiled.attributeIds, config.entity, config.attribute, bar.key);
  addKeyed(compiled.stateIds, config.scale?.min?.entity, bar.key);
  addKeyed(compiled.stateIds, config.scale?.max?.entity, bar.key);
  if (config.scale?.min?.entity || config.scale?.max?.entity) compiled.usesDynamicScale = true;
  addKeyed(compiled.stateIds, config.baseline?.at?.entity, bar.key);
  for (const entityId of getTargetSourceEntities(config)) addKeyed(compiled.stateIds, entityId, bar.key);
  addKeyed(compiled.stateIds, config.peak_marker?.window_entity, bar.key);
  addKeyed(compiled.stateIds, config.floor_marker?.window_entity, bar.key);
  for (const marker of config.generic_markers ?? []) {
    if (!marker.accepted) continue;
    addEntitySource(compiled, marker.source, bar.key);
    addEntitySource(compiled, marker.label, bar.key);
  }
}

function compileStackBar(compiled, bar) {
  const config = bar.config ?? {};
  addKeyed(compiled.stateIds, config.scale?.min?.entity, bar.key);
  addKeyed(compiled.stateIds, config.scale?.max?.entity, bar.key);
  if (config.scale?.min?.entity || config.scale?.max?.entity) compiled.usesDynamicScale = true;
  for (const component of config.components ?? []) {
    addEntitySource(compiled, component.source, bar.key, { unitMetadata: true });
  }
  for (const side of ['positive', 'negative']) {
    addEntitySource(compiled, config.capacity?.[side]?.source, bar.key, { unitMetadata: true });
  }
  // Target and generic markers are applicable to actual stacks only. A
  // proportional stack resolves and renders no marker source, so it also
  // compiles no marker dependency.
  if (config.mode === 'actual') {
    for (const key of ['peak', 'floor']) {
      const marker = config[`${key}_marker`];
      if (!marker?.show) continue;
      addEntitySource(compiled, historicalMarkerSource(config, key), bar.key, { unitMetadata: true });
      addKeyed(compiled.stateIds, marker.window_entity, bar.key);
    }
    // Both effective thresholds can affect ordering diagnostics even if a
    // directional glyph is disabled.
    for (const target of Object.values(config.target_directions ?? {})) {
      addEntitySource(compiled, target.source, bar.key);
    }
    for (const marker of config.generic_markers ?? []) {
      if (!marker.accepted) continue;
      addEntitySource(compiled, marker.source, bar.key, { unitMetadata: true });
      addEntitySource(compiled, marker.label, bar.key);
    }
  }
}

/**
 * Compile the watch set for one configuration generation.
 * `stateIds` and `attributeIds` are the comparison tables; `unitIds` records
 * the sources whose unit metadata the stack stage will compare (D26).
 */
export function compileBarDependencies(bars = []) {
  const compiled = {
    stateIds: new Map(),
    attributeIds: new Map(),
    unitIds: new Map(),
    usesDynamicScale: false,
  };
  for (const bar of bars) {
    if (bar?.kind === 'entity') compileEntityBar(compiled, bar);
    else if (bar?.kind === 'stack') compileStackBar(compiled, bar);
    addEntitySource(compiled, bar?.config?.formatting?.unit, bar.key);
    for (const range of bar?.config?.range_definitions ?? []) {
      if (!range.start || !range.end) continue;
      addEntitySource(compiled, range.start, bar.key, { unitMetadata: true });
      addEntitySource(compiled, range.end, bar.key, { unitMetadata: true });
    }
  }
  return compiled;
}

function stateFor(states, entityId) {
  if (!states || typeof entityId !== 'string') return undefined;
  return Object.prototype.hasOwnProperty.call(states, entityId) ? states[entityId] : undefined;
}

export const ALL_BARS = Symbol('all bars');

/**
 * A missing snapshot or locale change requires a global update. Otherwise
 * return only affected declaration keys, or null without allocating a Set.
 * HA replaces state objects on changes. Compare watched attributes explicitly
 * as well, including the Stack unit metadata required by Q27.
 */
export function dirtyBarKeys(compiled, oldHass, newHass) {
  if (!compiled || !oldHass || !newHass
    || oldHass.locale?.number_format !== newHass.locale?.number_format
    || oldHass.locale?.language !== newHass.locale?.language) return ALL_BARS;

  const oldStates = oldHass.states;
  const newStates = newHass.states;
  let keys = null;
  for (const [entityId, barKeys] of compiled.stateIds) {
    if (stateFor(oldStates, entityId) !== stateFor(newStates, entityId)) {
      keys ??= new Set();
      for (const key of barKeys) keys.add(key);
    }
  }
  for (const [entityId, attributes] of compiled.attributeIds) {
    const before = stateFor(oldStates, entityId);
    const after = stateFor(newStates, entityId);
    for (const [attribute, barKeys] of attributes) {
      if ((before?.attributes?.[attribute] ?? null) !== (after?.attributes?.[attribute] ?? null)) {
        keys ??= new Set();
        for (const key of barKeys) keys.add(key);
      }
    }
  }
  return keys;
}

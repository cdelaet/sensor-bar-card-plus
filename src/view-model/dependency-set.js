// Configuration-time dependency compilation (DESIGN-v1.12 §12.5, M3).
//
// `_shouldUpdate` must not walk the configuration on every Home Assistant
// snapshot. The Card compiles the complete watch set once per configuration
// generation and compares that compiled set against each snapshot.
//
// The set captures every source the card currently resolves from `hass`, plus
// the stack sources the quantity stage will consume: component values,
// capacity overrides, dynamic Scale bounds, generic marker sources and the
// unit metadata those sources report. Unit metadata is captured explicitly so
// a metadata-only change invalidates the card without a configuration edit
// (D26, Q27).

import { getTargetSourceEntities } from '../config/directional-targets.js';
import { normalizeDirectionalTargets, normalizeTargetMarkerConfig } from '../config/normalize.js';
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
    .flatMap((row) => [row.peak_marker?.window_entity, row.floor_marker?.window_entity])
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
    addEntitySource(compiled, {
      kind: marker.label?.entity ? 'entity' : null,
      entity: marker.label?.entity,
      attribute: marker.label?.attribute,
    }, bar.key);
  }
}

function addResolvableSource(compiled, source, barKey) {
  if (!source) return;
  const entity = source.entity;
  if (typeof entity === 'string') {
    addKeyed(compiled.stateIds, entity, barKey);
  } else if (entity && typeof entity === 'object' && !Array.isArray(entity)) {
    addKeyed(compiled.stateIds, entity.id, barKey);
    addAttribute(compiled.attributeIds, entity.id, entity.attribute, barKey);
  }
}

function addStackTargetSources(compiled, config, cardConfig, barKey) {
  // Use the same normalized sources the renderer consumes: shared and
  // directional Target sources, including Card inheritance.
  const marker = normalizeTargetMarkerConfig(config, cardConfig);
  addResolvableSource(compiled, marker.source, barKey);
  const directions = normalizeDirectionalTargets(config, cardConfig);
  for (const side of ['above', 'below']) {
    addResolvableSource(compiled, directions?.[side]?.source, barKey);
  }
}

function compileStackBar(compiled, bar, cardConfig) {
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
    addStackTargetSources(compiled, config, cardConfig, bar.key);
    for (const marker of config.generic_markers ?? []) {
      // Watch every valid stack marker: inherited marker `accepted` flags are
      // computed for the card scope, and stack marker slots are resolved with
      // the stack renderer. An extra watched source is harmless.
      if (!marker.valid) continue;
      addEntitySource(compiled, marker.source, bar.key, { unitMetadata: true });
      addEntitySource(compiled, {
        kind: marker.label?.entity ? 'entity' : null,
        entity: marker.label?.entity,
        attribute: marker.label?.attribute,
      }, bar.key);
    }
  }
}

/**
 * Compile the watch set for one configuration generation.
 * `stateIds` and `attributeIds` are the comparison tables; `unitIds` records
 * the sources whose unit metadata the stack stage will compare (D26).
 */
export function compileBarDependencies(bars = [], cardConfig = null) {
  const compiled = {
    stateIds: new Map(),
    attributeIds: new Map(),
    unitIds: new Map(),
    usesDynamicScale: false,
  };
  for (const bar of bars) {
    if (bar?.kind === 'entity') compileEntityBar(compiled, bar);
    else if (bar?.kind === 'stack') compileStackBar(compiled, bar, cardConfig);
  }
  return compiled;
}

function stateFor(states, entityId) {
  if (!states || typeof entityId !== 'string') return undefined;
  return Object.prototype.hasOwnProperty.call(states, entityId) ? states[entityId] : undefined;
}

/**
 * Return the bar keys whose watched state/attribute changed.
 *
 * An empty set means no compiled dependency changed; callers still handle
 * global invalidation (locale, Paint registry, theme) separately.
 */
export function dirtyBarKeys(compiled, oldHass, newHass) {
  const keys = new Set();
  if (!compiled) return keys;
  const oldStates = oldHass?.states;
  const newStates = newHass?.states;
  for (const [entityId, barKeys] of compiled.stateIds) {
    if (stateFor(oldStates, entityId) !== stateFor(newStates, entityId)) {
      for (const key of barKeys) keys.add(key);
    }
  }
  for (const [entityId, attributes] of compiled.attributeIds) {
    const before = stateFor(oldStates, entityId);
    const after = stateFor(newStates, entityId);
    for (const attribute of attributes.keys()) {
      if ((before?.attributes?.[attribute] ?? null) !== (after?.attributes?.[attribute] ?? null)) {
        for (const key of attributes.get(attribute)) keys.add(key);
      }
    }
  }
  return keys;
}

/**
 * True when a snapshot could change this card's resolved output.
 *
 * State objects are compared by reference first: Home Assistant replaces the
 * object on add/remove, availability and any attribute change, including the
 * unit metadata that Q27 relies on. Known attribute dependencies are also
 * compared by value so the dependency stays explicit and can narrow
 * invalidation later without walking configuration.
 */
export function dependenciesChanged(compiled, oldHass, newHass) {
  if (!compiled) return true;
  const oldStates = oldHass?.states;
  const newStates = newHass?.states;
  for (const entityId of compiled.stateIds.keys()) {
    if (stateFor(oldStates, entityId) !== stateFor(newStates, entityId)) return true;
  }
  for (const [entityId, attributes] of compiled.attributeIds) {
    const before = stateFor(oldStates, entityId);
    const after = stateFor(newStates, entityId);
    for (const attribute of attributes.keys()) {
      if ((before?.attributes?.[attribute] ?? null) !== (after?.attributes?.[attribute] ?? null)) return true;
    }
  }
  return false;
}

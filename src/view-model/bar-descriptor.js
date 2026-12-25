// Internal bar descriptors.
//
// The Card renders one ordered list of bars. A bar is either an entity row or
// an independent stack; the descriptor is the boundary that keeps the public
// `entities:` collection unoverloaded. Nothing here introduces rendering: the
// stack renderer arrives with the stack quantity and geometry stages.
//
// Ordering is the approved display order (DESIGN-v1.12 §3.4): explicit `order`
// first, otherwise 100-step implicit values; ties keep entity-before-stack
// collection rank and then declaration index. Keys never encode visual
// position.

import { STACK_MODES } from '../config/stack.js';
import { getMarkerLaneOccupancy } from './marker-view-model.js';

export function hasLegendContent({ kind, config }) {
  if (config.range_definitions?.length || kind === 'stack' && config.components.length) return true;
  if (kind === 'stack' && config.mode === 'proportional') return false;
  const lanes = getMarkerLaneOccupancy(config);
  return lanes.above || lanes.below;
}

export const LIVE_BAR_ROW_SELECTOR = '.row[data-bar]';

export const BAR_COLLECTION_RANK = Object.freeze({ entity: 0, stack: 1 });

export function entityBarKey(index) {
  return `entity:${index}`;
}

export function stackBarKey(index) {
  return `stack:${index}`;
}

/** Implicit order for one authored bar at its collection index. */
export function implicitBarOrder(kind, declarationIndex, entityCount = 0) {
  return kind === 'stack'
    ? 100 * (entityCount + declarationIndex + 1)
    : 100 * (declarationIndex + 1);
}

/**
 * The authoritative runtime bar order. Editor transactions use this same
 * comparator before emitting a structural change.
 */
export function compareBarOrder(first, second) {
  return first.effectiveOrder - second.effectiveOrder
    || BAR_COLLECTION_RANK[first.kind] - BAR_COLLECTION_RANK[second.kind]
    || first.declarationIndex - second.declarationIndex;
}

function entityDescriptors(normalizedConfig, rawConfig) {
  const rows = Array.isArray(normalizedConfig?.entities) ? normalizedConfig.entities : [];
  const rawRows = Array.isArray(rawConfig?.entities) ? rawConfig.entities : null;
  return rows.map((row, index) => ({
    kind: 'entity',
    key: entityBarKey(index),
    declarationIndex: index,
    effectiveOrder: Number.isFinite(row.order) ? row.order : implicitBarOrder('entity', index),
    config: row,
    raw: rawRows?.[index] ?? row,
    requiresState: true,
    renderable: true,
  }));
}

function stackDescriptors(normalizedConfig, rawConfig) {
  const stacks = Array.isArray(normalizedConfig?.stacks) ? normalizedConfig.stacks : [];
  const rawStacks = Array.isArray(rawConfig?.stacks) ? rawConfig.stacks : null;
  const entityCount = Array.isArray(normalizedConfig?.entities) ? normalizedConfig.entities.length : 0;
  return stacks.map((stack, position) => {
    const declarationIndex = Number.isInteger(stack.stack_index) ? stack.stack_index : position;
    return {
      kind: 'stack',
      key: stackBarKey(declarationIndex),
      declarationIndex,
      effectiveOrder: Number.isFinite(stack.order)
        ? stack.order
        // Implicit order follows the original declaration index so a rejected
        // entry leaves the gap the authored list implies.
        : implicitBarOrder('stack', declarationIndex, entityCount),
      config: stack,
      raw: rawStacks?.[declarationIndex] ?? stack,
      requiresState: false,
      // Both explicit composition modes are renderable. A missing or invalid
      // mode has no quantity model and remains non-renderable.
      renderable: STACK_MODES.includes(stack.mode),
    };
  });
}

/**
 * Build runtime descriptors from the normalized card and the raw authored card.
 * The raw entry is retained only for action resolution; authoring forms are not
 * rewritten.
 */
export function buildBarDescriptors(normalizedConfig, rawConfig) {
  const bars = [
    ...entityDescriptors(normalizedConfig, rawConfig),
    ...stackDescriptors(normalizedConfig, rawConfig),
  ];
  // Array.prototype.sort is stable; the explicit tie-break makes the contract
  // independent of engine stability.
  return bars.sort(compareBarOrder);
}

// Retain only the selected scalar from the existing row model. Placeholders
// have no model and still occupy a slot with their configured name or ID.
export function updateEntitySortValue(bar, by, view) {
  const reading = view?.numericValue ?? null;
  const value = by === 'name' ? String(view?.name ?? bar.config.name ?? bar.config.entity ?? '')
    : by === 'abs_value' && reading !== null ? Math.abs(reading) : reading;
  return updateBarSortValue(bar, value);
}

export function updateBarSortValue(bar, value) {
  if (bar.sortValue === value) return false;
  bar.sortValue = value;
  return true;
}

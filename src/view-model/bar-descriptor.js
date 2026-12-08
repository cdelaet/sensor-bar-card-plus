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

export const LIVE_BAR_ROW_SELECTOR = '.row[data-bar]';

const COLLECTION_RANK = Object.freeze({ entity: 0, stack: 1 });

export function entityBarKey(index) {
  return `entity:${index}`;
}

export function stackBarKey(index) {
  return `stack:${index}`;
}

function entityDescriptors(normalizedConfig, rawConfig) {
  const rows = Array.isArray(normalizedConfig?.entities) ? normalizedConfig.entities : [];
  const rawRows = Array.isArray(rawConfig?.entities) ? rawConfig.entities : null;
  return rows.map((row, index) => ({
    kind: 'entity',
    key: entityBarKey(index),
    declarationIndex: index,
    effectiveOrder: Number.isFinite(row.order) ? row.order : 100 * (index + 1),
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
        : 100 * (entityCount + declarationIndex + 1),
      config: stack,
      raw: rawStacks?.[declarationIndex] ?? stack,
      requiresState: false,
      // Actual composition rendering arrives in S3; proportional composition
      // remains non-renderable until S4 so an empty track is never mistaken for
      // a proportional result.
      renderable: stack.mode === 'actual',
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
  return bars.sort((a, b) => a.effectiveOrder - b.effectiveOrder
    || COLLECTION_RANK[a.kind] - COLLECTION_RANK[b.kind]
    || a.declarationIndex - b.declarationIndex);
}

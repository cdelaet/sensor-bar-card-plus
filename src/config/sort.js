import { STACK_MODES } from './stack.js';

// Resolve aliases before counting claims so a collision frees the slot for
// every claimant. Only rendered bars count, but lookups use authored indices.
export function resolvePositions(items, stacks = false) {
  const counts = new Map();
  const slots = [];
  items.forEach(({ position, stack_index }, index) => {
    const slot = position === 'first' ? 1 : position === 'last' ? items.length : position;
    const valid = slot != null && slot <= items.length;
    slots[stacks ? stack_index : index] = valid ? slot : null;
    if (valid) counts.set(slot, (counts.get(slot) ?? 0) + 1);
  });
  return slots.map(slot => counts.get(slot) === 1 ? slot : null);
}

function isMapping(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeCardSort(sort, card) {
  if (!isMapping(sort)) return { invalid: [{ path: 'card.sort' }] };
  const result = {};
  const invalid = [];
  for (const scope of ['entities', 'stacks']) {
    const definition = sort[scope];
    if (definition === undefined) continue;
    const path = 'card.sort.' + scope;
    if (!isMapping(definition)) {
      invalid.push({ path });
      continue;
    }
    const stacks = scope === 'stacks';
    const { by, direction = by === 'name' ? 'asc' : 'desc' } = definition;
    const invalidBy = !['name', 'value', 'abs_value'].includes(by)
      && !(stacks && ['magnitude', 'utilization'].includes(by));
    const invalidDirection = !['asc', 'desc'].includes(direction);
    if (invalidBy || invalidDirection) {
      invalid.push({ path, invalidBy, invalidDirection });
      continue;
    }
    const items = stacks ? card.stacks.filter(stack => STACK_MODES.includes(stack.mode)) : card.entities;
    result[scope] = { by, direction, count: items.length, positions: resolvePositions(items, stacks) };
  }
  if (invalid.length) result.invalid = invalid;
  return result;
}

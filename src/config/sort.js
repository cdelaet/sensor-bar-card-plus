import { STACK_MODES } from './stack.js';

// Resolve aliases before counting claims so a collision frees the slot for
// every claimant. Filtered collections retain their original declaration indices.
export function resolvePositions(items, indexKey) {
  const counts = new Map();
  const slots = [];
  items.forEach((item, index) => {
    const { position } = item;
    const slot = position === 'first' ? 1 : position === 'last' ? items.length : position;
    const valid = slot != null && slot <= items.length;
    slots[indexKey ? item[indexKey] : index] = valid ? slot : null;
    if (valid) counts.set(slot, (counts.get(slot) ?? 0) + 1);
  });
  return slots.map(slot => counts.get(slot) === 1 ? slot : null);
}

function isMapping(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeSortDefinition(definition, stacks = false) {
  if (definition === undefined) return null;
  if (!isMapping(definition)) return { invalid: {} };
  const { by, direction = by === 'name' ? 'asc' : 'desc' } = definition;
  const invalidBy = !['name', 'value', 'abs_value'].includes(by)
    && !(stacks && ['magnitude', 'utilization'].includes(by));
  const invalidDirection = !['asc', 'desc'].includes(direction);
  return invalidBy || invalidDirection ? { invalid: { invalidBy, invalidDirection } } : { by, direction };
}

export function normalizeCardSort(sort, card) {
  if (!isMapping(sort)) return { invalid: [{ path: 'card.sort' }] };
  const result = {};
  const invalid = [];
  for (const scope of ['entities', 'stacks']) {
    const stacks = scope === 'stacks';
    const definition = normalizeSortDefinition(sort[scope], stacks);
    if (!definition) continue;
    if (definition.invalid) {
      invalid.push({ path: 'card.sort.' + scope, ...definition.invalid });
      continue;
    }
    const items = stacks ? card.stacks.filter(stack => STACK_MODES.includes(stack.mode)) : card.entities;
    result[scope] = { ...definition, count: items.length, positions: resolvePositions(items, stacks ? 'stack_index' : null) };
  }
  if (invalid.length) result.invalid = invalid;
  return result;
}

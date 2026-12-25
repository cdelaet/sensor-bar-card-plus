// Positions have already passed the shared position parser. Resolve aliases
// before counting claims so a collision frees the slot for every claimant.
export function resolvePositions(items) {
  const counts = new Map();
  const slots = items.map(({ position }) => {
    const slot = position === 'first' ? 1 : position === 'last' ? items.length : position;
    if (slot == null || slot > items.length) return null;
    counts.set(slot, (counts.get(slot) ?? 0) + 1);
    return slot;
  });
  return slots.map(slot => counts.get(slot) === 1 ? slot : null);
}

function isMapping(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function normalizeCardSort(sort, entities) {
  if (!isMapping(sort)) return { invalid: 'card.sort' };
  const definition = sort.entities;
  if (definition === undefined) return {};
  if (!isMapping(definition)) return { invalid: 'card.sort.entities' };
  const { by, direction = by === 'name' ? 'asc' : 'desc' } = definition;
  const invalidBy = !['name', 'value', 'abs_value'].includes(by);
  const invalidDirection = !['asc', 'desc'].includes(direction);
  if (invalidBy || invalidDirection) return { invalidBy, invalidDirection };
  return { entities: { by, direction, positions: resolvePositions(entities) } };
}

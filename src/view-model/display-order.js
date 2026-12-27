import { resolvePositions } from '../config/sort.js';

// Only the current HA language needs a collator. A missing Intl implementation
// or invalid locale must not make ordering depend on the browser's locale.
let language;
let compareNames;
function nameComparator(locale) {
  if (compareNames && language === locale) return compareNames;
  language = locale;
  try {
    const supported = locale && Intl.Collator.supportedLocalesOf(locale).length;
    compareNames = new Intl.Collator(supported ? locale : 'en', { numeric: true, sensitivity: 'accent' }).compare;
  } catch {
    compareNames = (a, b) => {
      const left = a.toLowerCase();
      const right = b.toLowerCase();
      return left < right ? -1 : left > right ? 1 : 0;
    };
  }
  return compareNames;
}

// Always start from the manual skeleton. Stable sort then resolves ties,
// including pairs of unknown readings, independently of the last live order.
function sortSlots(manual, kind, definition, locale) {
  // The other collection passes through unchanged, so either pass can be skipped.
  if (!definition) return manual;
  const { by, direction, positions } = definition;
  const slots = [];
  const free = [];
  for (const item of manual) {
    if (kind && item.kind !== kind) continue;
    const slot = positions[kind ? item.declarationIndex : item.index];
    if (slot != null) slots[slot - 1] = item;
    else free.push(item);
  }
  const names = by === 'name' && nameComparator(locale);
  const sign = direction === 'asc' ? 1 : -1;
  const value = kind ? item => item.sortValue : item => item.sortKeys[by];
  free.sort((left, right) => {
    const a = value(left), b = value(right);
    if (names) return sign * names(a, b);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.isFinite(b) - Number.isFinite(a);
    return sign * (a - b);
  });
  let slot = 0;
  let index = 0;
  return manual.map(item => {
    if (kind && item.kind !== kind) return item;
    // A named status cue can occur between intervals without taking a slot.
    // Numeric sorts already place these unknowns after all reserved intervals.
    if (!kind && names && free[index]?.contributes === false) return free[index++];
    return slots[slot++] ?? free[index++];
  });
}

export function sortBarSlots(manual, kind, definition, locale) {
  return sortSlots(manual, kind, definition, locale);
}

// Only consumption with a real interval claims a position. Hidden intervals
// still occupy space. Proportional status cues have keys but never claim slots.
export function sortComponentSlots(manual, definition, diagnostics, path) {
  if (!definition) return manual;
  const members = manual.filter(component => component.contributes);
  const positions = resolvePositions(members, 'index');
  for (const { index, position, side } of members) {
    if (position == null || positions[index] != null) continue;
    const outside = position > members.length;
    diagnostics.push({
      code: outside ? 'position.out_of_range' : 'position.duplicate',
      path: `${path}.components[${index}].position`,
      message: outside
        ? `Choose a Component position from 1 to ${members.length} on the ${side} side. This Component is unpinned.`
        : `Multiple Components claim this position on the ${side} side. All Components sharing it are unpinned.`,
    });
  }
  return sortSlots(manual, null, { ...definition, positions }, definition.locale);
}

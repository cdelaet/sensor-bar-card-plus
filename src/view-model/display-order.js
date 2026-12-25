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
export function sortBarSlots(manual, kind, definition, locale) {
  // The other collection passes through unchanged, so either pass can be skipped.
  if (!definition) return manual;
  const { by, direction, positions } = definition;
  const slots = [];
  const free = [];
  for (const bar of manual) {
    if (bar.kind !== kind) continue;
    const slot = positions[bar.declarationIndex];
    if (slot != null) slots[slot - 1] = bar;
    else free.push(bar);
  }
  const names = by === 'name' && nameComparator(locale);
  const sign = direction === 'asc' ? 1 : -1;
  free.sort(({ sortValue: a }, { sortValue: b }) => {
    if (names) return sign * names(a, b);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return Number.isFinite(b) - Number.isFinite(a);
    return sign * (a - b);
  });
  let slot = 0;
  let index = 0;
  return manual.map(bar => bar.kind === kind ? slots[slot++] ?? free[index++] : bar);
}

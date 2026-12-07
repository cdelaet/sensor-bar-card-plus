// Internal bar descriptors.
//
// The Card renders one ordered list of bars. Today every bar is backed by an
// entity row, but the descriptor is the boundary that lets a later release add
// a second bar kind without overloading the public `entities:` collection.
// Nothing here introduces public configuration.

export const LIVE_BAR_ROW_SELECTOR = '.row[data-bar]';

export function entityBarKey(index) {
  return `entity:${index}`;
}

/**
 * Build runtime descriptors from the normalized card and the raw authored card.
 * The raw entry is retained only for action resolution; authoring forms are not
 * rewritten.
 */
export function buildBarDescriptors(normalizedConfig, rawConfig) {
  const rows = Array.isArray(normalizedConfig?.entities) ? normalizedConfig.entities : [];
  const rawRows = Array.isArray(rawConfig?.entities) ? rawConfig.entities : null;
  return rows.map((row, index) => ({
    kind: 'entity',
    key: entityBarKey(index),
    declarationIndex: index,
    // Reserved for the approved display-order architecture (D1); the
    // foundation does not consume it yet.
    effectiveOrder: 100 * (index + 1),
    config: row,
    raw: rawRows?.[index] ?? row,
    requiresState: true,
  }));
}

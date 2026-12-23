export const SEGMENT_LABEL_DEFAULTS = Object.freeze({ show_name: false, show_value: true, show_unit: false });

export function resolveSegmentLabels(local, parent = SEGMENT_LABEL_DEFAULTS) {
  return Object.fromEntries(Object.keys(SEGMENT_LABEL_DEFAULTS).map(key => [key,
    typeof local?.[key] === 'boolean' ? local[key] : parent[key],
  ]));
}

export function normalizeLegendMode(value) {
  return ['off', 'collapsed', 'compact', 'expanded'].includes(value) ? value : null;
}

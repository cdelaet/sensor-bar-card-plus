export const SEGMENT_LABEL_DEFAULTS = Object.freeze({ show_name: false, show_value: true, show_unit: false });

export function resolveSegmentLabels(local, parent = SEGMENT_LABEL_DEFAULTS) {
  return Object.fromEntries(Object.keys(SEGMENT_LABEL_DEFAULTS).map(key => [key,
    typeof local?.[key] === 'boolean' ? local[key] : parent[key],
  ]));
}

export const LEGEND_MODES = Object.freeze(['off', 'collapsed', 'compact', 'expanded']);

export function normalizeLegendMode(value) {
  return LEGEND_MODES.includes(value) ? value : null;
}

export function resolveLegendMode(value, bars) {
  const explicit = normalizeLegendMode(value);
  if (explicit) return explicit;
  return bars.some(({ kind, config }) => config.legend !== false
    && (config.legend === true || kind === 'stack' || config.range_definitions?.length)) ? 'compact' : 'off';
}

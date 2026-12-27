import { readNumericEntitySource, resolvePercentValue } from '../config/resolve.js';
import { DEFAULT_PAINT_FALLBACK_COLOR } from '../config/paint-defaults.js';
import { concreteColorToRgba, rgbToCss, useLightForeground } from '../utils/css-values.js';
import { createNumericPresentation } from '../utils/format.js';
import { projectScaleInterval, toScalePct } from './scale-projection.js';
import { RANGE_PAINT } from './paint-destinations.js';
import { compilePaintLayer, paintOpacityFraction, sampleCompiledPaint } from './paint-compiler.js';

function readEndpoint(hass, source, min, max, barUnit) {
  if (source.entity) {
    const reading = readNumericEntitySource(hass, source);
    const incompatible = barUnit && reading.unit && barUnit !== reading.unit;
    if (reading.parsed !== null && !incompatible) return reading;
    if (source.fixed == null && source.percent == null) return reading;
  }
  // A fallback is in the consuming Scale's units, independent of the failed source.
  return { parsed: source.fixed ?? resolvePercentValue(source.percent, min, max) };
}

function resolveRange(range, hass, { minValue: min, maxValue: max, scaleDirection }, barUnit, warn) {
  // Shape errors are diagnosed once at the authored scope.
  if (!range.start || !range.end) return { status: 'Invalid endpoint' };
  const start = readEndpoint(hass, range.start, min, max, barUnit);
  const end = readEndpoint(hass, range.end, min, max, barUnit);
  if (!Number.isFinite(start.parsed) || !Number.isFinite(end.parsed)) {
    warn('unavailable', `Check the ${Number.isFinite(start.parsed) ? 'end' : 'start'} reading or set a fallback.`);
    return { status: 'Unavailable' };
  }
  const units = new Set([barUnit, start.unit, end.unit].filter(Boolean));
  if (units.size > 1) {
    warn('unit_incompatible', `Incompatible units (${[...units].join(', ')}).`);
    return { status: 'Incompatible units' };
  }
  if (start.parsed >= end.parsed) {
    warn('invalid_order', 'Start must be less than end.');
    return { status: 'Invalid order' };
  }

  // Keep the semantic pair even when the visible intersection is empty.
  const resolved = { start: start.parsed, end: end.parsed, unit: barUnit || start.unit || end.unit };
  const low = Math.max(min, resolved.start);
  const high = Math.min(max, resolved.end);
  if (high <= low) return resolved;
  const from = toScalePct(low, min, max);
  const to = toScalePct(high, min, max);
  const interval = projectScaleInterval(from, to, scaleDirection);
  if (!interval || interval.end <= interval.start || !Number.isFinite(max - min)) {
    warn('invalid_projection', 'Check the Scale limits and the distance between the endpoints.');
    return { status: 'Invalid Scale' };
  }
  return { ...resolved, interval, samplePercent: (from + to) / 2 };
}

/** Resolve independently of the primary reading, reveal and Stack composition. */
export function buildRangeLayers({ config, hass, scale, unit, paintState, resolveColor, path, showLegend, legendStates }) {
  if (!config.range_definitions?.length) return null;
  const barUnit = typeof unit === 'string' ? unit.trim() : '';
  const fills = [];
  const outlines = [];
  const diagnostics = [];
  const legendEntries = showLegend ? [] : null;
  const format = (value, unit) => createNumericPresentation(value, unit, config.formatting?.decimal, hass?.locale);
  for (const range of config.range_definitions) {
    const id = `range:${range.index}`;
    const name = range.name || `Range ${range.index + 1}`;
    const resolved = resolveRange(range, hass, scale, barUnit, (code, message) => diagnostics.push({
      code: `ranges.${code}`, path: `${path}.ranges[${range.index}]`, entity: config.entity,
      message: `${name} is hidden. ${message}`,
    }));
    const { interval, status } = resolved;
    if (!interval && !showLegend) continue;

    const { paint } = paintState.scopes.get(range).records.get(RANGE_PAINT.id);
    const options = { ...scale, samplePercent: resolved.samplePercent ?? 50, resolveColor };
    const sampled = sampleCompiledPaint(paint, options);
    const { gradient, paintStyle } = compilePaintLayer(paint, { ...options, color: sampled });
    const rgb = concreteColorToRgba(sampled ?? DEFAULT_PAINT_FALLBACK_COLOR, resolveColor);
    const color = rgb ? rgbToCss({ ...rgb, alpha: 1 }) : DEFAULT_PAINT_FALLBACK_COLOR;
    const start = !status && format(resolved.start, resolved.unit);
    const end = !status && format(resolved.end, resolved.unit);
    const width = interval ? interval.end - interval.start : 100;
    // The track and swatch crop the same full-Scale Paint. Without a visible
    // intersection, show the full Paint as the entry's representative sample.
    const offset = -100 * (interval?.start ?? 0) / width;
    const fullWidth = 10000 / width;
    if (showLegend) {
      legendEntries.push({ id, kind: 'range', name, value: status || `${start.number}–${end.text}`, outline: color,
        paintStyle: `${paintStyle}position:absolute;right:auto;left:${offset}%;width:${fullWidth}%;` });
      if (legendStates?.get(id) === 'hidden') continue;
    }
    if (!interval) continue;
    const keyline = useLightForeground(rgb) ? '#fff' : '#000';
    const layer = { id, zIndex: 0, revealStyle: `left:${interval.start}%;width:${width}%;` };
    fills.push({ ...layer, paintStyle: `--range-paint:${gradient};opacity:${paintOpacityFraction(paint.opacity)};`
      + `--range-offset:${offset}%;--range-width:${fullWidth}%;` });
    outlines.push({ ...layer, label: `${name}, ${start.text} – ${end.text}`,
      paintStyle: `--range-color:${color};--range-keyline:${keyline};` });
  }
  return { fills, outlines, diagnostics, legendEntries };
}

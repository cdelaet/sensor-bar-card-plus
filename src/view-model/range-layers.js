import { readNumericEntitySource, resolvePercentValue } from '../config/resolve.js';
import { DEFAULT_PAINT_FALLBACK_COLOR } from '../config/paint-defaults.js';
import { concreteColorToRgba, rgbToCss, useLightForeground } from '../utils/css-values.js';
import { createNumericPresentation } from '../utils/format.js';
import { projectScaleInterval, toScalePct } from './scale-projection.js';
import { RANGE_PAINT } from './paint-destinations.js';
import { compilePaintLayer, paintOpacityFraction, sampleCompiledPaint } from './paint-compiler.js';

function readEndpoint(hass, source, min, max) {
  if (source.entity) return readNumericEntitySource(hass, source);
  return { parsed: source.fixed ?? resolvePercentValue(source.percent, min, max) };
}

/** Resolve independently of the primary reading, reveal and Stack composition. */
export function buildRangeLayers({ config, hass, scale, unit, paintState, resolveColor, path }) {
  if (!config.range_definitions?.length) return null;
  const { minValue: min, maxValue: max, scaleDirection } = scale;
  const barUnit = typeof unit === 'string' ? unit.trim() : '';
  const fills = [];
  const outlines = [];
  const diagnostics = [];
  for (const range of config.range_definitions) {
    if (!range.start || !range.end) continue; // Already diagnosed at the authored scope.
    const start = readEndpoint(hass, range.start, min, max);
    const end = readEndpoint(hass, range.end, min, max);
    const name = range.name || `Range ${range.index + 1}`;
    const warn = (code, message) => diagnostics.push({
      code: `ranges.${code}`, path: `${path}.ranges[${range.index}]`, entity: config.entity,
      message: `${name} is hidden. ${message}`,
    });
    if (!Number.isFinite(start.parsed) || !Number.isFinite(end.parsed)) {
      warn('unavailable', `The ${Number.isFinite(start.parsed) ? 'end' : 'start'} is unavailable or nonnumeric.`);
      continue;
    }
    const units = new Set([barUnit, start.unit, end.unit].filter(Boolean));
    if (units.size > 1) {
      warn('unit_incompatible', `Incompatible units (${[...units].join(', ')}).`);
      continue;
    }
    if (start.parsed >= end.parsed) {
      warn('invalid_order', 'Start must be less than end.');
      continue;
    }
    const low = Math.max(min, start.parsed);
    const high = Math.min(max, end.parsed);
    if (high <= low) continue;
    const from = toScalePct(low, min, max);
    const to = toScalePct(high, min, max);
    const interval = projectScaleInterval(from, to, scaleDirection);
    if (!interval || interval.end <= interval.start || !Number.isFinite(max - min)) {
      warn('invalid_projection', 'The interval cannot be displayed on this Scale.');
      continue;
    }

    const { paint } = paintState.scopes.get(range).records.get(RANGE_PAINT.id);
    const options = { ...scale, samplePercent: (from + to) / 2, resolveColor };
    const sampled = sampleCompiledPaint(paint, options);
    const { gradient } = compilePaintLayer(paint, { ...options, color: sampled });
    const rgb = concreteColorToRgba(sampled ?? DEFAULT_PAINT_FALLBACK_COLOR, resolveColor);
    const color = rgb ? rgbToCss({ ...rgb, alpha: 1 }) : DEFAULT_PAINT_FALLBACK_COLOR;
    const keyline = useLightForeground(rgb) ? '#fff' : '#000';
    const width = interval.end - interval.start;
    const revealStyle = `left:${interval.start}%;width:${width}%;`;
    const layer = { id: `range:${range.index}`, zIndex: 0, revealStyle };
    // The clipped box is interval-sized. Its pseudo-element spans the full Scale.
    fills.push({ ...layer, paintStyle: `--range-paint:${gradient};opacity:${paintOpacityFraction(paint.opacity)};`
      + `--range-offset:${-100 * interval.start / width}%;--range-width:${10000 / width}%;` });
    const format = value => createNumericPresentation(value, barUnit, config.formatting?.decimal, hass?.locale).text;
    outlines.push({ ...layer, label: `${name}, ${format(start.parsed)} – ${format(end.parsed)}`,
      paintStyle: `--range-color:${color};--range-keyline:${keyline};` });
  }
  return { fills, outlines, diagnostics };
}

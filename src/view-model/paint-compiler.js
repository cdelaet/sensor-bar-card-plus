import { colorModeToFillStyle, getFiniteNumber, parsePercentLiteral } from '../config/normalize.js';
import { concreteColorToRgba, hexToRgb, parseColorToRgba, rgbToCss, safeCssColor } from '../utils/css-values.js';
export { hexToRgb, rgbToCss } from '../utils/css-values.js';
import { toScalePct } from './scale-projection.js';

function resolveCssGradientStops(stops) {
  let previousPosition = -Infinity;
  return stops.map((stop) => {
    previousPosition = Math.max(previousPosition, stop.p);
    return { ...stop, p: previousPosition };
  });
}

function projectGradientStops(stops, scaleDirection) {
  if (scaleDirection !== 'reverse') return stops.map(stop => ({ ...stop }));

  // CSS fixes decreasing stop positions by moving each stop to the previous
  // stop's position. Resolve that semantic ordering before reflecting it.
  return resolveCssGradientStops(stops)
    .map(stop => ({ ...stop, p: 100 - stop.p }))
    .reverse();
}

export function inferSegmentEndValues(segments, fallbackEnd = null) {
  const sorted = [...segments].sort((a, b) => a.from - b.from);
  return sorted.map((segment, index) => {
    let to = Number.isFinite(segment.to) ? segment.to : null;
    if (!Number.isFinite(to) && index < sorted.length - 1) {
      to = sorted[index + 1].from;
    }
    if (!Number.isFinite(to) && Number.isFinite(fallbackEnd)) {
      to = fallbackEnd;
    }
    return {
      from: segment.from,
      to,
      color: segment.color,
      label: segment.label ?? null,
    };
  });
}

export function getSeverityInterpolationStops(paint, minValue = 0, maxValue = 100, preserveCssColors = false) {
  const bands = getSegmentsForRendering(paint, minValue, maxValue);
  const sorted = bands
    .filter(s => Number.isFinite(s?.from) && Number.isFinite(s?.to) && s.from < s.to && s?.color)
    .sort((a, b) => a.from - b.from);

  if (!sorted.length) return [];

  const stops = [];
  for (let i = 0; i < sorted.length; i++) {
    const band = sorted[i];
    const rgb = hexToRgb(band.color);
    if (!rgb && !preserveCssColors) continue;
    let anchor;
    if (i === 0) {
      anchor = band.from;
    } else if (i === sorted.length - 1) {
      anchor = band.to;
    } else {
      anchor = band.from + ((band.to - band.from) / 2);
    }
    if (!stops.length || stops[stops.length - 1].p !== anchor) {
      stops.push({ p: anchor, ...(rgb ?? { color: safeCssColor(band.color, '#4a9eff') }) });
    }
  }

  return stops;
}

function getBandStops(bands) {
  const sorted = bands
    .filter(s => Number.isFinite(s?.from) && Number.isFinite(s?.to) && s.from < s.to && s?.color)
    .sort((a, b) => a.from - b.from);
  return sorted.flatMap(band => {
    const color = safeCssColor(band.color, '#4a9eff');
    return [{ color, p: band.from }, { color, p: band.to }];
  });
}

export function getBandsGradientCss(bands, _fallbackColor = '#4a9eff', scaleDirection = 'normal') {
  // Emit the same endpoints used for background sampling. CSS interpolates
  // gaps and extends the first and last stops.
  return gradientFromStops(getBandStops(bands), scaleDirection, true);
}

export function getSeverityBandGradientCss(paint, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  return getBandsGradientCss(getSegmentsForRendering(paint, minValue, maxValue), paint?.color ?? '#4a9eff', scaleDirection);
}

export function getSoftBandBlendWidthPct() {
  return 1.5;
}

export function pushGradientColorStop(stops, pos, color) {
  if (!Array.isArray(stops) || !color) return;
  const safeColor = safeCssColor(color, '#4a9eff');
  const clampedPos = Math.min(100, Math.max(0, pos));
  const last = stops[stops.length - 1];
  if (last && last.color === safeColor && Math.abs(last.p - clampedPos) < 0.0001) return;
  stops.push({ p: clampedPos, color: safeColor });
}

export function getSoftBandGradientStops(paint, minValue = 0, maxValue = 100) {
  const bands = getSegmentsForRendering(paint, minValue, maxValue);
  const sorted = bands
    .filter(s => Number.isFinite(s?.from) && Number.isFinite(s?.to) && s?.color)
    .sort((a, b) => a.from - b.from);

  if (!sorted.length) return [];

  const blendWidth = getSoftBandBlendWidthPct();
  const blendHalf = blendWidth / 2;
  const stops = [];
  pushGradientColorStop(stops, sorted[0].from, sorted[0].color);

  for (let i = 0; i < sorted.length - 1; i++) {
    const current = sorted[i];
    const next = sorted[i + 1];
    const boundary = current.to;
    const currentWidth = current.to - current.from;
    const nextWidth = next.to - next.from;
    const soften = currentWidth >= blendWidth && nextWidth >= blendWidth;

    if (soften) {
      pushGradientColorStop(stops, Math.max(current.from, boundary - blendHalf), current.color);
      pushGradientColorStop(stops, Math.min(next.to, boundary + blendHalf), next.color);
    } else {
      pushGradientColorStop(stops, boundary, current.color);
      pushGradientColorStop(stops, boundary, next.color);
    }
  }

  pushGradientColorStop(stops, sorted[sorted.length - 1].to, sorted[sorted.length - 1].color);
  return stops;
}

export function getSoftBandGradientCss(paint, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  return gradientFromStops(getSoftBandGradientStops(paint, minValue, maxValue), scaleDirection, true);
}

export function resolveSegmentBoundaryPct(boundary, minValue, maxValue) {
  if (boundary === null || boundary === undefined) return null;

  if (typeof boundary === 'object' && !Array.isArray(boundary)) {
    const fixed = getFiniteNumber(boundary.fixed);
    if (Number.isFinite(fixed)) {
      return toScalePct(fixed, minValue, maxValue);
    }
    if (Number.isFinite(boundary.percent)) {
      return boundary.percent;
    }
    return null;
  }

  const percent = parsePercentLiteral(boundary);
  if (Number.isFinite(percent)) {
    return percent;
  }

  const fixed = getFiniteNumber(boundary);
  return Number.isFinite(fixed) ? toScalePct(fixed, minValue, maxValue) : null;
}

/**
 * D22 compatibility: a Paint is usable on the proportional composition track
 * only when every Segment anchor has percentage meaning. Gradient stops are a
 * separate contract and are deliberately not inspected here.
 */
export function hasAbsolutePaintAnchors(paint) {
  if (!paint || typeof paint !== 'object') return false;
  if (paint.segment_space === 'scale') return true;
  const segments = Array.isArray(paint.segments) ? paint.segments : [];
  return segments.some((segment) => {
    if (!segment || segment.invalidBoundary) return false;
    return [segment.from, segment.to].some((boundary) => {
      if (!boundary || typeof boundary !== 'object') return false;
      if (Number.isFinite(boundary.percent)) return false;
      return Number.isFinite(boundary.fixed)
        || boundary.entity !== undefined && boundary.entity !== null
        || Object.prototype.hasOwnProperty.call(boundary, 'attribute');
    });
  });
}

export function getEffectiveFillStyle(paint) {
  return paint?.fill_style
    ?? colorModeToFillStyle(paint?.color_mode)
    ?? 'bands';
}

export function segmentsNeedBoundaryResolution(segments) {
  return Array.isArray(segments) && segments.some((segment) => (
    (segment?.from && typeof segment.from === 'object' && !Array.isArray(segment.from))
    || (segment?.to && typeof segment.to === 'object' && !Array.isArray(segment.to))
  ));
}

export function getSegmentsForRendering(paint, minValue = 0, maxValue = 100) {
  const safeMin = Number.isFinite(minValue) ? minValue : 0;
  const safeMax = Number.isFinite(maxValue) ? maxValue : 100;
  const rawSegments = (Array.isArray(paint?.segments) ? paint.segments : [])
    .filter((segment) => !segment?.invalidBoundary);
  if (paint?.segment_space === 'scale' || segmentsNeedBoundaryResolution(rawSegments)) {
    const resolvedSegments = rawSegments
      .map((segment) => ({
        from: resolveSegmentBoundaryPct(segment.from, safeMin, safeMax),
        to: resolveSegmentBoundaryPct(segment.to, safeMin, safeMax),
        color: segment.color,
        label: segment.label ?? null,
      }))
      .filter((segment) => Number.isFinite(segment.from) && segment.color);

    return inferSegmentEndValues(resolvedSegments, 100)
      .filter((segment) => Number.isFinite(segment.from) && Number.isFinite(segment.to)
        && segment.from < segment.to && segment.color);
  }

  return inferSegmentEndValues(rawSegments, 100)
    .filter((segment) => Number.isFinite(segment.from) && Number.isFinite(segment.to)
      && segment.from < segment.to && segment.color);
}

export function getColor(pct, paint, minValue = 0, maxValue = 100) {
  const fillStyle = getEffectiveFillStyle(paint);
  const fallbackColor = safeCssColor(paint.color, '#4a9eff');
  if (fillStyle === 'solid') return fallbackColor;

  if (fillStyle === 'gradient' || fillStyle === 'band_gradient' || fillStyle === 'soft_bands') {
    const stops = getGradientInterpolationStops(paint, minValue, maxValue, false);
    if (!stops.length) return fallbackColor;
    const first = stops[0], last = stops.at(-1);
    let lo = first, hi = last;
    for (let i = 0; i < stops.length - 1; i++) {
      if (pct >= stops[i].p && pct <= stops[i + 1].p) {
        lo = stops[i]; hi = stops[i + 1]; break;
      }
    }
    return interpolateRgb(lo, hi, lo.p === hi.p ? 0 : (pct - lo.p) / (hi.p - lo.p));
  }

  // Bands mode
  for (const s of getSegmentsForRendering(paint, minValue, maxValue)) {
    if (pct >= s.from && pct <= s.to) return safeCssColor(s.color, '#4a9eff');
  }
  return safeCssColor(paint.color, '#4a9eff');
}

function gradientFromStops(stops, scaleDirection, spaced = false) {
  if (!stops.length) return null;
  const cssStops = projectGradientStops(stops, scaleDirection).map(stop => {
    const color = stop.color != null ? safeCssColor(stop.color, '#4a9eff') : rgbToCss(stop);
    return `${color} ${stop.p}%`;
  });
  const separator = spaced ? ', ' : ',';
  return `linear-gradient(to right${separator}${cssStops.join(separator)})`;
}

export function buildFullScaleGradientStyle(stops, scaleDirection = 'normal') {
  const gradient = Array.isArray(stops) ? gradientFromStops(stops, scaleDirection) : null;
  return gradient ? `background:${gradient};background-repeat:no-repeat;` : null;
}

export function getGradientInterpolationStops(paint, minValue = 0, maxValue = 100,
  preserveCssColors = getEffectiveFillStyle(paint) === 'band_gradient') {
  const fillStyle = getEffectiveFillStyle(paint);
  if (fillStyle === 'band_gradient') return getSeverityInterpolationStops(paint, minValue, maxValue, preserveCssColors);

  if (fillStyle === 'soft_bands' || paint.gradient_stops?.length >= 2) {
    const stops = fillStyle === 'soft_bands'
      ? resolveCssGradientStops(getSoftBandGradientStops(paint, minValue, maxValue))
      : paint.gradient_stops.map(stop => ({ p: getFiniteNumber(stop?.pos), color: stop?.color }));
    return stops.map(({ p, color }) => {
      if (p === null) return null;
      const rgb = hexToRgb(color);
      if (rgb) return { p, ...rgb };
      return preserveCssColors && safeCssColor(color) ? { p, color } : null;
    }).filter(Boolean).sort((a, b) => a.p - b.p);
  }

  return [
    { p: 0,   r: 76,  g: 175, b: 80  },
    { p: 50,  r: 255, g: 152, b: 0   },
    { p: 100, r: 244, g: 67,  b: 54  },
  ];
}

export function buildSolidGradientStyle(color) {
  const safeColor = safeCssColor(color, '#4a9eff');
  return `linear-gradient(to right,${safeColor} 0%,${safeColor} 100%)`;
}

function hasGradient(fillStyle) {
  return ['bands', 'soft_bands', 'band_gradient', 'gradient'].includes(fillStyle);
}

function backgroundStops(paint, fillStyle, minValue, maxValue) {
  if (fillStyle === 'bands') return getBandStops(getSegmentsForRendering(paint, minValue, maxValue));
  if (fillStyle === 'soft_bands') return getSoftBandGradientStops(paint, minValue, maxValue);
  return getGradientInterpolationStops(paint, minValue, maxValue, true);
}

function backgroundGradient(stops, fillStyle, direction) {
  const spaced = fillStyle === 'bands' || fillStyle === 'soft_bands';
  return gradientFromStops(stops, direction, spaced) ?? (spaced ? null : undefined);
}

export function getBasePaintGradient(color, paint, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  const fillStyle = getEffectiveFillStyle(paint);
  if (paint.solid_fill || !hasGradient(fillStyle)) return buildSolidGradientStyle(color);
  return backgroundGradient(backgroundStops(paint, fillStyle, minValue, maxValue), fillStyle, scaleDirection);
}

/** Compile fill paint over the full Scale. samplePercent is a semantic Scale
 * percentage; direction changes CSS placement, never the sampled color.
 * Configuration inheritance, overlays and reveal geometry belong to callers.
 */
export function compilePaint(paint, {
  minValue = 0, maxValue = 100, scaleDirection = 'normal', samplePercent = 0,
  color = getColor(samplePercent, paint, minValue, maxValue),
} = {}) {
  const sampled = color ?? safeCssColor(paint.color, '#4a9eff');
  return {
    color: sampled,
    gradient: getBasePaintGradient(sampled, paint, minValue, maxValue, scaleDirection),
  };
}

export function paintOpacityFraction(opacity = 100) {
  const value = Number(opacity);
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) / 100 : 1;
}

export function fullScalePaintStyle(gradient, opacity) {
  const background = gradient
    ? `display:block;inset:0;background-image:${gradient};background-repeat:no-repeat;background-size:100% 100%;`
    : 'display:none;';
  const alpha = paintOpacityFraction(opacity);
  return alpha === 1 ? background : `${background}opacity:${alpha};`;
}

// Effective runtime Paint is stable for its configuration and registry
// snapshot. Bound the Scale variants of each weakly owned Paint.
const backgroundCache = new WeakMap();
const MAX_SCALE_VARIANTS = 8;

function compiledBackground(paint, { minValue = 0, maxValue = 100, scaleDirection = 'normal',
  segmentSpace = paint.segment_space } = {}) {
  let variants = backgroundCache.get(paint);
  if (!variants) backgroundCache.set(paint, variants = []);
  const existing = variants.find(entry => entry.minValue === minValue && entry.maxValue === maxValue
    && entry.scaleDirection === scaleDirection && entry.segmentSpace === segmentSpace);
  if (existing) return existing;

  const fillStyle = getEffectiveFillStyle(paint);
  const usesStops = hasGradient(fillStyle);
  const input = paint.segment_space === segmentSpace ? paint : { ...paint, segment_space: segmentSpace };
  const stops = usesStops ? backgroundStops(input, fillStyle, minValue, maxValue) : [];
  const entry = { minValue, maxValue, scaleDirection, segmentSpace, usesStops, stops };
  if (usesStops && !paint.solid_fill) {
    const gradient = backgroundGradient(stops, fillStyle, scaleDirection);
    entry.layer = { gradient, paintStyle: fullScalePaintStyle(gradient, paint.opacity) };
  }
  if (variants.length === MAX_SCALE_VARIANTS) variants.shift();
  variants.push(entry);
  return entry;
}

function interpolateRgb(low, high, fraction) {
  const lowAlpha = low.alpha ?? 1;
  const highAlpha = high.alpha ?? 1;
  const alpha = lowAlpha + fraction * (highAlpha - lowAlpha);
  // CSS interpolates premultiplied channels, then divides by the result's alpha.
  const channel = (from, to) => alpha === 0 ? 0
    : Math.round((from * lowAlpha + fraction * (to * highAlpha - from * lowAlpha)) / alpha);
  return rgbToCss({ r: channel(low.r, high.r), g: channel(low.g, high.g), b: channel(low.b, high.b), alpha });
}

function sampleBackground(paint, background, percent, resolveColor) {
  if (!background.usesStops) return resolveColor(safeCssColor(paint.color, '#4a9eff'));
  const stops = background.samplingStops ??= resolveCssGradientStops(background.stops);
  if (stops.length < 2) return null;
  const next = stops.findIndex(stop => stop.p > percent);
  const left = stops[next < 0 ? stops.length - 1 : Math.max(0, next - 1)];
  const right = stops[next];
  const concrete = stop => stop.color != null ? resolveColor(stop.color) : rgbToCss(stop);
  const low = concrete(left);
  if (!low) return null;
  const lowRgb = parseColorToRgba(low);
  if (!right || percent <= left.p) return rgbToCss(lowRgb) ?? low;

  const high = concrete(right);
  if (!high) return null;
  const highRgb = parseColorToRgba(high);
  const fraction = (percent - left.p) / (right.p - left.p);
  if (lowRgb && highRgb) return interpolateRgb(lowRgb, highRgb, fraction);

  const mixed = resolveColor(`color-mix(in oklab, ${low}, ${high} ${fraction * 100}%)`);
  if (mixed) return mixed;
  const start = lowRgb ?? concreteColorToRgba(low, resolveColor);
  const end = highRgb ?? concreteColorToRgba(high, resolveColor);
  return start && end ? interpolateRgb(start, end, fraction) : null;
}

/** Sample the stops that supplied the rendered background in semantic Scale
 * coordinates. For solid_fill these stops supply the flattened colour. */
export function sampleCompiledPaint(paint, { samplePercent, resolveColor, ...scale }) {
  return sampleBackground(paint, compiledBackground(paint, scale), samplePercent, resolveColor);
}

/** The caller owns clip, visibility, stacking and persistent identity. */
export function compilePaintLayer(paint, { color, samplePercent = 0, resolveColor = null, ...scale } = {}) {
  const background = compiledBackground(paint, scale);
  if (background.usesStops && !paint.solid_fill) return background.layer;
  const sampled = color ?? (resolveColor
    ? sampleBackground(paint, background, samplePercent, resolveColor)
    : getColor(samplePercent, paint, background.minValue, background.maxValue))
    ?? safeCssColor(paint.color, '#4a9eff');
  if (background.layer?.color !== sampled) {
    const gradient = buildSolidGradientStyle(sampled);
    background.layer = { color: sampled, gradient, paintStyle: fullScalePaintStyle(gradient, paint.opacity) };
  }
  return background.layer;
}

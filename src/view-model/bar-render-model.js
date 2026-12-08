import * as paintCompiler from './paint-compiler.js';
import { parseColorToRgb, safeCssColor } from '../utils/css-values.js';
import { projectScaleInterval, projectScalePercent, toScalePct } from './scale-projection.js';

// The track radius is shared by ordinary fills and assembled stack composition
// ends so both bar kinds expose the same outer radius.
export const TRACK_CORNER_RADIUS = '6px';

// Both ordinary Baseline separators and actual Stack zero separators use this
// shared 1 px line and per-side glow contract.
export const SEPARATOR_LINE_COLOR = 'rgba(255,255,255,0.96)';
export const TRACK_SEPARATOR_GLOW = 'color-mix(in srgb, var(--primary-text-color, #111111) 52%, transparent)';

export function getSeparatorGlow(color) {
  return `color-mix(in srgb, ${getMarkerContrastColor(color)} 58%, transparent)`;
}

export {
  inferSegmentEndValues,
  hexToRgb,
  getBandsGradientCss,
  getSoftBandBlendWidthPct,
  pushGradientColorStop,
  resolveSegmentBoundaryPct,
  segmentsNeedBoundaryResolution,
  buildFullScaleGradientStyle,
  rgbToCss,
  buildSolidGradientStyle,
} from './paint-compiler.js';
export { toScalePct } from './scale-projection.js';

// Pure calculations over normalized appearance and resolved scale positions.
// Entity resolution, history and DOM lifetime belong to the presentation adapter.

export function getRevealTransitionDuration(previousGeometry, nextGeometry) {
  if (!previousGeometry || !nextGeometry
    || !Number.isFinite(previousGeometry.valuePercent)
    || !Number.isFinite(nextGeometry.valuePercent)) {
    return 600;
  }

  const previousBaseline = Number.isFinite(previousGeometry.baselinePercent)
    ? previousGeometry.baselinePercent
    : 0;
  const nextBaseline = Number.isFinite(nextGeometry.baselinePercent)
    ? nextGeometry.baselinePercent
    : 0;
  const delta = Math.max(
    Math.abs(nextGeometry.valuePercent - previousGeometry.valuePercent),
    Math.abs(nextBaseline - previousBaseline),
  );
  const ordinaryDuration = Math.round(Math.min(600, Math.max(150, 600 - 15 * Math.max(0, delta - 5))));
  const crossesBaseline = Number.isFinite(previousGeometry.baselinePercent)
    && Number.isFinite(nextGeometry.baselinePercent)
    && (previousGeometry.valuePercent - previousGeometry.baselinePercent)
      * (nextGeometry.valuePercent - nextGeometry.baselinePercent) < 0;

  return crossesBaseline ? Math.min(ordinaryDuration, 300) : ordinaryDuration;
}

function ordinaryPaint(config) {
  return config?.bar?.paint ? { ...config.bar.paint, segment_space: config.bar.segment_space } : config?.bar;
}

export function getSeverityInterpolationStops(ecfg, minValue = 0, maxValue = 100, preserveCssColors = false) {
  return paintCompiler.getSeverityInterpolationStops(ordinaryPaint(ecfg), minValue, maxValue, preserveCssColors);
}

export function getSeverityBandGradientCss(ecfg, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  return paintCompiler.getSeverityBandGradientCss(ordinaryPaint(ecfg), minValue, maxValue, scaleDirection);
}

export function getSoftBandGradientStops(ecfg, minValue = 0, maxValue = 100) {
  return paintCompiler.getSoftBandGradientStops(ordinaryPaint(ecfg), minValue, maxValue);
}

export function getSoftBandGradientCss(ecfg, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  return paintCompiler.getSoftBandGradientCss(ordinaryPaint(ecfg), minValue, maxValue, scaleDirection);
}

export function getEffectiveFillStyle(ecfg) {
  return paintCompiler.getEffectiveFillStyle(ordinaryPaint(ecfg));
}

export function getSegmentsForRendering(ecfg, minValue = 0, maxValue = 100) {
  return paintCompiler.getSegmentsForRendering(ordinaryPaint(ecfg), minValue, maxValue);
}

export function getColor(pct, ecfg, minValue = 0, maxValue = 100) {
  return paintCompiler.getColor(pct, ordinaryPaint(ecfg), minValue, maxValue);
}

export function getGradientInterpolationStops(ecfg, minValue = 0, maxValue = 100) {
  return paintCompiler.getGradientInterpolationStops(ordinaryPaint(ecfg), minValue, maxValue);
}

export function getBasePaintGradient(color, ecfg, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  return paintCompiler.getBasePaintGradient(color, ordinaryPaint(ecfg), minValue, maxValue, scaleDirection);
}

export function getOverlayGradient(startPct, endPct, color) {
  const safeColor = safeCssColor(color, '');
  if (!safeColor) return null;
  const start = Math.min(100, Math.max(0, startPct));
  const end = Math.min(100, Math.max(0, endPct));
  if (end <= start) return null;
  return `linear-gradient(to right,transparent 0%,transparent ${start}%,${safeColor} ${start}%,${safeColor} ${end}%,transparent ${end}%,transparent 100%)`;
}

export function getNormalizedPercent(valuePct, baselinePct = null) {
  const clampedValue = Math.min(100, Math.max(0, valuePct));
  if (!Number.isFinite(baselinePct)) {
    return {
      usesBaseline: false,
      start: 0,
      end: clampedValue,
      positive: true,
      baseline: null,
      hidden: clampedValue <= 0,
    };
  }

  const clampedBaseline = Math.min(100, Math.max(0, baselinePct));
  return {
    usesBaseline: true,
    start: Math.min(clampedValue, clampedBaseline),
    end: Math.max(clampedValue, clampedBaseline),
    positive: clampedValue >= clampedBaseline,
    baseline: clampedBaseline,
    hidden: clampedValue === clampedBaseline,
  };
}

export function getEndpointSemantics(geometry) {
  if (geometry?.endpointSemantics) {
    return geometry.endpointSemantics;
  }
  if (!geometry?.usesBaseline) {
    return {
      left: 'scale',
      right: 'value',
    };
  }

  return geometry.positive
    ? { left: 'baseline', right: 'value' }
    : { left: 'value', right: 'baseline' };
}

export function getRevealCornerRadii(geometry) {
  const endpoints = getEndpointSemantics(geometry);
  const isRounded = (endpointType) => endpointType === 'value' || endpointType === 'range' || endpointType === 'scale';
  const leftRadius = isRounded(endpoints.left) ? TRACK_CORNER_RADIUS : '0';
  const rightRadius = isRounded(endpoints.right) ? TRACK_CORNER_RADIUS : '0';
  return `${leftRadius} ${rightRadius} ${rightRadius} ${leftRadius}`;
}

export function getAboveTargetOverlayInterval(targetPct = null, scaleDirection = 'normal') {
  if (!Number.isFinite(targetPct)) return null;
  const interval = projectScaleInterval(targetPct, 100, scaleDirection);
  if (!interval || interval.start >= interval.end) return null;
  return interval;
}

export function getAboveTargetLayerGeometry(targetPct = null, scaleDirection = 'normal') {
  const interval = getAboveTargetOverlayInterval(targetPct, scaleDirection);
  if (!interval) return null;

  return {
    start: interval.start,
    end: interval.end,
    hidden: false,
  };
}

export function getBelowTargetLayerGeometry(targetPct = null, scaleDirection = 'normal') {
  if (!Number.isFinite(targetPct)) return null;
  const interval = projectScaleInterval(0, targetPct, scaleDirection);
  if (!interval || interval.start >= interval.end) return null;
  return { start: interval.start, end: interval.end, hidden: false };
}

function getNeedleTargetLayerGeometry(targetPct, valuePct, side, scaleDirection) {
  if (!Number.isFinite(targetPct) || !Number.isFinite(valuePct)) return null;
  const targetPosition = projectScalePercent(targetPct, scaleDirection);
  const valuePosition = projectScalePercent(valuePct, scaleDirection);
  const reverse = scaleDirection === 'reverse';
  return {
    start: side === 'above' ? (reverse ? valuePosition : targetPosition) : (reverse ? targetPosition : valuePosition),
    end: side === 'above' ? (reverse ? targetPosition : valuePosition) : (reverse ? valuePosition : targetPosition),
    hidden: false,
  };
}

function getNeedleTargetLayerRevealStyle(geometry) {
  if (!geometry || !Number.isFinite(geometry.start) || !Number.isFinite(geometry.end)) {
    return 'display:none;clip-path:inset(0 100% 0 0 round 0);';
  }
  const start = Math.min(100, Math.max(0, geometry.start));
  const end = Math.min(100, Math.max(0, geometry.end));
  return `display:block;clip-path:inset(0 ${100 - end}% 0 ${start}% round 0);`;
}

function getBaselinePaintGradients(ecfg, baselinePct, scaleDirection) {
  const clampedBaseline = Number.isFinite(baselinePct)
    ? Math.min(100, Math.max(0, baselinePct))
    : null;

  const below = projectScaleInterval(0, clampedBaseline, scaleDirection);
  const above = projectScaleInterval(clampedBaseline, 100, scaleDirection);
  return {
    below: below ? getOverlayGradient(below.start, below.end, ecfg.baseline?.below?.color) : null,
    above: above ? getOverlayGradient(above.start, above.end, ecfg.baseline?.above?.color) : null,
  };
}

function getBaselinePaintLayer(side, ecfg, baselinePct, minValue, maxValue, scaleDirection, samplePercent) {
  const direction = ecfg?.baseline?.[side];
  if (!direction || direction.paint === null) return null;
  const interval = side === 'below'
    ? projectScaleInterval(0, baselinePct, scaleDirection)
    : projectScaleInterval(baselinePct, 100, scaleDirection);
  if (!interval) return null;
  if (direction.paint && typeof direction.paint === 'object') {
    const { gradient, paintStyle } = paintCompiler.compilePaintLayer(direction.paint, {
      minValue, maxValue, scaleDirection, samplePercent,
    });
    if (!gradient) return null;
    return {
      paintStyle,
      revealStyle: getStaticLayerRevealStyle({ start: interval.start, end: interval.end, hidden: false }),
    };
  }
  const legacy = getBaselinePaintGradients(ecfg, baselinePct, scaleDirection)[side];
  return legacy ? { paintStyle: paintCompiler.fullScalePaintStyle(legacy), revealStyle: 'display:block;' } : null;
}

// Compatibility form for callers that still need one composed background.
export function getFullScalePaintStyle(ecfg, color, targetPct = null, baselinePct = null, minValue = 0, maxValue = 100, scaleDirection = 'normal') {
  const baseline = getBaselinePaintGradients(ecfg, baselinePct, scaleDirection);
  return paintCompiler.fullScalePaintStyle([
    baseline.below, baseline.above,
    getBasePaintGradient(color, ecfg, minValue, maxValue, scaleDirection),
  ].filter(Boolean).join(','));
}

export function getRevealShapeStyle(geometry, h) {
  const heightValue = typeof h === 'number' ? `${h}px` : h;
  const start = Math.min(100, Math.max(0, geometry?.start ?? 0));
  const end = Math.min(100, Math.max(0, geometry?.end ?? 0));

  if (geometry?.hidden) {
    return `display:none;height:${heightValue};clip-path:inset(0 100% 0 0 round 0);`;
  }

  const topInset = '0';
  const rightInset = `${Math.max(0, 100 - end)}%`;
  const bottomInset = '0';
  const leftInset = `${start}%`;
  const radii = getRevealCornerRadii(geometry);
  return `display:block;height:${heightValue};clip-path:inset(${topInset} ${rightInset} ${bottomInset} ${leftInset} round ${radii});`;
}

export function getStaticLayerRevealStyle(geometry, cornerRadii = null) {
  if (!geometry?.hidden && Number.isFinite(geometry?.start) && Number.isFinite(geometry?.end) && geometry.end > geometry.start) {
    const start = Math.min(100, Math.max(0, geometry.start));
    const end = Math.min(100, Math.max(0, geometry.end));
    const round = cornerRadii
      ? `round ${cornerRadii.left ?? '0'} ${cornerRadii.right ?? '0'} ${cornerRadii.right ?? '0'} ${cornerRadii.left ?? '0'}`
      : 'round 0';
    return `display:block;clip-path:inset(0 ${Math.max(0, 100 - end)}% 0 ${start}% ${round});`;
  }
  return 'display:none;clip-path:inset(0 100% 0 0 round 0);';
}

export function getFillPaintLayers(geometry, h, ecfg, color, targetPct = null, baselinePct = null, minValue = 0, maxValue = 100, scaleDirection = 'normal', samplePercent = 0, needleActive = false, targetBelowPct = targetPct) {
  const scale = { minValue, maxValue, scaleDirection, samplePercent };
  const bar = ecfg?.bar;
  const base = paintCompiler.compilePaintLayer(bar?.paint ?? bar, { ...scale, color, segmentSpace: bar?.segment_space ?? null });
  const baseLayer = {
    id: 'base',
    zIndex: 1,
    visible: true,
    paintStyle: base.paintStyle,
    revealStyle: 'display:block;',
  };

  // At equal z-indices, later nodes paint on top: Baseline-above covers
  // ordinary fill, and Baseline-below covers both, matching background order.
  // Keep inactive nodes too, allowing source recovery without rebuilding the bar.
  const baselineLayers = ['above', 'below'].map(side => {
    const layer = getBaselinePaintLayer(side, ecfg, baselinePct, minValue, maxValue, scaleDirection, samplePercent);
    return {
      id: `baseline-${side}`,
      zIndex: 1,
      visible: !!layer,
      paintStyle: layer?.paintStyle ?? 'display:none;',
      revealStyle: layer?.revealStyle ?? 'display:none;',
    };
  });

  const aboveTargetViolation = Number.isFinite(samplePercent) && samplePercent > targetPct;
  const aboveTargetGeometry = needleActive
    ? getNeedleTargetLayerGeometry(targetPct, samplePercent, 'above', scaleDirection)
    : getAboveTargetLayerGeometry(targetPct, scaleDirection);
  const target = ecfg?.target_above;
  const paint = target?.paint;
  // Canonical normalized Target state is authoritative; released aliases are
  // promoted into it by normalization before this render model runs.
  const active = !!aboveTargetGeometry && (paint
    ? (needleActive ? aboveTargetViolation : target.legacy || aboveTargetViolation)
    : false);
  const compiled = (active || needleActive && Number.isFinite(targetPct)) && paint
    ? paintCompiler.compilePaintLayer(paint, scale) : null;
  const aboveTargetLayer = {
    id: 'above-target',
    zIndex: 2,
    visible: active,
    paintStyle: compiled?.paintStyle ?? 'display:none;',
    revealStyle: needleActive && paint && Number.isFinite(targetPct)
      ? getNeedleTargetLayerRevealStyle(aboveTargetGeometry)
      : active ? getStaticLayerRevealStyle(aboveTargetGeometry)
        : getStaticLayerRevealStyle({ start: 0, end: 0, hidden: true }),
  };

  const belowTarget = ecfg?.target_below;
  const belowPaint = belowTarget?.paint;
  const belowTargetViolation = Number.isFinite(samplePercent) && samplePercent < targetBelowPct;
  const belowGeometry = needleActive
    ? getNeedleTargetLayerGeometry(targetBelowPct, samplePercent, 'below', scaleDirection)
    : getBelowTargetLayerGeometry(targetBelowPct, scaleDirection);
  const belowActive = !!belowGeometry && !!belowPaint && belowTargetViolation;
  const belowCompiled = (belowActive || needleActive && Number.isFinite(targetBelowPct)) && belowPaint
    ? paintCompiler.compilePaintLayer(belowPaint, scale) : null;
  const belowTargetLayer = {
    id: 'below-target',
    zIndex: 2,
    visible: belowActive,
    paintStyle: belowCompiled?.paintStyle ?? 'display:none;',
    revealStyle: needleActive && belowPaint && Number.isFinite(targetBelowPct)
      ? getNeedleTargetLayerRevealStyle(belowGeometry)
      : belowActive ? getStaticLayerRevealStyle(belowGeometry)
        : getStaticLayerRevealStyle({ start: 0, end: 0, hidden: true }),
  };

  return [baseLayer, ...baselineLayers, aboveTargetLayer, belowTargetLayer];
}

export function getFillRenderState(
  scalePercent, h, ecfg, color, targetScalePercent = null, baselineScalePercent = null,
  minValue = 0, maxValue = 100, needleActive = false,
  scaleDirection = ecfg?.scale?.direction ?? 'normal',
  barDirection = ecfg?.bar?.direction ?? 'normal',
  targetBelowPct = targetScalePercent,
) {
  const valuePosition = projectScalePercent(scalePercent, scaleDirection);
  const baselinePosition = projectScalePercent(baselineScalePercent, scaleDirection);
  let geometry;
  if (needleActive) {
    geometry = getNormalizedPercent(100, null);
  } else if (!Number.isFinite(scalePercent)) {
    geometry = {
      usesBaseline: Number.isFinite(baselinePosition),
      start: 0,
      end: 0,
      positive: true,
      baseline: baselinePosition,
      hidden: true,
      endpointSemantics: { left: 'scale', right: 'value' },
    };
  } else if (Number.isFinite(baselinePosition)) {
    const positive = scalePercent >= baselineScalePercent;
    geometry = {
      usesBaseline: true,
      start: Math.min(valuePosition, baselinePosition),
      end: Math.max(valuePosition, baselinePosition),
      positive,
      baseline: baselinePosition,
      hidden: valuePosition === baselinePosition,
      endpointSemantics: valuePosition <= baselinePosition
        ? { left: 'value', right: 'baseline' }
        : { left: 'baseline', right: 'value' },
    };
  } else {
    const reverse = barDirection === 'reverse';
    geometry = {
      usesBaseline: false,
      start: reverse ? valuePosition : 0,
      end: reverse ? 100 : valuePosition,
      positive: true,
      baseline: null,
      hidden: reverse ? valuePosition >= 100 : valuePosition <= 0,
      endpointSemantics: reverse
        ? { left: 'value', right: 'scale' }
        : { left: 'scale', right: 'value' },
    };
  }
  const paintLayers = getFillPaintLayers(
    geometry, h, ecfg, color, targetScalePercent, baselineScalePercent,
    minValue, maxValue, scaleDirection, scalePercent, needleActive, targetBelowPct,
  );
  return {
    geometry,
    needleMode: needleActive,
    paintLayers,
    paintStyle: paintLayers[0]?.paintStyle ?? 'display:none;',
    revealStyle: getRevealShapeStyle(geometry, h),
  };
}

export function getNeedleRenderState(rawValue, ecfg, minValue = 0, maxValue = 100, baselinePct = null, scaleDirection = ecfg?.scale?.direction ?? 'normal') {
  const needle = ecfg?.bar?.needle;
  if (!needle?.show) {
    return {
      show: false,
      pct: null,
      color: needle?.color ?? '#ffffff',
      borderColor: getNeedleBorderColor(needle?.color ?? '#ffffff'),
      edge: 'middle',
    };
  }
  if (Number.isFinite(baselinePct)) {
    return {
      show: false,
      pct: null,
      color: needle.color ?? '#ffffff',
      borderColor: getNeedleBorderColor(needle.color ?? '#ffffff'),
      edge: 'middle',
    };
  }
  if (!Number.isFinite(rawValue)) {
    return {
      show: false,
      pct: null,
      color: needle.color ?? '#ffffff',
      borderColor: getNeedleBorderColor(needle.color ?? '#ffffff'),
      edge: 'middle',
    };
  }

  const scalePercent = Math.min(100, Math.max(0, toScalePct(rawValue, minValue, maxValue)));
  const pct = projectScalePercent(scalePercent, scaleDirection);
  return {
    show: true,
    pct,
    color: needle.color ?? '#ffffff',
    borderColor: getNeedleBorderColor(needle.color ?? '#ffffff'),
    edge: pct <= 0 ? 'left' : (pct >= 100 ? 'right' : 'middle'),
  };
}

export function rgbToHsl({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;

  switch (max) {
    case rn:
      h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
      break;
    case gn:
      h = ((bn - rn) / d + 2) / 6;
      break;
    default:
      h = ((rn - gn) / d + 4) / 6;
      break;
  }

  return { h: h * 360, s: s * 100, l: l * 100 };
}

export function getMarkerContrastColor(color) {
  const rgb = typeof color === 'string' ? parseColorToRgb(color) : color;
  if (!rgb || !Number.isFinite(rgb.r) || !Number.isFinite(rgb.g) || !Number.isFinite(rgb.b)) {
    return '#f3f4f6';
  }

  const { h, s, l } = rgbToHsl(rgb);
  const contrastL = Math.abs(l - 90) >= Math.abs(l - 10) ? 90 : 10;
  const contrastS = Math.max(40, Math.min(100, s));
  return `hsl(${Math.round(h)} ${Math.round(contrastS)}% ${Math.round(contrastL)}%)`;
}

export function getEffectiveMarkerColor(marker) {
  return marker?.color ?? '#888888';
}

export function getNeedleBorderColor(color) {
  return getMarkerContrastColor(color);
}

function getBaselineSeparatorGlows(row, appearance, baselinePercent) {
  const below = appearance?.baseline?.below;
  const above = appearance?.baseline?.above;
  const belowColor = below?.paint === null ? null : below?.color ?? null;
  const aboveColor = above?.paint === null ? null : above?.color ?? null;
  const valuePercent = Number.isFinite(row?.percent) ? row.percent : null;
  const fillOnLeft = valuePercent !== null && valuePercent < baselinePercent;
  const fillOnRight = valuePercent !== null && valuePercent > baselinePercent;
  const needsFillColor = (!belowColor && fillOnLeft) || (!aboveColor && fillOnRight);
  const fillColor = needsFillColor
    ? getColor(baselinePercent, appearance, row.min, row.max)
    : null;
  const belowGlow = belowColor ? getSeparatorGlow(belowColor)
    : fillOnLeft && fillColor ? getSeparatorGlow(fillColor) : TRACK_SEPARATOR_GLOW;
  const aboveGlow = aboveColor ? getSeparatorGlow(aboveColor)
    : fillOnRight && fillColor ? getSeparatorGlow(fillColor) : TRACK_SEPARATOR_GLOW;
  return appearance?.scale?.direction === 'reverse'
    ? { leftGlow: aboveGlow, rightGlow: belowGlow }
    : { leftGlow: belowGlow, rightGlow: aboveGlow };
}

/** Build physical-bar presentation from resolved row data and normalized appearance.
 * Height is supplied by the adapter; entity resolution and history remain outside.
 */
export function buildBarRenderModel(row, appearance, { height, color = getColor(row.percent, appearance, row.min, row.max) } = {}) {
  const baselinePercent = row.baselinePercent;
  const baselinePositionPercent = row.baselinePositionPercent
    ?? projectScalePercent(baselinePercent, appearance.scale?.direction ?? 'normal');
  const baselineAt = appearance.baseline?.at;
  const baselineConfigured = appearance.baseline?.enabled !== false && (
    Number.isFinite(baselinePercent)
    || Boolean(baselineAt?.entity)
    || baselineAt?.fixed !== null && baselineAt?.fixed !== undefined
    || Number.isFinite(baselineAt?.percent)
  );
  const baselineGlows = baselineConfigured && Number.isFinite(baselinePercent)
    ? getBaselineSeparatorGlows(row, appearance, baselinePercent)
    : { leftGlow: TRACK_SEPARATOR_GLOW, rightGlow: TRACK_SEPARATOR_GLOW };
  return {
    animated: appearance.bar.animated,
    fill: getFillRenderState(
      row.numericValue === null
        ? (Number.isFinite(baselinePercent) ? 0 : null)
        : row.percent,
      height, appearance, color, (Object.hasOwn(row, 'targetPaintPercent') ? row.targetPaintPercent : row.targetPercent), baselinePercent,
      row.min, row.max, row.needle.show,
      appearance.scale?.direction ?? 'normal', appearance.bar?.direction ?? 'normal', (Object.hasOwn(row, 'targetBelowPaintPercent') ? row.targetBelowPaintPercent : row.targetPercent),
    ),
    baseline: {
      configured: baselineConfigured,
      percent: baselinePositionPercent,
      positionPercent: baselinePositionPercent,
      scalePercent: baselinePercent,
      kind: 'baseline',
      lineColor: SEPARATOR_LINE_COLOR,
      ...baselineGlows,
    },
    needle: {
      ...row.needle,
      configured: appearance.bar?.needle?.show && !Number.isFinite(baselinePercent),
    },
    markers: row.markers,
  };
}

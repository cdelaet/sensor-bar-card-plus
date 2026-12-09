// Stack presentation model.
//
// Consumes the accepted quantity model and geometry for both actual and
// proportional Stacks. This module owns the bar renderer model (component Paint
// layers, separators, zero separator, markers and composition status) and the
// primary presentation. It never resolves quantities,
// re-applies percentages or recomputes completeness/overflow.

import { normalizeDirectionalTargets } from '../config/normalize.js';
import { getNormalizedResolvableNumericValue, resolveEntitySource } from '../config/resolve.js';
import { getFiniteNumber } from '../config/values.js';
import {
  createMarkerLabelPresentation,
  createNumericPresentation,
  createTextPresentation,
} from '../utils/format.js';
import {
  getSeparatorGlow,
  getStaticLayerRevealStyle,
  SEPARATOR_LINE_COLOR,
  TRACK_CORNER_RADIUS,
} from './bar-render-model.js';
import { compilePaintLayer, paintOpacityFraction, sampleCompiledPaint } from './paint-compiler.js';
import { concreteColorToRgba, resolveConcreteColor } from '../utils/css-values.js';
import {
  buildMarkerModels,
  createMarkerModel,
  getMarkerLabelLaneOccupancy,
  getMarkerLaneOccupancy,
  hasMarkerLabelContent,
} from './marker-view-model.js';
import { resolveDirectionalTargets } from './directional-targets.js';
import { projectScalePercent, toScalePct } from './scale-projection.js';
import { buildStackGeometry } from './stack-geometry.js';
import { STACK_PAINT, COMPONENT_PAINT } from './paint-destinations.js';
import { resolveStackPalette } from './stack-palette.js';
import {
  UNDEFINED_OVERFLOW,
  resolveStackModel,
  selectStackQuantity,
} from './stack-quantities.js';

const COLOR_DISTANCE_THRESHOLD = 42;
const ZERO_EDGE_SAMPLE_EPSILON = 1e-4;
const TRACK_BACKGROUND_EXPRESSION = 'var(--secondary-background-color, #e8e8e8)';

function buildStripedCueLayer(id, positionPercent) {
  return {
    id,
    zIndex: 3,
    paintStyle: `--sbcp-stripe-position:${positionPercent}%;`,
    revealStyle: '',
  };
}

function samePercent(first, second) {
  return Number.isFinite(first) && Number.isFinite(second) && Math.abs(first - second) < 1e-6;
}

function blendOver(base, color, opacity) {
  const alpha = Math.min(1, Math.max(0, (color?.alpha ?? 1) * (Number.isFinite(opacity) ? opacity : 1)));
  return {
    r: (color?.r ?? 0) * alpha + base.r * (1 - alpha),
    g: (color?.g ?? 0) * alpha + base.g * (1 - alpha),
    b: (color?.b ?? 0) * alpha + base.b * (1 - alpha),
    alpha: 1,
  };
}

/**
 * The assembled stack exposes the ordinary track radius only at its painted
 * composition ends. Component boundaries stay square.
 */
function getCompositionCornerRadii(segment, paintedStart, paintedEnd) {
  return {
    left: samePercent(segment.startPct, paintedStart) ? TRACK_CORNER_RADIUS : '0',
    right: samePercent(segment.endPct, paintedEnd) ? TRACK_CORNER_RADIUS : '0',
  };
}

function colorDistance(first, second) {
  if (!first || !second) return Infinity;
  return Math.hypot(first.r - second.r, first.g - second.g, first.b - second.b);
}

function buildStackMarkers({ stackConfig, cardConfig, hass, model }) {
  const markerConfig = {
    target_directions: normalizeDirectionalTargets(stackConfig, cardConfig),
  };
  const targetUnit = model.effectiveUnit ?? '';
  const decimal = stackConfig.formatting?.decimal ?? cardConfig?.formatting?.decimal ?? null;
  const locale = hass?.locale ?? null;
  const min = model.scale.min;
  const max = model.scale.max;
  const direction = model.scale.direction;
  const targets = resolveDirectionalTargets(markerConfig, hass, min, max);
  const targetMarkers = targets.markerSides.map((side) => {
    const { marker, value } = targets[side];
    const enabled = marker?.enabled !== false;
    const label = Number.isFinite(value) ? createMarkerLabelPresentation(value, targetUnit,
      marker?.label_precision ?? marker?.label_decimal ?? decimal, {
        text: marker?.label_text,
        showValue: marker?.label_show_value,
        showUnit: marker?.label_show_unit,
      }, locale) : null;
    return createMarkerModel({
      id: side === 'above' ? 'target' : 'target-below',
      type: 'target',
      value,
      position: Number.isFinite(value)
        ? projectScalePercent(((value - min) / (max - min)) * 100, direction) : null,
      lane: 'below',
      visible: enabled && Number.isFinite(value),
      color: marker?.color,
      shape: marker?.shape ?? 'diamond',
      direction: marker?.direction,
      label,
      labelVisible: enabled && marker?.show_label === true && hasMarkerLabelContent({
        text: marker.label_text,
        showValue: marker.label_show_value,
        showUnit: marker.label_show_unit,
      }),
    });
  });
  const firstTarget = targetMarkers[0];
  const targetValue = firstTarget?.visible ? firstTarget.value : null;
  const targetPosition = firstTarget?.position ?? null;
  const targetPresentation = targetValue !== null
    ? createNumericPresentation(targetValue, targetUnit,
      targets[targets.markerSides[0]].marker?.label_decimal ?? decimal, locale) : null;

  const genericMarkers = (stackConfig.generic_markers ?? [])
    .filter((marker) => marker.accepted)
    .map((marker) => {
      const value = getNormalizedResolvableNumericValue(hass, marker.source, min, max);
      const visible = Number.isFinite(value);
      const markerPrecision = marker.label.precision ?? decimal;
      const labelSource = marker.label.entity
        ? resolveEntitySource(hass, marker.label.entity, marker.label.attribute)
        : null;
      const rawLabelValue = labelSource?.value;
      const cleanLabelValue = typeof rawLabelValue === 'string' ? rawLabelValue.trim() : rawLabelValue;
      const usableLabelValue = labelSource?.found && labelSource.available && labelSource.attributeFound
        && cleanLabelValue !== null && cleanLabelValue !== undefined && cleanLabelValue !== ''
        && !['unknown', 'unavailable'].includes(String(cleanLabelValue).trim().toLowerCase());
      const labelValue = marker.label.entity
        ? usableLabelValue ? getFiniteNumber(cleanLabelValue) ?? String(cleanLabelValue) : null
        : value;
      const labelUnit = marker.label.entity
        ? (usableLabelValue ? labelSource.stateObj?.attributes?.unit_of_measurement ?? '' : '')
        : targetUnit;
      const label = marker.label.show
        ? createMarkerLabelPresentation(labelValue, labelUnit, markerPrecision, {
          text: marker.label.text,
          showValue: marker.label.showValue,
          showUnit: marker.label.showUnit,
        }, locale)
        : null;
      return {
        id: marker.id,
        value,
        position: visible ? projectScalePercent(((value - min) / (max - min)) * 100, direction) : null,
        lane: marker.lane,
        visible,
        color: marker.color,
        shape: marker.shape,
        direction: marker.direction,
        showMarker: marker.showMarker,
        label,
        labelVisible: marker.label.show,
      };
    });

  return {
    markers: [...targetMarkers, ...buildMarkerModels({
      entityConfig: markerConfig,
      targetValue,
      targetPosition,
      targetPresentation,
      targetLabelPresentation: firstTarget?.label,
      targetVisible: firstTarget?.visible ?? false,
      genericMarkers,
    }).filter((marker) => marker.type !== 'target')],
    markerLaneOccupancy: getMarkerLaneOccupancy(markerConfig),
    markerLabelLaneOccupancy: getMarkerLabelLaneOccupancy(markerConfig),
    diagnostics: targets.diagnostics.map((diagnostic) => ({
      ...diagnostic, path: `stacks[${stackConfig.stack_index ?? 0}].target`,
    })),
  };
}

function primaryPresentation(model, decimal, locale) {
  const value = selectStackQuantity(model);
  if (value === UNDEFINED_OVERFLOW) return createTextPresentation('overflow');
  const utilization = model.displayQuantity.startsWith('utilization');
  const presentation = createNumericPresentation(value, utilization ? '%' : model.effectiveUnit, decimal, locale);
  if (utilization && value !== null) presentation.text = `${presentation.number}%`;
  return presentation;
}

function resolveCompositionState(model, geometry) {
  if (geometry.state === 'suppressed') return 'suppressed';
  if (geometry.invalid) return 'invalid';
  if (geometry.incomplete) return 'partial';
  if (geometry.denominator === 0) return 'empty';
  return 'complete';
}

/**
 * Build the Stack row/view model for an actual or proportional stack.
 * Returns `null` for a stack without a valid quantity model.
 */
export function buildStackRenderModel({
  hass = null,
  stackConfig,
  cardConfig,
  previousScale = null,
  host = null,
  paintState,
  previousPalette = null,
} = {}) {
  const model = resolveStackModel({
    hass,
    config: stackConfig,
    previousScale,
  });
  if (!model) return null;

  const path = `stacks[${stackConfig.stack_index ?? 0}]`;
  const proportional = model.mode === 'proportional';
  const geometry = buildStackGeometry({ model, pathPrefix: path });
  const stackPaint = paintState.scopes.get(stackConfig).records.get(STACK_PAINT.id);
  const componentPaints = new Map(stackConfig.components.map(component => [
    component.index, paintState.scopes.get(component).records.get(COMPONENT_PAINT.id),
  ]));
  const { min, max, direction } = model.scale;
  const paintMin = proportional ? 0 : min;
  const paintMax = proportional ? 100 : max;
  const scale = { minValue: paintMin, maxValue: paintMax, scaleDirection: direction };

  const themeReads = new Map();
  const colors = new Map();
  const resolveColor = value => {
    if (typeof value !== 'string') return null;
    if (!colors.has(value)) colors.set(value, resolveConcreteColor(value, host));
    const color = colors.get(value);
    if (/var\(|currentcolor/i.test(value) || (host?.isConnected === false && color == null)) {
      themeReads.set(value, color);
    }
    return color;
  };
  let palette;
  const paletteScale = proportional
    ? { min: 0, max: 100, direction }
    : model.scale;
  if (previousPalette?.min === paletteScale.min && previousPalette.max === paletteScale.max) {
    palette = previousPalette;
  } else {
    palette = resolveStackPalette({
      stack: stackPaint, components: componentPaints, slots: stackConfig.component_slots,
      scale: paletteScale, resolveColor,
    });
    palette.themeReads = [...themeReads];
    themeReads.clear();
  }

  const paintInfo = new Map();
  const segmentPaintInfo = new Map();
  const paintLayers = [];
  const paintedSegments = geometry.segments.filter(segment => segment.painted);
  const paintedStart = paintedSegments.length
    ? Math.min(...paintedSegments.map(segment => segment.startPct)) : null;
  const paintedEnd = paintedSegments.length
    ? Math.max(...paintedSegments.map(segment => segment.endPct)) : null;
  for (const segment of geometry.segments) {
    if (!segment.painted) continue;
    const record = componentPaints.get(segment.componentIndex);
    const paint = record.authored ? record.paint : palette.paints[segment.componentIndex];
    const samplePercent = proportional
      ? segment.samplePercent
      : toScalePct(segment.midValue, min, max);
    const options = { ...scale, samplePercent, ...(paint.solid_fill ? { resolveColor } : {}) };
    const { paintStyle, color } = compilePaintLayer(paint, options);
    segmentPaintInfo.set(segment.id, { paint, samplePercent, color });
    if (record.authored) paintInfo.set(segment.id, { paint, samplePercent, color });
    paintLayers.push({
      id: segment.id,
      zIndex: 1,
      paintStyle,
      revealStyle: getStaticLayerRevealStyle({
        start: segment.startPct,
        end: segment.endPct,
        hidden: false,
      }, getCompositionCornerRadii(segment, paintedStart, paintedEnd)),
    });
  }

  const zeroScalePct = proportional ? null : toScalePct(0, min, max);
  const zeroInside = !proportional && min < 0 && max > 0
    && Number.isFinite(zeroScalePct) && zeroScalePct > 0 && zeroScalePct < 100;
  let zeroSeparator = null;
  if (zeroInside) {
    let trackColor = palette.trackColor;
    if (trackColor === undefined) {
      trackColor = resolveColor(TRACK_BACKGROUND_EXPRESSION);
      palette.trackColor = trackColor;
      palette.trackThemeRead = [TRACK_BACKGROUND_EXPRESSION, trackColor];
    }
    if (palette.trackRgba === undefined) {
      palette.trackRgba = concreteColorToRgba(trackColor ?? '#e8e8e8', resolveColor)
        ?? { r: 232, g: 232, b: 232, alpha: 1 };
    }
    const trackRgba = palette.trackRgba;
    const sideBackground = (side) => {
      const segment = paintedSegments.find(item =>
        item.side === side && samePercent(item.valueStart, 0));
      const info = segment ? segmentPaintInfo.get(segment.id) : null;
      if (!info) return trackRgba;
      const endScalePct = toScalePct(segment.valueEnd, min, max);
      const edgeInset = Math.min(ZERO_EDGE_SAMPLE_EPSILON,
        Math.abs(endScalePct - zeroScalePct) / 2);
      const edgeSamplePercent = side === 'positive'
        ? Math.min(endScalePct, zeroScalePct + edgeInset)
        : Math.max(endScalePct, zeroScalePct - edgeInset);
      const samplePercent = info.paint.solid_fill ? info.samplePercent : edgeSamplePercent;
      const sampled = info.paint.solid_fill && info.color
        ? info.color
        : sampleCompiledPaint(info.paint, { ...scale, samplePercent, resolveColor });
      const rgba = concreteColorToRgba(sampled, resolveColor);
      return rgba
        ? blendOver(trackRgba, rgba, paintOpacityFraction(info.paint.opacity))
        : trackRgba;
    };
    zeroSeparator = {
      scalePercent: zeroScalePct,
      positionPercent: projectScalePercent(zeroScalePct, direction),
      leftGlow: getSeparatorGlow(sideBackground(direction === 'reverse' ? 'positive' : 'negative')),
      rightGlow: getSeparatorGlow(sideBackground(direction === 'reverse' ? 'negative' : 'positive')),
    };
  }

  // Subtle separators only between adjacent painted segments with similar
  // explicit colours; a hidden gap or a generated palette step separates
  // neighbours without an extra line.
  const paintedBySide = { positive: [], negative: [] };
  for (const segment of geometry.segments) {
    if (segment.painted) paintedBySide[segment.side].push(segment);
  }
  const separatorColor = ({ paint, samplePercent, color }) => concreteColorToRgba(
    color ? resolveColor(color) : sampleCompiledPaint(paint, { ...scale, samplePercent, resolveColor }), resolveColor,
  );
  for (const side of ['positive', 'negative']) {
    const ordered = paintedBySide[side].sort((a, b) => a.startPct - b.startPct);
    for (let index = 0; index < ordered.length - 1; index += 1) {
      const first = ordered[index];
      const second = ordered[index + 1];
      const firstPaint = paintInfo.get(first.id);
      const secondPaint = paintInfo.get(second.id);
      if (!firstPaint || !secondPaint) continue;
      const shared = [first.startPct, first.endPct]
        .find((position) => position === second.startPct || position === second.endPct);
      if (!Number.isFinite(shared) || colorDistance(separatorColor(firstPaint), separatorColor(secondPaint)) >= COLOR_DISTANCE_THRESHOLD) continue;
      const ids = [first.componentIndex, second.componentIndex].sort((a, b) => a - b);
      paintLayers.push({
        id: `separator:${ids[0]}:${ids[1]}`,
        zIndex: 2,
        paintStyle: `display:block;left:${shared}%;right:auto;top:0;bottom:0;width:1px;background:var(--sbcp-stack-separator-color, color-mix(in srgb, var(--primary-text-color, #000) 25%, transparent));`,
        revealStyle: '',
      });
    }
  }

  const missingIndicators = proportional ? geometry.missingIndicators ?? [] : [];
  for (const { id, positionPercent } of missingIndicators) {
    paintLayers.push(buildStripedCueLayer(id, positionPercent));
  }
  for (const edge of geometry.clipEdges ?? []) {
    paintLayers.push(buildStripedCueLayer(`clip-cue:${edge}`, edge === 'left' ? 0 : 100));
  }

  const primary = primaryPresentation(model, stackConfig.formatting?.decimal, hass?.locale ?? null);
  const markerView = proportional
    ? { markers: [], markerLaneOccupancy: {}, markerLabelLaneOccupancy: {}, diagnostics: [] }
    : buildStackMarkers({ stackConfig, cardConfig, hass, model });
  const state = proportional ? resolveCompositionState(model, geometry) : null;
  const animated = cardConfig?.bar?.animated !== false;
  const layout = stackConfig.layout ?? cardConfig?.layout ?? {};

  return {
    model,
    geometry,
    compositionState: state,
    missingIndicators,
    scale: model.scale,
    direction,
    name: stackConfig.name ?? 'Stack',
    icon: stackConfig.icon ?? null,
    primary,
    barModel: {
      animated,
      fill: {
        needleMode: false,
        paintLayers,
        paintStyle: paintLayers[0]?.paintStyle ?? 'display:none;',
        revealStyle: 'display:block;',
      },
      baseline: zeroSeparator ? {
        configured: true,
        percent: zeroSeparator.positionPercent,
        positionPercent: zeroSeparator.positionPercent,
        scalePercent: zeroSeparator.scalePercent,
        kind: 'zero',
        lineColor: SEPARATOR_LINE_COLOR,
        leftGlow: zeroSeparator.leftGlow,
        rightGlow: zeroSeparator.rightGlow,
      } : {
        configured: false,
        percent: null,
        positionPercent: null,
        scalePercent: null,
        kind: 'zero',
        lineColor: SEPARATOR_LINE_COLOR,
        leftGlow: null,
        rightGlow: null,
      },
      needle: {
        configured: false, show: false, percent: null, pct: null, edge: 'middle',
        color: '#ffffff', borderColor: '#f3f4f6',
      },
      markers: markerView.markers,
    },
    markers: markerView.markers,
    markerLaneOccupancy: markerView.markerLaneOccupancy,
    markerLabelLaneOccupancy: markerView.markerLabelLaneOccupancy,
    layout,
    // Keep both samples when an explicit layer and a reused palette read
    // the same expression at different times.
    themeReads: [
      ...palette.themeReads,
      ...themeReads,
      ...(palette.trackThemeRead ? [palette.trackThemeRead] : []),
    ],
    palette,
    attributes: {
      baseHeight: layout.height ?? 38,
      heightExplicit: layout.height_explicit === true,
      barAnimated: animated,
    },
    diagnostics: [...model.diagnostics, ...geometry.diagnostics, ...markerView.diagnostics, ...palette.diagnostics],
  };
}

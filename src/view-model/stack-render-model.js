// Stack presentation model.
//
// Consumes the accepted quantity model and geometry for both actual and
// proportional Stacks. This module owns the bar renderer model (component Paint
// layers, separators, zero separator, markers and composition status) and the
// primary presentation. It never resolves quantities,
// re-applies percentages or recomputes completeness/overflow.

import {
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
import { readNumericEntitySource } from '../config/resolve.js';
import { historicalMarkerSource } from '../history/marker-consumers.js';
import { historyMarkerDiagnostics } from '../history/history-status.js';
import { buildRangeLayers } from './range-layers.js';
import { concreteColorToRgba, createPaintColorResolver, useLightForeground } from '../utils/css-values.js';
import {
  buildExtremumMarker,
  buildGenericMarkerModels,
  buildTargetMarkerModels,
  getMarkerLabelLaneOccupancy,
  getMarkerLaneOccupancy,
} from './marker-view-model.js';
import { resolveDirectionalTargets } from './directional-targets.js';
import { projectScalePercent, toScalePct } from './scale-projection.js';
import { buildStackGeometry } from './stack-geometry.js';
import { isRowActionEnabled, resolveRowAction, secondaryActions } from '../actions/row-actions.js';
import { STACK_PAINT, COMPONENT_PAINT } from './paint-destinations.js';
import { resolveStackPalette } from './stack-palette.js';
import {
  UNDEFINED_OVERFLOW,
  resolveStackModel,
  selectStackQuantity,
  utilizationPercent,
} from './stack-quantities.js';

const COLOR_DISTANCE_THRESHOLD = 42;
const ZERO_EDGE_SAMPLE_EPSILON = 1e-4;
const TRACK_BACKGROUND_EXPRESSION = 'var(--secondary-background-color, #e8e8e8)';
const NO_LEGEND_ENTRIES = Object.freeze([]);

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

function labelAppearance(paintColor, uniform, opacity, getTrackRgba) {
  const opaque = paintColor && (paintColor.alpha ?? 1) * opacity === 1;
  const track = paintColor && !opaque ? getTrackRgba() : null;
  const background = opaque ? paintColor : (track?.alpha === 1 ? blendOver(track, paintColor, opacity) : null);
  const light = useLightForeground(background);
  return {
    color: light ? '#fff' : '#000',
    backing: uniform && background ? 'transparent' : (light ? 'rgba(0,0,0,.58)' : 'rgba(255,255,255,.58)'),
  };
}

function segmentLabelCandidates(fields, name, reading) {
  const value = fields.show_value ? reading.number : '';
  const unit = fields.show_unit ? reading.unit : '';
  const quantity = value && unit ? reading.text : value || unit;
  return [...new Set([[fields.show_name ? name : '', quantity].filter(Boolean).join(' '), quantity, value].filter(Boolean))];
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

function buildStackMarkers({ stackConfig, hass, model, decimal, legendEntries, historicalExtrema, path }) {
  const { min, max, direction } = model.scale;
  const targets = resolveDirectionalTargets(stackConfig, hass, min, max);
  const presentation = {
    min, max, direction,
    unit: model.effectiveUnit ?? '',
    decimal,
    locale: hass?.locale ?? null,
    legendEntries,
  };
  const markers = buildTargetMarkerModels(targets, presentation);
  const diagnostics = targets.diagnostics.map(issue => ({ ...issue, path: `${path}.target` }));
  for (const key of ['peak', 'floor']) {
    const config = stackConfig[`${key}_marker`];
    if (!config?.show) continue;
    const source = historicalMarkerSource(stackConfig, key);
    const { unit } = readNumericEntitySource(hass, source);
    const result = historicalExtrema?.[key];
    const markerPath = `${path}.${key}`;
    // D23 compares even an explicit formatting Unit. Never convert or change
    // the shared observation, which can still be valid for another bar.
    const mismatch = unit && presentation.unit && unit !== presentation.unit;
    if (mismatch) diagnostics.push({
      code: 'stacks.extrema.unit_incompatible', severity: 'warning', path: markerPath, entity: source.entity,
      message: `${key === 'peak' ? 'Peak' : 'Floor'} is hidden. Incompatible units (${presentation.unit}, ${unit}).`,
    });
    const state = buildExtremumMarker(key, config, mismatch ? { ...result, status: 'incompatible' } : result, presentation);
    markers.push(state.marker);
    for (const issue of historyMarkerDiagnostics(source.entity, key, state, markerPath)) {
      const attribute = source.attribute ? ` · ${source.attribute}` : '';
      diagnostics.push({ ...issue, area: `${stackConfig.name ?? 'Stack'} · ${issue.area}${attribute}` });
    }
  }
  markers.push(...buildGenericMarkerModels(stackConfig.generic_markers, hass, presentation));
  return {
    markers, diagnostics,
    markerLaneOccupancy: getMarkerLaneOccupancy(stackConfig),
    markerLabelLaneOccupancy: getMarkerLabelLaneOccupancy(stackConfig),
  };
}

function utilizationPresentation(value, decimal, locale) {
  if (value === UNDEFINED_OVERFLOW) return createTextPresentation('overflow');
  const presentation = createNumericPresentation(value, '%', decimal, locale);
  if (value !== null) presentation.text = `${presentation.number}%`;
  return presentation;
}

function quantityPresentation(model, decimal, locale, quantity = model.displayQuantity) {
  const value = selectStackQuantity(model, quantity);
  return quantity.startsWith('utilization')
    ? utilizationPresentation(value, decimal, locale)
    : createNumericPresentation(value, model.effectiveUnit, decimal, locale);
}

export function stackLegendSummary(model, decimal, locale) {
  const bipolar = model.scale.min < 0 && model.scale.max > 0;
  const format = key => {
    // Only the bipolar Overall cell combines both sides. D17 still selects the higher side.
    if (bipolar && key === 'utilization') {
      const { magnitude, capacity } = model.quantities;
      return utilizationPresentation(utilizationPercent(magnitude, capacity), decimal, locale).text;
    }
    return quantityPresentation(model, decimal, locale, key).text;
  };
  return ['capacity', 'available', 'utilization'].map(key => ({
    id: key,
    value: format(key),
    ...(bipolar ? { positive: format(`${key}.positive`), negative: format(`${key}.negative`) } : {}),
  }));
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
  cardActions = cardConfig,
  previousScale = null,
  host = null,
  paintState,
  previousPalette = null,
  historicalExtrema,
  showLegend = false,
  legendStates,
} = {}) {
  const model = resolveStackModel({
    hass,
    config: stackConfig,
    previousScale,
    componentStates: legendStates,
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

  const { themeReads, resolveColor } = createPaintColorResolver(host);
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

  const ranges = buildRangeLayers({
    config: stackConfig, hass, scale, unit: model.effectiveUnit, paintState, resolveColor, path, showLegend, legendStates,
  });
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
    const { paintStyle, color, uniformColor } = compilePaintLayer(paint, options);
    if (record.authored) paintInfo.set(segment.id, { paint, samplePercent, color });
    const layer = {
      id: segment.id,
      componentIndex: segment.componentIndex,
      zIndex: 1,
      paintStyle,
      revealStyle: getStaticLayerRevealStyle({
        start: segment.startPct,
        end: segment.endPct,
        hidden: false,
      }, getCompositionCornerRadii(segment, paintedStart, paintedEnd)),
    };
    paintLayers.push(layer);
    segmentPaintInfo.set(segment.id, { paint, samplePercent, color, uniformColor, paintStyle, segment, layer });
  }

  const zeroScalePct = proportional ? null : toScalePct(0, min, max);
  const zeroInside = !proportional && min < 0 && max > 0
    && Number.isFinite(zeroScalePct) && zeroScalePct > 0 && zeroScalePct < 100;
  let zeroSeparator = null;
  const getTrackRgba = () => {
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
    return palette.trackRgba;
  };
  if (zeroInside) {
    const trackRgba = getTrackRgba();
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
        zIndex: 1,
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

  const primary = quantityPresentation(model, stackConfig.formatting?.decimal, hass?.locale ?? null);
  const state = proportional ? resolveCompositionState(model, geometry) : null;
  const animated = cardConfig?.bar?.animated !== false;
  const layout = stackConfig.layout ?? cardConfig?.layout ?? {};
  const fields = stackConfig.segment_labels;
  const showLabels = layout.label?.position !== 'inside' && fields
    && (fields.show_name || fields.show_value || fields.show_unit);
  const legendEntries = showLegend ? [] : NO_LEGEND_ENTRIES;
  const segmentLabels = [];
  const stackName = stackConfig.name ?? 'Stack';
  const actions = secondaryActions(cardActions, stackConfig, stackName);
  if (showLegend || paintedSegments.length) {
    for (const [index, component] of model.components.entries()) {
      const id = component.available ? `available:${component.index}` : component.key;
      const info = segmentPaintInfo.get(id);
      if (!showLegend && !info) continue;
      const name = component.name ?? (component.available
        ? (component.configuredSide === 'negative' ? 'Available (negative)' : 'Available') : null);
      const label = name ?? component.entityId ?? `Component ${component.index + 1}`;
      if (info) {
        const source = stackConfig.components[index];
        if (isRowActionEnabled(resolveRowAction(cardActions, stackConfig, 'tap_action', {
          component: source, hasEntity: !!component.entityId,
        }))) info.layer.actionLabel = label;
        secondaryActions(cardActions, stackConfig, `${stackName} / ${label}`, source, actions);
      }
      if (!showLegend && !showLabels) continue;
      const reading = createNumericPresentation(component.signedValue, component.unit ?? model.declaredUnit,
        stackConfig.formatting?.decimal, hass?.locale);
      if (showLegend) {
        const record = componentPaints.get(component.index);
        const paint = record.authored ? record.paint : palette.paints[component.index];
        const paintStyle = info?.paintStyle ?? compilePaintLayer(paint, { ...scale, resolveColor }).paintStyle;
        const status = !component.geometryApplicable ? 'Not applicable'
          : component.known && !component.modeValid ? 'Invalid contribution'
          : !model.geometryEligible && component.included && component.unit ? 'Incompatible units' : '';
        const value = component.known ? reading.text : 'Unavailable';
        legendEntries.push({ id: component.key, kind: 'component', layerId: id,
          name: label, paintStyle,
          value: status ? `${value} · ${status}` : value });
      }
      if (!showLabels || !info) continue;
      const candidates = segmentLabelCandidates(fields, name, reading);
      if (!candidates.length) continue;
      const uniform = info.color ?? info.uniformColor;
      const sample = uniform ?? sampleCompiledPaint(info.paint, {
        ...scale, samplePercent: projectScalePercent((info.segment.startPct + info.segment.endPct) / 2, direction), resolveColor,
      });
      const rgba = concreteColorToRgba(resolveColor(sample), resolveColor);
      const appearance = labelAppearance(rgba, Boolean(uniform) && !ranges?.outlines.length, paintOpacityFraction(info.paint.opacity), getTrackRgba);
      segmentLabels.push({ id, start: info.segment.startPct, end: info.segment.endPct, candidates, ...appearance });
    }
  }
  if (ranges?.legendEntries) legendEntries.push(...ranges.legendEntries);
  const markerView = proportional
    ? { markers: [], markerLaneOccupancy: {}, markerLabelLaneOccupancy: {}, diagnostics: [] }
    : buildStackMarkers({ stackConfig, hass, model, historicalExtrema, path, legendEntries: showLegend ? legendEntries : null,
      decimal: stackConfig.formatting?.decimal ?? cardConfig?.formatting?.decimal ?? null });
  const overflow = geometry.overflow ?? model.overflow;
  const physicalOrder = [...paintedSegments].sort((a, b) => a.startPct - b.startPct);
  const arrangement = physicalOrder.map((segment, index) => [
    segment.id,
    segment.side,
    samePercent(segment.startPct, physicalOrder[index - 1]?.endPct),
    samePercent(segment.startPct, paintedStart),
    samePercent(segment.endPct, paintedEnd),
  ]);
  const sharedLimitSides = geometry.diagnostics.filter(diagnostic => diagnostic.sharesCapacityLimit)
    .map(diagnostic => diagnostic.side);
  const geometryMessages = geometry.diagnostics.filter(diagnostic => !diagnostic.sharesCapacityLimit).map(diagnostic => {
    if (diagnostic.code !== 'stacks.capacity.overflow' || !sharedLimitSides.length) return diagnostic;
    const side = sharedLimitSides.length < diagnostic.sides.length ? ` on the ${sharedLimitSides[0]} side` : '';
    return { ...diagnostic, message: `${diagnostic.message} Some Components${side} are not fully visible on the Scale.` };
  });

  return {
    model,
    geometry,
    compositionState: state,
    missingIndicators,
    scale: model.scale,
    direction,
    name: stackName,
    icon: stackConfig.icon ?? null,
    primary,
    secondaryActions: actions,
    legendEntries,
    segmentLabels,
    barModel: {
      ranges,
      animated,
      fill: {
        needleMode: false,
        stackArrangement: JSON.stringify([
          direction, state, overflow?.positive === true, overflow?.negative === true,
          zeroSeparator, arrangement,
        ]),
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
    diagnostics: [...model.diagnostics, ...geometryMessages, ...markerView.diagnostics, ...palette.diagnostics, ...(ranges?.diagnostics ?? [])]
      .map(diagnostic => ({ ...diagnostic, stackName })),
  };
}

// Actual-mode stack presentation model.
//
// Consumes the accepted S2 quantity model and S3 geometry. This module owns the
// bar renderer model (component Paint layers, separators, markers) and the
// primary presentation. It never resolves quantities, re-applies percentages or
// recomputes completeness/overflow. Proportional composition is S4.

import { normalizeDirectionalTargets } from '../config/normalize.js';
import { getNormalizedResolvableNumericValue, resolveEntitySource } from '../config/resolve.js';
import { getFiniteNumber } from '../config/values.js';
import {
  createMarkerLabelPresentation,
  createNumericPresentation,
  createTextPresentation,
  formatDisplayWithUnit,
  formatNumericDisplay,
} from '../utils/format.js';
import { getStaticLayerRevealStyle } from './bar-render-model.js';
import { compilePaintLayer, sampleCompiledPaint } from './paint-compiler.js';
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
import { buildActualStackGeometry } from './stack-geometry.js';
import { STACK_PAINT, COMPONENT_PAINT } from './paint-destinations.js';
import { resolveStackPalette } from './stack-palette.js';
import {
  UNDEFINED_OVERFLOW,
  resolveStackModel,
  selectStackQuantity,
  stackQuantityField,
} from './stack-quantities.js';

const COLOR_DISTANCE_THRESHOLD = 42;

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

function primaryPresentation(model, stackConfig, field, locale = null) {
  const value = selectStackQuantity(model, stackConfig.display?.quantity);
  const decimal = stackConfig.formatting?.decimal ?? null;
  const utilization = field.startsWith('utilization');
  if (value === UNDEFINED_OVERFLOW) return createTextPresentation('overflow');
  if (value === null) return createTextPresentation('unavailable');
  const number = formatNumericDisplay(value, decimal, locale);
  if (utilization) return { value, number, unit: '%', text: `${number}%` };
  const unit = model.effectiveUnit ?? '';
  return { value, number, unit, text: formatDisplayWithUnit(number, unit) };
}

/**
 * Build the actual-mode stack row/view model.
 * Returns `null` for a stack without a valid actual quantity model.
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
  if (!model || model.mode !== 'actual') return null;

  const path = `stacks[${stackConfig.stack_index ?? 0}]`;
  const geometry = buildActualStackGeometry({ model, pathPrefix: path });
  const stackPaint = paintState.scopes.get(stackConfig).records.get(STACK_PAINT.id);
  const componentPaints = new Map(stackConfig.components.map(component => [
    component.index, paintState.scopes.get(component).records.get(COMPONENT_PAINT.id),
  ]));
  const { min, max, direction } = model.scale;
  const scale = { minValue: min, maxValue: max, scaleDirection: direction };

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
  if (previousPalette?.min === min && previousPalette.max === max) {
    palette = previousPalette;
  } else {
    palette = resolveStackPalette({
      stack: stackPaint, components: componentPaints, slots: stackConfig.component_slots,
      scale: model.scale, resolveColor,
    });
    palette.themeReads = [...themeReads];
    themeReads.clear();
  }

  const paintInfo = new Map();
  const paintLayers = [];
  for (const segment of geometry.segments) {
    if (!segment.painted) continue;
    const record = componentPaints.get(segment.componentIndex);
    const paint = record.authored ? record.paint : palette.paints[segment.componentIndex];
    const samplePercent = toScalePct(segment.midValue, min, max);
    const options = { ...scale, samplePercent, ...(paint.solid_fill ? { resolveColor } : {}) };
    const { paintStyle, color } = compilePaintLayer(paint, options);
    if (record.authored) paintInfo.set(segment.id, { paint, samplePercent, color });
    paintLayers.push({
      id: segment.id,
      zIndex: 1,
      paintStyle,
      revealStyle: getStaticLayerRevealStyle({ start: segment.startPct, end: segment.endPct, hidden: false }),
    });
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

  for (const edge of geometry.clipEdges ?? []) {
    paintLayers.push({
      id: `clip-cue:${edge}`,
      zIndex: 3,
      paintStyle: `display:block;left:${edge === 'left' ? 5 : 'auto'};right:${edge === 'right' ? 5 : 'auto'};top:0;bottom:0;width:3px;opacity:0.78;background:repeating-linear-gradient(180deg,#ffffff 0 4px,#111111 4px 8px);`,
      revealStyle: '',
    });
  }

  const field = stackQuantityField(stackConfig.display?.quantity);
  const primary = primaryPresentation(model, stackConfig, field, hass?.locale ?? null);
  const markerView = buildStackMarkers({ stackConfig, cardConfig, hass, model });
  const animated = cardConfig?.bar?.animated !== false;
  const layout = cardConfig?.layout ?? {};

  return {
    model,
    geometry,
    scale: model.scale,
    direction,
    name: stackConfig.name ?? 'Stack',
    icon: stackConfig.icon ?? null,
    field,
    primary,
    barModel: {
      animated,
      fill: {
        needleMode: false,
        paintLayers,
        paintStyle: paintLayers[0]?.paintStyle ?? 'display:none;',
        revealStyle: 'display:block;',
      },
      baseline: { configured: false, percent: null, positionPercent: null, scalePercent: null },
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
    themeReads: [...palette.themeReads, ...themeReads],
    palette,
    attributes: {
      baseHeight: layout.height ?? 38,
      heightExplicit: layout.height_explicit === true,
      barAnimated: animated,
    },
    diagnostics: [...model.diagnostics, ...geometry.diagnostics, ...markerView.diagnostics, ...palette.diagnostics],
  };
}

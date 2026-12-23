import { getConfiguredTargetMarkers, hasTargetSource } from '../config/directional-targets.js';
import { getNormalizedResolvableNumericValue, resolveEntitySource } from '../config/resolve.js';
import { getFiniteNumber } from '../config/values.js';
import { createMarkerLabelPresentation, createNumericPresentation } from '../utils/format.js';
import { projectScalePercent, toScalePct } from './scale-projection.js';

const MARKER_SHAPES = new Set(['circle', 'diamond', 'triangle', 'chevron', 'arrow', 'pin']);

export function normalizeMarkerShape(value, fallback = 'circle') {
  return MARKER_SHAPES.has(value) ? value : fallback;
}

export function createMarkerModel({
  id,
  type,
  value = null,
  position = null,
  lane,
  visible = false,
  color = null,
  label = null,
  labelVisible = false,
  shape = 'circle',
  direction = 'inward',
  showMarker = true,
}) {
  return {
    id,
    type,
    value,
    position,
    lane,
    visible: visible === true,
    color,
    label,
    labelVisible: labelVisible === true,
    shape: normalizeMarkerShape(shape),
    direction,
    showMarker: showMarker !== false,
  };
}

export function hasMarkerLabelContent(label) {
  return !!(typeof label?.text === 'string' && label.text.trim())
    || label?.showValue !== false
    || label?.showUnit !== false;
}

// The Legend describes the resolved anchor, even when the track label hides
// its value or reads independent content from a second entity.
export function addMarkerLegendEntry({ legendEntries, unit, decimal, locale }, marker, name, precision, detail) {
  const { id, shape, lane, direction, color } = marker;
  const value = Number.isFinite(marker.value)
    ? createNumericPresentation(marker.value, unit, precision ?? decimal, locale).text
    : marker.historyStatus === 'pending' ? 'Loading' : 'Unavailable';
  legendEntries.push({ id, kind: 'marker', name, value, glyph: { shape, lane, direction, color },
    detail: detail && detail !== value ? detail : undefined });
}

export function buildTargetMarkerModels(targets, presentation) {
  const { min, max, direction, unit, decimal, locale, legendEntries } = presentation;
  return targets.markerSides.map(side => {
    const { marker, value } = targets[side];
    const enabled = marker?.enabled !== false;
    const visible = Number.isFinite(value);
    const options = { text: marker?.label_text, showValue: marker?.label_show_value, showUnit: marker?.label_show_unit };
    const model = createMarkerModel({
      id: side === 'above' ? 'target' : 'target-below',
      type: 'target',
      value,
      position: projectScalePercent(toScalePct(value, min, max), direction),
      lane: 'below',
      visible: enabled && visible,
      color: marker?.color,
      shape: marker?.shape ?? 'diamond',
      direction: marker?.direction,
      label: visible ? createMarkerLabelPresentation(value, unit,
        marker?.label_precision ?? marker?.label_decimal ?? decimal, options, locale) : null,
      labelVisible: enabled && marker?.show_label === true && hasMarkerLabelContent(options),
    });
    // The renderer retains a hidden placeholder when there is no Target.
    if (legendEntries && enabled && hasTargetSource(targets[side].source)) {
      const fallback = targets.markerSides.length === 1 ? 'Target' : side === 'above' ? 'Upper Target' : 'Lower Target';
      addMarkerLegendEntry(presentation, model, options.text || fallback, marker?.label_precision ?? marker?.label_decimal);
    }
    return model;
  });
}

export function buildGenericMarkerModels(markers, hass, presentation) {
  const { min, max, direction, unit, decimal, locale, legendEntries } = presentation;
  return (markers ?? []).filter(marker => marker.accepted).map(marker => {
    const value = getNormalizedResolvableNumericValue(hass, marker.source, min, max);
    const options = marker.label;
    const labelSource = options.entity ? resolveEntitySource(hass, options.entity, options.attribute) : null;
    const rawLabelValue = labelSource?.value;
    const cleanLabelValue = typeof rawLabelValue === 'string' ? rawLabelValue.trim() : rawLabelValue;
    const usableLabelValue = labelSource?.found && labelSource.available && labelSource.attributeFound
      && cleanLabelValue !== null && cleanLabelValue !== undefined && cleanLabelValue !== ''
      && !['unknown', 'unavailable'].includes(String(cleanLabelValue).trim().toLowerCase());
    const labelValue = options.entity
      ? usableLabelValue ? getFiniteNumber(cleanLabelValue) ?? String(cleanLabelValue) : null
      : value;
    const labelUnit = options.entity
      ? (usableLabelValue ? labelSource.stateObj?.attributes?.unit_of_measurement ?? '' : '')
      : unit;
    const label = options.show
      ? createMarkerLabelPresentation(labelValue, labelUnit, options.precision ?? decimal, options, locale)
      : null;
    const model = createMarkerModel({
      ...marker,
      type: 'generic',
      value,
      position: projectScalePercent(toScalePct(value, min, max), direction),
      visible: Number.isFinite(value),
      label,
      labelVisible: options.show && hasMarkerLabelContent(label),
    });
    if (legendEntries) {
      const content = options.entity && label ? [label.number, label.unit].filter(Boolean).join(' ') : '';
      addMarkerLegendEntry(presentation, model, options.text || `Reference ${marker.index + 1}`, options.precision, content);
    }
    return model;
  });
}

export function getMarkerLaneOccupancy(entityConfig) {
  const targetConfigs = getConfiguredTargetMarkers(entityConfig);
  const peakConfig = entityConfig?.peak_marker;
  const floorConfig = entityConfig?.floor_marker;
  const genericMarkers = (entityConfig?.generic_markers ?? []).filter((marker) => marker.accepted);
  return {
    below: targetConfigs.length > 0
      || floorConfig?.show === true
      || genericMarkers.some((marker) => marker.lane === 'below'),
    above: peakConfig?.show === true || genericMarkers.some((marker) => marker.lane === 'above'),
  };
}

export function getMarkerLabelLaneOccupancy(entityConfig) {
  const targetConfigs = getConfiguredTargetMarkers(entityConfig);
  const peakConfig = entityConfig?.peak_marker;
  const floorConfig = entityConfig?.floor_marker;
  const genericMarkers = (entityConfig?.generic_markers ?? []).filter((marker) => marker.accepted);
  return {
    below: targetConfigs.some(({ marker }) => marker?.show_label === true
      && hasMarkerLabelContent({ text: marker.label_text, showValue: marker.label_show_value, showUnit: marker.label_show_unit }))
      || (floorConfig?.show === true && floorConfig?.show_label === true
        && hasMarkerLabelContent({ text: floorConfig.label_text, showValue: floorConfig.label_show_value, showUnit: floorConfig.label_show_unit }))
      || genericMarkers.some((marker) => marker.lane === 'below' && marker.label?.show === true && hasMarkerLabelContent(marker.label)),
    above: (peakConfig?.show === true && peakConfig?.show_label === true
      && hasMarkerLabelContent({ text: peakConfig.label_text, showValue: peakConfig.label_show_value, showUnit: peakConfig.label_show_unit }))
      || genericMarkers.some((marker) => marker.lane === 'above' && marker.label?.show === true && hasMarkerLabelContent(marker.label)),
  };
}

export function buildMarkerModels({
  entityConfig,
  targetValue = null,
  targetPosition = null,
  targetPresentation = null,
  targetLabelPresentation = null,
  targetVisible = Number.isFinite(targetPosition),
  peakValue = null,
  peakPosition = null,
  peakPresentation = null,
  peakLabelPresentation = null,
  peakVisible = Number.isFinite(peakPosition),
  peakStatus = null,
  peakReason = null,
  floorValue = null,
  floorPosition = null,
  floorPresentation = null,
  floorLabelPresentation = null,
  floorVisible = Number.isFinite(floorPosition),
  floorStatus = null,
  floorReason = null,
}) {
  const targetConfig = entityConfig?.target_marker;
  const peakConfig = entityConfig?.peak_marker;
  const floorConfig = entityConfig?.floor_marker;
  const targetEnabled = targetConfig?.enabled !== false;

  return [
    createMarkerModel({
      id: 'target',
      type: 'target',
      value: targetValue,
      position: targetPosition,
      lane: 'below',
      visible: targetEnabled && targetVisible,
      color: targetConfig?.color ?? null,
      label: targetLabelPresentation ?? targetPresentation,
      labelVisible: targetEnabled && targetConfig?.show_label === true
        && hasMarkerLabelContent({ text: targetConfig.label_text, showValue: targetConfig.label_show_value, showUnit: targetConfig.label_show_unit }),
      shape: targetConfig?.shape ?? 'diamond',
      direction: targetConfig?.direction ?? 'inward',
    }),
    { ...createMarkerModel({
      id: 'floor',
      type: 'floor',
      value: floorValue,
      position: floorPosition,
      lane: 'below',
      visible: floorConfig?.show === true && floorVisible,
      color: floorConfig?.color ?? null,
      label: floorLabelPresentation ?? floorPresentation,
      labelVisible: floorConfig?.show === true && floorConfig?.show_label === true
        && hasMarkerLabelContent({ text: floorConfig.label_text, showValue: floorConfig.label_show_value, showUnit: floorConfig.label_show_unit }),
      shape: 'triangle',
      direction: floorConfig?.direction ?? 'inward',
    }), historyStatus: floorStatus, historyReason: floorReason },
    { ...createMarkerModel({
      id: 'peak',
      type: 'peak',
      value: peakValue,
      position: peakPosition,
      lane: 'above',
      visible: peakConfig?.show === true && peakVisible,
      color: peakConfig?.color ?? null,
      label: peakLabelPresentation ?? peakPresentation,
      labelVisible: peakConfig?.show === true && peakConfig?.show_label === true
        && hasMarkerLabelContent({ text: peakConfig.label_text, showValue: peakConfig.label_show_value, showUnit: peakConfig.label_show_unit }),
      shape: 'triangle',
      direction: peakConfig?.direction ?? 'inward',
    }), historyStatus: peakStatus, historyReason: peakReason },
  ];
}

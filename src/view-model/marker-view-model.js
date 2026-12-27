import { historyReason } from '../history/history-status.js';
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

// The same absolute Recorder value can be projected and labelled differently
// on every consuming row. Keep its status when the glyph is hidden.
export function buildExtremumMarker(key, config, result, presentation) {
  const { min, max, direction, unit, decimal, locale, legendEntries } = presentation;
  const enabled = config?.show === true;
  const status = result?.status ?? 'pending';
  const value = enabled && ['available', 'partial', 'stale'].includes(status) ? getFiniteNumber(result?.value) : null;
  const visible = Number.isFinite(value);
  const percent = toScalePct(value, min, max);
  const reason = enabled ? historyReason(result ?? { status }) : null;
  const window = result?.configuredWindow ?? config?.window;
  const digits = config?.label_decimal ?? decimal;
  const precision = config?.label_precision ?? digits;
  const options = { text: config?.label_text, showValue: config?.label_show_value, showUnit: config?.label_show_unit };
  const reading = visible ? createNumericPresentation(value, unit, digits, locale) : null;
  const label = visible ? createMarkerLabelPresentation(value, unit, precision, options, locale) : null;
  const marker = createMarkerModel({
    id: key, type: key, value, position: projectScalePercent(percent, direction),
    lane: key === 'peak' ? 'above' : 'below', visible, color: config?.color ?? null,
    label: label ?? reading, labelVisible: enabled && config.show_label === true && hasMarkerLabelContent(options),
    shape: 'triangle', direction: config?.direction ?? 'inward',
  });
  marker.historyStatus = status;
  marker.historyReason = reason;
  if (enabled && legendEntries) {
    const period = typeof window === 'string' ? window.replaceAll('_', ' ') : '';
    const detail = [period, status === 'pending' ? '' : reason].filter(Boolean).join(' · ');
    addMarkerLegendEntry(presentation, marker, options.text || (key === 'peak' ? 'Peak' : 'Floor'), precision, detail);
  }
  return { marker, reading, label, value, percent, visible, status, enabled, window, reason,
    windowHelperIssue: result?.windowHelperIssue ?? null };
}

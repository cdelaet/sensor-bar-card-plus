import { getNormalizedResolvableNumericValue, getResolvedScale, resolveEntityState, resolveFormattingUnit } from '../config/resolve.js';
import { getFiniteNumber } from '../config/normalize.js';
import { projectScalePercent, toScalePct } from './scale-projection.js';
import { historyDiagnostics, historyReason } from '../history/history-status.js';
import {
  createNumericPresentation,
  createMarkerLabelPresentation,
  createTextPresentation,
} from '../utils/format.js';
import {
  addMarkerLegendEntry,
  buildGenericMarkerModels,
  buildMarkerModels,
  buildTargetMarkerModels,
  getMarkerLabelLaneOccupancy,
  getMarkerLaneOccupancy,
} from './marker-view-model.js';
import { resolveDirectionalTargets } from './directional-targets.js';
import { getNeedleBorderColor } from './bar-render-model.js';

export function resolveEntityIcon(entityConfig, stateObj) {
  return entityConfig?.icon ?? stateObj?.attributes?.icon ?? getDefaultEntityIcon(stateObj, entityConfig?.entity);
}

export function getDefaultEntityIcon(stateObj, entityId = '') {
  const deviceClass = String(stateObj?.attributes?.device_class ?? '').trim();
  if (deviceClass) {
    const deviceClassIcons = {
      apparent_power: 'mdi:flash',
      battery: 'mdi:battery',
      carbon_dioxide: 'mdi:molecule-co2',
      current: 'mdi:current-ac',
      energy: 'mdi:lightning-bolt',
      gas: 'mdi:meter-gas',
      humidity: 'mdi:water-percent',
      monetary: 'mdi:cash',
      power: 'mdi:flash',
      pressure: 'mdi:gauge',
      temperature: 'mdi:thermometer',
      voltage: 'mdi:sine-wave',
      water: 'mdi:water',
      weight: 'mdi:weight',
      wind_speed: 'mdi:weather-windy',
    };
    if (deviceClassIcons[deviceClass]) {
      return deviceClassIcons[deviceClass];
    }
  }

  const domain = String(entityId || '').split('.')[0];
  const domainIcons = {
    sensor: 'mdi:eye',
    binary_sensor: 'mdi:radiobox-marked',
    switch: 'mdi:toggle-switch-variant',
    light: 'mdi:lightbulb',
  };
  return domainIcons[domain] ?? null;
}

function getNeedleState(entityConfig, scalePercent, positionPercent, baselinePercent) {
  const needle = entityConfig?.bar?.needle;
  if (!needle?.show || Number.isFinite(baselinePercent) || !Number.isFinite(scalePercent)) {
    const color = needle?.color ?? '#ffffff';
    return {
      show: false,
      percent: null,
      pct: null,
      color,
      borderColor: getNeedleBorderColor(color),
      edge: 'middle',
    };
  }

  const color = needle.color ?? '#ffffff';
  return {
    show: true,
    percent: scalePercent,
    pct: positionPercent,
    positionPercent,
    color,
    borderColor: getNeedleBorderColor(color),
    edge: positionPercent <= 0 ? 'left' : (positionPercent >= 100 ? 'right' : 'middle'),
  };
}

function getExtremumState(minValue, maxValue, result, enabled, window) {
  const value = enabled && ['available', 'partial', 'stale'].includes(result?.status)
    ? getFiniteNumber(result?.value) : null;
  return {
    value, percent: Number.isFinite(value) ? toScalePct(value, minValue, maxValue) : null,
    visible: Number.isFinite(value), status: result?.status ?? 'pending', enabled,
    window: result?.configuredWindow ?? window,
    windowHelperIssue: result?.windowHelperIssue ?? null,
    reason: enabled ? historyReason(result ?? { status: 'pending' }) : null,
  };
}

// Transitions need the previous snapshot's geometry, without its presentation or history.
export function resolveRowGeometry(hass, entityConfig, entityState, previousScale) {
  const primarySource = resolveEntityState(entityState, entityConfig?.attribute);
  const numericValue = primarySource.available && primarySource.attributeFound
    ? getFiniteNumber(primarySource.value)
    : null;
  const { min: safeMin, max: safeMax } = getResolvedScale(hass, entityConfig?.scale, previousScale);
  const valuePercent = toScalePct(numericValue, safeMin, safeMax);
  const baselineValue = entityConfig?.baseline?.enabled === false
    ? null
    : getNormalizedResolvableNumericValue(hass, entityConfig?.baseline?.at, safeMin, safeMax);
  const baselinePercent = Number.isFinite(baselineValue) ? toScalePct(baselineValue, safeMin, safeMax) : null;
  return { primarySource, numericValue, min: safeMin, max: safeMax, valuePercent, baselineValue, baselinePercent };
}

export function buildRowViewModel(options) {
  const {
    hass,
    entityConfig,
    entityState,
    historicalExtrema,
    previousScale,
  } = options;

  const entityId = entityConfig?.entity ?? null;
  const {
    primarySource, numericValue, min: safeMin, max: safeMax, valuePercent, baselineValue, baselinePercent,
  } = resolveRowGeometry(hass, entityConfig, entityState, previousScale);
  const unavailableText = primarySource.found && !primarySource.available
    ? primarySource.stateObj?.state
    : null;
  const selectedValue = unavailableText ?? (primarySource.available && primarySource.attributeFound
    ? primarySource.value
    : '');
  const rawState = typeof selectedValue === 'string' || typeof selectedValue === 'number' || typeof selectedValue === 'boolean'
    ? selectedValue
    : '';
  const rawUnit = entityState?.attributes?.unit_of_measurement ?? '';
  const configuredUnit = resolveFormattingUnit(hass, entityConfig?.formatting?.unit);
  const targetUnit = configuredUnit ?? rawUnit ?? '';
  const scaleDirection = entityConfig?.scale?.direction ?? 'normal';
  const positionPercent = projectScalePercent(valuePercent, scaleDirection);
  const decimal = entityConfig?.formatting?.decimal ?? null;
  const numberLocale = hass?.locale ?? null;
  const primaryPresentation = numericValue === null && unavailableText === null
    ? createTextPresentation(rawState)
    : createNumericPresentation(numericValue, targetUnit, decimal, numberLocale);

  const targets = resolveDirectionalTargets(entityConfig, hass, safeMin, safeMax);
  const markerPresentation = {
    min: safeMin, max: safeMax, direction: scaleDirection, unit: targetUnit, decimal, locale: numberLocale,
    legendEntries: options.legendEntries,
  };
  const targetMarkers = buildTargetMarkerModels(targets, markerPresentation);
  const firstTarget = targetMarkers[0];
  const targetValue = firstTarget?.visible ? firstTarget.value : null;
  const targetPercent = targetValue !== null ? toScalePct(targetValue, safeMin, safeMax) : null;
  const targetPaintPercent = !targets.invalidOrdering && (entityConfig?.target_above?.legacy !== true
    || targets.above.marker?.enabled !== false) && Number.isFinite(targets.above.value)
    ? toScalePct(targets.above.value, safeMin, safeMax) : null;
  const targetBelowPaintPercent = !targets.invalidOrdering && Number.isFinite(targets.below.value)
    ? toScalePct(targets.below.value, safeMin, safeMax) : null;
  const targetPositionPercent = firstTarget?.position ?? null;
  const targetVisible = firstTarget?.visible ?? false;
  const targetPresentation = targetValue !== null
    ? createNumericPresentation(targetValue, targetUnit, targets[targets.markerSides[0]].marker?.label_decimal ?? decimal, numberLocale) : null;
  const targetLabelPresentation = firstTarget?.label;

  const baselinePositionPercent = projectScalePercent(baselinePercent, scaleDirection);
  const baselineVisible = Number.isFinite(baselineValue);

  const peakState = getExtremumState(safeMin, safeMax, historicalExtrema?.peak,
    entityConfig?.peak_marker?.show === true, entityConfig?.peak_marker?.window);
  const floorState = getExtremumState(safeMin, safeMax, historicalExtrema?.floor,
    entityConfig?.floor_marker?.show === true, entityConfig?.floor_marker?.window);
  const peakDecimal = entityConfig?.peak_marker?.label_decimal ?? decimal;
  const floorDecimal = entityConfig?.floor_marker?.label_decimal ?? decimal;
  const peakLabelPrecision = entityConfig?.peak_marker?.label_precision ?? peakDecimal;
  const floorLabelPrecision = entityConfig?.floor_marker?.label_precision ?? floorDecimal;
  const peakPresentation = peakState.visible
    ? createNumericPresentation(peakState.value, targetUnit, peakDecimal, numberLocale)
    : null;
  const floorPresentation = floorState.visible
    ? createNumericPresentation(floorState.value, targetUnit, floorDecimal, numberLocale)
    : null;
  const peakLabelPresentation = peakState.visible
    ? createMarkerLabelPresentation(peakState.value, targetUnit, peakLabelPrecision, {
      text: entityConfig?.peak_marker?.label_text,
      showValue: entityConfig?.peak_marker?.label_show_value,
      showUnit: entityConfig?.peak_marker?.label_show_unit,
    }, numberLocale)
    : null;
  const floorLabelPresentation = floorState.visible
    ? createMarkerLabelPresentation(floorState.value, targetUnit, floorLabelPrecision, {
      text: entityConfig?.floor_marker?.label_text,
      showValue: entityConfig?.floor_marker?.label_show_value,
      showUnit: entityConfig?.floor_marker?.label_show_unit,
    }, numberLocale)
    : null;
  const extremaMarkers = buildMarkerModels({
    entityConfig,
    peakValue: peakState.value,
    peakPosition: projectScalePercent(peakState.percent, scaleDirection),
    peakPresentation,
    peakLabelPresentation,
    peakVisible: peakState.visible,
    peakStatus: peakState.status,
    peakReason: peakState.reason,
    floorValue: floorState.value,
    floorPosition: projectScalePercent(floorState.percent, scaleDirection),
    floorPresentation,
    floorLabelPresentation,
    floorVisible: floorState.visible,
    floorStatus: floorState.status,
    floorReason: floorState.reason,
  }).filter(marker => marker.type !== 'target');
  if (options.legendEntries) {
    for (const [type, name, state, precision] of [['peak', 'Peak', peakState, peakLabelPrecision],
      ['floor', 'Floor', floorState, floorLabelPrecision]]) {
      if (!state.enabled) continue;
      const marker = extremaMarkers.find(item => item.type === type);
      const window = typeof state.window === 'string' ? state.window.replaceAll('_', ' ') : '';
      const detail = [window, state.status === 'pending' ? '' : state.reason].filter(Boolean).join(' · ');
      addMarkerLegendEntry(markerPresentation, marker, entityConfig[`${type}_marker`].label_text || name, precision, detail);
    }
  }
  const markers = [
    ...targetMarkers,
    ...extremaMarkers,
    ...buildGenericMarkerModels(entityConfig?.generic_markers, hass, markerPresentation),
  ];

  const name = entityConfig?.name ?? entityState?.attributes?.friendly_name;
  return {
    entityId,
    name: name ?? entityId,
    actionLabel: String(name ?? '').trim() || (entityConfig?.attribute ? `${entityId} (${entityConfig.attribute})` : entityId),
    icon: resolveEntityIcon(entityConfig, entityState),
    state: rawState,
    numericValue,
    rawUnit,
    effectiveUnit: configuredUnit || rawUnit,
    min: safeMin,
    max: safeMax,
    percent: valuePercent ?? 0,
    positionPercent,
    displayValue: primaryPresentation.number,
    displayUnit: primaryPresentation.unit,
    primaryPresentation,
    unit: primaryPresentation.unit,
    barColor: entityConfig?.bar?.paint?.color ?? entityConfig?.bar?.color ?? null,
    fillStyle: entityConfig?.bar?.paint?.fill_style ?? entityConfig?.bar?.fill_style ?? null,
    target: targetValue,
    targetPercent,
    targetPaintPercent,
    targetBelowPaintPercent,
    targetOrderingInvalid: targets.invalidOrdering,
    targetDiagnostics: targets.diagnostics,
    targetPositionPercent,
    targetDisplay: targetPresentation?.text ?? null,
    targetPresentation,
    targetLabelPresentation,
    targetVisible,
    baseline: baselineValue,
    baselinePercent,
    baselinePositionPercent,
    baselineVisible,
    peak: peakState.value,
    peakPercent: peakState.percent,
    peakDisplay: peakPresentation?.number ?? null,
    peakPresentation,
    peakLabelPresentation,
    peakVisible: peakState.visible,
    peakStatus: peakState.status,
    floor: floorState.value,
    floorPercent: floorState.percent,
    floorDisplay: floorPresentation?.number ?? null,
    floorPresentation,
    floorLabelPresentation,
    floorVisible: floorState.visible,
    floorStatus: floorState.status,
    historyDiagnostics: historyDiagnostics(entityId, peakState, floorState),
    markers,
    markerLaneOccupancy: getMarkerLaneOccupancy(entityConfig),
    markerLabelLaneOccupancy: getMarkerLabelLaneOccupancy(entityConfig),
    segments: entityConfig?.bar?.segments ?? null,
    gradientStops: entityConfig?.bar?.gradient_stops ?? null,
    needle: getNeedleState(entityConfig, valuePercent, positionPercent, baselinePercent),
    classes: {
      labelPosition: entityConfig?.layout?.label?.position ?? 'left',
      animated: entityConfig?.bar?.animated !== false,
    },
    attributes: {
      entity: entityId,
      baseHeight: entityConfig?.layout?.height ?? 38,
      heightExplicit: entityConfig?.layout?.height_explicit === true,
      barAnimated: entityConfig?.bar?.animated !== false,
    },
  };
}

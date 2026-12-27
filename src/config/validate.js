import { configuredWindowLabel } from '../history/history-status.js';
import { getTargetDirections } from './directional-targets.js';
import { normalizeLegendMode } from './stack-presentation.js';
import { BAR_PAINT, TARGET_BELOW_PAINT, createPaintInventory } from '../view-model/paint-destinations.js';
import {
  getFiniteNumber, looksLikeEntityId, UNSUPPORTED_EXTREMA_ALIASES, BAR_PAINT_DIAGNOSTICS,
  PAINT_PROPERTY_SOURCES,
} from './normalize.js';

function createDiagnostic(code, message, path, entity = null) {
  return { code, message, path, entity };
}

function getStaticFixedValue(resolvable) {
  if (!resolvable || resolvable.entity || Number.isFinite(resolvable.percent)) {
    return null;
  }
  return getFiniteNumber(resolvable.fixed ?? resolvable.value);
}

function addWarning(diagnostics, code, message, path, entity = null, editorOnly = false) {
  const issue = createDiagnostic(code, message, path, entity);
  if (editorOnly) issue.editorOnly = true;
  diagnostics.warnings.push(issue);
}

function addError(diagnostics, code, message, path) {
  diagnostics.errors.push({ ...createDiagnostic(code, message, path), severity: 'error' });
}

function validateUnsupportedExtremaAliases(diagnostics, config, path, entity = null) {
  for (const alias of config?.[UNSUPPORTED_EXTREMA_ALIASES] ?? []) {
    addWarning(diagnostics, 'markers.unsupported_extremum_alias',
      `Unsupported ${alias}; use ${alias.replace('_marker', '')} instead.`, `${path}.${alias}`, entity);
  }
}

function validateAttribute(diagnostics, source, path, entity = null) {
  if (source?.attribute_invalid) {
    addWarning(diagnostics, 'source.invalid_attribute', 'Attribute must be a non-empty string; using the entity state.', path, entity);
  }
}

function validateEntitySource(diagnostics, source, path, entity = null) {
  if (source?.entity_invalid) {
    addWarning(diagnostics, 'source.invalid_entity_source',
      'Use an entity ID or put id and attribute together inside entity.',
      path, entity);
  }
}

function validateScaleBounds(diagnostics, scale, path, entity = null) {
  if (scale?.min?.entity && scale?.max?.entity) {
    const hasFixed = (bound) => bound.fixed_explicit !== false
      && (bound.fixed ?? bound.value) !== null && (bound.fixed ?? bound.value) !== undefined;
    if (hasFixed(scale.min) !== hasFixed(scale.max)) {
      addWarning(diagnostics, 'scale.orphan_fixed_fallback',
        'Set both fixed limits. If either live limit is unavailable, the Scale falls back to 0–100.',
        `${path}.scale`, entity);
    }
  }
  const min = getStaticFixedValue(scale?.min);
  const max = getStaticFixedValue(scale?.max);
  if (Number.isFinite(min) && Number.isFinite(max) && min > max) {
    addWarning(diagnostics, 'scale.min_gt_max', 'Scale minimum exceeds maximum. Check both limits.', path, entity);
  }
}

function hasConfiguredResolvableValue(resolvable) {
  return !!resolvable && (
    Number.isFinite(getFiniteNumber(resolvable.fixed ?? resolvable.value))
    || Number.isFinite(resolvable.percent)
    || !!resolvable.entity
  );
}

function validateBaselineSuppressesNeedle(diagnostics, config, path, entity = null) {
  const needleEnabled = config?.bar?.needle?.show === true;
  const baselineConfigured = config?.baseline?.enabled !== false
    && hasConfiguredResolvableValue(config?.baseline?.at);

  if (needleEnabled && baselineConfigured) {
    addWarning(
      diagnostics,
      'baseline-suppresses-needle',
      'Baseline rendering suppresses the needle marker.',
      path,
      entity
    );
  }
}

function validateExtremumReset(diagnostics, config, path, entity = null) {
  for (const marker of ['peak_marker', 'floor_marker']) {
    if (config?.[marker]?.window_entity_invalid) {
      addWarning(diagnostics, `${marker}.invalid_window_entity`,
        'Window helper must be an input_select entity ID. The static window is the fallback.',
        `${path}.${marker === 'peak_marker' ? 'peak' : 'floor'}.window_entity`, entity);
    }
    // A null root setting retains its validation error, but an inheriting
    // row can have a valid default window. Do not reject that resolved period.
    if (config?.[marker]?.window_invalid && !config[marker].window_spec) {
      const name = marker === 'peak_marker' ? 'Peak' : 'Floor';
      const window = configuredWindowLabel(config[marker].window);
      diagnostics.errors.push({
        code: `${marker}.invalid_window`,
        severity: 'error',
        // Root defaults are checked again on each consuming row. A helper's
        // effective window is reported by the live marker adapter.
        editorOnly: path === 'card' || path.startsWith('stacks[') || !config[marker].show || !!config[marker].window_entity,
        path: `${path}.${marker}.window`,
        entity,
        area: `${name} marker · Configured window: ${window}`,
        window,
        message: `“${window}” is not a supported ${name} window. Set a valid static window.`,
      });
    }
  }
}

function validateMarkerDirections(diagnostics, config, path, entity = null) {
  for (const marker of ['target_marker', 'peak_marker', 'floor_marker']) {
    if (config?.[marker]?.direction_invalid) {
      addWarning(
        diagnostics,
        `${marker}.invalid_direction`,
        'Invalid marker direction; using inward.',
        `${path}.${marker === 'target_marker' ? 'target' : marker.replace('_marker', '')}.direction`,
        entity
      );
    }
  }
}

function validateBuiltinMarkerLabels(diagnostics, config, path, entity = null) {
  for (const [marker, publicKey] of [[config?.target_marker, 'target'], [config?.peak_marker, 'peak'], [config?.floor_marker, 'floor'],
    ...Object.entries(getTargetDirections(config)).map(([side, target]) => [target.marker, `target.when_${side}.marker`])]) {
    const labelPath = `${path}.${publicKey}.label`;
    if (marker?.label_invalid_show) addWarning(diagnostics, 'markers.invalid_label_show', 'Set label.show to true or false.', `${labelPath}.show`, entity);
    if (marker?.label_invalid_text) addWarning(diagnostics, 'markers.invalid_label_text', 'Marker label text must be a string; ignoring it.', `${labelPath}.text`, entity);
    if (marker?.label_invalid_show_value) addWarning(diagnostics, 'markers.invalid_label_show_value', 'Marker label show_value must be a boolean; using the inherited or default value.', `${labelPath}.show_value`, entity);
    if (marker?.label_invalid_show_unit) addWarning(diagnostics, 'markers.invalid_label_show_unit', 'Marker label show_unit must be a boolean; using the inherited or default value.', `${labelPath}.show_unit`, entity);
    if (marker?.label_invalid_precision) addWarning(diagnostics, 'markers.invalid_label_precision', 'Marker label precision must be a non-negative integer; using the inherited or row precision.', `${labelPath}.${marker.label_precision_key ?? 'precision'}`, entity);
    if (marker?.label_unsupported_unit) addWarning(diagnostics, 'markers.unsupported_label_unit', 'Marker label unit is no longer supported; use show_unit instead.', `${labelPath}.unit`, entity);
  }
}

function warnMarkerCapacity(diagnostics, marker, markerPath, entity = null, reportsCapacity = null) {
  if (marker.valid && !marker.accepted && (!reportsCapacity || reportsCapacity(marker))) {
    addWarning(diagnostics, 'markers.excess_capacity', 'This marker is not rendered because its lane already has four markers.', markerPath, entity);
  }
}

function validateGenericMarkers(diagnostics, markers, invalidList, path, entity = null, reportsCapacity = null) {
  if (invalidList) {
    addWarning(diagnostics, 'markers.invalid_list', 'Markers must be a list; ignoring the malformed value.', path, entity);
  }

  for (const marker of markers ?? []) {
    const markerPath = `${path}[${marker.index}]`;
    if (marker.malformed) {
      addWarning(diagnostics, 'markers.invalid_item', 'Marker must be an object; ignoring this item.', markerPath, entity);
      continue;
    }
    validateEntitySource(diagnostics, marker.source, `${markerPath}.at`, entity);
    if (marker.invalidSource && !marker.invalidPercentage && !marker.source?.entity_invalid) {
      addWarning(diagnostics, 'markers.invalid_source', 'Marker requires a valid fixed value, percentage, or entity source.', `${markerPath}.at`, entity);
    }
    if (marker.invalidPercentage) {
      addWarning(diagnostics, 'markers.invalid_percentage', 'Marker percentage must be between 0 and 100 inclusive.', `${markerPath}.at`, entity);
    }
    if (marker.invalidLane) {
      addWarning(diagnostics, 'markers.invalid_lane', 'Marker lane must be above or below; ignoring this marker.', `${markerPath}.lane`, entity);
    }
    if (marker.invalidShape) {
      addWarning(diagnostics, 'markers.invalid_shape', 'Invalid marker shape; using circle.', `${markerPath}.shape`, entity);
    }
    if (marker.invalidDirection) {
      addWarning(diagnostics, 'markers.invalid_direction', 'Invalid marker direction; using inward.', `${markerPath}.direction`, entity);
    }
    if (marker.invalidShowMarker) addWarning(diagnostics, 'markers.invalid_show_marker', 'Marker show_marker must be a boolean; using true.', `${markerPath}.show_marker`, entity);
    if (marker.label?.invalidEntity) addWarning(diagnostics, 'markers.invalid_label_entity', 'Invalid label source. Put id and attribute together inside label.entity. The marker value is the fallback.', `${markerPath}.label.entity`, entity);
    if (marker.label?.invalidShow) addWarning(diagnostics, 'markers.invalid_label_show', 'Set label.show to true or false.', `${markerPath}.label.show`, entity);
    if (marker.label?.invalidText) addWarning(diagnostics, 'markers.invalid_label_text', 'Marker label text must be a string; ignoring it.', `${markerPath}.label.text`, entity);
    if (marker.label?.invalidShowValue) addWarning(diagnostics, 'markers.invalid_label_show_value', 'Marker label show_value must be a boolean; using the inherited or default value.', `${markerPath}.label.show_value`, entity);
    if (marker.label?.invalidShowUnit) addWarning(diagnostics, 'markers.invalid_label_show_unit', 'Marker label show_unit must be a boolean; using the inherited or default value.', `${markerPath}.label.show_unit`, entity);
    if (marker.label?.invalidPrecision) addWarning(diagnostics, 'markers.invalid_label_precision', 'Marker label precision must be a non-negative integer; using the inherited or row precision.', `${markerPath}.label.${marker.label.invalidPrecisionKey ?? 'precision'}`, entity);
    if (marker.label?.unsupportedUnit) addWarning(diagnostics, 'markers.unsupported_label_unit', 'Marker label unit is no longer supported; use show_unit instead.', `${markerPath}.label.unit`, entity);
    warnMarkerCapacity(diagnostics, marker, markerPath, entity, reportsCapacity);
  }
}

function getStaticSegmentBound(boundary) {
  if (!boundary || boundary.entity || Number.isFinite(boundary.percent)) return null;
  return getFiniteNumber(boundary.fixed ?? boundary.value);
}

function validateSegments(diagnostics, segments, path, entity = null, checkStatic = true) {
  if (!Array.isArray(segments) || !segments.length) return;
  const staticSegments = [];

  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    const from = getStaticSegmentBound(segment?.from);
    const to = getStaticSegmentBound(segment?.to);
    const segmentPath = `${path}.segments[${index}]`;

    if (segment?.invalidBoundary === 'entity') {
      if (checkStatic) addWarning(diagnostics, 'segments.unsupported_entity_boundary', 'Entity-backed segment boundaries are not supported; ignoring this segment.', segmentPath, entity);
      continue;
    }
    if (segment?.invalidBoundary === 'malformed_percent') {
      if (checkStatic) addWarning(diagnostics, 'segments.invalid_percentage', 'Malformed percentage segment boundary; ignoring this segment.', segmentPath, entity);
      continue;
    }
    if (segment?.invalidBoundary) {
      if (checkStatic) addWarning(diagnostics, 'segments.invalid_boundary', 'Segment boundary must be a numeric value or a percentage such as "35%"; ignoring this segment.', segmentPath, entity);
      continue;
    }

    if (checkStatic && Number.isFinite(from) && Number.isFinite(to) && from > to) {
      addWarning(diagnostics, 'segments.from_gt_to', 'Segment ignored. Set its start below its end.', segmentPath, entity);
    }

    if (checkStatic && Number.isFinite(from) && Number.isFinite(to)) {
      staticSegments.push({ from, to, path: segmentPath });
    }
  }

  const sorted = [...staticSegments].sort((a, b) => a.from - b.from);
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (current.from < previous.to) {
      addWarning(diagnostics, 'segments.overlap', 'Fixed color bands overlap. Check their start and end values.', current.path, entity);
    }
  }
}

function validateGradientStops(diagnostics, stops, path, entity = null) {
  if (!Array.isArray(stops)) return;
  const seenPositions = new Set();
  for (let index = 0; index < stops.length; index += 1) {
    if (!stops[index] || typeof stops[index] !== 'object' || Array.isArray(stops[index])) {
      addWarning(diagnostics, 'gradient_stops.invalid_stop',
        'Gradient stop must be an object with a position and color; ignoring this stop.', `${path}.gradient_stops[${index}]`, entity);
      continue;
    }
    const pos = getFiniteNumber(stops[index].pos);
    const stopPath = `${path}.gradient_stops[${index}]`;
    if (typeof stops[index].color !== 'string' || !stops[index].color.trim()) {
      addWarning(diagnostics, 'gradient_stops.invalid_color',
        'Gradient stop color must be a non-empty CSS color; ignoring this stop.', stopPath, entity);
    }
    if (Number.isFinite(pos) && (pos < 0 || pos > 100)) {
      addWarning(
        diagnostics,
        'gradient_stops.outside_range',
        'Set the gradient stop position between 0% and 100%.',
        stopPath,
        entity
      );
    }
    if (Number.isFinite(pos)) {
      if (seenPositions.has(pos)) {
        addWarning(
          diagnostics,
          'duplicate-gradient-stop-position',
          'Multiple gradient stops use the same position value.',
          stopPath,
          entity
        );
      } else {
        seenPositions.add(pos);
      }
    }
  }
}

function paletteValidationSource(entry, property) {
  const source = entry.paint?.[PAINT_PROPERTY_SOURCES]?.[property];
  const groupedSource = `bar.paint.${property}`;
  if (source === groupedSource) return { path: `${entry.validationPath}.paint`, inherited: false };
  if (source === undefined && entry.parent?.paint?.[PAINT_PROPERTY_SOURCES]?.[property] === groupedSource) {
    return { path: 'card.bar.paint', inherited: true };
  }
  // Legacy diagnostics retain their existing resolved-scope paths and frequency.
  return { path: entry.validationPath, inherited: false };
}

function validatePaintDestination(diagnostics, entry, entity) {
  const { destination, container, paint, validationPath } = entry;
  const path = `${validationPath}.paint`;
  for (const issue of container?.[BAR_PAINT_DIAGNOSTICS] ?? []) {
    addWarning(diagnostics, `paint.${issue.kind === 'invalid' ? 'invalid_value' : 'legacy_conflict'}`,
      issue.kind === 'legacy_conflict' ? `Grouped paint overrides ${issue.legacyPath}.`
        : issue.property === 'opacity' ? 'Invalid opacity. Using 100%. Enter a number from 0 to 100.'
          : destination === TARGET_BELOW_PAINT ? 'Invalid Paint setting. This field uses its preset, inherited value or default.'
            : 'Invalid Paint setting. This field uses an older setting, its preset, an inherited value or the default.',
      `${path}${issue.property === null ? '' : `.${issue.property}`}`, entity);
  }
  if (destination === BAR_PAINT) {
    const segments = paletteValidationSource(entry, 'segments');
    validateSegments(diagnostics, container?.segments, segments.path, entity, !segments.inherited);
    const stops = paletteValidationSource(entry, 'gradient_stops');
    if (!stops.inherited) validateGradientStops(diagnostics, container?.gradient_stops, stops.path, entity);
  } else if (container?.paint) {
    const sources = paint[PAINT_PROPERTY_SOURCES];
    if (!destination.repeated || (paint !== entry.parent?.paint && sources?.segments)) {
      validateSegments(diagnostics, paint.segments, path, entity, true);
    }
    if (!destination.repeated || (paint !== entry.parent?.paint && sources?.gradient_stops)) {
      validateGradientStops(diagnostics, paint.gradient_stops, path, entity);
    }
  }
}

function validateRanges(diagnostics, config, path, entity = null) {
  if (config.ranges_invalid) {
    addWarning(diagnostics, 'ranges.invalid_structure', 'Ranges must be a list.', `${path}.ranges`, entity);
  }
  if (config.ranges_inherited) return;
  for (const range of config.range_definitions ?? []) {
    for (const endpoint of ['start', 'end']) {
      if (!range[endpoint]) addWarning(diagnostics, 'ranges.invalid_endpoint',
        `Range ${range.index + 1} needs a valid ${endpoint}. Use a number, 0–100%, or an Entity or Attribute with an optional number or percentage fallback.`,
        `${path}.ranges[${range.index}].${endpoint}`, entity);
    }
  }
}

function validateConfigScope(diagnostics, config, path, entity = null) {
  validateRanges(diagnostics, config, path, entity);
  if (config.formatting?.unit_invalid) {
    addWarning(diagnostics, 'formatting.invalid_unit',
      'Unit must be text or an Entity source with optional fixed text.', `${path}.formatting.unit`, entity);
  }
  if (config?.scale?.direction_invalid) {
    addWarning(diagnostics, 'scale.invalid_direction',
      'Scale direction must be `normal` or `reverse`; using the inherited or default direction.',
      `${path}.scale.direction`, entity);
  }
  if (config?.bar?.direction_invalid) {
    addWarning(diagnostics, 'bar.invalid_direction',
      'Bar direction must be `normal` or `reverse`; using the inherited or default direction.',
      `${path}.bar.direction`, entity);
  }
  validateAttribute(diagnostics, config, `${path}.attribute`, entity);
  validateAttribute(diagnostics, config?.scale?.min, `${path}.scale.min.attribute`, entity);
  validateAttribute(diagnostics, config?.scale?.max, `${path}.scale.max.attribute`, entity);
  validateAttribute(diagnostics, config?.baseline?.at, `${path}.baseline.at.attribute`, entity);
  validateEntitySource(diagnostics, config?.scale?.min, `${path}.scale.min`, entity);
  validateEntitySource(diagnostics, config?.scale?.max, `${path}.scale.max`, entity);
  validateEntitySource(diagnostics, config?.baseline?.at, `${path}.baseline.at`, entity);
  validateScaleBounds(diagnostics, config?.scale, path, entity);
  const targetSourcePaths = new Set();
  for (const [side, target] of Object.entries(getTargetDirections(config))) {
    const sourcePath = `${path}.${target.sourcePath}`;
    if (!targetSourcePaths.has(sourcePath)) {
      targetSourcePaths.add(sourcePath);
      validateAttribute(diagnostics, target.source, `${sourcePath}.attribute`, entity);
      validateEntitySource(diagnostics, target.source, sourcePath, entity);
    }
    if (target.marker?.direction_invalid) addWarning(diagnostics, 'target_marker.invalid_direction',
      'Invalid marker direction; using inward.', `${path}.target.when_${side}.marker.direction`, entity);
  }
  if (config?.decimal_invalid === true) {
    addWarning(diagnostics, 'formatting.invalid_decimal',
      'Decimal places must be a whole number from 0 to 20; using default formatting.', `${path}.formatting.decimal`, entity);
  }
  validateBaselineSuppressesNeedle(diagnostics, config, path, entity);
  validateExtremumReset(diagnostics, config, path, entity);
  validateMarkerDirections(diagnostics, config, path, entity);
  validateBuiltinMarkerLabels(diagnostics, config, path, entity);
}

function validateSeasonalSettings(diagnostics, config) {
  if (config?.easter_eggs_invalid === true) {
    addWarning(diagnostics, 'easter_eggs.invalid_value',
      'easter_eggs must be one of never, random, always or forced. The card inherits the dashboard setting or the default random mode.',
      'easter_eggs');
  }
  if (config?.dashboard_settings_invalid === true) {
    addWarning(diagnostics, 'dashboard_settings.invalid_structure',
      'dashboard_settings must be an object. This card does not contribute dashboard settings.',
      'dashboard_settings');
  }
  if (config?.dashboard_settings_easter_eggs_invalid === true) {
    addWarning(diagnostics, 'dashboard_settings.easter_eggs_invalid_value',
      'dashboard_settings.easter_eggs must be one of never, random, always or forced. This definition is ignored and does not contribute a dashboard setting.',
      'dashboard_settings.easter_eggs');
  }
}

function validateStackComponent(diagnostics, component, path) {
  if (component.available_invalid) {
    addWarning(diagnostics, 'stacks.component.invalid_available',
      '`available` must be a boolean; the component is treated as a normal value component.', path);
  }
  if (component.available_ignores_value) {
    addWarning(diagnostics, 'stacks.component.available_ignores_value',
      'A computed Available component ignores its `value` source.', path);
  }
  if (component.side_invalid) {
    addWarning(diagnostics, 'stacks.component.invalid_available_side',
      'Available side must be `positive` or `negative`; the positive side is used.', path);
  }
  if (component.available_position_ignored) {
    addWarning(diagnostics, 'stacks.component.available_position_ignored',
      'Available is always placed at the outer end of its side; `position` is ignored.', path);
  }
  if (component.side_not_applicable) {
    addWarning(diagnostics, 'stacks.component.side_not_applicable',
      '`side` applies only to Available components; the configured side is ignored.', path);
  }
  if (component.position_invalid) {
    addWarning(diagnostics, 'position.invalid',
      'Use first, last or a positive whole number for Component position.', `${path}.position`);
  }
  const source = component.source;
  if (!source || component.available) return;
  if (source.invalid_source) {
    addWarning(diagnostics, 'stacks.component.invalid_source',
      'A component needs one value source: `fixed`, `entity` or `percent`.', `${path}.value`);
  }
  if (source.ambiguous) {
    addWarning(diagnostics, 'stacks.component.ambiguous_source',
      'Choose one Component source. Priority is entity, then fixed, then percent. The others are ignored.', `${path}.value`);
  }
  if (source.entity_invalid) {
    addWarning(diagnostics, 'stacks.component.invalid_entity',
      'Entity source must be an entity ID or `{ id, attribute }`; sibling `attribute` is not supported.',
      `${path}.value`);
  }
  if (source.fixed_invalid) {
    addWarning(diagnostics, 'stacks.component.invalid_fixed',
      'Fixed component value must be a finite number; the component stays unknown until corrected.',
      `${path}.value`);
  }
  if (source.percent_invalid) {
    addWarning(diagnostics, 'stacks.component.invalid_percent',
      'Component percent must be a finite number; the component stays unknown until corrected.',
      `${path}.value`);
  }
}

function hasConfiguredExtremum(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && value.enabled !== false && Object.keys(value).length > 0;
}

function validateProportionalApplicability(diagnostics, stack, path, config) {
  if (stack.mode !== 'proportional') return;

  // An authored threshold can be inapplicable even when it cannot resolve.
  const targets = Object.entries(getTargetDirections(stack)).filter(([, { marker, source }]) =>
    marker?.enabled !== false && (source?.entity || Number.isFinite(source?.percent)
      || (source?.fixed != null && source.fixed !== '')));
  if (targets.length) {
    // A Stack can style an inherited threshold. Count only active directions,
    // so disabling one side does not turn the other into a local override.
    const local = Object.keys(stack.target ?? {}).some(key => key !== 'when_above' && key !== 'when_below')
      || targets.some(([side, target]) => target.sourceScope === 'local'
        || Object.keys(stack.target?.[`when_${side}`]?.marker ?? {}).length > 0);
    addWarning(diagnostics, 'stacks.proportional.target_not_applicable',
      'Target markers are not applicable to a proportional Stack and were ignored.', `${path}.target`, null, !local);
  }
  if ((stack.generic_markers ?? []).some((marker) => marker?.valid)) {
    addWarning(diagnostics, 'stacks.proportional.markers_not_applicable',
      'Generic markers are not applicable to a proportional Stack and were ignored.', `${path}.markers`, null, stack.markers_inherited);
  }
  if ((Array.isArray(stack.ranges) && stack.ranges.length)
    || (stack.ranges_inherited && Array.isArray(config?.ranges) && config.ranges.length)) {
    addWarning(diagnostics, 'stacks.proportional.ranges_not_applicable',
      'Ranges are not applicable to a proportional Stack and were ignored.', `${path}.ranges`, null, stack.ranges_inherited);
  }
  if (hasConfiguredExtremum(stack.peak)) {
    addWarning(diagnostics, 'stacks.proportional.peak_not_applicable',
      'Peak is not applicable to a proportional Stack and was ignored.', `${path}.peak`);
  }
  if (hasConfiguredExtremum(stack.floor)) {
    addWarning(diagnostics, 'stacks.proportional.floor_not_applicable',
      'Floor is not applicable to a proportional Stack and was ignored.', `${path}.floor`);
  }
}

function validateSort(diagnostics, path, { invalidBy, invalidDirection }) {
  if (!invalidBy && !invalidDirection) {
    addWarning(diagnostics, 'sort.invalid_structure',
      'Use a mapping for sort and a by key for each sorted collection. Keeping manual order.', path);
  }
  if (invalidBy) {
    addWarning(diagnostics, 'sort.invalid_by', path === 'card.sort.stacks'
      ? 'Sort Stacks by name, value, abs_value, magnitude or utilization. Keeping manual order.'
      : `Sort ${path === 'card.sort.entities' ? 'Entities' : 'Components'} by name, value or abs_value. Keeping manual order.`, path + '.by');
  }
  if (invalidDirection) {
    addWarning(diagnostics, 'sort.invalid_direction',
      'Use asc or desc for the sort direction. Keeping manual order.', path + '.direction');
  }
}

function validateBarPosition(diagnostics, config, scope, index, item) {
  const sort = config.sort?.[scope];
  const stack = scope === 'stacks';
  const entity = stack ? null : item.entity ?? null;
  const path = `${scope}[${index}].position`;
  if (item.position_invalid && (stack || entity || sort)) {
    addWarning(diagnostics, 'position.invalid',
      'Use first, last or a positive whole number for position.', path, entity);
  } else if (item.position != null && sort?.positions[index] === null) {
    if (item.position > sort.count) {
      addWarning(diagnostics, 'position.out_of_range',
        `Choose ${stack ? 'a Stack' : 'an Entity'} position from 1 to ${sort.count}. This bar is unpinned.`, path, entity);
    } else {
      addWarning(diagnostics, 'position.duplicate',
        `Multiple ${stack ? 'Stacks' : 'Entities'} claim this position. All bars sharing it are unpinned.`, path, entity);
    }
  }
}

function validateStackConfig(diagnostics, stack, path, config) {
  if (stack.mode_missing) {
    addError(diagnostics, 'stacks.mode.missing',
      'A stack requires an explicit `mode`: `actual` or `proportional`.', `${path}.mode`);
  } else if (stack.mode_invalid) {
    addError(diagnostics, 'stacks.mode.invalid',
      'Stack mode must be `actual` or `proportional`; no stack quantities are produced for this bar.',
      `${path}.mode`);
  }
  if (stack.display?.quantity_invalid) {
    addWarning(diagnostics, 'stacks.display.invalid_quantity',
      'Unknown Stack quantity. Using the signed total.', `${path}.display.quantity`);
  }
  if (stack.formatting.unit_invalid) {
    addWarning(diagnostics, 'stacks.formatting.invalid_unit',
      'Stack unit must be text or an Entity source with optional fixed text.', `${path}.formatting.unit`);
  }
  if (stack.order_invalid) {
    addWarning(diagnostics, 'order.invalid',
      '`order` must be a positive integer; the implicit order is used.', `${path}.order`);
  }
  if (stack.sort?.invalid) validateSort(diagnostics, `${path}.sort`, stack.sort.invalid);
  validateBarPosition(diagnostics, config, 'stacks', stack.stack_index, stack);
  if (stack.components_invalid_list) {
    addError(diagnostics, 'stacks.component.invalid_list',
      '`components` must be a list; no components were loaded.', `${path}.components`);
  }
  for (const index of stack.components_invalid_items ?? []) {
    addError(diagnostics, 'stacks.component.invalid_item',
      'A component must be an object; this entry is ignored.', `${path}.components[${index}]`);
  }
  for (const duplicate of stack.components_duplicate_available ?? []) {
    addWarning(diagnostics, 'stacks.component.duplicate_available',
      `Only one Available component is allowed per side; this ${duplicate.side} entry is ignored.`,
      `${path}.components[${duplicate.index}]`);
    if (duplicate.side_invalid) {
      addWarning(diagnostics, 'stacks.component.invalid_available_side',
        'Available side must be `positive` or `negative`; the positive side is used.',
        `${path}.components[${duplicate.index}]`);
    }
  }
  for (const component of stack.components ?? []) {
    validateStackComponent(diagnostics, component, `${path}.components[${component.index}]`);
  }
  const capacity = stack.capacity;
  if (capacity?.invalid_structure) {
    addWarning(diagnostics, 'stacks.capacity.invalid_structure',
      '`capacity` must be an object; both sides use the Scale-derived capacity.', `${path}.capacity`);
  }
  for (const side of ['positive', 'negative']) {
    const entry = capacity?.[side];
    if (!entry?.configured) continue;
    const source = entry.source;
    const sidePath = `${path}.capacity.${side}`;
    if (source.ambiguous) {
      addWarning(diagnostics, 'stacks.capacity.ambiguous_source',
        'Choose one capacity source. Priority is entity, then fixed, then percent. The others are ignored.',
        sidePath);
    }
    if (source.entity_invalid) {
      addWarning(diagnostics, 'stacks.capacity.invalid_entity',
        'Capacity entity source must be an entity ID or `{ id, attribute }`; the Scale-derived capacity is used.',
        sidePath);
    } else if (source.invalid_source || source.static_fallback) {
      addWarning(diagnostics, 'stacks.capacity.invalid_static',
        'Invalid capacity. Using the Scale-derived capacity for this side.', sidePath);
    }
  }
  if (stack.mode === 'actual') {
    for (const key of ['peak', 'floor']) {
      const field = stack[`${key}_marker`]?.invalid_source;
      if (field) addWarning(diagnostics, 'stacks.extrema.invalid_source',
        `Set a valid reference ${field === 'entity' ? 'Entity' : 'Attribute'} for ${key === 'peak' ? 'Peak' : 'Floor'}.`,
        `${path}.${key}.${field}`);
    }
    validateExtremumReset(diagnostics, stack, path);
    validateMarkerDirections(diagnostics, stack, path);
    validateBuiltinMarkerLabels(diagnostics, stack, path);
  }
  validateRanges(diagnostics, stack, path);
  if (stack.markers_inherited) {
    if (stack.mode === 'actual') {
      for (const marker of stack.generic_markers ?? []) {
        warnMarkerCapacity(diagnostics, marker, `${path}.markers[${marker.index}]`);
      }
    }
  } else {
    validateGenericMarkers(diagnostics, stack.generic_markers, stack.generic_markers_invalid,
      `${path}.markers`, null, () => stack.mode === 'actual');
  }
  const cardDirectionAuthored = config?.bar?.direction_authored === true;
  const stackDirectionAuthored = stack.bar !== null
    && typeof stack.bar === 'object'
    && Object.prototype.hasOwnProperty.call(stack.bar, 'direction');
  if (cardDirectionAuthored || stackDirectionAuthored) {
    addWarning(diagnostics, 'stacks.bar_direction_not_applicable',
      'Bar direction is not applicable to a Stack and was ignored.', `${path}.bar.direction`, null, !stackDirectionAuthored);
  }
  validateProportionalApplicability(diagnostics, stack, path, config);
}

function validateOrderUniqueness(diagnostics, entries) {
  const seen = new Map();
  for (const entry of entries) {
    if (entry.invalid || !Number.isFinite(entry.order)) continue;
    if (seen.has(entry.order)) {
      addWarning(diagnostics, 'order.duplicate',
        `Order ${entry.order} is also used by ${seen.get(entry.order)}; the tie is resolved deterministically by collection and declaration order.`,
        `${entry.path}.order`);
    } else {
      seen.set(entry.order, entry.path);
    }
  }
}

function validateBarLegend(diagnostics, { legend, entity }, path) {
  if (legend !== undefined && typeof legend !== 'boolean') {
    addWarning(diagnostics, 'legend.invalid_participation',
      'Use true or false for this bar’s Legend setting. Using Automatic.', `${path}.legend`, entity);
  }
}

export function validateNormalizedConfig(config, paintInventory = createPaintInventory(config)) {
  const diagnostics = {
    warnings: [],
    errors: [],
  };

  if (!config || typeof config !== 'object') {
    return diagnostics;
  }

  if (config.legend !== undefined && (!config.legend || typeof config.legend !== 'object' || Array.isArray(config.legend))) {
    addWarning(diagnostics, 'legend.invalid_structure', 'Set Legend mode to off, collapsed, compact or expanded inside legend. Using Automatic.', 'card.legend');
  } else if (config.legend?.mode !== undefined && !normalizeLegendMode(config.legend.mode)) {
    addWarning(diagnostics, 'legend.invalid_mode', 'Use off, collapsed, compact or expanded. Using Automatic.', 'card.legend.mode');
  }
  for (const issue of config.sort?.invalid ?? []) validateSort(diagnostics, issue.path, issue);
  if (config.entities_invalid === true) {
    addError(diagnostics, 'entities.invalid_structure',
      'Entities must be a list; no entity rows were loaded.', 'entities');
  }
  for (const scope of paintInventory.scopes) {
    if (scope.type === 'entity' && !scope.entity) continue;
    // The Feature's single Paint scope uses the existing root validation path.
    const entity = scope.type === 'entity' ? scope.entity : null;
    for (const entry of scope.destinations) validatePaintDestination(diagnostics, entry, entity);
  }
  validateConfigScope(diagnostics, config, 'card');
  validateUnsupportedExtremaAliases(diagnostics, config, 'card');
  const entities = Array.isArray(config.entities) ? config.entities : [];
  const inheritingEntities = entities.filter(row => looksLikeEntityId(row?.entity)
    && !Object.prototype.hasOwnProperty.call(row, 'markers'));
  // Keep authoring issues at the Card path. A capacity note describes a
  // rejection only when an ordinary row actually inherits that result.
  validateGenericMarkers(diagnostics, config.generic_markers, config.generic_markers_invalid, 'markers', null,
    marker => inheritingEntities.some(row => row.generic_markers?.[marker.index]?.accepted === false));
  validateSeasonalSettings(diagnostics, config);

  for (let index = 0; index < entities.length; index += 1) {
    const entityConfig = entities[index];
    const entityId = entityConfig?.entity ?? null;
    const path = `entities[${index}]`;
    validateUnsupportedExtremaAliases(diagnostics, entityConfig, path, entityId);
    validateBarLegend(diagnostics, entityConfig, path);
    validateBarPosition(diagnostics, config, 'entities', index, entityConfig);

    if (!entityId) {
      addWarning(diagnostics, 'entities.missing_entity', `Row ${index + 1} needs an entity ID.`, path, null);
      continue;
    }

    if (entityConfig?.entity_invalid === true || !looksLikeEntityId(entityId)) {
      addWarning(diagnostics, 'entities.invalid_entity',
        'Entity ID must use the domain.object_id form; this row remains unresolved until corrected.',
        `${path}.entity`, entityId);
    }

    validateConfigScope(diagnostics, entityConfig, path, entityId);
    if (entityConfig.order_invalid) {
      addWarning(diagnostics, 'order.invalid',
        '`order` must be a positive integer; the implicit order is used.', `${path}.order`, entityId);
    }
    if (Object.prototype.hasOwnProperty.call(entityConfig, 'markers')) {
      validateGenericMarkers(
        diagnostics,
        entityConfig.generic_markers,
        entityConfig.generic_markers_invalid,
        `${path}.markers`,
        entityId
      );
    } else {
      const inheritedOverflow = (entityConfig.generic_markers ?? []).filter((marker) =>
        marker.valid && !marker.accepted && config.generic_markers?.[marker.index]?.accepted === true
      );
      if (inheritedOverflow.length) {
        validateGenericMarkers(diagnostics, inheritedOverflow, false, `${path}.markers`, entityId);
      }
    }
  }

  if (config.stacks_invalid === true) {
    addError(diagnostics, 'stacks.invalid_structure',
      'Stacks must be a list; no stack bars were loaded.', 'stacks');
  }
  for (const index of config.stacks_invalid_items ?? []) {
    addError(diagnostics, 'stacks.invalid_item',
      'A stack must be an object; this entry is ignored.', `stacks[${index}]`);
  }
  const stacks = Array.isArray(config.stacks) ? config.stacks : [];
  for (const stack of stacks) {
    validateBarLegend(diagnostics, stack, `stacks[${stack.stack_index}]`);
    validateStackConfig(diagnostics, stack, `stacks[${stack.stack_index}]`, config);
  }

  validateOrderUniqueness(diagnostics, [
    ...entities.map((entityConfig, index) => ({
      order: entityConfig.order,
      invalid: entityConfig.order_invalid === true,
      path: `entities[${index}]`,
    })),
    ...stacks.map((stack) => ({
      order: stack.order,
      invalid: stack.order_invalid === true,
      path: `stacks[${stack.stack_index}]`,
    })),
  ]);

  return diagnostics;
}

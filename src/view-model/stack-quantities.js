// Resolved stack quantities.
//
// Composes the resolved component records from `stack-components.js` into
// capacity, the twelve quantities, mode-aware overflow and sort inputs, in the
// binding order of CONTRACT-v1.12-stack-quantities.md §1.1. This module is pure
// with respect to the DOM, rendering, Paint and the editor: it reads one HA
// snapshot and the normalized stack configuration only.
//
// Geometry arithmetic (cursor, clipping, projection, denominator shares) is
// deliberately absent; this stage exposes eligibility and applicability only.

import { getResolvedScale } from '../config/resolve.js';
import { STACK_DEFAULT_QUANTITY, STACK_VALUE_CAPACITY } from '../config/stack.js';
import {
  computeCompleteness,
  deriveStackUnits,
  normalizeComponentStates,
  normalizeZero,
  readStackSources,
  resolveAvailableComponent,
  resolveNonAvailableComponents,
  sumPartialContributions,
} from './stack-components.js';

/** Utilization-only sentinel: nonzero load against a resolved zero capacity. */
export const UNDEFINED_OVERFLOW = Symbol.for('sensor-bar-card-plus.undefined-overflow');

const QUANTITY_FIELDS = Object.freeze({
  value: 'value',
  abs_value: 'abs_value',
  magnitude: 'magnitude',
  utilization: 'utilization',
  capacity: 'capacity',
  'capacity.positive': 'capacityPositive',
  'capacity.negative': 'capacityNegative',
  available: 'available',
  'available.positive': 'availablePositive',
  'available.negative': 'availableNegative',
  'utilization.positive': 'utilizationPositive',
  'utilization.negative': 'utilizationNegative',
});

export function stackQuantityField(quantity) {
  return QUANTITY_FIELDS[quantity] ?? 'value';
}

function displayCapacitySide(mode, scale) {
  if (mode === 'proportional' || scale.min >= 0) return 'positive';
  if (scale.max <= 0) return 'negative';
  return null;
}

function usesScaleCapacity(side) {
  return !side?.configured || !side.source?.kind || side.source.static_fallback;
}

// Automatic depends on the configured source, even while a live capacity
// is unavailable. The editor needs no component reads or arithmetic.
export function resolveAutomaticStackQuantity(config, scale) {
  const side = displayCapacitySide(config.mode, scale);
  return side && !usesScaleCapacity(config.capacity?.[side]) ? STACK_VALUE_CAPACITY : STACK_DEFAULT_QUANTITY;
}

/**
 * Read the calculated presentation operands (D25), without changing geometry,
 * sorting or any calculation.
 */
export function selectStackQuantity(model, quantity = model?.displayQuantity) {
  if (!model?.quantities) return null;
  if (quantity === STACK_VALUE_CAPACITY) {
    const side = displayCapacitySide(model.mode, model.scale);
    return [model.quantities.value, selectStackQuantity(model, side ? `capacity.${side}` : 'capacity')];
  }
  const field = stackQuantityField(quantity);
  return Object.prototype.hasOwnProperty.call(model.quantities, field)
    ? model.quantities[field] : null;
}

function createDiagnostics() {
  const list = [];
  const seen = new Set();
  return {
    list,
    add(code, path, message, extra = {}) {
      const key = `${code}|${path}|${extra.field ?? ''}|${extra.side ?? ''}|${extra.reason ?? ''}`;
      if (seen.has(key)) return;
      seen.add(key);
      list.push({ code, message, path, ...extra });
    },
  };
}

function resolveCapacitySide({ side, sideConfig, read, scaleSide, units, path, diagnostics }) {
  const scaleValue = normalizeZero(scaleSide);
  const source = sideConfig?.source;
  const effectiveUnit = units.effectiveUnit;
  const known = (value, sourceKind, unit = effectiveUnit) => ({
    known: true, value, source: sourceKind, unit, reason: null,
  });
  const unresolved = (reason, unit = effectiveUnit, code = 'stacks.capacity.unresolved') => {
    diagnostics.add(code, path,
      `Capacity ${side} is unresolved (${reason.replaceAll('_', ' ')}); no Scale fallback is used.`,
      { side, reason });
    return { known: false, value: null, source: source?.kind ?? null, unit, reason };
  };

  if (usesScaleCapacity(sideConfig)) return known(scaleValue, 'scale');
  if (source.kind === 'fixed') {
    return source.fixed_invalid ? known(scaleValue, 'scale') : known(normalizeZero(source.fixed), 'fixed');
  }
  if (source.kind === 'percent') {
    if (source.percent_invalid) return known(scaleValue, 'scale');
    const product = (source.percent / 100) * scaleSide;
    if (!Number.isFinite(product)) {
      diagnostics.add('stacks.capacity.numeric_overflow', path,
        'Capacity percentage arithmetic overflowed; the side is unresolved for this update.',
        { side, reason: 'numeric_overflow' });
      return { known: false, value: null, source: 'percent', unit: effectiveUnit, reason: 'numeric_overflow' };
    }
    return known(normalizeZero(product), 'percent');
  }
  if (source.kind === 'entity') {
    const unit = effectiveUnit ?? read.unit ?? null;
    if (!read.found) return unresolved('missing_entity', unit);
    if (!read.available) return unresolved('unavailable', unit);
    if (source.attribute && !read.attributeFound) return unresolved('missing_attribute', unit);
    if (read.parsed === null) return unresolved('non_numeric', unit);
    if (read.parsed < 0) return unresolved('negative', unit);
    if (units.declaredUnit === null && read.unit && effectiveUnit && read.unit !== effectiveUnit) {
      return unresolved('unit_incompatible', effectiveUnit, 'stacks.capacity.unit_incompatible');
    }
    return known(normalizeZero(read.parsed), 'entity', unit);
  }
  // Malformed static override or an empty side: the Scale-derived default.
  return known(scaleValue, 'scale');
}

function resolveStackCapacity({ config, reads, scale, units, path, diagnostics }) {
  const positive = resolveCapacitySide({
    side: 'positive', sideConfig: config.capacity?.positive, read: reads.positive,
    scaleSide: Math.max(0, scale.max), units, path: `${path}.capacity.positive`, diagnostics,
  });
  const negative = resolveCapacitySide({
    side: 'negative', sideConfig: config.capacity?.negative, read: reads.negative,
    scaleSide: Math.max(0, -scale.min), units, path: `${path}.capacity.negative`, diagnostics,
  });
  let aggregate = null;
  if (positive.known && negative.known) {
    const sum = positive.value + negative.value;
    if (Number.isFinite(sum)) aggregate = normalizeZero(sum);
    else diagnostics.add('stacks.quantity.numeric_overflow', `${path}.capacity`,
      'Aggregate capacity arithmetic overflowed; the aggregate is unavailable for this update.',
      { field: 'capacity' });
  }
  return { positive, negative, aggregate };
}

// Shared by the directional quantities and the Expanded Legend's combined reading.
export function utilizationPercent(load, capacity) {
  if (load === null || capacity === null) return null;
  if (capacity === 0) return load > 0 ? UNDEFINED_OVERFLOW : 0;
  const percent = (load / capacity) * 100;
  return Number.isFinite(percent) ? percent : null;
}

function utilizationSide({ complete, sideCapacity, total, side, path, diagnostics }) {
  if (!complete || !sideCapacity.known) return null;
  // A non-finite side total is diagnosed once by the partial-sum check; a
  // utilization failure must not repeat it or null independent quantities.
  if (!total.finite) return null;
  const percent = utilizationPercent(total.value, sideCapacity.value);
  if (percent === null) {
    diagnostics.add('stacks.quantity.numeric_overflow', `${path}.utilization.${side}`,
      'Utilization division overflowed; the side is unavailable for this update.',
      { field: 'utilization', side });
  }
  return percent;
}

function computeQuantities({ completeness, partial, capacity, path, diagnostics }) {
  const quantities = {
    value: null,
    abs_value: null,
    magnitude: null,
    capacityPositive: capacity.positive.known ? capacity.positive.value : null,
    capacityNegative: capacity.negative.known ? capacity.negative.value : null,
    capacity: capacity.aggregate,
    availablePositive: null,
    availableNegative: null,
    available: null,
    utilizationPositive: null,
    utilizationNegative: null,
    utilization: null,
  };
  // Partial-sum overflow is an arithmetic fact independent of source
  // completeness; diagnose it even when contribution quantities are
  // unavailable and composition geometry will be suppressed.
  for (const side of ['positive', 'negative']) {
    if (partial[side].finite) continue;
    diagnostics.add('stacks.quantity.numeric_overflow', `${path}.partial.${side}`,
      'Contribution arithmetic overflowed; the affected side and its dependent quantities are unavailable for this update.',
      { field: 'partial', side });
  }
  if (!completeness.aggregate) return quantities;

  const positive = partial.positive;
  const negative = partial.negative;
  const positiveValue = positive.finite ? positive.value : null;
  const negativeValue = negative.finite ? negative.value : null;

  if (positiveValue !== null && negativeValue !== null) {
    quantities.value = normalizeZero(positiveValue - negativeValue);
    quantities.abs_value = Math.abs(quantities.value);
    const magnitude = positiveValue + negativeValue;
    if (Number.isFinite(magnitude)) {
      quantities.magnitude = normalizeZero(magnitude);
    } else {
      diagnostics.add('stacks.quantity.numeric_overflow', `${path}.magnitude`,
        'Magnitude arithmetic overflowed; the value is unavailable for this update.',
        { field: 'magnitude' });
    }
  }

  for (const side of ['positive', 'negative']) {
    const sideCapacity = capacity[side];
    const total = partial[side];
    const field = side === 'positive' ? 'availablePositive' : 'availableNegative';
    if (!sideCapacity.known) continue;
    // A non-finite side total is already diagnosed by the partial-sum check.
    if (!total.finite) continue;
    quantities[field] = Math.max(0, normalizeZero(sideCapacity.value - total.value));
  }
  if (quantities.availablePositive !== null && quantities.availableNegative !== null) {
    const available = quantities.availablePositive + quantities.availableNegative;
    if (Number.isFinite(available)) quantities.available = normalizeZero(available);
    else diagnostics.add('stacks.quantity.numeric_overflow', `${path}.available`,
      'Aggregate Available arithmetic overflowed; the aggregate is unavailable for this update.',
      { field: 'available' });
  }

  quantities.utilizationPositive = utilizationSide({
    complete: completeness.aggregate, sideCapacity: capacity.positive, total: partial.positive,
    side: 'positive', path, diagnostics,
  });
  quantities.utilizationNegative = utilizationSide({
    complete: completeness.aggregate, sideCapacity: capacity.negative, total: partial.negative,
    side: 'negative', path, diagnostics,
  });
  if (quantities.utilizationPositive === UNDEFINED_OVERFLOW
    || quantities.utilizationNegative === UNDEFINED_OVERFLOW) {
    quantities.utilization = UNDEFINED_OVERFLOW;
  } else if (quantities.utilizationPositive === null || quantities.utilizationNegative === null) {
    quantities.utilization = null;
  } else {
    quantities.utilization = Math.max(quantities.utilizationPositive, quantities.utilizationNegative);
  }
  return quantities;
}

function couldValidlyContribute(component, side, mode) {
  if (component.available || !component.included) return false;
  if (component.known) {
    return mode === 'actual'
      ? component.side === side
      : side === 'positive' && component.signedValue > 0;
  }
  if (mode === 'actual') return component.side === side || component.side === 'unknown';
  return side === 'positive' && component.side !== 'negative';
}

function computeOverflow({ components, completeness, capacity, partial, mode }) {
  // `null` is the UNKNOWN state for overflow; `true`/`false` are definitive.
  const overflowSide = (side) => {
    const sideCapacity = capacity[side];
    if (!sideCapacity.known || !completeness.units) return null;
    const total = partial[side];
    if (!total.finite) return true;
    if (total.value > sideCapacity.value) return true;
    for (const component of components) {
      if (component.available || !component.included || component.known) continue;
      if (couldValidlyContribute(component, side, mode)) return null;
    }
    return false;
  };
  const positive = overflowSide('positive');
  const negative = overflowSide('negative');
  const aggregate = positive === true || negative === true
    ? true
    : positive === null || negative === null ? null : false;
  return { positive, negative, aggregate };
}

function resolveModelScale({ scale, config, hass, previousScale }) {
  // A pre-resolved Scale is an internal handoff: accept it only with finite
  // bounds and min < max, otherwise resolve the configured Scale from the
  // snapshot. Direction is configuration, not snapshot state.
  const injected = scale
    && Number.isFinite(scale.min) && Number.isFinite(scale.max) && scale.min < scale.max
    ? scale : null;
  const resolved = injected ?? getResolvedScale(hass, config.scale, previousScale);
  const configuredDirection = config.scale?.direction === 'reverse' ? 'reverse' : 'normal';
  const injectedDirection = injected?.direction === 'reverse'
    ? 'reverse'
    : injected?.direction === 'normal' ? 'normal' : null;
  return {
    min: resolved.min,
    max: resolved.max,
    direction: injectedDirection ?? configuredDirection,
  };
}

/**
 * Resolve one normalized stack into the authoritative S2 model.
 *
 * `componentStates` is the optional temporary Legend state: a Map/object keyed
 * by `component:<index>` (object keys may also be the numeric index) with
 * `visible`, `hidden` or `excluded`. Overflow values are `true`/`false`/`null`
 * where `null` is the contract's UNKNOWN. `UNDEFINED_OVERFLOW` is the separate
 * utilization-only sentinel.
 *
 * An optional pre-resolved `scale` is used only when both bounds are finite and
 * `min < max`; otherwise the configured Scale is resolved from the snapshot.
 * The returned Scale always includes the effective `direction`.
 *
 * Returns `null` for a missing/invalid mode: no quantity model exists for that
 * bar (CONTRACT §1.1).
 */
export function resolveStackModel({
  hass = null,
  config,
  scale = null,
  previousScale = null,
  componentStates = null,
  pathPrefix = null,
} = {}) {
  const mode = config?.mode;
  if (mode !== 'actual' && mode !== 'proportional') return null;

  const resolvedScale = resolveModelScale({ scale, config, hass, previousScale });
  const path = pathPrefix ?? `stacks[${Number.isInteger(config.stack_index) ? config.stack_index : 0}]`;
  const diagnostics = createDiagnostics();
  // Zero outside the visible Scale is a valid zero-capacity side, but it must
  // warn independently of whether any contribution is known.
  if (resolvedScale.min > 0) {
    diagnostics.add('stacks.scale.origin_outside', `${path}.scale`,
      'Semantic zero lies below the visible Scale; the Scale-derived default for the negative side capacity is a valid zero.',
      { side: 'negative', severity: 'info', min: resolvedScale.min, max: resolvedScale.max });
  } else if (resolvedScale.max < 0) {
    diagnostics.add('stacks.scale.origin_outside', `${path}.scale`,
      'Semantic zero lies above the visible Scale; the Scale-derived default for the positive side capacity is a valid zero.',
      { side: 'positive', severity: 'info', min: resolvedScale.min, max: resolvedScale.max });
  }
  const states = normalizeComponentStates(config, componentStates);
  const reads = readStackSources(hass, config);
  const units = deriveStackUnits(config, reads.components, states, path, hass);

  if (!units.unitsComplete) {
    diagnostics.add('stacks.units.incompatible', `${path}.components`,
      `Incompatible component units (${units.distinctUnits.join(', ')}); stack aggregates, Available, utilization and composition geometry are suppressed.`,
      { units: units.distinctUnits, paths: units.unitSources.map((entry) => entry.path) });
  }

  const capacity = resolveStackCapacity({
    config, reads: reads.capacity, scale: resolvedScale, units, path, diagnostics,
  });
  const displayQuantity = config.display?.quantity ?? resolveAutomaticStackQuantity(config, resolvedScale);
  const nonAvailable = resolveNonAvailableComponents({
    config, reads: reads.components, states, capacity, units, mode, pathPrefix: path, diagnostics,
  });
  const nonAvailableRecords = [...nonAvailable.values()];
  const partial = sumPartialContributions(nonAvailableRecords);
  const completeness = computeCompleteness(nonAvailableRecords, units);

  const components = (config.components ?? []).map((component) => (
    component.available
      ? resolveAvailableComponent({
        component, state: states.get(component.index) ?? 'visible', mode, capacity, units,
        completeness, partial, pathPrefix: path, diagnostics,
      })
      : nonAvailable.get(component.index)
  ));

  const quantities = computeQuantities({ completeness, partial, capacity, path, diagnostics });
  const overflow = computeOverflow({ components, completeness, capacity, partial, mode });
  // A non-finite partial sum suppresses composition geometry for this update
  // (§4.5); unit incompatibility takes precedence as the stated reason.
  const arithmeticSuppressed = !partial.positive.finite || !partial.negative.finite;
  const geometryReason = !units.geometryEligible
    ? 'incompatible_units'
    : arithmeticSuppressed ? 'numeric_overflow' : null;
  const availableComplete = {
    positive: completeness.aggregate && capacity.positive.known,
    negative: completeness.aggregate && capacity.negative.known,
  };
  const utilizationComplete = {
    positive: completeness.aggregate && capacity.positive.known,
    negative: completeness.aggregate && capacity.negative.known,
  };

  return {
    valid: true,
    mode,
    scale: resolvedScale,
    declaredUnit: units.declaredUnit,
    inferredUnit: units.inferredUnit,
    effectiveUnit: units.effectiveUnit,
    units: {
      distinct: units.distinctUnits,
      compatible: units.unitsComplete,
      sources: units.unitSources,
    },
    components,
    capacity,
    completeness: {
      ...completeness,
      available: availableComplete,
      utilization: utilizationComplete,
      geometry: units.geometryEligible,
    },
    partialSums: {
      positive: partial.positive.finite ? partial.positive.value : null,
      negative: partial.negative.finite ? partial.negative.value : null,
    },
    partialOverflow: {
      positive: !partial.positive.finite,
      negative: !partial.negative.finite,
    },
    quantities,
    overflow,
    geometryEligible: units.geometryEligible,
    geometryEligibilityReason: units.geometryEligible ? null : 'incompatible_units',
    geometry: {
      state: geometryReason === null ? 'eligible' : 'suppressed',
      mode,
      reason: geometryReason,
    },
    sortKeys: {
      name: config.name ?? null,
      value: quantities.value,
      abs_value: quantities.abs_value,
      magnitude: quantities.magnitude,
      utilization: quantities.utilization,
    },
    displayQuantity,
    diagnostics: diagnostics.list,
  };
}

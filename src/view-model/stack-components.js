// Resolved stack components, side membership, percentage conversion,
// Available components and per-stack completeness.
//
// This module owns the resolved component record defined by
// CONTRACT-v1.12-stack-quantities.md §1.2, §2 and parts of §4. It performs the
// snapshot reads, unit inference and component arithmetic in the binding order
// (§1.1). It never renders, reads the DOM or resolves Paint.
//
// `stack-quantities.js` composes these records into capacity, quantities,
// overflow and sort keys.

import { resolveEntitySource } from '../config/resolve.js';
import { stackFiniteNumber } from '../config/stack.js';

const COMPONENT_STATES = new Set(['visible', 'hidden', 'excluded']);

export function componentKey(component) {
  return `component:${component.index}`;
}

export function normalizeZero(value) {
  return value === 0 ? 0 : value;
}

export function signOf(value) {
  return value > 0 ? 'positive' : value < 0 ? 'negative' : 'none';
}

function readUnit(stateObj) {
  const unit = stateObj?.attributes?.unit_of_measurement;
  return typeof unit === 'string' && unit.trim() ? unit.trim() : null;
}

/**
 * Normalise the optional temporary Legend state per component. Configuration
 * never carries this state; the Legend stage supplies it later.
 */
export function normalizeComponentStates(config, input) {
  const states = new Map();
  const source = input instanceof Map ? input : (input && typeof input === 'object' ? input : null);
  for (const component of config?.components ?? []) {
    let state = source?.get?.(componentKey(component)) ?? source?.[componentKey(component)] ?? 'visible';
    if (source && typeof source.get !== 'function' && source[component.index] !== undefined) {
      state = source[component.index];
    }
    states.set(component.index, COMPONENT_STATES.has(state) ? state : 'visible');
  }
  return states;
}

function readEntitySource(hass, source) {
  const entityId = typeof source?.entity === 'string' ? source.entity : null;
  if (!entityId) {
    return { found: false, available: false, attributeFound: false, parsed: null, raw: undefined, unit: null };
  }
  const resolved = resolveEntitySource(hass, entityId, source.attribute ?? null);
  const parsed = resolved.found && resolved.available && resolved.attributeFound
    ? stackFiniteNumber(resolved.value)
    : null;
  return {
    found: resolved.found,
    available: resolved.available,
    attributeFound: resolved.attributeFound,
    parsed,
    raw: resolved.value,
    unit: readUnit(resolved.stateObj),
  };
}

function readComponentSource(hass, component) {
  if (component.available) return { kind: 'available' };
  const source = component.source;
  if (!source || source.kind === null) return { kind: null, invalid: true };
  if (source.kind === 'entity') return { kind: 'entity', ...readEntitySource(hass, source) };
  if (source.kind === 'fixed') {
    return { kind: 'fixed', parsed: source.fixed_invalid ? null : source.fixed };
  }
  if (source.kind === 'percent') {
    return { kind: 'percent', parsed: source.percent_invalid ? null : source.percent };
  }
  return { kind: null, invalid: true };
}

function readCapacitySource(hass, side) {
  if (!side?.configured) return { configured: false };
  const source = side.source;
  if (source.kind === 'entity') {
    return { configured: true, kind: 'entity', ...readEntitySource(hass, source) };
  }
  if (source.kind === 'fixed') {
    return { configured: true, kind: 'fixed', parsed: source.fixed_invalid ? null : source.fixed };
  }
  if (source.kind === 'percent') {
    return { configured: true, kind: 'percent', parsed: source.percent_invalid ? null : source.percent };
  }
  return { configured: true, kind: null };
}

/**
 * One snapshot read for every configured source (CONTRACT §1.1 step 1/3).
 * Components are keyed by declaration index; capacity sides are separate.
 */
export function readStackSources(hass, config) {
  const components = new Map();
  for (const component of config?.components ?? []) {
    components.set(component.index, readComponentSource(hass, component));
  }
  return {
    components,
    capacity: {
      positive: readCapacitySource(hass, config?.capacity?.positive),
      negative: readCapacitySource(hass, config?.capacity?.negative),
    },
  };
}

/**
 * Unit-first inference (CONTRACT §8.1). Included non-Available entity-backed
 * components with known unit metadata determine the inferred unit; Hidden
 * components participate, Excluded ones do not.
 */
export function deriveStackUnits(config, componentReads, states, pathPrefix) {
  const declaredUnit = config?.formatting?.unit ?? null;
  const unitSources = [];
  for (const component of config?.components ?? []) {
    if (component.available) continue;
    if (states.get(component.index) === 'excluded') continue;
    const read = componentReads.get(component.index);
    if (read?.kind === 'entity' && read.unit) {
      unitSources.push({ unit: read.unit, path: `${pathPrefix}.components[${component.index}].value` });
    }
  }
  const distinctUnits = [...new Set(unitSources.map((entry) => entry.unit))];
  const inferredUnit = distinctUnits.length === 1 ? distinctUnits[0] : null;
  const effectiveUnit = declaredUnit ?? inferredUnit;
  const unitsComplete = declaredUnit !== null || distinctUnits.length < 2;
  return {
    declaredUnit,
    inferredUnit,
    effectiveUnit,
    distinctUnits,
    unitSources,
    unitsComplete,
    geometryEligible: unitsComplete,
  };
}

function baseComponentRecord(component, state) {
  const included = state !== 'excluded';
  const visible = state !== 'hidden' && included;
  return {
    key: componentKey(component),
    index: component.index,
    name: component.name ?? null,
    available: false,
    sourceKind: null,
    sourceState: 'unknown',
    entityId: null,
    configuredSide: null,
    side: 'unknown',
    signedValue: null,
    known: false,
    modeValid: false,
    included,
    visible,
    contributes: false,
    paintable: false,
    geometryApplicable: true,
    unit: null,
    availableMagnitude: null,
    availableGeometryIncomplete: false,
    diagnostic: null,
    sortKeys: { name: component.name ?? null, value: null, abs_value: null },
  };
}

function resolveNonAvailableComponent({ component, read, state, capacity, units, mode }) {
  const record = baseComponentRecord(component, state);
  const source = component.source;
  if (read.kind === 'entity') record.entityId = source?.entity ?? null;

  if (read.kind === 'fixed') {
    record.sourceKind = 'fixed';
    if (read.parsed === null) {
      record.sourceState = 'invalid_fixed';
    } else {
      record.known = true;
      record.signedValue = normalizeZero(read.parsed);
      record.side = signOf(record.signedValue);
      record.sourceState = 'known';
    }
    record.unit = units.effectiveUnit;
  } else if (read.kind === 'entity') {
    record.sourceKind = 'entity';
    if (source?.entity_invalid) record.sourceState = 'invalid_entity';
    else if (!read.found) record.sourceState = 'missing_entity';
    else if (!read.available) record.sourceState = 'unavailable';
    else if (source?.attribute && !read.attributeFound) record.sourceState = 'missing_attribute';
    else if (read.parsed === null) record.sourceState = 'non_numeric';
    else {
      record.known = true;
      record.signedValue = normalizeZero(read.parsed);
      record.side = signOf(record.signedValue);
      record.sourceState = 'known';
    }
    record.unit = read.unit;
  } else if (read.kind === 'percent') {
    record.sourceKind = 'percent';
    if (read.parsed === null) {
      record.sourceState = 'invalid_percent';
    } else {
      const initialSide = signOf(normalizeZero(read.parsed));
      if (initialSide === 'none') {
        record.known = true;
        record.signedValue = 0;
        record.side = 'none';
        record.sourceState = 'known';
      } else {
        const capSide = initialSide === 'positive' ? capacity.positive.value : capacity.negative.value;
        if (capSide === null) {
          record.sourceState = 'capacity_unresolved';
          record.side = initialSide;
        } else {
          const product = (read.parsed / 100) * capSide;
          if (!Number.isFinite(product)) {
            record.sourceState = 'numeric_overflow';
            record.side = initialSide;
            record.diagnostic = 'stacks.component.numeric_overflow';
          } else {
            record.known = true;
            record.signedValue = normalizeZero(product);
            record.side = signOf(record.signedValue);
            record.sourceState = 'known';
          }
        }
      }
    }
    record.unit = units.effectiveUnit;
  } else {
    record.sourceState = source?.invalid_source ? 'invalid_source' : 'unknown';
    record.unit = units.effectiveUnit;
  }

  record.modeValid = record.known && (mode === 'actual' || record.signedValue >= 0);
  record.contributes = record.included && record.modeValid && record.signedValue !== 0;
  record.paintable = record.contributes && record.visible;
  record.sortKeys = {
    name: record.name,
    value: record.included && record.modeValid ? record.signedValue : null,
    abs_value: record.included && record.modeValid ? Math.abs(record.signedValue) : null,
  };
  if (record.known && mode === 'proportional' && record.signedValue < 0 && record.included) {
    record.diagnostic = 'stacks.component.negative_proportional';
  }
  return record;
}

const RUNTIME_COMPONENT_FAILURES = new Set([
  'missing_entity', 'unavailable', 'missing_attribute', 'non_numeric',
]);

/**
 * Resolve every non-Available component against the declared capacity. The
 * returned Map is keyed by declaration index so Available records can be
 * resolved afterwards and merged in declaration order.
 */
export function resolveNonAvailableComponents({ config, reads, states, capacity, units, mode, pathPrefix, diagnostics }) {
  const records = new Map();
  for (const component of config?.components ?? []) {
    if (component.available) continue;
    const state = states.get(component.index) ?? 'visible';
    const read = reads.get(component.index) ?? { kind: null, invalid: true };
    const record = resolveNonAvailableComponent({ component, read, state, capacity, units, mode });
    records.set(component.index, record);
    if (record.included && RUNTIME_COMPONENT_FAILURES.has(record.sourceState)) {
      diagnostics.add(`stacks.component.${record.sourceState}`,
        `${pathPrefix}.components[${component.index}].value`,
        `Component source is ${record.sourceState.replaceAll('_', ' ')}; the component is unknown.`,
        { reason: record.sourceState, entity: record.entityId });
    }
    if (record.included && record.sourceState === 'numeric_overflow') {
      diagnostics.add('stacks.component.numeric_overflow',
        `${pathPrefix}.components[${component.index}].value`,
        'Component percentage arithmetic overflowed; the component is unknown for this update.',
        { reason: 'numeric_overflow', entity: record.entityId });
    }
    if (record.diagnostic === 'stacks.component.negative_proportional') {
      diagnostics.add('stacks.component.negative_proportional',
        `${pathPrefix}.components[${component.index}].value`,
        'A negative reading is not a valid proportional contribution; it is excluded from proportional totals and geometry.',
        { reason: 'negative_proportional', entity: record.entityId });
    }
  }
  return records;
}

/**
 * Resolve one computed Available component after capacity and contribution
 * completeness are known. Available is excluded from consumption sums by
 * construction and remains calculable when the component is Excluded (D28).
 */
export function resolveAvailableComponent({ component, state, mode, capacity, units, completeness, partial, pathPrefix, diagnostics }) {
  const included = state !== 'excluded';
  const visible = state !== 'hidden' && included;
  const side = component.side ?? 'positive';
  const geometryApplicable = mode === 'actual' || side === 'positive';
  const record = {
    ...baseComponentRecord(component, state),
    available: true,
    sourceKind: 'available',
    sourceState: 'unknown',
    configuredSide: side,
    side,
    geometryApplicable,
    unit: units.effectiveUnit,
  };

  const capSide = capacity[side].known ? capacity[side].value : null;
  if (completeness.aggregate && capSide !== null) {
    const total = partial[side];
    if (!total.finite) {
      diagnostics.add('stacks.quantity.numeric_overflow',
        `${pathPrefix}.components[${component.index}]`,
        'Available arithmetic overflowed; the component is unavailable for this update.',
        { field: 'available', side });
    } else {
      const raw = capSide - total.value;
      if (!Number.isFinite(raw)) {
        diagnostics.add('stacks.quantity.numeric_overflow',
          `${pathPrefix}.components[${component.index}]`,
          'Available arithmetic overflowed; the component is unavailable for this update.',
          { field: 'available', side });
      } else {
        record.availableMagnitude = Math.max(0, normalizeZero(raw));
        record.sourceState = 'known';
      }
    }
  }
  record.known = record.availableMagnitude !== null;
  // Available has a computed signed value: positive on its side, negative on
  // the negative side. Mode validity follows the generic sign rule; a
  // negative-side Available in proportional mode stays calculable but is not
  // geometry-applicable (D27).
  record.signedValue = record.known
    ? normalizeZero(side === 'negative' ? -record.availableMagnitude : record.availableMagnitude)
    : null;
  record.modeValid = record.known && (mode === 'actual' || record.signedValue >= 0);
  record.contributes = included && record.modeValid && geometryApplicable && record.availableMagnitude > 0;
  record.paintable = record.contributes && visible;
  record.availableGeometryIncomplete = included && geometryApplicable && !record.known;
  record.sortKeys = { name: record.name, value: null, abs_value: null };
  if (mode === 'proportional' && side === 'negative' && included) {
    diagnostics.add('stacks.component.available_negative_not_applicable',
      `${pathPrefix}.components[${component.index}]`,
      'A negative-side Available component is calculable but not applicable to proportional geometry.',
      { reason: 'negative_proportional_available', side });
  }
  return record;
}

/**
 * Authoritative partial sums (CONTRACT §4.1). They are geometry/overflow inputs
 * only; non-finite sums are retained internally with `finite: false` and are
 * never exposed as Infinity.
 */
export function sumPartialContributions(components) {
  const sums = {
    positive: { value: 0, finite: true },
    negative: { value: 0, finite: true },
  };
  for (const component of components) {
    if (component.available || !component.included || !component.known || !component.modeValid) continue;
    if (component.side === 'positive') {
      sums.positive.value += component.signedValue;
      if (!Number.isFinite(sums.positive.value)) sums.positive.finite = false;
    } else if (component.side === 'negative') {
      sums.negative.value += Math.abs(component.signedValue);
      if (!Number.isFinite(sums.negative.value)) sums.negative.finite = false;
    }
  }
  return sums;
}

/**
 * Per-quantity completeness (CONTRACT §4.2). Contribution completeness ignores
 * arithmetic failures; unit compatibility is independent.
 */
export function computeCompleteness(components, units) {
  const contribution = components
    .filter((component) => component.included)
    .every((component) => component.known && component.modeValid);
  const aggregate = contribution && units.unitsComplete;
  return {
    contribution,
    units: units.unitsComplete,
    aggregate,
  };
}

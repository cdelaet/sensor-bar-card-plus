// Stack configuration normalisation.
//
// This module owns the stack-only configuration contract: the strict stack
// numeric parser, one authoritative source kind per configured source, the
// component list (including computed Available components), independent
// capacity overrides, `mode`, `display.quantity`, `order` and `position`.
//
// Card-level inheritance (scale, formatting, generic markers, ranges) is
// composed in `config/normalize.js`, which imports these pure helpers. Keeping
// that direction one-way avoids a normaliser cycle.
//
// Normative rules: CONTRACT-v1.12-stack-quantities.md §1.3, §1.4, §2.1–§2.4,
// §3.2–§3.4 and §10.2. This module produces configuration records only; no
// resolved component, quantity or geometry is calculated here.

import { getFiniteNumber, looksLikeEntityId, parsePercentLiteral } from './values.js';

export const STACK_MODES = Object.freeze(['actual', 'proportional']);
export const STACK_POSITIONS = Object.freeze(['first', 'last']);
export const STACK_DEFAULT_QUANTITY = 'value';
export const STACK_VALUE_CAPACITY = 'value_capacity';

// CONTRACT §10.2. The order is the editor presentation order (S5); the model
// only needs membership.
export const STACK_QUANTITIES = Object.freeze([
  'value',
  'abs_value',
  'magnitude',
  'utilization',
  'capacity',
  'capacity.positive',
  'capacity.negative',
  'available',
  'available.positive',
  'available.negative',
  'utilization.positive',
  'utilization.negative',
]);
export const STACK_DISPLAY_QUANTITIES = Object.freeze([...STACK_QUANTITIES, STACK_VALUE_CAPACITY]);

/**
 * The stack source parser is the shared strict helper under a stack-specific
 * name (CONTRACT §1.4). Ordinary entity bars keep their released `parseFloat`
 * behaviour; `"12 kWh"` is unknown for a stack source and `12` for an entity
 * bar. Keeping one implementation prevents the two strict paths from drifting.
 */
export const stackFiniteNumber = getFiniteNumber;

// Numeric literal syntax, including exponents. A value that matches this but
// does not produce a finite number (for example `1.0e999`) is a static fixed
// failure, never an entity ID.
const NUMERIC_LITERAL = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

export function normalizeStackMode(value) {
  const provided = value !== undefined && value !== null && value !== '';
  const mode = typeof value === 'string' ? value.trim().toLowerCase() : null;
  if (STACK_MODES.includes(mode)) return { mode, valid: true, missing: false };
  return { mode: null, valid: false, missing: !provided };
}

export function normalizeStackQuantity(value) {
  if (value === undefined || value === null || value === '') {
    return { quantity: null, valid: true };
  }
  const quantity = typeof value === 'string' ? value.trim() : null;
  if (STACK_DISPLAY_QUANTITIES.includes(quantity)) return { quantity, valid: true };
  return { quantity: STACK_DEFAULT_QUANTITY, valid: false };
}

export function normalizeOrderValue(value) {
  if (value === undefined || value === null || value === '') {
    return { order: null, invalid: false };
  }
  const number = stackFiniteNumber(value);
  const valid = number !== null && Number.isInteger(number) && number > 0;
  return { order: valid ? number : null, invalid: !valid };
}

function isPositiveIntegerSlot(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0;
}

export function normalizePositionValue(value) {
  if (value === undefined || value === null || value === '') {
    return { position: null, invalid: false, provided: false };
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (STACK_POSITIONS.includes(normalized)) {
      return { position: normalized, invalid: false, provided: true };
    }
    const slot = stackFiniteNumber(normalized);
    return isPositiveIntegerSlot(slot)
      ? { position: slot, invalid: false, provided: true }
      : { position: null, invalid: true, provided: true };
  }
  return isPositiveIntegerSlot(value)
    ? { position: value, invalid: false, provided: true }
    : { position: null, invalid: true, provided: true };
}

function hasOwn(object, key) {
  return Object.prototype.hasOwnProperty.call(object, key);
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function emptySource() {
  return {
    kind: null,
    entity: null,
    attribute: null,
    fixed: null,
    percent: null,
    configured: false,
    invalid_source: false,
    ambiguous: false,
    entity_invalid: false,
    fixed_invalid: false,
    percent_invalid: false,
    static_fallback: false,
  };
}

function normalizeEntitySource(rawEntity, hasSiblingAttribute) {
  const result = { entity: null, attribute: null, invalid: false };
  if (hasSiblingAttribute) {
    // The former v1.9 sibling form was never released (CONTRACT §2.1).
    result.invalid = true;
    return result;
  }
  if (typeof rawEntity === 'string') {
    const entity = rawEntity.trim();
    if (looksLikeEntityId(entity)) result.entity = entity;
    else result.invalid = true;
    return result;
  }
  if (isRecord(rawEntity)) {
    const keys = Object.keys(rawEntity);
    const id = rawEntity.id;
    const hasAttribute = hasOwn(rawEntity, 'attribute');
    const attribute = rawEntity.attribute;
    if (typeof id !== 'string' || !looksLikeEntityId(id.trim())
      || (hasAttribute && (typeof attribute !== 'string' || !attribute.trim()))
      || keys.some((key) => !['id', 'attribute'].includes(key))) {
      result.invalid = true;
      return result;
    }
    result.entity = id.trim();
    if (hasAttribute) result.attribute = attribute.trim();
    return result;
  }
  result.invalid = true;
  return result;
}

/**
 * Normalise one configured source. Precedence is `entity` → `fixed` → `percent`
 * (CONTRACT §1.3); the ignored kinds never act as fallbacks. The authoritative
 * kind alone is validated, and a failed parse is recorded as invalid rather
 * than being coerced to zero.
 *
 * `capacity: true` applies the capacity-override domain: a static negative or
 * unparseable value falls back to the Scale-derived capacity (`static_fallback`),
 * while entity sources stay unresolved until runtime.
 */
export function normalizeStackSource(input, options = {}) {
  const { capacity = false } = options;
  const source = emptySource();
  if (input === undefined || input === null) return source;
  source.configured = true;

  let kind = null;
  let rawEntity = null;
  let rawFixed = null;
  let rawPercent = null;
  let parsedFixed = null;
  let parsedPercent = null;
  let hasSiblingAttribute = false;

  if (isRecord(input)) {
    // Precedence comes from the authored keys, before their values are
    // validated. A present but null/empty key still selects its kind and then
    // fails validation instead of falling through to a lower-precedence key.
    const fixedKey = hasOwn(input, 'fixed');
    const valueKey = hasOwn(input, 'value');
    const entityAuthored = hasOwn(input, 'entity');
    const fixedAuthored = fixedKey || valueKey;
    const percentAuthored = hasOwn(input, 'percent');
    source.ambiguous = [entityAuthored, fixedAuthored, percentAuthored]
      .filter(Boolean).length > 1;
    kind = entityAuthored ? 'entity' : fixedAuthored ? 'fixed' : percentAuthored ? 'percent' : null;
    rawEntity = entityAuthored ? input.entity : null;
    rawFixed = fixedAuthored ? (fixedKey ? input.fixed : input.value) : null;
    rawPercent = percentAuthored ? input.percent : null;
    hasSiblingAttribute = hasOwn(input, 'attribute');
  } else if (typeof input === 'string') {
    const trimmed = input.trim();
    const number = stackFiniteNumber(trimmed);
    if (number !== null) {
      kind = 'fixed';
      parsedFixed = number;
    } else if (NUMERIC_LITERAL.test(trimmed)) {
      // Numeric-looking but non-finite: a static fixed failure, never an entity.
      kind = 'fixed';
      rawFixed = trimmed;
    } else if (looksLikeEntityId(trimmed)) {
      kind = 'entity';
      rawEntity = trimmed;
    } else {
      const percent = parsePercentLiteral(trimmed);
      if (percent !== null) {
        kind = 'percent';
        parsedPercent = percent;
      } else {
        kind = 'fixed';
        rawFixed = trimmed;
      }
    }
  } else {
    kind = 'fixed';
    rawFixed = input;
  }

  if (kind === null) {
    source.invalid_source = true;
    return source;
  }

  source.kind = kind;

  if (kind === 'entity') {
    const parsed = normalizeEntitySource(rawEntity, hasSiblingAttribute);
    source.entity = parsed.entity;
    source.attribute = parsed.attribute;
    source.entity_invalid = parsed.invalid;
  } else if (kind === 'fixed') {
    source.fixed = parsedFixed !== null ? parsedFixed : stackFiniteNumber(rawFixed);
    source.fixed_invalid = source.fixed === null;
  } else {
    source.percent = parsedPercent !== null ? parsedPercent : stackFiniteNumber(rawPercent);
    source.percent_invalid = source.percent === null;
  }

  if (capacity) {
    const parsedInvalid = (source.kind === 'fixed' && source.fixed_invalid)
      || (source.kind === 'percent' && source.percent_invalid)
      || (source.kind === 'entity' && source.entity_invalid);
    const negative = (source.kind === 'fixed' && source.fixed !== null && source.fixed < 0)
      || (source.kind === 'percent' && source.percent !== null && source.percent < 0);
    // A static negative or malformed override falls back to the Scale-derived
    // capacity; it is never a resolved negative capacity (CONTRACT §3.4).
    source.static_fallback = parsedInvalid || negative;
  }

  return source;
}

function normalizeStackComponent(raw, index) {
  const hasAvailable = hasOwn(raw, 'available');
  const availableInvalid = hasAvailable && typeof raw.available !== 'boolean';
  const available = raw.available === true;
  const sideProvided = hasOwn(raw, 'side');
  let side = null;
  let sideInvalid = false;
  if (available) {
    if (sideProvided) {
      if (raw.side === 'positive' || raw.side === 'negative') side = raw.side;
      else {
        sideInvalid = true;
        side = 'positive';
      }
    } else {
      side = 'positive';
    }
  }
  const source = available ? null : normalizeStackSource(raw.value);
  // A non-Available component without a recognised source is a configuration
  // error, even when `value` is absent rather than malformed.
  if (source && source.kind === null) source.invalid_source = true;
  const availableIgnoresValue = available
    && raw.value !== undefined && raw.value !== null && raw.value !== '';
  const position = normalizePositionValue(raw.position);
  return {
    index,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : null,
    available,
    available_invalid: availableInvalid,
    available_ignores_value: availableIgnoresValue,
    available_position_ignored: available && position.provided && position.position !== 'last',
    side,
    side_invalid: sideInvalid,
    side_not_applicable: !available && sideProvided,
    source,
    position: position.position,
    position_invalid: position.invalid,
    tap_action: raw.tap_action,
    hold_action: raw.hold_action,
    double_tap_action: raw.double_tap_action,
  };
}

/**
 * Normalise the component list in declaration order. Non-object entries are
 * ignored; a second Available component on one side is rejected (it produces
 * no record) and reported separately for diagnostics.
 */
export function normalizeStackComponentList(input) {
  if (input === undefined) {
    return { components: [], invalidList: false, invalidItems: [], duplicateAvailable: [] };
  }
  if (!Array.isArray(input)) {
    return { components: [], invalidList: true, invalidItems: [], duplicateAvailable: [] };
  }
  const components = [];
  const invalidItems = [];
  const duplicateAvailable = [];
  const occupied = new Set();
  input.forEach((raw, index) => {
    if (!isRecord(raw)) {
      invalidItems.push(index);
      return;
    }
    const component = normalizeStackComponent(raw, index);
    if (component.available) {
      if (occupied.has(component.side)) {
        duplicateAvailable.push({ index, side: component.side, side_invalid: component.side_invalid });
        return;
      }
      occupied.add(component.side);
    }
    components.push(component);
  });
  return { components, invalidList: false, invalidItems, duplicateAvailable };
}

function normalizeCapacitySide(raw) {
  // Absent, null and an empty object all mean "use the Scale-derived side"
  // (CONTRACT §3.4) and produce no diagnostic.
  const absent = raw === undefined || raw === null
    || (isRecord(raw) && Object.keys(raw).length === 0);
  const source = normalizeStackSource(absent ? undefined : raw, { capacity: true });
  return { configured: source.configured, source };
}

/**
 * Normalise the independent capacity overrides. Absent, `null` and `{}` mean
 * "use the Scale-derived side"; a non-object is a structure warning.
 */
export function normalizeStackCapacity(input) {
  if (input === undefined || input === null) {
    return {
      configured: false,
      invalid_structure: false,
      positive: normalizeCapacitySide(null),
      negative: normalizeCapacitySide(null),
    };
  }
  if (!isRecord(input)) {
    return {
      configured: true,
      invalid_structure: true,
      positive: normalizeCapacitySide(null),
      negative: normalizeCapacitySide(null),
    };
  }
  return {
    configured: true,
    invalid_structure: false,
    positive: normalizeCapacitySide(input.positive),
    negative: normalizeCapacitySide(input.negative),
  };
}

/**
 * Pure stack shape. Card inheritance for scale, formatting, markers and ranges
 * is composed by `normalizeStackConfig` in `config/normalize.js`.
 */
export function normalizeStackShape(rawStack) {
  const order = normalizeOrderValue(rawStack.order);
  const position = normalizePositionValue(rawStack.position);
  const mode = normalizeStackMode(rawStack.mode);
  const components = normalizeStackComponentList(rawStack.components);
  const displayInput = isRecord(rawStack.display) ? rawStack.display : null;
  const display = normalizeStackQuantity(displayInput?.quantity);
  return {
    name: typeof rawStack.name === 'string' && rawStack.name.trim() ? rawStack.name.trim() : null,
    icon: rawStack.icon,
    order: order.order,
    order_invalid: order.invalid,
    position: position.position,
    position_invalid: position.invalid,
    mode: mode.mode,
    mode_invalid: !mode.valid,
    mode_missing: mode.missing,
    capacity: normalizeStackCapacity(rawStack.capacity),
    components: components.components,
    component_slots: Array.isArray(rawStack.components) ? rawStack.components.length : 0,
    components_invalid_list: components.invalidList,
    components_invalid_items: components.invalidItems,
    components_duplicate_available: components.duplicateAvailable,
    display: { quantity: display.quantity, quantity_invalid: !display.valid },
    bar: isRecord(rawStack.bar) ? { ...rawStack.bar } : (rawStack.bar ?? null),
    sort: isRecord(rawStack.sort) ? { ...rawStack.sort } : (rawStack.sort ?? null),
    // Retain authored marker settings for normalization and applicability diagnostics.
    target: isRecord(rawStack.target) ? { ...rawStack.target } : (rawStack.target ?? null),
    peak: isRecord(rawStack.peak) ? { ...rawStack.peak } : (rawStack.peak ?? null),
    floor: isRecord(rawStack.floor) ? { ...rawStack.floor } : (rawStack.floor ?? null),
    tap_action: rawStack.tap_action,
    hold_action: rawStack.hold_action,
    double_tap_action: rawStack.double_tap_action,
  };
}

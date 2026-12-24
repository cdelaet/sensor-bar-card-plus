import { getFiniteNumber, looksLikeEntityId } from './values.js';

export function resolveEntityState(stateObj, attribute = null) {
  if (!stateObj) {
    return { stateObj: null, value: undefined, found: false, available: false, attributeFound: false };
  }

  const available = !['unknown', 'unavailable'].includes(
    String(stateObj.state ?? '').trim().toLowerCase()
  );
  if (typeof attribute !== 'string' || attribute === '') {
    return { stateObj, value: stateObj.state, found: true, available, attributeFound: true };
  }

  const attributes = stateObj.attributes;
  const attributeFound = attributes != null
    && Object.prototype.hasOwnProperty.call(attributes, attribute);
  return {
    stateObj,
    value: attributeFound ? attributes[attribute] : undefined,
    found: true,
    available,
    attributeFound,
  };
}

export function resolveEntitySource(hass, entityId, attribute = null) {
  const states = hass?.states;
  const key = typeof entityId === 'string' && looksLikeEntityId(entityId) ? entityId.trim() : null;
  const stateObj = key && states && Object.prototype.hasOwnProperty.call(states, key) ? states[key] : null;
  return resolveEntityState(stateObj, attribute);
}

function readUnit(stateObj) {
  const unit = stateObj?.attributes?.unit_of_measurement;
  return typeof unit === 'string' && unit.trim() ? unit.trim() : null;
}

// Return only an explicit unit. Each consumer owns its automatic behaviour.
export function resolveFormattingUnit(hass, unit) {
  if (typeof unit === 'string') return unit;
  if (!unit?.entity) return null;
  const source = resolveEntitySource(hass, unit.entity, unit.attribute);
  const text = source.available && typeof source.value === 'string' ? source.value.trim() : '';
  return text && !['unknown', 'unavailable'].includes(text.toLowerCase()) ? text : unit.fixed;
}

// Strict, unit-aware reads for Stack quantities and Range endpoints.
export function readNumericEntitySource(hass, source) {
  const entityId = typeof source?.entity === 'string' ? source.entity : null;
  if (!entityId) {
    return { found: false, available: false, attributeFound: false, parsed: null, raw: undefined, unit: null };
  }
  const resolved = resolveEntitySource(hass, entityId, source.attribute ?? null);
  const parsed = resolved.found && resolved.available && resolved.attributeFound
    ? getFiniteNumber(resolved.value)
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

function parseNumericReading(value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : null;
}

export function getEntityNumericValue(hass, entityId, attribute = null) {
  if (!entityId) return null;
  const source = resolveEntitySource(hass, entityId, attribute);
  if (!source.found || !source.available || !source.attributeFound) return null;
  return parseNumericReading(source.value);
}

export function getNumericValue(hass, value, entityId = null) {
  return getEntityNumericValue(hass, entityId) ?? parseNumericReading(value);
}

export function resolvePercentValue(percent, minValue, maxValue) {
  if (!Number.isFinite(percent)) return null;
  const safeMin = Number.isFinite(minValue) ? minValue : 0;
  const safeMax = Number.isFinite(maxValue) ? maxValue : 100;
  return safeMin + ((percent / 100) * (safeMax - safeMin));
}

export function getNormalizedResolvableNumericValue(hass, resolvable, minValue = null, maxValue = null) {
  if (!resolvable) return null;
  const entityValue = getEntityNumericValue(hass, resolvable.entity, resolvable.attribute);
  if (entityValue !== null) return entityValue;

  const fixedValue = parseNumericReading(resolvable.fixed ?? resolvable.value);
  if (fixedValue !== null) return fixedValue;

  if (Number.isFinite(resolvable.percent)) {
    return resolvePercentValue(resolvable.percent, minValue, maxValue);
  }

  return null;
}

export function getResolvedScale(hass, scale, previousScale = null) {
  const isValid = (bounds) => Number.isFinite(bounds?.min)
    && Number.isFinite(bounds?.max) && bounds.min < bounds.max;
  const fixed = {
    min: getNumericValue(null, scale?.min?.fixed ?? scale?.min?.value),
    max: getNumericValue(null, scale?.max?.fixed ?? scale?.max?.value),
  };

  if (scale?.min?.entity && scale?.max?.entity) {
    const dynamic = {
      min: getEntityNumericValue(hass, scale.min.entity, scale.min.attribute),
      max: getEntityNumericValue(hass, scale.max.entity, scale.max.attribute),
    };
    if (isValid(dynamic)) return dynamic;
    // History protects numeric transient inversions, never missing sources.
    if (Number.isFinite(dynamic.min) && Number.isFinite(dynamic.max) && isValid(previousScale)) {
      return previousScale;
    }
    return scale.min.fixed_explicit !== false && scale.max.fixed_explicit !== false && isValid(fixed)
      ? fixed : { min: 0, max: 100 };
  }

  const resolved = {
    min: getNormalizedResolvableNumericValue(hass, scale?.min) ?? 0,
    max: getNormalizedResolvableNumericValue(hass, scale?.max) ?? 100,
  };
  if (isValid(resolved)) return resolved;

  // Mixed/fixed bounds use their fixed/default pair when resolution is invalid.
  const fallback = {
    min: fixed.min ?? 0,
    max: fixed.max ?? 100,
  };
  return isValid(fallback) ? fallback : { min: 0, max: 100 };
}

export { getFiniteNumber };

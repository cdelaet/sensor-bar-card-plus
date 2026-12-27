import { canonicalizeHistoricalWindow, isEligibleHistoricalWindow } from '../../history/time-window.js';
import { normalizeMarkerDirection } from '../../config/normalize.js';
import { cloneDeep, isObject, getPathValue, setPathValue, deletePathValue,
  normalizeTextValue, normalizeDecimalValue, pruneEmptyObjectsInTarget } from './editor-config.js';

export const isBarScope = scope => scope?.type === 'entity' || scope?.type === 'stack';

export function patchExtremumWindow(target, key, value, entity = false) {
  const inherit = entity && value === 'inherit';
  if (!inherit && !isEligibleHistoricalWindow(value)) return target;
  const next = deletePathValue(target, [key, 'reset']);
  return inherit ? deletePathValue(next, [key, 'window'])
    : setPathValue(next, [key, 'window'], canonicalizeHistoricalWindow(value.trim().toLowerCase()));
}

export function normalizeMarkerLabelField(field, value) {
  if (field === 'text') return normalizeTextValue(value).replace(/\s+/g, ' ').trim();
  if (field === 'entity' || field === 'attribute') return normalizeTextValue(value).trim();
  if (['show', 'showValue', 'showUnit', 'show_value', 'show_unit'].includes(field)) return value === true;
  return normalizeDecimalValue(value);
}

export function getBuiltinMarkerLabelOptions(context, scope, key, show) {
  const marker = context.read(scope, [key]);
  const label = isObject(marker?.label) ? marker.label : {};
  const cardLabel = isBarScope(scope)
    ? (context.read({ type: 'card' }, [key, 'label']) ?? {})
    : {};
  const own = (name) => Object.prototype.hasOwnProperty.call(label, name);
  const inheritedValue = (name, fallback) => own(name) ? label[name] : (cardLabel[name] ?? fallback);
  const precision = label.precision ?? label.decimal;
  return {
    show,
    text: label.text ?? '',
    textHint: own('text') && label.text === '' ? 'No label text' : cardLabel.text || 'Optional semantic text',
    precisionHint: String(cardLabel.precision ?? cardLabel.decimal ?? 'Primary precision'),
    showValue: inheritedValue('show_value', true) !== false,
    showUnit: inheritedValue('show_unit', true) !== false,
    precision: precision ?? '',
  };
}

export function setBuiltinMarkerLabelField(context, scope, key, field, value) {
  const publicField = field === 'showValue' ? 'show_value'
    : field === 'showUnit' ? 'show_unit'
      : field === 'precision' ? 'precision' : field;
  const isText = field === 'text';
  const normalized = normalizeMarkerLabelField(field, value);
  if (field === 'precision' && value !== '' && normalized === null) return false;
  return context.mutate(scope, (target) => {
    let next = cloneDeep(target);
    if (key === 'target' && field === 'show') next = deletePathValue(next, ['show_target_label']);
    const marker = isObject(getPathValue(next, [key]))
      ? cloneDeep(getPathValue(next, [key])) : {};
    const label = isObject(marker.label) ? cloneDeep(marker.label) : {};
    const inheritedLabel = isBarScope(scope)
      ? (context.read({ type: 'card' }, [key, 'label']) ?? {}) : {};
    if (normalized === null || (isText && !normalized)) {
      if (isText && isBarScope(scope) && typeof inheritedLabel.text === 'string' && inheritedLabel.text.trim()) {
        label[publicField] = '';
      } else {
        delete label[publicField];
      }
    } else if ((field === 'show' || field === 'showValue' || field === 'showUnit') && !isBarScope(scope)
      && normalized === (field === 'show' ? false : true)) {
      delete label[publicField];
    } else {
      label[publicField] = normalized;
    }
    if (field === 'precision') delete label.decimal;
    if (Object.keys(label).length) marker.label = label;
    else delete marker.label;
    if (Object.keys(marker).length) next = setPathValue(next, [key], marker);
    else next = deletePathValue(next, [key]);
    return next;
  }, { markerEdit: { key, path: ['label', publicField], value: normalized, field } });
}

export function getEffectiveMarkerDirection(context, scope, key) {
  const canonical = context.read(scope, [key, 'direction']);
  const local = canonical !== undefined
    ? canonical
    : context.read(scope, [`${key}_marker`, 'direction']);
  if (isBarScope(scope) && local === undefined) {
    return getEffectiveMarkerDirection(context, { type: 'card' }, key);
  }
  return normalizeMarkerDirection(local);
}

export function setMarkerDirection(context, scope, key, rawValue) {
  const direction = normalizeMarkerDirection(rawValue);
  const value = rawValue === 'inherit' || !isBarScope(scope) && direction === 'inward' ? undefined : direction;
  return context.mutate(scope, target => pruneEmptyObjectsInTarget(value === undefined
    ? deletePathValue(deletePathValue(target, [key, 'direction']), [`${key}_marker`, 'direction']) : setPathValue(target, [key, 'direction'], value), [key]),
    { prunePaths: [[key]], markerEdit: { key, path: ['direction'], value: rawValue === 'inherit' ? undefined : direction } });
}

import {
  isObject, normalizeTextValue, normalizeDecimalValue,
  setPathValue, deletePathValue, removePathsFromTarget, pruneEmptyObjectsInTarget,
} from '../shared/editor-config.js';
import { authoredInput } from '../shared/editor-controls.js';

// Only raw scoped reads and a host-owned mutation sink are needed here.
export function getFormattingValue(context, scope, key) {
  return context.read(scope, ['formatting', key]) ?? context.read(scope, [key]) ?? '';
}

export function formattingHint(context, scope, key) {
  const parent = scope.type === 'card' ? '' : getFormattingValue(context, { type: 'card' }, key);
  return parent === '' ? (key === 'unit' ? 'Entity unit' : 'Automatic precision') : String(parent);
}

export function setFormattingUnit(context, scope, rawValue) {
  const value = normalizeTextValue(rawValue).trim();
  return context.mutate(scope, target => {
    let nextTarget = value
      ? setPathValue(target, ['formatting', 'unit'], value)
      : deletePathValue(target, ['formatting', 'unit']);
    nextTarget = deletePathValue(nextTarget, ['unit']);
    return pruneEmptyObjectsInTarget(nextTarget, ['formatting']);
  });
}

export function setFormattingDecimal(context, scope, rawValue) {
  const value = normalizeDecimalValue(rawValue);
  const empty = rawValue === '' || rawValue === null || rawValue === undefined;
  if (!empty && value === null) return false;
  return context.mutate(scope, target => {
    let nextTarget = empty
      ? deletePathValue(target, ['formatting', 'decimal'])
      : setPathValue(target, ['formatting', 'decimal'], value);
    nextTarget = deletePathValue(nextTarget, ['decimal']);
    return pruneEmptyObjectsInTarget(nextTarget, ['formatting']);
  });
}

export function clearFormattingOverride(context, scope) {
  return context.mutate(scope, target => {
    const nextTarget = removePathsFromTarget(target, [['formatting', 'unit'], ['formatting', 'decimal'], ['unit'], ['decimal']]);
    return pruneEmptyObjectsInTarget(nextTarget, ['formatting']);
  }, { rerender: true });
}

export function hasFormattingOverride(context, scope) {
  const value = context.read(scope, ['formatting']) ?? {};
  if (isObject(value) && (Object.prototype.hasOwnProperty.call(value, 'unit') || Object.prototype.hasOwnProperty.call(value, 'decimal'))) return true;
  return context.read(scope, ['unit']) !== undefined || context.read(scope, ['decimal']) !== undefined;
}

export function getFormattingSummary(context, scope) {
  const parts = [];
  const unit = getFormattingValue(context, scope, 'unit');
  const decimal = getFormattingValue(context, scope, 'decimal');
  if (unit !== '') parts.push(`Unit ${unit}`);
  if (decimal !== '') parts.push(`${decimal} ${Number(decimal) === 1 ? 'decimal' : 'decimals'}`);
  return parts.length ? parts.join(' • ') : 'Inherited';
}

export function handleFormattingField(context, { field, kind, index, value, scope: resolvedScope = null }) {
  if (field === 'formatting-unit' || field === 'formatting-decimal') {
    const setter = field === 'formatting-unit' ? setFormattingUnit : setFormattingDecimal;
    setter(context, { type: 'card' }, value);
    return true;
  }
  const scope = resolvedScope ?? { type: 'entity', index: Number(index) };
  if (kind === 'entity-formatting-inherit') {
    if (value) clearFormattingOverride(context, scope);
    return true;
  }
  if (kind === 'entity-formatting-unit' || kind === 'entity-formatting-decimal') {
    const setter = kind === 'entity-formatting-unit' ? setFormattingUnit : setFormattingDecimal;
    setter(context, scope, value);
    return true;
  }
  return false;
}

export function renderFormattingSection(context, scope, { includeUnit = true } = {}) {
  const bar = scope.type !== 'card';
  const prefix = scope.type === 'stack' ? `stack-${scope.key}-` : bar ? `entity-${scope.index}-` : '';
  const fields = (includeUnit ? ['unit', 'decimal'] : ['decimal']).map(key => {
    const name = `formatting-${key}`;
    const route = bar ? `data-kind="entity-${name}" data-index="${scope.index}"` : `data-field="${name}"`;
    const type = key === 'unit' ? 'type="text"' : 'type="number" min="0" step="1"';
    return `<div class="field-row"><label for="${prefix}${name}">${key === 'unit' ? 'Unit' : 'Decimals'}</label>
      <input id="${prefix}${name}" ${type} ${route} ${authoredInput(getFormattingValue(context, scope, key), formattingHint(context, scope, key))}></div>`;
  }).join('');
  if (bar) return `<div class="field-row"><div class="toggle">
    <input id="${prefix}formatting-inherit" type="checkbox" data-kind="entity-formatting-inherit" data-index="${scope.index}"${hasFormattingOverride(context, scope) ? '' : ' checked'}>
    <label for="${prefix}formatting-inherit">Inherit card settings</label>
    </div></div>${fields}`;
  return `<div class="section"><div class="section-head"><h3>Formatting</h3></div>
    <div class="inline-row editor-grid">${fields}</div></div>`;
}

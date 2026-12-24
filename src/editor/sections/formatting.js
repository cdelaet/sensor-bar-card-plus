import {
  isObject, normalizeTextValue, normalizeDecimalValue,
  setPathValue, deletePathValue, removePathsFromTarget, pruneEmptyObjectsInTarget,
} from '../shared/editor-config.js';
import { authoredInput } from '../shared/editor-controls.js';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from '../shared/resolvable-source.js';
import { renderResolvableSourceControls, syncResolvableSourceControls } from '../shared/resolvable-source-controls.js';

// Only raw scoped reads and a host-owned mutation sink are needed here.
export function getFormattingValue(context, scope, key) {
  return context.read(scope, ['formatting', key]) ?? context.read(scope, [key]) ?? '';
}

export function formattingHint(context, scope, key) {
  const parent = scope.type === 'card' ? '' : getFormattingValue(context, { type: 'card' }, key);
  if (key === 'unit') return unitParts(parent).fixed || 'Automatic';
  return parent === '' ? 'Automatic precision' : String(parent);
}

function unitParts(raw) {
  // Bare strings are always literal here, even percentages and Entity IDs.
  return isObject(raw) ? readResolvableSourceParts(raw) : { fixed: typeof raw === 'string' ? raw : '' };
}

function unitSourceName({ entity, attribute }) {
  return attribute ? `${entity} (${attribute})` : entity;
}

export function setFormattingUnit(context, scope, rawValue, part = 'fixed') {
  const current = unitParts(getFormattingValue(context, scope, 'unit'));
  const text = normalizeTextValue(rawValue).trim();
  const parts = part === 'fixed' ? { ...current, fixed: text }
    : updateResolvableSourceParts(current, part, text).parts;
  const source = writeResolvableSourceParts(parts);
  const value = Object.keys(source).some(key => key !== 'fixed') ? source : source.fixed;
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
  const source = unitParts(getFormattingValue(context, scope, 'unit'));
  const unit = unitSourceName(source) || source.fixed;
  const decimal = getFormattingValue(context, scope, 'decimal');
  if (typeof unit === 'string' && unit) parts.push(`Unit ${unit}`);
  if (decimal !== '') parts.push(`${decimal} ${Number(decimal) === 1 ? 'decimal' : 'decimals'}`);
  return parts.length ? parts.join(' • ') : 'Inherited';
}

export function handleFormattingField(context, { field, kind, index, value, scope: resolvedScope = null }) {
  if (kind === 'formatting-unit-entity' || kind === 'formatting-unit-attribute') {
    setFormattingUnit(context, resolvedScope ?? { type: 'card' }, value, kind.endsWith('-entity') ? 'entity' : 'attribute');
    return true;
  }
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

function formattingPrefix(scope) {
  return scope.type === 'stack' ? `stack-${scope.key}-` : scope.type === 'entity' ? `entity-${scope.index}-` : '';
}

function unitControls(context, scope) {
  const prefix = formattingPrefix(scope);
  const id = `${prefix}formatting-unit`;
  const raw = getFormattingValue(context, scope, 'unit');
  const inherited = prefix && raw === '' ? unitParts(getFormattingValue(context, { type: 'card' }, 'unit')) : {};
  const picker = part => ({ id: `${id}-${part}`, kind: `formatting-unit-${part}`, index: scope.index });
  return {
    source: unitParts(raw), hass: context.hass,
    value: { id, type: 'text', ...(prefix ? { kind: 'entity-formatting-unit', index: scope.index } : { field: 'formatting-unit' }) },
    entity: picker('entity'), attribute: picker('attribute'),
    labels: { value: 'Unit', entity: 'Unit entity', attribute: 'Unit attribute' },
    placeholders: { value: inherited.fixed || 'Automatic', entity: unitSourceName(inherited) },
  };
}

export function renderFormattingUnit(context, scope) {
  return renderResolvableSourceControls(unitControls(context, scope));
}

export function syncFormattingControls(context, root, scope, options) {
  const prefix = formattingPrefix(scope);
  syncResolvableSourceControls(root, unitControls(context, scope), options);
  options.numericDrafts.sync(root.querySelector(`#${prefix}formatting-decimal`),
    getFormattingValue(context, scope, 'decimal'), formattingHint(context, scope, 'decimal'), options.replaced);
}

export function renderFormattingSection(context, scope, { includeUnit = true } = {}) {
  const bar = scope.type !== 'card';
  const prefix = formattingPrefix(scope);
  const route = bar ? `data-kind="entity-formatting-decimal" data-index="${scope.index}"` : 'data-field="formatting-decimal"';
  const fields = `${includeUnit ? renderFormattingUnit(context, scope) : ''}
    <div class="field-row"><label for="${prefix}formatting-decimal">Decimals</label>
      <input id="${prefix}formatting-decimal" type="number" min="0" step="1" ${route} ${authoredInput(getFormattingValue(context, scope, 'decimal'), formattingHint(context, scope, 'decimal'))}></div>`;
  if (bar) return `<div class="field-row"><div class="toggle">
    <input id="${prefix}formatting-inherit" type="checkbox" data-kind="entity-formatting-inherit" data-index="${scope.index}"${hasFormattingOverride(context, scope) ? '' : ' checked'}>
    <label for="${prefix}formatting-inherit">Inherit card settings</label>
    </div></div>${fields}`;
  return `<div class="section"><div class="section-head"><h3>Formatting</h3></div>
    <div class="inline-row editor-grid">${fields}</div></div>`;
}

import { normalizeTextValue, normalizeNumberValue } from './editor-config.js';
import { isSafeCssColorValue } from '../../utils/css-values.js';
import { canonicalizeHistoricalWindow, isEligibleHistoricalWindow } from '../../history/time-window.js';

// Templates preserve the existing IDs/data routing. The host supplies resolved
// values and owns picker synchronization, event handling and persistence.
export function authoredInput(value, hint) {
  return `value="${escapeAttribute(value ?? '')}" placeholder="${escapeAttribute(hint)}" data-live-clear="true"`;
}

export function inheritedOption(value, fallback, token = 'inherit') {
  return `<option value="${escapeAttribute(token)}"${value === token ? ' selected' : ''}>Inherit (${escapeAttribute(fallback)})</option>`;
}

export function syncInheritedChoice(control, value, fallback, token = 'inherit') {
  if (!control) return;
  const option = control.options?.[0];
  const caption = `Inherit (${fallback})`;
  if (option?.value === token && option.textContent !== caption) option.textContent = caption;
  if (control.value !== value) control.value = value;
}

// A custom element can delegate its visible UI to a child or an overlay.
export function canAuthorControl(control, root) {
  if (!control || control.disabled || control.isConnected === false || control.getRootNode && control.getRootNode() !== root) return false;
  const surface = control.tagName?.includes('-') ? control.parentElement : control;
  return surface?.checkVisibility?.() !== false && !control.closest?.('[inert]');
}

export function renderEntityInput(entry, index) {
  if (globalThis.customElements?.get?.('ha-entity-picker')) {
    return `<ha-entity-picker data-kind="entity-picker" data-index="${index}"></ha-entity-picker>`;
  }
  return `<input type="text" data-kind="entity-input" data-index="${index}" value="${escapeAttribute(entry.entity)}" placeholder="sensor.example" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false">`;
}

export function renderEntitySourceInput(kind, index, value, placeholder = 'sensor.example', extraDataset = {}) {
  const extraAttrs = Object.entries(extraDataset)
    .map(([key, entry]) => `data-${key}="${escapeAttribute(entry)}"`)
    .join(' ');
  if (globalThis.customElements?.get?.('ha-entity-picker')) {
    return `<ha-entity-picker data-kind="${kind}" data-index="${index}"${extraAttrs ? ` ${extraAttrs}` : ''}></ha-entity-picker>`;
  }
  return `<input type="text" data-kind="${kind}" data-index="${index}"${extraAttrs ? ` ${extraAttrs}` : ''} value="${escapeAttribute(value)}" placeholder="${escapeAttribute(placeholder)}" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false">`;
}

export function getEntityAttributeSuggestions(hass, entityId) {
  const attributes = hass?.states?.[entityId]?.attributes;
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes)) return [];
  return Object.entries(attributes)
    .filter(([, value]) => ['string', 'number', 'boolean'].includes(typeof value))
    .map(([key]) => key);
}

export function renderEntityAttributeInput(kind, index, value, entityId, hass, extraDataset = {}) {
  const extraAttrs = Object.entries(extraDataset)
    .map(([key, entry]) => `data-${key}="${escapeAttribute(entry)}"`)
    .join(' ');
  const indexAttr = index === null || index === undefined ? '' : ` data-index="${escapeAttribute(index)}"`;
  const dataset = `data-kind="${escapeAttribute(kind)}"${indexAttr}${extraAttrs ? ` ${extraAttrs}` : ''}`;
  if (globalThis.customElements?.get?.('ha-entity-attribute-picker')) {
    return `<ha-entity-attribute-picker ${dataset}></ha-entity-attribute-picker>`;
  }
  const listId = `attribute-suggestions-${kind}-${index ?? 'card'}-${extraDataset['scope-type'] ?? ''}-${extraDataset['marker-index'] ?? ''}`
    .replace(/[^a-zA-Z0-9_-]/g, '-');
  const options = getEntityAttributeSuggestions(hass, entityId)
    .map(attribute => `<option value="${escapeAttribute(attribute)}"></option>`)
    .join('');
  return `<input type="text" ${dataset} list="${listId}" value="${escapeAttribute(value ?? '')}" placeholder="attribute key" autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false"><datalist id="${listId}">${options}</datalist>`;
}

export function renderBuiltinMarkerLabelControls(scope, key, title, options) {
  const isBar = scope?.type === 'entity' || scope?.type === 'stack';
  const prefix = scope?.type === 'stack' ? `stack-${scope.key}-${key}` : isBar ? `entity-${scope.index}-${key}` : key;
  const attr = isBar ? `data-kind="entity-${key}-label-` : `data-field="${key}-label-`;
  const suffix = isBar ? `" data-index="${scope.index}"` : '"';
  return `
      <div class="field-row"><div class="toggle">
        <input id="${prefix}-label-show" type="checkbox" ${attr}show${suffix}${options.show ? ' checked' : ''}>
        <label for="${prefix}-label-show">Show ${title} label</label>
      </div></div>
      <div class="field-row"><label for="${prefix}-label-text">${title} label text</label>
        <input id="${prefix}-label-text" type="text" ${attr}text${suffix} ${authoredInput(options.text, options.textHint)}>
      </div>
      <div class="field-row"><div class="toggle">
        <input id="${prefix}-label-show-value" type="checkbox" ${attr}show-value${suffix}${options.showValue ? ' checked' : ''}>
        <label for="${prefix}-label-show-value">Show value</label>
      </div></div>
      <div class="field-row"><div class="toggle">
        <input id="${prefix}-label-show-unit" type="checkbox" ${attr}show-unit${suffix}${options.showUnit ? ' checked' : ''}>
        <label for="${prefix}-label-show-unit">Show unit</label>
      </div></div>
      <div class="field-row"><label for="${prefix}-label-precision">${title} label precision</label>
        <input id="${prefix}-label-precision" type="number" min="0" step="1" ${attr}precision${suffix} ${authoredInput(options.precision, options.precisionHint)}>
      </div>`;
}

export function renderWindowOptions(value) {
  const normalized = normalizeTextValue(value).trim().toLowerCase() || 'today';
  const selected = canonicalizeHistoricalWindow(normalized);
  const options = [
    ['quarterly', 'This quarter-hour'], ['hourly', 'This hour'], ['today', 'Today'], ['yesterday', 'Yesterday'],
    ['this_week', 'This week'], ['previous_week', 'Previous week'], ['this_month', 'This month'], ['previous_month', 'Previous month'],
    ['this_year', 'This year'], ['previous_year', 'Previous year'],
    ['5m', 'Last 5 minutes'], ['10m', 'Last 10 minutes'], ['15m', 'Last 15 minutes'], ['30m', 'Last 30 minutes'],
    ['1h', 'Last 1 hour'], ['2h', 'Last 2 hours'], ['3h', 'Last 3 hours'], ['6h', 'Last 6 hours'],
    ['12h', 'Last 12 hours'], ['24h', 'Last 24 hours'], ['48h', 'Last 48 hours'],
    ['7d', 'Last 7 days'], ['14d', 'Last 14 days'], ['30d', 'Last 30 days'],
  ];
  if (!options.some(([option]) => option === selected)) {
    const valid = isEligibleHistoricalWindow(selected);
    options.push([selected, valid ? selected : `Invalid window: ${selected}`, !valid]);
  }
  return options.map(([option, label, disabled]) => `<option value="${escapeAttribute(option)}"${selected === option ? ' selected' : ''}${disabled ? ' disabled' : ''}>${escapeAttribute(label)}</option>`).join('');
}

export function renderWindowHelperOptions(hass, value) {
  const selected = typeof value === 'string' ? value.trim() : '';
  const helpers = Object.entries(hass?.states ?? {})
    .filter(([entity]) => /^input_select\.[a-z0-9_]+$/i.test(entity))
    .sort(([left], [right]) => left.localeCompare(right));
  const options = [['', 'Static window'], ...helpers.map(([entity, state]) => [
    entity, state?.attributes?.friendly_name || entity,
  ])];
  if (selected && !options.some(([entity]) => entity === selected)) {
    options.push([selected, `Unavailable helper: ${selected}`]);
  }
  return options.map(([entity, label]) => `<option value="${escapeAttribute(entity)}"${selected === entity ? ' selected' : ''}>${escapeAttribute(label)}</option>`).join('');
}

export function escapeAttribute(value) {
  return normalizeTextValue(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function isHexColorValue(value) {
  return typeof value === 'string' && /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export function expandHexColor(value) {
  if (!isHexColorValue(value)) {
    return null;
  }
  const normalized = value.trim().toLowerCase();
  if (normalized.length === 7) {
    return normalized;
  }
  return `#${normalized.slice(1).split('').map((char) => char + char).join('')}`;
}

export function normalizeColorComparisonValue(value) {
  const normalizedText = normalizeTextValue(value).trim().toLowerCase();
  if (!normalizedText) {
    return '';
  }
  return expandHexColor(normalizedText) ?? normalizedText;
}

function getColorPickerFallback(value, fallbackHex = '#000000') {
  return expandHexColor(value) ?? expandHexColor(fallbackHex) ?? '#000000';
}

export function normalizeEditorColorValue(value) {
  const text = normalizeTextValue(value);
  return text.trim() ? text : '';
}

export function isValidCssColor(value, css = globalThis.CSS) {
  const text = normalizeTextValue(value).trim();
  if (!text) return true;
  if (!isSafeCssColorValue(text)) return false;
  return typeof css?.supports === 'function' && css.supports('color', text);
}

function getColorTextInput(picker) {
  const group = picker.parentElement;
  return group?.classList?.contains('color-controls') ? group.querySelector('input[data-css-color="true"]') : null;
}

// Returns false when an invalid color edit should stay local to the text input.
export function cssColorDraftKeyFor(input) {
  const id = String(input?.id ?? '');
  const itemKey = input?.closest?.('[data-item-key]')?.dataset?.itemKey ?? '';
  const stable = id.replace(/^(?:entity|stack)-\d+-/, '');
  return itemKey ? `${itemKey}::${stable}` : id;
}

export function handleCssColorInput(target, drafts, value, draftKey = target?.id) {
  if (target?.type === 'color') {
    drafts.delete(`${target.id}-text-fallback`);
    if (draftKey !== target.id) drafts.delete(`${draftKey}-text-fallback`);
    const text = getColorTextInput(target);
    if (text) {
      if (text.value !== target.value) text.value = target.value;
      text.setCustomValidity?.('');
      text.setAttribute('aria-invalid', 'false');
    }
    return true;
  }
  if (target?.dataset?.cssColor !== 'true') return true;
  const valid = isValidCssColor(value, target.ownerDocument?.defaultView?.CSS);
  target.setCustomValidity?.(valid ? '' : 'Enter a valid CSS color.');
  target.setAttribute('aria-invalid', valid ? 'false' : 'true');
  if (valid) drafts.delete(draftKey);
  else drafts.set(draftKey, value);
  const kind = target.dataset.kind?.replace(/-text-fallback$/, '');
  return valid || !!kind?.endsWith('-draft-color');
}

function resolvePickerColor(picker, value, fallbackHex) {
  const fallback = getColorPickerFallback(value, fallbackHex);
  const view = picker.ownerDocument?.defaultView;
  if (!picker.style || !view?.getComputedStyle) return fallback;
  if (value.trim() && !isHexColorValue(value) && isValidCssColor(value, view.CSS)) {
    picker.style.setProperty('--palette-color', value);
    const style = view.getComputedStyle(picker);
    const resolved = style.getPropertyValue('--palette-color').trim();
    if (resolved && isValidCssColor(resolved, view.CSS)) return style.color;
  }
  picker.style.removeProperty('--palette-color');
  return fallback;
}

const displayedPickerColors = new WeakMap();

export function isUnchangedColorControl(control, value, color, fallbackHex) {
  const raw = normalizeTextValue(color);
  if (control?.type === 'color') {
    const displayed = displayedPickerColors.get(control);
    return value === (displayed?.raw === raw ? displayed.value : getColorPickerFallback(raw, fallbackHex));
  }
  const text = normalizeTextValue(value).trim();
  return (expandHexColor(text) ?? text) === (expandHexColor(raw) ?? raw.trim());
}

export function syncColorInput(root, id, value, fallbackHex = '#000000', { cssColorDrafts, replaced, authored = value } = {}) {
  const picker = root?.getElementById?.(id) ?? root?.querySelector?.(`#${id}`);
  if (!picker || picker.type !== 'color') return;
  const rawValue = normalizeTextValue(value);
  const pickerValue = resolvePickerColor(picker, rawValue, fallbackHex);
  if (picker.value !== pickerValue) picker.value = pickerValue;
  displayedPickerColors.set(picker, { raw: rawValue, value: picker.value });

  const text = getColorTextInput(picker);
  if (!text) return;
  const draft = cssColorDrafts?.get(cssColorDraftKeyFor(text));
  text.placeholder = rawValue || fallbackHex;
  const activeElement = picker.getRootNode?.().activeElement;
  if (draft !== undefined || replaced || text !== activeElement) {
    const next = draft ?? normalizeTextValue(authored);
    if (text.value !== next) text.value = next;
  }
}

export function syncCssColorDrafts(root, cssColorDrafts) {
  for (const control of root?.querySelectorAll?.('input[data-css-color="true"]') ?? []) {
    const draft = cssColorDrafts?.get(cssColorDraftKeyFor(control));
    if (draft !== undefined && control.value !== draft) control.value = draft;
    control.setAttribute('aria-invalid', draft === undefined ? 'false' : 'true');
    control.setCustomValidity?.(draft === undefined ? '' : 'Enter a valid CSS color.');
  }
}

export function normalizeScalePercentageInput(value) {
  const number = normalizeNumberValue(value);
  return number !== null && number >= 0 && number <= 100 ? number : null;
}

export function parseScaleValueInput(value) {
  const text = normalizeTextValue(value).trim();
  if (!text) return null;
  const percentage = text.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*%$/i);
  if (percentage) {
    const number = normalizeScalePercentageInput(percentage[1]);
    return number === null ? null : { part: 'percent', value: number };
  }
  const number = normalizeNumberValue(text);
  return number === null ? null : { part: 'fixed', value: number };
}

export function formatScaleValueInput(source) {
  if (typeof source?.fixed === 'number' || typeof source?.fixed === 'string' && source.fixed !== '') return String(source.fixed);
  const percent = source?.percent !== '' && source?.percent !== undefined && source?.percent !== null
    ? normalizeNumberValue(source.percent) : null;
  if (Number.isFinite(percent)) return `${percent}%`;
  return '';
}

// Same compact percentage input used by Reference, Target and Baseline.
export function renderScalePercentageInput(id, routing, value) {
  return `<input id="${id}" type="number" min="0" max="100" step="any" ${routing} value="${escapeAttribute(value)}">%`;
}

export function getMarkerSourceMode(source) {
  if (Number.isFinite(source.percent)) return 'percent';
  if (source.entity) return source.fixed !== '' && source.fixed !== undefined ? 'entity-fallback' : 'entity';
  return 'fixed';
}

export function renderMarkerPercentageControls(key, mode, percent) {
  return `<div class="field-row">
      <label for="${key}-source-mode">Source</label>
      <select id="${key}-source-mode" data-field="${key}-source-mode">
        ${[['fixed','Fixed'],['entity','Entity'],['entity-fallback','Entity with fixed fallback'],['percent','Percentage']].map(([value,title]) => `<option value="${value}"${mode === value ? ' selected' : ''}>${title}</option>`).join('')}
      </select>
    </div>
    <div class="field-row">
      <label for="${key}-percent">Scale percentage</label>
      ${renderScalePercentageInput(`${key}-percent`, `data-field="${key}-percent"`, percent)}
      <button type="button" data-action="${key}-clear-percent">Clear percentage</button>
      <div class="section-note">Percentage uses the current scale. Entity and fixed values take precedence when present.</div>
    </div>`;
}

export function renderColorInput({ id, field = null, kind = null, index = null, value = '', authored = value, fallbackHex = '#000000', placeholder = '', extraDataset = {}, label = 'Color', palette = false }) {
  const controlValue = normalizeTextValue(value);
  const pickerValue = getColorPickerFallback(controlValue, fallbackHex);
  const extraAttrs = Object.entries(extraDataset)
    .map(([key, entry]) => `data-${key}="${escapeAttribute(entry)}"`)
    .join(' ');
  const baseAttrs = field
    ? `data-field="${field}"${extraAttrs ? ` ${extraAttrs}` : ''}`
    : `data-kind="${kind}" data-index="${index}"${extraAttrs ? ` ${extraAttrs}` : ''}`;
  const fallbackAttrs = field
    ? `data-field="${field}-text-fallback"${extraAttrs ? ` ${extraAttrs}` : ''}`
    : `data-kind="${kind}-text-fallback" data-index="${index}"${extraAttrs ? ` ${extraAttrs}` : ''}`;

  return `
      <div class="color-controls${palette ? ' palette-color-controls' : ''}">
        <input id="${id}" type="color" ${baseAttrs} aria-label="${escapeAttribute(label)}" value="${escapeAttribute(pickerValue)}">
        <input id="${id}-text-fallback" data-css-color="true" aria-label="${escapeAttribute(label)} (CSS value)" type="text" ${fallbackAttrs} value="${escapeAttribute(authored)}" placeholder="${escapeAttribute(controlValue || placeholder || fallbackHex)}">
      </div>
    `;
}

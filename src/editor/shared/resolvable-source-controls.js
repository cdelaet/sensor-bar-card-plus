import { authoredInput, escapeAttribute, formatScaleValueInput, getEntityAttributeSuggestions, renderEntityAttributeInput, renderEntitySourceInput } from './editor-controls.js';
import { deferPaletteSyncUntilClick } from './palette-section.js';

function extraAttributes(dataset = {}) {
  return Object.entries(dataset)
    .map(([key, value]) => `data-${key}="${escapeAttribute(value)}"`)
    .join(' ');
}

function bindingAttributes(binding = {}) {
  const route = binding.field ? `data-field="${escapeAttribute(binding.field)}"`
    : `data-kind="${escapeAttribute(binding.kind ?? '')}"`;
  const index = binding.index === undefined || binding.index === null ? '' : ` data-index="${escapeAttribute(binding.index)}"`;
  const extra = extraAttributes(binding.extraDataset);
  return `${route}${index}${extra ? ` ${extra}` : ''}`;
}

// Sections supply authored parts and their runtime fallback. The same presentation
// drives first render and updates to an already-mounted group.
function presentation({ source = {}, fallback = {}, placeholders = {} }) {
  return {
    value: formatScaleValueInput(source), valueHint: formatScaleValueInput(fallback) || placeholders.value || '25 or 25%',
    entity: source.entity || '', entityHint: fallback.entity || placeholders.entity || 'sensor.example',
    attribute: source.attribute || '', attributeHint: fallback.attribute || 'attribute key',
    attributeEntity: source.entity || fallback.entity || '',
  };
}

function attributeRow({ attribute, hass, labels = {} }, parts) {
  return `<div class="field-row resolvable-source-attribute">
    <label for="${escapeAttribute(attribute.id)}">${escapeAttribute(labels.attribute || 'Attribute')}</label>
    ${renderEntityAttributeInput(attribute.kind, attribute.index, parts.attribute, parts.attributeEntity, hass,
      attribute.extraDataset, parts.attributeHint, attribute.id)}
  </div>`;
}

export function renderResolvableSourceControls(controls) {
  const { value, entity, labels = {} } = controls;
  const parts = presentation(controls);
  const inputType = value?.type === 'number' ? 'type="number" step="any"' : 'type="text" inputmode="decimal" data-resolvable-source-value="true"';
  const valueRow = value ? `<div class="field-row resolvable-source-value">
    <label for="${escapeAttribute(value.id)}">${escapeAttribute(labels.value || 'Value')}</label>
    <input id="${escapeAttribute(value.id)}" ${inputType} ${bindingAttributes(value)} ${authoredInput(parts.value, parts.valueHint)}>
  </div>` : '';
  return `${valueRow}<div class="field-row resolvable-source-entity">
    <label for="${escapeAttribute(entity.id)}">${escapeAttribute(labels.entity || 'Entity')}</label>
    ${renderEntitySourceInput(entity.kind, entity.index, parts.entity, parts.entityHint, entity.extraDataset, entity.id)}
  </div>
  ${parts.attributeEntity ? attributeRow(controls, parts) : ''}`;
}

export function syncPickerValue(control, value, label, hass, replaced) {
  if ((replaced || control !== control.getRootNode?.().activeElement) && control.value !== value) control.value = value;
  control.setAttribute('aria-label', label);
  if (control.tagName.startsWith('HA-')) {
    if (control.hass !== hass) control.hass = hass;
    control.label = label;
    if (control.tagName === 'HA-ENTITY-PICKER') {
      control.allowCustomEntity = true;
      // HA can emit a non-bubbling selection. The same host listener is
      // idempotent on a retained node and respects the picker's own shadow.
      control.addEventListener('value-changed', control.getRootNode().host._onEntityPickerChange);
    } else control.allowCustomValue = true;
  }
}

// On a HA state update the mounted picker already identifies its effective
// entity. Refresh suggestions without touching the user's editing buffer.
export function syncAttributeContext(control, entityId, hass) {
  if (control.tagName === 'HA-ENTITY-ATTRIBUTE-PICKER') {
    if (control.hass !== hass) control.hass = hass;
    if (control.entityId !== entityId) control.entityId = entityId;
    const hidden = Object.entries(hass?.states?.[entityId]?.attributes ?? {})
      .filter(([, value]) => !['string', 'number', 'boolean'].includes(typeof value)).map(([key]) => key);
    if (!control.hideAttributes || hidden.length !== control.hideAttributes.length
      || hidden.some((key, index) => key !== control.hideAttributes[index])) control.hideAttributes = hidden;
  } else if (control.list) {
    const keys = getEntityAttributeSuggestions(hass, entityId);
    const options = control.list.options;
    if (keys.length !== options.length || keys.some((key, index) => options[index].value !== key)) {
      control.list.innerHTML = keys.map(key => `<option value="${escapeAttribute(key)}"></option>`).join('');
    }
  }
}

// A readiness notification belongs to the editor, never to a row or a HA update.
export function onPickerDefinition(editor) {
  // A dashboard can discard this editor before HA ever loads either tag.
  const owner = new WeakRef(editor);
  for (const tag of ['ha-entity-picker', 'ha-entity-attribute-picker']) {
    if (customElements.get(tag)) continue;
    customElements.whenDefined(tag).then(() => {
      const host = owner.deref();
      if (!host?.isConnected) return;
      const apply = () => { if (host.isConnected) host._upgradePickerFallbacks(tag); };
      if (!deferPaletteSyncUntilClick(null, apply, host.shadowRoot, host)) apply();
    });
  }
}

export function upgradePickersAfterBlur(event) {
  const input = event.currentTarget;
  const root = input.getRootNode();
  const host = root.host;
  if (!host?.isConnected) return;
  const upgrade = () => {
    if (!input.isConnected || input.getRootNode() !== root) return;
    if (root.activeElement === input) {
      // Keyed placement can restore focus before this blur settles.
      input.addEventListener('blur', upgradePickersAfterBlur, { once: true });
    } else {
      host._upgradePickerFallbacks(input.dataset.pickerFallback);
    }
  };
  if (!deferPaletteSyncUntilClick(event, upgrade, root, host)) queueMicrotask(upgrade);
}

export function upgradePickerFallbacks(root, hass, tag) {
  const selector = tag ? `input[data-picker-fallback="${tag}"]` : 'input[data-picker-fallback]';
  for (const input of root.querySelectorAll(selector)) {
    const name = input.dataset.pickerFallback;
    if (!customElements.get(name) || input.getRootNode() !== root) continue;
    if (root.activeElement === input) {
      input.addEventListener('blur', upgradePickersAfterBlur, { once: true });
      continue;
    }
    const picker = input.ownerDocument.createElement(name);
    for (const { name, value } of input.attributes) {
      if (name === 'id' || name === 'placeholder' || name.startsWith('aria-')
        || (name.startsWith('data-') && name !== 'data-picker-fallback')) picker.setAttribute(name, value);
    }
    if (picker.dataset.kind === 'entity-input') picker.dataset.kind = 'entity-picker';
    input.list?.remove();
    input.replaceWith(picker);
    syncPickerValue(picker, input.value, input.getAttribute('aria-label') || '', hass, true);
    if (name === 'ha-entity-attribute-picker') syncAttributeContext(picker, input.dataset.sourceEntity, hass);
  }
}

// Configuration sync installs the effective attribute source on the control.
// A HA update delivers state without replaying field values or action schemas.
export function syncMountedPickerHass(root, hass) {
  for (const control of root.querySelectorAll('ha-entity-picker, ha-selector, [data-kind$="-attribute"]')) {
    if (control.dataset.kind?.endsWith('-attribute')) syncAttributeContext(control, control.dataset.sourceEntity, hass);
    else if (control.hass !== hass) control.hass = hass;
  }
}

export function syncResolvableSourceControls(root, controls, { numericDrafts, replaced = false } = {}) {
  const { value, entity, attribute, hass, labels = {} } = controls;
  const parts = presentation(controls);
  if (value && numericDrafts) numericDrafts.sync(root.querySelector(`#${value.id}`), parts.value, parts.valueHint, replaced);
  const picker = root.querySelector(`#${entity.id}`);
  if (!picker) return;
  syncPickerValue(picker, parts.entity, entity.label || labels.entity || 'Entity', hass, replaced);
  picker.setAttribute('placeholder', parts.entityHint);
  let control = root.querySelector(`#${attribute.id}`);
  if (!parts.attributeEntity) {
    control?.parentElement?.remove?.();
    return;
  }
  if (!control) {
    picker.parentElement?.insertAdjacentHTML?.('afterend', attributeRow(controls, parts));
    control = root.querySelector(`#${attribute.id}`);
  }
  if (!control) return;
  syncPickerValue(control, parts.attribute, attribute.label || labels.attribute || 'Attribute', hass, replaced);
  control.setAttribute('placeholder', parts.attributeHint);
  control.dataset.sourceEntity = parts.attributeEntity;
  syncAttributeContext(control, parts.attributeEntity, hass);
}

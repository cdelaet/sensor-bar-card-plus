import { authoredInput, escapeAttribute, formatScaleValueInput, getEntityAttributeSuggestions, renderEntityAttributeInput, renderEntitySourceInput } from './editor-controls.js';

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
    if (control.tagName === 'HA-ENTITY-PICKER') control.allowCustomEntity = true;
    else control.allowCustomValue = true;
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

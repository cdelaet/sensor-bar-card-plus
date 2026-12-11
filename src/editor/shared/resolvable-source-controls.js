import { authoredInput, escapeAttribute, formatScaleValueInput, renderEntityAttributeInput, renderEntitySourceInput } from './editor-controls.js';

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

/** Shared Value / Entity / Attribute controls for all resolvable marker sources. */
export function renderResolvableSourceControls({
  source = {}, fallback = {},
  value,
  entity,
  attribute,
  hass,
  labels = {},
  placeholders = {},
  showEntity = true,
  showAttribute = true,
}) {
  const entityValue = source.entity ?? '';
  const attributeEntity = entityValue || fallback.entity;
  const attributeValue = source.attribute ?? '';
  const valueId = value.id;
  const valueMarkup = `<div class="field-row resolvable-source-value">
    <label for="${escapeAttribute(valueId)}">${escapeAttribute(labels.value ?? 'Value')}</label>
    <input id="${escapeAttribute(valueId)}" type="text" inputmode="decimal" data-resolvable-source-value="true" ${bindingAttributes(value)} ${authoredInput(formatScaleValueInput(source), formatScaleValueInput(fallback) || placeholders.value || '25 or 25%')}${value.disabled ? ' disabled' : ''}>
  </div>`;
  const entityMarkup = showEntity ? `<div class="field-row resolvable-source-entity">
    <label>${escapeAttribute(labels.entity ?? 'Entity')}</label>
    ${renderEntitySourceInput(entity.kind, entity.index, entityValue, fallback.entity || placeholders.entity || 'sensor.example', entity.extraDataset)}
  </div>` : '';
  const attributeMarkup = showEntity && showAttribute && attributeEntity ? `<div class="field-row resolvable-source-attribute">
    <label>${escapeAttribute(labels.attribute ?? 'Attribute')}</label>
    ${renderEntityAttributeInput(attribute.kind, attribute.index, attributeValue, attributeEntity, hass, attribute.extraDataset, fallback.attribute)}
  </div>` : '';
  return `${valueMarkup}${entityMarkup}${attributeMarkup}`;
}

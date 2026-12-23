import { authoredInput, formatScaleValueInput } from '../shared/editor-controls.js';
import { isObject } from '../shared/editor-config.js';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from '../shared/resolvable-source.js';
import { renderResolvableSourceControls, syncResolvableSourceControls } from '../shared/resolvable-source-controls.js';

const endpoints = ['start', 'end'];

export function editRangeField(row, field, part, value) {
  if (field === 'name') {
    if (value) row.name = value;
    else delete row.name;
    return row;
  }
  if (!endpoints.includes(field)) return row;
  const current = readResolvableSourceParts(row[field]);
  const update = updateResolvableSourceParts(current, part, value);
  if (!update.valid) return row;
  // Ranges have exactly one source. Only a positive selection replaces
  // the other control, never a clear or an incomplete numeric draft.
  const parts = update.parts;
  if (part === 'value' && (parts.fixed != null || parts.percent != null)) {
    delete parts.entity;
    delete parts.attribute;
  } else if (part === 'entity' && parts.entity) {
    delete parts.fixed;
    delete parts.percent;
  }
  const source = writeResolvableSourceParts(parts);
  if (Object.keys(source).length) row[field] = source;
  else delete row[field];
  return row;
}

function sourceControls(key, row, field, hass) {
  const title = field === 'start' ? 'Start' : 'End';
  const binding = part => ({ id: `${key}-${field}-${part}`, kind: `range-${field}-${part}` });
  return {
    source: readResolvableSourceParts(row[field]), hass,
    value: binding('value'), entity: binding('entity'), attribute: binding('attribute'),
    labels: { value: `${title} value or %`, entity: `${title} entity`, attribute: `${title} attribute` },
  };
}

export function rangeSummary(row) {
  if (!isObject(row)) return 'Invalid Range';
  if (typeof row.name === 'string' && row.name.trim()) return row.name.trim();
  return endpoints.map(field => {
    const source = readResolvableSourceParts(row[field]);
    return source.entity || formatScaleValueInput(source) || '?';
  }).join(' to ');
}

export function renderRangeFields(key, row, hass) {
  if (!isObject(row)) return '';
  return `<div class="field-row">
      <label for="${key}-name">Name</label>
      <input id="${key}-name" type="text" data-kind="range-name" ${authoredInput(row.name ?? '', 'Optional')}>
    </div>
    <div class="section-note">Enter a number or percentage, or choose an entity. Each replaces the other.</div>
    ${endpoints.map(field => `<div class="field-grid">${renderResolvableSourceControls(sourceControls(key, row, field, hass))}</div>`).join('')}`;
}

export function syncRangeFields(root, key, row, hass, numericDrafts) {
  if (!isObject(row)) return;
  numericDrafts.sync(root.querySelector('#' + key + '-name'), row.name);
  for (const field of endpoints) {
    syncResolvableSourceControls(root, sourceControls(key, row, field, hass), { numericDrafts });
  }
}

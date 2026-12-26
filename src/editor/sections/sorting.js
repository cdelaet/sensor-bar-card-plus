import { normalizePositionValue } from '../../config/stack.js';
import { normalizeSortDefinition } from '../../config/sort.js';
import { deletePathValue, isObject, setPathValue } from '../shared/editor-config.js';

const common = [['', 'Manual'], ['name', 'Name'], ['value', 'Value'], ['abs_value', 'Absolute value']];
const stackKeys = [...common, ['magnitude', 'Magnitude'], ['utilization', 'Utilization']];
const directions = [['asc', 'Ascending'], ['desc', 'Descending']];
const positions = [['', 'Unreserved'], ['first', 'First'], ['last', 'Last'], ['specific', 'Specific position']];

function options(choices, selected) {
  // Never interpolate a malformed authored value into markup.
  const unknown = choices.some(([value]) => value === selected) ? ''
    : '<option disabled selected value="configured">Configured (invalid)</option>';
  return choices.map(([value, label]) =>
    `<option value="${value}"${selected === value ? ' selected' : ''}>${label}</option>`).join('') + unknown;
}

export function renderSortFields(collection, raw, prefix = collection) {
  const name = collection[0].toUpperCase() + collection.slice(1);
  const by = raw === undefined ? '' : raw?.by || null;
  const direction = raw?.direction === undefined ? '' : raw.direction || null;
  return `<div class="sort-fields" data-sort="${collection}">
    <div class="sort-pair">
      <div class="field-row">
        <label for="${prefix}-sort-by">Sort ${name} by</label>
        <select id="${prefix}-sort-by" data-kind="sort-by">${options(collection === 'stacks' ? stackKeys : common, by)}</select>
      </div>
      <div class="field-row">
        <label for="${prefix}-sort-direction">Direction</label>
        <select id="${prefix}-sort-direction" aria-label="${name} direction" data-kind="sort-direction">
          ${options([['', 'Default'], ...directions], direction)}
        </select>
      </div>
    </div>
    ${collection === 'stacks' ? '<div class="section-note sort-utilization" hidden>Uses the higher of the two side utilizations. The Legend combines both capacities for Overall.</div>' : ''}
    <div class="sort-issues" aria-live="polite"></div>
  </div>`;
}

export function renderCardSorting(sort) {
  return `<div class="section">
    <div class="section-head"><h3>Sorting</h3></div>
    <div class="section-note">The Bars list stays in manual order. Entities and Stacks each reserve positions within their own collection.</div>
    ${renderSortFields('entities', sort?.entities)}
    ${renderSortFields('stacks', sort?.stacks)}
  </div>`;
}

export function renderPosition(raw, prefix, name) {
  const { position, invalid } = normalizePositionValue(raw);
  const slot = typeof position === 'number' ? position : '';
  const choice = invalid ? null : slot ? 'specific' : position ?? '';
  return `<div class="sort-fields" data-position="${name}">
    <div class="sort-pair">
      <div class="field-row">
        <label for="${prefix}-sort-position">${name} position${name === 'Component' ? ' on current side' : ''}</label>
        <select id="${prefix}-sort-position" data-kind="sort-position">${options(positions, choice)}</select>
      </div>
      <div class="field-row sort-slot">
        <label for="${prefix}-sort-slot">Position number</label>
        <input id="${prefix}-sort-slot" type="number" min="1" step="1" data-kind="sort-slot"
          data-live-clear="true" value="${slot}" placeholder="Unreserved">
        <span class="section-note">Enter a positive whole number.</span>
      </div>
    </div>
    <div class="section-note sort-inactive" hidden>Reservation inactive until ${name} sorting is enabled.</div>
    <div class="sort-issues" aria-live="polite"></div>
  </div>`;
}

export function editSorting(config, control) {
  const { kind } = control.dataset;
  const { value } = control;
  if (kind === 'sort-position' || kind === 'sort-slot') {
    // Switching to a numbered reservation starts at the first positive slot.
    const position = kind === 'sort-slot' ? Number(value) : value === 'specific' ? 1 : value;
    return value ? setPathValue(config, ['position'], position) : deletePathValue(config, ['position']);
  }
  const collection = control.closest('[data-sort]').dataset.sort;
  const path = collection === 'components' ? ['sort'] : ['sort', collection];
  if (kind === 'sort-by' && !value) return deletePathValue(config, path);
  const field = kind === 'sort-by' ? 'by' : 'direction';
  if (!value) return deletePathValue(config, [...path, field]);
  // Explicitly repairing a malformed list must produce a mapping.
  if (!isObject(config.sort)) config.sort = {};
  if (collection !== 'components' && !isObject(config.sort[collection])) config.sort[collection] = {};
  return setPathValue(config, [...path, field], value);
}

export function syncSortFields(group) {
  const by = group.querySelector('[data-kind="sort-by"]').value;
  const dir = group.querySelector('[data-kind="sort-direction"]');
  const definition = normalizeSortDefinition({ by }, group.dataset.sort === 'stacks');
  dir.disabled = !definition.direction;
  if (!by) dir.value = '';
  const label = directions.find(([key]) => key === definition.direction)?.[1];
  const caption = label ? `Default (${label})` : 'Default';
  if (dir.options[0].textContent !== caption) dir.options[0].textContent = caption;
  const note = group.querySelector('.sort-utilization');
  if (note) note.hidden = by !== 'utilization';
}

export function syncPosition(group, raw, enabled, drafts) {
  const { position, invalid } = normalizePositionValue(raw);
  const number = typeof position === 'number';
  const select = group.querySelector('[data-kind="sort-position"]');
  const choice = invalid ? 'configured' : number ? 'specific' : position ?? '';
  if (select.value !== choice) select.value = choice;
  const input = group.querySelector('[data-kind="sort-slot"]');
  group.classList.toggle('specific', number);
  // A mode change retires the previous number even if the select did not
  // take focus. A delayed blur must never restore the former reservation.
  drafts.sync(input, number ? position : '', undefined, !number && !!input.defaultValue);
  group.querySelector('.sort-inactive').hidden = !!enabled || position == null;
}

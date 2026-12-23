import { normalizeLegendMode, resolveSegmentLabels, SEGMENT_LABEL_DEFAULTS } from '../../config/stack-presentation.js';
import { deletePathValue, pruneEmptyObjectsInTarget, setPathValue } from '../shared/editor-config.js';

const FIELDS = { show_name: 'Component name', show_value: 'Component value', show_unit: 'Unit' };

function inheritedLabel(value, stack) {
  return `${stack ? 'Inherit' : 'Default'} (${value ? 'on' : 'off'})`;
}

export function renderSegmentLabelFields(local, parent, prefix) {
  const stack = parent !== null;
  const inherited = resolveSegmentLabels(parent);
  const effective = resolveSegmentLabels(local, inherited);
  return Object.entries(FIELDS).map(([field, label]) => {
    const raw = local?.[field];
    const id = `${prefix}-${field}`;
    return `<div class="field-row"><label for="${id}">${label}</label>
      <select id="${id}" ${stack ? 'data-kind="stack-segment-label"' : 'data-field="segment-label"'} data-segment-label="${field}">
        <option value=""${raw === undefined ? ' selected' : ''}>${inheritedLabel(inherited[field], stack)}</option>
        <option value="true"${raw === true ? ' selected' : ''}>On</option>
        <option value="false"${raw === false ? ' selected' : ''}>Off</option>
        ${raw !== undefined && typeof raw !== 'boolean'
    ? `<option value="configured" disabled selected>Configured (${effective[field] ? 'on' : 'off'})</option>` : ''}
      </select></div>`;
  }).join('');
}

export function renderLegendMode(raw) {
  const mode = normalizeLegendMode(raw);
  return `<div class="field-row"><label for="stack-legend-mode">Legend</label>
    <select id="stack-legend-mode" data-field="stack-legend-mode">
      ${[['', 'Automatic'], ['compact', 'Compact'], ['collapsed', 'Collapsed'], ['off', 'Off']]
    .map(([value, name]) => `<option value="${value}"${(mode ?? '') === value ? ' selected' : ''}>${name}</option>`).join('')}
      ${mode === 'expanded' ? '<option value="expanded" selected disabled>Expanded (shown as Compact)</option>' : ''}
    </select></div>`;
}

function writeOption(config, group, key, value) {
  return value === undefined
    ? pruneEmptyObjectsInTarget(deletePathValue(config, [group, key]), [group])
    : setPathValue(config, [group, key], value);
}

export function editStackPresentation(config, field, value) {
  if (field === 'legend') {
    if (value !== '' && !['compact', 'collapsed', 'off'].includes(value)) return config;
    return writeOption(config, 'legend', 'mode', value || undefined);
  }
  if (!Object.hasOwn(SEGMENT_LABEL_DEFAULTS, field) || !['', 'true', 'false'].includes(value)) return config;
  return writeOption(config, 'segment_labels', field, value === '' ? undefined : value === 'true');
}

export function syncInheritedSegmentLabelOptions(root, cardLabels) {
  const inherited = resolveSegmentLabels(cardLabels);
  for (const select of root.querySelectorAll('[data-kind="stack-segment-label"]')) {
    const label = inheritedLabel(inherited[select.dataset.segmentLabel], true);
    if (select.options[0].textContent !== label) select.options[0].textContent = label;
  }
}

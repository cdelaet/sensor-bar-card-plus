import { hasLegendContent } from '../../view-model/bar-descriptor.js';
import { LEGEND_MODES, normalizeLegendMode, resolveLegendMode, resolveSegmentLabels, SEGMENT_LABEL_DEFAULTS } from '../../config/stack-presentation.js';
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

export function legendControlValue(raw, bar) {
  if (raw === undefined) return '';
  return bar ? (typeof raw === 'boolean' ? String(raw) : 'configured') : normalizeLegendMode(raw) ?? 'configured';
}

export function syncAutomaticCaption(select, choice) {
  const option = select?.options?.[0];
  const text = choice ? `Automatic (${choice})` : 'Automatic';
  if (option && option.textContent !== text) option.textContent = text;
}

export function syncLegendCaptions(bars, mode, selectFor) {
  const automatic = resolveLegendMode(undefined, bars);
  const visible = automatic !== 'off' && bars.some(bar => bar.config.legend !== false && hasLegendContent(bar));
  syncAutomaticCaption(selectFor(), visible ? 'Compact' : 'Off');
  const current = resolveLegendMode(mode, bars);
  for (const bar of bars) {
    // Describe the choice after removing just this override. A marker-only
    // Entity set to On can itself be the only trigger for the Card Legend.
    const effective = typeof bar.config.legend === 'boolean' ? resolveLegendMode(mode, bars, bar) : current;
    syncAutomaticCaption(selectFor(bar), effective !== 'off' && hasLegendContent(bar) ? 'On' : 'Off');
  }
}

export function renderLegendMode(raw, prefix) {
  const id = prefix ? `${prefix}-legend` : 'stack-legend-mode';
  const current = legendControlValue(raw, prefix);
  const options = prefix ? [['true', 'On'], ['false', 'Off']]
    : LEGEND_MODES.map(mode => [mode, mode[0].toUpperCase() + mode.slice(1)]);
  return `<div class="field-row"><label for="${id}">Legend</label>
    <select id="${id}" ${prefix ? 'data-kind="bar-legend"' : 'data-field="stack-legend-mode"'}>
      <option value="">Automatic</option>
      ${options.map(([value, name]) => `<option value="${value}"${current === value ? ' selected' : ''}>${name}</option>`).join('')}
      ${current === 'configured' ? '<option value="configured" disabled selected>Configured (Automatic)</option>' : ''}
    </select></div>`;
}

function writeOption(config, group, key, value) {
  return value === undefined
    ? pruneEmptyObjectsInTarget(deletePathValue(config, [group, key]), [group])
    : setPathValue(config, [group, key], value);
}

export function editStackPresentation(config, field, value) {
  if (field === 'legend') {
    if (value !== '' && !normalizeLegendMode(value)) return config;
    return writeOption(config, 'legend', 'mode', value || undefined);
  }
  if (!['', 'true', 'false'].includes(value)) return config;
  if (field === 'bar-legend') {
    return value === '' ? deletePathValue(config, ['legend']) : setPathValue(config, ['legend'], value === 'true');
  }
  if (!Object.hasOwn(SEGMENT_LABEL_DEFAULTS, field)) return config;
  return writeOption(config, 'segment_labels', field, value === '' ? undefined : value === 'true');
}

export function syncInheritedSegmentLabelOptions(root, cardLabels) {
  const inherited = resolveSegmentLabels(cardLabels);
  for (const select of root.querySelectorAll('[data-kind="stack-segment-label"]')) {
    const label = inheritedLabel(inherited[select.dataset.segmentLabel], true);
    if (select.options[0].textContent !== label) select.options[0].textContent = label;
  }
}

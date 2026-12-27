import {
  normalizeStackCapacity,
  normalizeStackSource,
} from '../../config/stack.js';
import {
  escapeAttribute,
  renderEntityAttributeInput,
  renderEntitySourceInput,
} from '../shared/editor-controls.js';
import {
  cloneDeep,
  deletePathValue,
  isObject,
  normalizeNumberValue,
  pruneEmptyObjectsInTarget,
  setPathValue,
} from '../shared/editor-config.js';
import { resolveAutomaticStackQuantity } from '../../view-model/stack-quantities.js';
import { getResolvedScale } from '../../config/resolve.js';
import { renderLegendMode, syncAutomaticCaption } from './stack-presentation.js';
import { renderSortFields, renderPosition } from './sorting.js';

// CONTRACT §10.2: exact presentation order and labels for Stack display.quantity.
export const STACK_DISPLAY_QUANTITY_OPTIONS = Object.freeze([
  ['', 'Automatic'],
  ['value', 'Value (signed total)'],
  ['value_capacity', 'Value / capacity'],
  ['abs_value', 'Absolute value'],
  ['magnitude', 'Magnitude'],
  ['utilization', 'Utilization'],
  ['capacity', 'Capacity'],
  ['capacity.positive', 'Positive capacity'],
  ['capacity.negative', 'Negative capacity'],
  ['available', 'Available'],
  ['available.positive', 'Positive available'],
  ['available.negative', 'Negative available'],
  ['utilization.positive', 'Positive utilization'],
  ['utilization.negative', 'Negative utilization'],
]);

export function syncQuantityCaption(select, stack, hass) {
  if (!select || !stack?.mode) return;
  const quantity = resolveAutomaticStackQuantity(stack, getResolvedScale(hass, stack.scale));
  const [, label] = STACK_DISPLAY_QUANTITY_OPTIONS.find(([value]) => value === quantity);
  syncAutomaticCaption(select, label.split(' (')[0]);
}

function hasOwn(object, key) {
  return isObject(object) && Object.prototype.hasOwnProperty.call(object, key);
}

export function detectStackSourceMode(rawSource, { allowDefault = false } = {}) {
  if (rawSource === undefined || rawSource === null || rawSource === ''
    || (isObject(rawSource) && Object.keys(rawSource).length === 0)) {
    return allowDefault ? 'default' : 'entity';
  }
  const normalized = normalizeStackSource(rawSource);
  if (normalized.kind === 'entity') return 'entity';
  if (normalized.kind === 'percent') return 'percent';
  if (normalized.kind === 'fixed') return 'fixed';
  return allowDefault ? 'default' : 'entity';
}

export function readStackSourceParts(rawSource) {
  const normalized = normalizeStackSource(rawSource);
  let entity = normalized.entity ?? '';
  let attribute = normalized.attribute ?? '';
  let fixed = normalized.fixed !== null ? String(normalized.fixed) : '';
  let percent = normalized.percent !== null ? String(normalized.percent) : '';

  if (isObject(rawSource)) {
    if (hasOwn(rawSource, 'entity')) {
      if (typeof rawSource.entity === 'string') entity = rawSource.entity;
      else if (isObject(rawSource.entity)) {
        entity = typeof rawSource.entity.id === 'string' ? rawSource.entity.id : '';
        attribute = typeof rawSource.entity.attribute === 'string' ? rawSource.entity.attribute : '';
      }
    }
    if (hasOwn(rawSource, 'fixed') && rawSource.fixed !== undefined && rawSource.fixed !== null) {
      fixed = String(rawSource.fixed);
    } else if (hasOwn(rawSource, 'value') && rawSource.value !== undefined && rawSource.value !== null) {
      fixed = String(rawSource.value);
    }
    if (hasOwn(rawSource, 'percent') && rawSource.percent !== undefined && rawSource.percent !== null) {
      percent = String(rawSource.percent);
    }
  } else if (typeof rawSource === 'string') {
    const trimmed = rawSource.trim();
    if (normalized.kind === 'entity' && !entity) entity = trimmed;
    if (normalized.kind === 'fixed' && !fixed) fixed = trimmed;
    if (normalized.kind === 'percent' && !percent) percent = trimmed.replace(/%$/, '');
  }
  return { kind: normalized.kind, entity, attribute, fixed, percent, normalized };
}

export function buildStackSourcePayload(mode, { entity = '', attribute = '', fixed = '', percent = '' } = {}) {
  if (mode === 'default') return undefined;
  if (mode === 'entity') {
    const cleanEntity = String(entity ?? '').trim();
    const cleanAttr = String(attribute ?? '').trim();
    if (!cleanEntity) return { entity: '' };
    return cleanAttr ? { entity: { id: cleanEntity, attribute: cleanAttr } } : { entity: cleanEntity };
  }
  if (mode === 'fixed') {
    const num = normalizeNumberValue(fixed);
    if (num === null) return { fixed: String(fixed ?? '').trim() };
    return { fixed: num };
  }
  if (mode === 'percent') {
    const raw = String(percent ?? '').trim().replace(/%$/, '');
    const num = normalizeNumberValue(raw);
    if (num === null) return { percent: raw };
    return { percent: num };
  }
  return undefined;
}

export function getStackSubtitle(stack) {
  const modeLabel = stack?.mode === 'actual'
    ? 'Actual'
    : stack?.mode === 'proportional'
      ? 'Proportional'
      : 'Mode required';
  const count = Array.isArray(stack?.components)
    ? stack.components.filter(item => isObject(item)).length
    : 0;
  return `${modeLabel} · ${count} ${count === 1 ? 'component' : 'components'}`;
}

export function getComponentBadge(component) {
  if (component?.available === true) {
    return component.side === 'negative' ? 'Available (−)' : 'Available (+)';
  }
  const mode = detectStackSourceMode(component?.value, { allowDefault: true });
  if (mode === 'entity') return 'Entity';
  if (mode === 'fixed') return 'Fixed';
  if (mode === 'percent') return 'Percent';
  return 'Unset';
}

export function getComponentSummary(component, index) {
  if (typeof component?.name === 'string' && component.name.trim()) return component.name.trim();
  if (component?.available === true) {
    return component.side === 'negative' ? 'Available (negative)' : 'Available';
  }
  const parts = readStackSourceParts(component?.value);
  if (parts.entity) return parts.attribute ? `${parts.entity} (${parts.attribute})` : parts.entity;
  if (parts.fixed !== '') return parts.fixed;
  if (parts.percent !== '') return `${parts.percent}%`;
  return `Component ${index + 1}`;
}

export function getOccupiedAvailableSides(components, excludeIndex = -1) {
  const occupied = new Set();
  (Array.isArray(components) ? components : []).forEach((item, index) => {
    if (index === excludeIndex || !isObject(item) || item.available !== true) return;
    occupied.add(item.side === 'negative' ? 'negative' : 'positive');
  });
  return occupied;
}

export function resolveAvailableConversionSide(stack, components, componentIndex, preferredSide = null) {
  const list = Array.isArray(components) ? components : [];
  const comp = list[componentIndex];
  const proportional = stack?.mode === 'proportional';
  const occupied = getOccupiedAvailableSides(list, componentIndex);
  const authoredSide = comp?.side === 'positive' || comp?.side === 'negative' ? comp.side : null;
  if (authoredSide) {
    if (occupied.has(authoredSide)) return null;
    if (proportional && authoredSide === 'negative') return null;
    return authoredSide;
  }
  if (preferredSide === 'positive' || preferredSide === 'negative') {
    if (occupied.has(preferredSide)) return null;
    if (proportional && preferredSide === 'negative') return null;
    return preferredSide;
  }
  if (!occupied.has('positive')) return 'positive';
  if (!proportional && !occupied.has('negative')) return 'negative';
  return null;
}

export function collectStackDiagnostics(allIssues, stackIndex) {
  const prefix = `stacks[${stackIndex}]`;
  const stack = [];
  const capacity = { positive: [], negative: [], root: [] };
  const components = new Map();
  for (const issue of allIssues ?? []) {
    const path = String(issue?.path ?? '');
    if (path !== prefix && !path.startsWith(`${prefix}.`) && !path.startsWith(`${prefix}[`)) continue;
    const rest = path.slice(prefix.length);
    // The corresponding controls have their own inline diagnostic slots.
    if (issue.code?.startsWith('sort.') || issue.code?.startsWith('position.')) continue;
    if (rest.startsWith('.capacity.positive')) {
      capacity.positive.push(issue);
    } else if (rest.startsWith('.capacity.negative')) {
      capacity.negative.push(issue);
    } else if (rest === '.capacity') {
      capacity.root.push(issue);
    } else {
      const compMatch = rest.match(/^\.components\[(\d+)\]/);
      if (compMatch) {
        const compIndex = Number(compMatch[1]);
        const bucket = components.get(compIndex) ?? [];
        bucket.push(issue);
        components.set(compIndex, bucket);
      } else {
        stack.push(issue);
      }
    }
  }
  return { stack, capacity, components };
}

export function collectInapplicableCardNotes(cardConfig, stack) {
  const notes = [];
  const proportional = stack?.mode === 'proportional';
  if (cardConfig?.baseline?.enabled === true || cardConfig?.baseline?.at != null) {
    notes.push('Card Baseline does not apply to Stacked bars.');
  }
  if (cardConfig?.bar?.needle?.enabled === true) {
    notes.push('Card Needle does not apply to Stacked bars.');
  }
  if (cardConfig?.target?.when_above?.paint || cardConfig?.target?.when_below?.paint) {
    notes.push('Card directional Target Paint does not apply to Stacked bars.');
  }
  if (proportional) {
    if (stack?.target !== undefined || cardConfig?.target !== undefined) {
      notes.push('Target markers do not apply in Proportional mode; authored Target settings are preserved for Actual mode.');
    }
    if (stack?.markers !== undefined || (Array.isArray(cardConfig?.markers) && cardConfig.markers.length > 0)) {
      notes.push('Reference markers do not apply in Proportional mode; authored markers are preserved for Actual mode.');
    }
  }
  return notes;
}

export function renderDiagnosticNotes(issues, extraClass = '') {
  if (!issues?.length) return '';
  return issues.map(issue => (
    `<div class="section-note stack-diagnostic ${extraClass}" data-severity="${escapeAttribute(issue.severity ?? 'warning')}">${escapeAttribute(issue.message)}</div>`
  )).join('');
}

export function renderCapacitySideEditor({
  stackKey,
  stackIndex,
  side,
  label,
  rawSide,
  hidden = false,
  modeOverride,
  hass,
  issues,
}) {
  const detectedMode = detectStackSourceMode(rawSide, { allowDefault: true });
  const mode = modeOverride ?? detectedMode;
  const parts = readStackSourceParts(rawSide);
  const idPrefix = `stack-${stackKey}-capacity-${side}`;
  let sourceControl = '';
  if (mode === 'fixed') {
    sourceControl = `
      <div class="field-row">
        <label for="${idPrefix}-fixed">Value</label>
        <input id="${idPrefix}-fixed" type="number" data-live-clear="true" min="0" step="any" data-kind="stack-capacity-fixed" data-index="${stackIndex}" data-capacity-side="${side}" value="${escapeAttribute(parts.fixed)}" placeholder="Scale-derived capacity">
      </div>`;
  } else if (mode === 'percent') {
    sourceControl = `
      <div class="field-row">
        <label for="${idPrefix}-percent">Percent of Scale</label>
        <input id="${idPrefix}-percent" type="number" data-live-clear="true" min="0" step="any" data-kind="stack-capacity-percent" data-index="${stackIndex}" data-capacity-side="${side}" value="${escapeAttribute(parts.percent)}" placeholder="Scale-derived capacity">
      </div>`;
  } else if (mode === 'entity') {
    sourceControl = `
      <div class="field-row">
        <label>Entity</label>
        ${renderEntitySourceInput('stack-capacity-entity', stackIndex, parts.entity, 'sensor.capacity', { 'capacity-side': side })}
      </div>
      ${parts.entity ? `<div class="field-row">
        <label>Attribute</label>
        ${renderEntityAttributeInput('stack-capacity-attribute', stackIndex, parts.attribute, parts.entity, hass, { 'capacity-side': side })}
      </div>` : ''}`;
  }
  return `
    <div class="stack-capacity-side" data-capacity-side="${side}"${side === 'negative' ? ' data-stack-inapplicable' : ''}${hidden ? ' hidden inert' : ''}>
      <div class="field-row">
        <label for="${idPrefix}-mode">${escapeAttribute(label)}</label>
        <select id="${idPrefix}-mode" data-kind="stack-capacity-source-mode" data-index="${stackIndex}" data-capacity-side="${side}">
          <option value="default"${mode === 'default' ? ' selected' : ''}>Scale default</option>
          <option value="fixed"${mode === 'fixed' ? ' selected' : ''}>Fixed value</option>
          <option value="percent"${mode === 'percent' ? ' selected' : ''}>Percent of Scale</option>
          <option value="entity"${mode === 'entity' ? ' selected' : ''}>Entity</option>
        </select>
      </div>
      ${sourceControl}
      <div class="stack-capacity-side-diagnostics" data-capacity-side="${side}">${renderDiagnosticNotes(issues)}</div>
    </div>`;
}

function renderStackComponentBody({
  stack,
  stackKey,
  stackIndex,
  component,
  componentIndex,
  componentKey,
  modeOverride,
  hass,
  issues,
  paintMarkup,
  actionsMarkup,
}) {
  const proportional = stack?.mode === 'proportional';
  const isAvailable = component?.available === true;
  const side = component?.side === 'negative' ? 'negative' : 'positive';
  const occupied = getOccupiedAvailableSides(stack?.components, componentIndex);
  const parts = readStackSourceParts(component?.value);
  const detectedMode = detectStackSourceMode(component?.value, { allowDefault: false });
  const sourceMode = modeOverride ?? detectedMode;
  const idPrefix = `stack-${stackKey}-comp-${componentKey}`;

  let sourceBody = '';
  if (isAvailable) {
    const posOccupied = occupied.has('positive');
    const negOccupied = occupied.has('negative');
    sourceBody = `
      <div class="field-row">
        <label for="${idPrefix}-side">Available side</label>
        <select id="${idPrefix}-side" data-kind="stack-component-side" data-index="${stackIndex}" data-component-key="${componentKey}">
          <option value="positive"${side === 'positive' ? ' selected' : ''}${posOccupied && side !== 'positive' ? ' disabled' : ''}>Positive${posOccupied && side !== 'positive' ? ' (in use)' : ''}</option>
          <option value="negative"${side === 'negative' ? ' selected' : ''}${negOccupied && side !== 'negative' ? ' disabled' : ''}>Negative${negOccupied && side !== 'negative' ? ' (in use)' : ''}</option>
        </select>
      </div>
      ${proportional && side === 'negative'
        ? '<div class="section-note stack-diagnostic" data-severity="warning">Negative-side Available is preserved and remains selectable as a display quantity, but does not render in Proportional geometry.</div>'
        : ''}`;
  } else {
    let valueControl = '';
    if (sourceMode === 'entity') {
      valueControl = `
        <div class="field-row">
          <label>Entity</label>
          ${renderEntitySourceInput('stack-component-entity', stackIndex, parts.entity, 'sensor.component', { 'component-key': componentKey })}
        </div>
        ${parts.entity ? `<div class="field-row">
          <label>Attribute</label>
          ${renderEntityAttributeInput('stack-component-attribute', stackIndex, parts.attribute, parts.entity, hass, { 'component-key': componentKey })}
        </div>` : ''}`;
    } else if (sourceMode === 'fixed') {
      valueControl = `
        <div class="field-row">
          <label for="${idPrefix}-fixed">Fixed value</label>
          <input id="${idPrefix}-fixed" type="number" data-live-clear="true" step="any" data-kind="stack-component-fixed" data-index="${stackIndex}" data-component-key="${componentKey}" value="${escapeAttribute(parts.fixed)}" placeholder="e.g. 25">
        </div>`;
    } else if (sourceMode === 'percent') {
      valueControl = `
        <div class="field-row">
          <label for="${idPrefix}-percent">Percent of capacity</label>
          <input id="${idPrefix}-percent" type="number" data-live-clear="true" step="any" data-kind="stack-component-percent" data-index="${stackIndex}" data-component-key="${componentKey}" value="${escapeAttribute(parts.percent)}" placeholder="e.g. 25">
        </div>`;
    }
    sourceBody = `
      <div class="field-row">
        <label for="${idPrefix}-source-mode">Source</label>
        <select id="${idPrefix}-source-mode" data-kind="stack-component-source-mode" data-index="${stackIndex}" data-component-key="${componentKey}">
          <option value="entity"${sourceMode === 'entity' ? ' selected' : ''}>Entity</option>
          <option value="fixed"${sourceMode === 'fixed' ? ' selected' : ''}>Fixed value</option>
          <option value="percent"${sourceMode === 'percent' ? ' selected' : ''}>Percent of capacity</option>
        </select>
      </div>
      ${valueControl}`;
  }

  const availableDisabled = !isAvailable && resolveAvailableConversionSide(stack, stack?.components, componentIndex) === null;
  return `
    <div class="field-row">
      <label for="${idPrefix}-name">Name</label>
      <input id="${idPrefix}-name" type="text" data-kind="stack-component-name" data-index="${stackIndex}" data-component-key="${componentKey}" value="${escapeAttribute(component?.name ?? '')}" placeholder="Optional component name">
    </div>
    <div class="field-row">
      <div class="toggle">
        <input id="${idPrefix}-available" type="checkbox" data-kind="stack-component-available" data-index="${stackIndex}" data-component-key="${componentKey}"${isAvailable ? ' checked' : ''}${availableDisabled ? ' disabled' : ''}>
        <label for="${idPrefix}-available">Available (remaining capacity)</label>
      </div>
    </div>
    ${sourceBody}
    ${isAvailable ? '<div class="section-note">Available stays at the outer end of its side.</div>'
      : renderPosition(component?.position, idPrefix, 'Component')}
    <div class="stack-component-diagnostics">${renderDiagnosticNotes(issues)}</div>
    <div class="stack-component-paint">${paintMarkup}</div>
    ${actionsMarkup}`;
}

export function renderStackComponentRow({
  stack,
  stackKey,
  stackIndex,
  component,
  componentIndex,
  visibleIndex = componentIndex,
  componentKey,
  totalComponents,
  expanded,
  modeOverride,
  hass,
  issues,
  paintMarkup,
  actionsMarkup,
}) {
  const isAvailable = component?.available === true;
  const title = getComponentSummary(component, componentIndex);
  const badge = getComponentBadge(component);
  const bodyHtml = renderStackComponentBody({
    stack,
    stackKey,
    stackIndex,
    component,
    componentIndex,
    componentKey,
    modeOverride,
    hass,
    issues,
    paintMarkup,
    actionsMarkup,
  });
  return `
    <div class="stack-component-shell" data-item-key="${componentKey}" data-component-key="${componentKey}" data-component-index="${componentIndex}" data-stack-key="${stackKey}">
      <div class="stack-component-header">
        <button type="button" class="bar-disclosure-btn" data-action="toggle-stack-component" data-component-key="${componentKey}" data-stack-key="${stackKey}" aria-expanded="${expanded ? 'true' : 'false'}">
          <span class="bar-disclosure-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
          <span class="component-kind-badge${isAvailable ? ' is-available' : ''}">${escapeAttribute(badge)}</span>
          <span class="stack-component-title" data-bar-label>${escapeAttribute(title)}</span>
        </button>
        <div class="entity-actions">
          <button type="button" class="drag-handle" data-action="drag-component" data-component-key="${componentKey}" data-stack-key="${stackKey}" aria-label="Reorder ${escapeAttribute(title)}" title="Drag to reorder">⋮⋮</button>
          <button type="button" data-action="move-stack-component-up" data-component-key="${componentKey}" data-stack-key="${stackKey}"${visibleIndex === 0 ? ' disabled' : ''} aria-label="Move ${escapeAttribute(title)} up">↑</button>
          <button type="button" data-action="move-stack-component-down" data-component-key="${componentKey}" data-stack-key="${stackKey}"${visibleIndex === totalComponents - 1 ? ' disabled' : ''} aria-label="Move ${escapeAttribute(title)} down">↓</button>
          <button type="button" data-action="duplicate-stack-component" data-component-key="${componentKey}" data-stack-key="${stackKey}" aria-label="Duplicate ${escapeAttribute(title)}">Duplicate</button>
          <button type="button" data-action="remove-stack-component" data-component-key="${componentKey}" data-stack-key="${stackKey}" aria-label="Remove ${escapeAttribute(title)}" title="Remove">🗑</button>
        </div>
      </div>
      <div class="stack-component-body" style="display:${expanded ? 'grid' : 'none'};">
        ${bodyHtml}
      </div>
    </div>`;
}

export function renderStackBody({
  stack,
  stackIndex,
  stackKey,
  hass,
  diagnostics,
  inapplicableNotes,
  iconMode,
  capacityModes,
  componentsMarkup,
  canAddAvailable,
  stackPaintMarkup,
  overrideGroupsMarkup,
}) {
  const mode = stack?.mode === 'actual' || stack?.mode === 'proportional' ? stack.mode : '';
  const proportional = mode === 'proportional';
  const rawQuantity = isObject(stack?.display) && typeof stack.display.quantity === 'string'
    ? stack.display.quantity.trim()
    : '';
  const hasKnownQuantity = STACK_DISPLAY_QUANTITY_OPTIONS.some(([val]) => val === rawQuantity);
  const iconPicker = customElements.get?.('ha-icon-picker')
    ? `<ha-icon-picker data-kind="stack-icon-picker" data-index="${stackIndex}" label="Select an icon" placeholder="Search icons"${iconMode !== 'custom' ? ' disabled' : ''}></ha-icon-picker>`
    : `<input type="text" data-kind="stack-icon-value" data-index="${stackIndex}" value="${escapeAttribute(typeof stack?.icon === 'string' ? stack.icon : '')}" placeholder="mdi:layers"${iconMode !== 'custom' ? ' disabled' : ''} autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false">`;
  const hasNegativeCapacityAuthored = isObject(stack?.capacity) && hasOwn(stack.capacity, 'negative') && stack.capacity.negative != null;

  return `
    <div class="stack-editor-body">
      <div class="stack-root-diagnostics">${renderDiagnosticNotes(diagnostics.stack)}</div>
      ${inapplicableNotes.map(note => `<div class="section-note stack-applicability-note">${escapeAttribute(note)}</div>`).join('')}

      <div class="entity-fields stack-core-fields">
        <div class="field-row">
          <label for="stack-${stackKey}-name">Name</label>
          <input id="stack-${stackKey}-name" type="text" data-kind="stack-name" data-index="${stackIndex}" value="${escapeAttribute(stack?.name ?? '')}" placeholder="Stack">
        </div>
        <div class="field-row">
          <label for="stack-${stackKey}-mode">Mode</label>
          <select id="stack-${stackKey}-mode" data-kind="stack-mode" data-index="${stackIndex}">
            ${!mode ? '<option value="" selected disabled>Select mode</option>' : ''}
            <option value="actual"${mode === 'actual' ? ' selected' : ''}>Actual (scale units)</option>
            <option value="proportional"${mode === 'proportional' ? ' selected' : ''}>Proportional (0–100% share)</option>
          </select>
        </div>
        <div class="field-row">
          <label for="stack-${stackKey}-display-quantity">Displayed quantity</label>
          <select id="stack-${stackKey}-display-quantity" data-kind="stack-display-quantity" data-index="${stackIndex}">
            ${STACK_DISPLAY_QUANTITY_OPTIONS.map(([val, label]) => (
              `<option value="${escapeAttribute(val)}"${rawQuantity === val ? ' selected' : ''}>${escapeAttribute(label)}</option>`
            )).join('')}
            ${!hasKnownQuantity && rawQuantity ? `<option value="${escapeAttribute(rawQuantity)}" selected>${escapeAttribute(rawQuantity)} (invalid)</option>` : ''}
          </select>
        </div>
        ${renderLegendMode(stack?.legend, `stack-${stackKey}`)}
        ${renderPosition(stack?.position, `stack-${stackKey}`, 'Stack')}
        <div class="entity-icon-field">
          <label>Icon</label>
          <div class="entity-icon-modes" role="radiogroup" aria-label="Stack ${stackIndex + 1} icon mode">
            ${[['off', 'None'], ['custom', 'Custom']].map(([m, label]) => `
              <label class="entity-icon-mode-option"><input type="radio" data-kind="stack-icon-mode" data-index="${stackIndex}" name="stack-icon-mode-${stackKey}" value="${m}"${iconMode === m ? ' checked' : ''}>${label}</label>
            `).join('')}
          </div>
          ${iconPicker}
        </div>
      </div>

      <div class="stack-subsection">
        <div class="stack-subsection-head">
          <h4>Capacity</h4>
        </div>
        <div class="stack-capacity-root-diagnostics">${renderDiagnosticNotes(diagnostics.capacity.root)}</div>
        <div class="stack-capacity-grid">
          ${renderCapacitySideEditor({
            stackKey,
            stackIndex,
            side: 'positive',
            label: proportional ? 'Capacity' : 'Positive capacity',
            rawSide: isObject(stack?.capacity) ? stack.capacity.positive : undefined,
            modeOverride: capacityModes?.positive,
            hass,
            issues: diagnostics.capacity.positive,
          })}
          ${renderCapacitySideEditor({
            stackKey,
            stackIndex,
            side: 'negative',
            label: 'Negative capacity',
            hidden: proportional,
            rawSide: isObject(stack?.capacity) ? stack.capacity.negative : undefined,
            modeOverride: capacityModes?.negative,
            hass,
            issues: diagnostics.capacity.negative,
          })}
          ${proportional && hasNegativeCapacityAuthored
            ? '<div class="section-note stack-applicability-note">Negative capacity is preserved for Actual mode and does not apply in Proportional mode.</div>'
            : ''}
        </div>
      </div>

      <div class="stack-subsection">
        <div class="stack-subsection-head">
          <h4>Components</h4>
          <div class="stack-component-toolbar">
            <button type="button" data-action="add-stack-component" data-stack-key="${stackKey}">Add component</button>
            <button type="button" data-action="add-stack-available-component" data-stack-key="${stackKey}"${canAddAvailable ? '' : ' disabled'}>Add Available</button>
          </div>
        </div>
        ${renderSortFields('components', stack?.sort, `stack-${stackKey}`)}
        <div class="section-note">Sort each side independently from zero outward. Positions follow the current side. Available stays outermost.</div>
        <div class="list stack-component-list" data-stack-components-list="${stackKey}">
          ${componentsMarkup || '<div class="section-note stack-component-empty">No components yet. Add a component to populate this stack.</div>'}
        </div>
      </div>

      <div class="stack-subsection">
        <div class="stack-subsection-head">
          <h4>Stack Paint</h4>
        </div>
        ${stackPaintMarkup}
      </div>

      <div class="override-panel stack-overrides-panel" style="display:grid;">
        ${overrideGroupsMarkup}
      </div>
    </div>`;
}

export function mutateStackField(stack, { kind, value, side }) {
  let next = cloneDeep(stack);
  if (kind === 'stack-name') {
    const trimmed = String(value ?? '');
    if (trimmed.trim()) next.name = trimmed;
    else delete next.name;
    return next;
  }
  if (kind === 'stack-mode') {
    if (value === 'actual' || value === 'proportional') {
      next.mode = value;
      return next;
    }
    return null;
  }
  if (kind === 'stack-display-quantity') {
    const val = String(value ?? '').trim();
    if (!val) {
      next = deletePathValue(next, ['display', 'quantity']);
      return pruneEmptyObjectsInTarget(next, ['display']);
    }
    return setPathValue(next, ['display', 'quantity'], val);
  }
  if (kind === 'stack-icon-value' || kind === 'stack-icon-picker') {
    const trimmed = String(value ?? '').trim();
    if (trimmed) next.icon = trimmed;
    else delete next.icon;
    return next;
  }
  if (kind === 'stack-capacity-source-mode') {
    if (value === 'default') {
      next = deletePathValue(next, ['capacity', side]);
      return pruneEmptyObjectsInTarget(next, ['capacity']);
    }
    return null;
  }
  if (kind === 'stack-capacity-fixed' || kind === 'stack-capacity-percent'
    || kind === 'stack-capacity-entity' || kind === 'stack-capacity-attribute') {
    const current = isObject(next.capacity) ? next.capacity[side] : undefined;
    const parts = readStackSourceParts(current);
    const mode = kind === 'stack-capacity-fixed' ? 'fixed'
      : kind === 'stack-capacity-percent' ? 'percent' : 'entity';
    const nextParts = {
      ...parts,
      ...(kind === 'stack-capacity-fixed' ? { fixed: value } : {}),
      ...(kind === 'stack-capacity-percent' ? { percent: value } : {}),
      ...(kind === 'stack-capacity-entity' ? { entity: value, attribute: '' } : {}),
      ...(kind === 'stack-capacity-attribute' ? { attribute: value } : {}),
    };
    if (mode === 'fixed' && String(nextParts.fixed ?? '').trim() === '') {
      next = deletePathValue(next, ['capacity', side]);
      return pruneEmptyObjectsInTarget(next, ['capacity']);
    }
    if (mode === 'percent' && String(nextParts.percent ?? '').trim() === '') {
      next = deletePathValue(next, ['capacity', side]);
      return pruneEmptyObjectsInTarget(next, ['capacity']);
    }
    if (mode === 'entity' && String(nextParts.entity ?? '').trim() === '') {
      next = deletePathValue(next, ['capacity', side]);
      return pruneEmptyObjectsInTarget(next, ['capacity']);
    }
    const payload = buildStackSourcePayload(mode, nextParts);
    return setPathValue(next, ['capacity', side], payload);
  }
  return null;
}

export function mutateStackComponentField(stack, componentIndex, { kind, value, availableSide }) {
  const list = Array.isArray(stack?.components) ? cloneDeep(stack.components) : [];
  if (!isObject(list[componentIndex])) return null;
  const comp = list[componentIndex];

  if (kind === 'stack-component-name') {
    const text = String(value ?? '');
    if (text.trim()) comp.name = text;
    else delete comp.name;
    return setPathValue(cloneDeep(stack), ['components'], list);
  }
  if (kind === 'stack-component-available') {
    const enable = !!value;
    if (enable) {
      const targetSide = resolveAvailableConversionSide(stack, list, componentIndex, availableSide);
      if (!targetSide) return null;
      comp.available = true;
      comp.side = targetSide;
      delete comp.value;
    } else {
      delete comp.available;
      delete comp.side;
      if (comp.value === undefined) comp.value = { entity: '' };
    }
    return setPathValue(cloneDeep(stack), ['components'], list);
  }
  if (kind === 'stack-component-side') {
    if (value === 'positive' || value === 'negative') {
      const occupied = getOccupiedAvailableSides(list, componentIndex);
      if (comp.available === true && occupied.has(value)) return null;
      comp.side = value;
      return setPathValue(cloneDeep(stack), ['components'], list);
    }
    return null;
  }
  if (kind === 'stack-component-fixed' || kind === 'stack-component-percent'
    || kind === 'stack-component-entity' || kind === 'stack-component-attribute') {
    const parts = readStackSourceParts(comp.value);
    const mode = kind === 'stack-component-fixed' ? 'fixed'
      : kind === 'stack-component-percent' ? 'percent' : 'entity';
    const nextParts = {
      ...parts,
      ...(kind === 'stack-component-fixed' ? { fixed: value } : {}),
      ...(kind === 'stack-component-percent' ? { percent: value } : {}),
      ...(kind === 'stack-component-entity' ? { entity: value, attribute: '' } : {}),
      ...(kind === 'stack-component-attribute' ? { attribute: value } : {}),
    };
    comp.value = buildStackSourcePayload(mode, nextParts);
    return setPathValue(cloneDeep(stack), ['components'], list);
  }
  return null;
}

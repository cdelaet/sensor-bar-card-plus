import { normalizeMarkerDirection } from '../../config/normalize.js';
import { placeKeyedRows } from '../shared/keyed-rows.js';
import { isObject, setPathValue, deletePathValue } from '../shared/editor-config.js';
import { formatScaleValueInput, escapeAttribute, isUnchangedColorControl, normalizeEditorColorValue, renderColorInput, syncColorInput } from '../shared/editor-controls.js';
import { renderResolvableSourceControls, syncResolvableSourceControls } from '../shared/resolvable-source-controls.js';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from '../shared/resolvable-source.js';
import { normalizeMarkerLabelField } from '../shared/editor-marker-controls.js';

function patchReferenceMarkerAt(marker, part, rawValue) {
  const rawAt = marker.at;
  const sourceParts = readResolvableSourceParts(rawAt);
  // Marker edits historically canonicalize the `value` alias to `fixed`.
  delete sourceParts.unknown.value;
  const update = updateResolvableSourceParts(sourceParts, part, rawValue);
  if (!update.valid) return marker;
  const nextParts = update.parts;
  const hasEntity = !!nextParts.entity;
  const hasFallback = nextParts.fixed !== undefined || Number.isFinite(nextParts.percent);

  // Preserve established scalar forms when a marker has only one source.
  if (!hasEntity && !hasFallback && !Object.keys(nextParts.unknown).length) return { ...marker, at: null };
  if (!hasEntity && nextParts.fixed === undefined && Number.isFinite(nextParts.percent)
    && !Object.keys(nextParts.unknown).length) {
    return { ...marker, at: `${nextParts.percent}%` };
  }
  if (!isObject(rawAt) && part === 'entity' && hasEntity && !hasFallback && !Object.keys(nextParts.unknown).length) {
    return { ...marker, at: nextParts.entity };
  }
  if (!isObject(rawAt) && !hasEntity && !Object.keys(nextParts.unknown).length) {
    if (nextParts.fixed !== undefined) return { ...marker, at: nextParts.fixed };
  }
  const at = writeResolvableSourceParts(nextParts);
  return { ...marker, at: Object.keys(at).length ? at : null };
}

function getMarkerLabelSource(label = {}) {
  const entitySource = isObject(label.entity) ? label.entity : null;
  return {
    entity: entitySource ? entitySource.id ?? '' : label.entity ?? '',
    attribute: entitySource?.attribute ?? '',
  };
}

function markerRowId(scope, id) {
  const index = scope.type === 'card' ? 'card' : scope.type === 'stack' ? scope.key ?? scope.index : scope.index;
  return `${scope.type}-${index}-generic-${id}`;
}

// Array semantics and local UI identity; hosts retain persistence/render policy.
export class ReferenceMarkersSection {
  constructor(context, ui, { pruneEmptyLabel = false } = {}) {
    this.pruneEmptyLabel = pruneEmptyLabel;
    this.context = context;
    this.ui = ui;
    this._genericMarkerUiIds = new Map();
    this._expandedGenericMarkerUiIds = new Set();
    this._nextGenericMarkerUiId = 0;
  }
  reset() { this._genericMarkerUiIds.clear(); this._expandedGenericMarkerUiIds.clear(); }

  _hasMarkersOverride(scope) {
    return (scope?.type === 'entity' || scope?.type === 'stack')
      && this.context.read(scope, ['markers']) !== undefined;
  }

  // Copy the list only for an edit. Tile retains untouched rows by reference.
  _getGenericMarkers(scope) {
    const local = this.context.read(scope, ['markers']);
    const markers = local === undefined && (scope.type === 'entity' || scope.type === 'stack')
      ? this.context.read({ type: 'card' }, ['markers']) : local;
    return Array.isArray(markers) ? markers : [];
  }

  _getGenericMarkersSummary(scope) {
    if ((scope?.type === 'entity' || scope?.type === 'stack') && !this._hasMarkersOverride(scope)) return 'Inherited';
    const count = this._getGenericMarkers(scope).length;
    return count === 0 ? 'No reference markers' : `${count} reference marker${count === 1 ? '' : 's'}`;
  }

  _getGenericMarkerScopeKey(scope) {
    return this.context.scopeKey?.(scope)
      ?? (scope?.type === 'entity' ? `entity:${scope.index}` : 'card');
  }

  _getGenericMarkerUiIds(scope, count = this._getGenericMarkers(scope).length) {
    const key = this._getGenericMarkerScopeKey(scope);
    const ids = this._genericMarkerUiIds.get(key) ?? [];
    while (ids.length < count) {
      ids.push(`marker-${++this._nextGenericMarkerUiId}`);
    }
    ids.length = count;
    this._genericMarkerUiIds.set(key, ids);
    return ids;
  }

  _resetGenericMarkerUiScope(scope) {
    const key = this._getGenericMarkerScopeKey(scope);
    const ids = this._genericMarkerUiIds.get(key) ?? [];
    ids.forEach((id) => this._expandedGenericMarkerUiIds.delete(id));
    this._genericMarkerUiIds.delete(key);
  }

  _getGenericMarkerSummary(marker, source) {
    const lane = marker?.lane === 'above' ? 'Above' : 'Below';
    const shape = marker?.shape ?? 'circle';
    const position = source.entity || formatScaleValueInput(source) || 'Fixed value';
    return `${lane} · ${shape.charAt(0).toUpperCase()}${shape.slice(1)} · ${position}`;
  }

  _sourceControls(scope, markerIndex, rowId, source, label = false) {
    const index = scope.type === 'card' ? 'card' : scope.index;
    const prefix = label ? 'label-' : '';
    const binding = part => ({
      id: `${rowId}-${prefix}${part}`, kind: `generic-marker-${prefix}${part}`, index,
      extraDataset: { 'scope-type': scope.type, 'marker-index': markerIndex },
    });
    return {
      source,
      value: label ? undefined : binding('fixed'),
      entity: { ...binding('entity'), label: label ? 'Label content entity' : 'Reference marker entity' },
      attribute: { ...binding('attribute'), label: label ? 'Label content attribute' : 'Reference marker attribute' },
      labels: label ? { entity: 'Label content entity', attribute: 'Label content attribute' } : {},
      placeholders: { entity: label ? 'sensor.information' : 'sensor.reference' }, hass: this.context.hass,
    };
  }

  _renderMarkerRow(scope, marker, markerIndex, markerUiId, count) {
    const scopeType = scope.type;
    const scopeIndex = scopeType === 'card' ? 'card' : scope.index;
    const rowId = markerRowId(scope, markerUiId);
    const expanded = this._expandedGenericMarkerUiIds.has(markerUiId);
    const source = readResolvableSourceParts(marker?.at);
    const summary = escapeAttribute(this._getGenericMarkerSummary(marker, source));
    const sourceControls = label => renderResolvableSourceControls(this._sourceControls(scope, markerIndex, rowId,
      label ? getMarkerLabelSource(marker?.label) : source, label));
    return `
        <div class="generic-marker-item" data-marker-ui-id="${markerUiId}" data-expanded="${expanded ? 'true' : 'false'}">
          <div class="generic-marker-header">
            <button type="button" class="generic-marker-toggle" data-action="toggle-generic-marker" data-marker-ui-id="${markerUiId}" aria-expanded="${expanded ? 'true' : 'false'}">
              <span class="generic-marker-title">Reference marker ${markerIndex + 1}</span>
              <span id="generic-${markerUiId}-summary" class="generic-marker-summary" title="${summary}">${summary}</span>
            </button>
            <div class="generic-marker-actions">
              <button type="button" data-action="move-generic-marker-up" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${markerIndex === 0 ? ' disabled' : ''} aria-label="Move marker up">↑</button>
              <button type="button" data-action="move-generic-marker-down" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${markerIndex === count - 1 ? ' disabled' : ''} aria-label="Move marker down">↓</button>
              <button type="button" data-action="remove-generic-marker" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}" aria-label="Remove marker">Remove</button>
            </div>
          </div>
          <div class="generic-marker-body" style="display:${expanded ? 'grid' : 'none'};">
            ${sourceControls(false)}
          <div class="inline-row generic-marker-pair">
            <div class="field-row">
              <label for="${rowId}-lane">Lane</label>
              <select id="${rowId}-lane" data-kind="generic-marker-lane" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}">
                <option value="above"${marker?.lane === 'above' ? ' selected' : ''}>Above</option>
                <option value="below"${(marker?.lane ?? 'below') === 'below' ? ' selected' : ''}>Below</option>
              </select>
            </div>
            <div class="field-row">
              <label for="${rowId}-direction">Direction</label>
              <select id="${rowId}-direction" data-kind="generic-marker-direction" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}" value="${normalizeMarkerDirection(marker?.direction)}">
                <option value="inward"${(marker?.direction ?? 'inward') === 'inward' ? ' selected' : ''}>Inward</option>
                <option value="outward"${marker?.direction === 'outward' ? ' selected' : ''}>Outward</option>
              </select>
            </div>
          </div>
          <div class="field-row">
            <label for="${rowId}-shape">Shape</label>
            <select id="${rowId}-shape" data-kind="generic-marker-shape" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}">
              ${['circle', 'diamond', 'triangle', 'chevron', 'arrow', 'pin'].map((shape) => `<option value="${shape}"${(marker?.shape ?? 'circle') === shape ? ' selected' : ''}>${shape}</option>`).join('')}
            </select>
          </div>
          <div class="field-row">
            <label for="${rowId}-color">Color</label>
            ${renderColorInput({ label: 'Reference marker color',
              id: `${rowId}-color`,
              kind: 'generic-marker-color',
              index: scopeIndex,
              value: marker?.color ?? '#888888', authored: marker?.color ?? '',
              fallbackHex: '#888888',
              placeholder: '#888888',
              extraDataset: { 'scope-type': scopeType, 'marker-index': markerIndex },
            })}
          </div>
          <div class="field-row"><div class="toggle">
            <input id="${rowId}-show-marker" type="checkbox" data-kind="generic-marker-show-marker" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${marker?.show_marker === false ? '' : ' checked'}>
            <label for="${rowId}-show-marker">Show marker shape</label>
          </div></div>
          <div class="field-row"><div class="toggle">
            <input id="${rowId}-label-show" type="checkbox" data-kind="generic-marker-label-show" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${marker?.label?.show === true ? ' checked' : ''}>
            <label for="${rowId}-label-show">Show label</label>
          </div></div>
          <div class="field-row"><label for="${rowId}-label-text">Label text</label>
            <input id="${rowId}-label-text" type="text" data-kind="generic-marker-label-text" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}" value="${escapeAttribute(marker?.label?.text ?? '')}" placeholder="optional semantic text">
          </div>
          ${sourceControls(true)}
          <div class="inline-row generic-marker-options">
            <div class="field-row"><div class="toggle">
              <input id="${rowId}-label-show-value" type="checkbox" data-kind="generic-marker-label-show-value" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${marker?.label?.show_value === false ? '' : ' checked'}>
              <label for="${rowId}-label-show-value">Show value</label>
            </div></div>
            <div class="field-row"><div class="toggle">
              <input id="${rowId}-label-show-unit" type="checkbox" data-kind="generic-marker-label-show-unit" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}"${marker?.label?.show_unit === false ? '' : ' checked'}>
              <label for="${rowId}-label-show-unit">Show raw unit</label>
            </div></div>
            <div class="field-row generic-marker-precision"><label for="${rowId}-label-precision">Label precision</label>
              <input id="${rowId}-label-precision" type="number" min="0" step="1" data-live-clear="true" data-kind="generic-marker-label-precision" data-scope-type="${scopeType}" data-index="${scopeIndex}" data-marker-index="${markerIndex}" value="${escapeAttribute(marker?.label?.precision ?? marker?.label?.decimal ?? '')}" placeholder="inherit">
            </div>
          </div>
          </div>
        </div>`;
  }

  render(scope = { type: 'card' }) {
    const scopeType = scope.type;
    const scopeIndex = scopeType === 'card' ? 'card' : scope.index;
    const isBar = scopeType === 'entity' || scopeType === 'stack';
    const override = this._hasMarkersOverride(scope);
    const inheritId = scopeType === 'stack' ? `stack-${scope.key}-markers-inherit` : `entity-${scopeIndex}-markers-inherit`;
    const inheritControl = isBar ? `
      <div class="field-row">
        <div class="toggle">
          <input id="${inheritId}" type="checkbox" data-kind="entity-markers-inherit" data-index="${scopeIndex}"${override ? '' : ' checked'}>
          <label for="${inheritId}">Inherit card markers</label>
        </div>
      </div>` : '';
    if (isBar && !override) return `${inheritControl}
      <div class="section-note">Enable the override to replace the card marker list. An empty override clears all card markers.</div>`;
    const markers = this._getGenericMarkers(scope);
    const ids = this._getGenericMarkerUiIds(scope, markers.length);
    const rows = markers.map((marker, index) => this._renderMarkerRow(scope, marker, index, ids[index], markers.length)).join('');
    return `${inheritControl}
        <div class="section-note">Up to four markers render in each lane, including Peak, Floor, and Target. Excess generic markers remain editable and show a warning. Unresolved markers still reserve a slot and lane.</div>
        <div class="list generic-marker-list">${rows}</div>
        <button type="button" data-action="add-generic-marker" data-scope-type="${scopeType}" data-index="${scopeIndex}">Add reference marker</button>`;
  }

  _getGenericMarkerScope(target) {
    const scopeType = target?.dataset?.scopeType;
    if (scopeType === 'entity' || scopeType === 'stack') {
      return this.context.resolveControlScope?.(target) ?? { type: scopeType, index: Number(target.dataset.index) };
    }
    return { type: 'card' };
  }

  _setGenericMarkerList(scope, markers, { rerender = false } = {}) {
    const changed = this.context.mutate(scope, target => setPathValue(target, ['markers'], markers));
    if (changed && rerender) this.ui.render(scope);
    return changed;
  }

  _toggleGenericMarkerExpanded(markerUiId) {
    if (this._expandedGenericMarkerUiIds.has(markerUiId)) {
      this._expandedGenericMarkerUiIds.delete(markerUiId);
    } else {
      this._expandedGenericMarkerUiIds.add(markerUiId);
    }
    const row = this.ui.root()?.querySelector(`.generic-marker-item[data-marker-ui-id="${markerUiId}"]`);
    if (row?.querySelector) {
      const expanded = this._expandedGenericMarkerUiIds.has(markerUiId);
      row.setAttribute('data-expanded', String(expanded));
      row.querySelector('.generic-marker-toggle').setAttribute('aria-expanded', String(expanded));
      row.querySelector('.generic-marker-body').style.display = expanded ? 'grid' : 'none';
    } else this.ui.render();
  }

  _setGenericMarkerField(scope, markerIndex, kind, value) {
    const markers = this._getGenericMarkers(scope);
    if (!markers[markerIndex]) return false;
    const field = kind.slice('generic-marker-'.length);
    let marker = isObject(markers[markerIndex]) ? { ...markers[markerIndex] } : {};
    if (['fixed', 'fallback', 'entity', 'attribute', 'percent'].includes(field)) {
      const part = field === 'fixed' ? 'value' : field === 'fallback' ? 'fixed' : field;
      marker = patchReferenceMarkerAt(marker, part, value);
    } else if (field.startsWith('label-')) {
      const key = field.slice(6).replace('show-value', 'show_value').replace('show-unit', 'show_unit');
      if (!['show', 'text', 'entity', 'attribute', 'show_value', 'show_unit', 'precision'].includes(key)) return false;
      const label = isObject(marker.label) ? { ...marker.label } : {};
      const normalized = normalizeMarkerLabelField(key, value);
      if (key === 'entity' || key === 'attribute') {
        const source = getMarkerLabelSource(label);
        source[key] = normalized;
        if (!source.entity) delete label.entity;
        else label.entity = source.attribute ? { id: source.entity, attribute: source.attribute } : source.entity;
        delete label.attribute;
      } else {
        if (normalized === null || key === 'text' && !normalized) delete label[key];
        else label[key] = normalized;
        if (key === 'precision') delete label.decimal;
      }
      if (this.pruneEmptyLabel && !Object.keys(label).length) delete marker.label;
      else marker.label = label;
    } else if (field === 'show-marker') {
      if (value === false) marker.show_marker = false;
      else delete marker.show_marker;
    } else if (field === 'color') {
      const color = normalizeEditorColorValue(value);
      if (color === undefined) delete marker.color;
      else marker.color = color;
    } else if (field === 'direction') marker.direction = normalizeMarkerDirection(value);
    else if (field === 'lane' || field === 'shape') marker[field] = value;
    else return false;
    const next = markers.slice();
    next[markerIndex] = marker;
    return this._setGenericMarkerList(scope, next);
  }

  handleField({ target, kind, value }) {
    if (kind === 'entity-markers-inherit') {
      const scope = this.context.resolveControlScope?.(target) ?? { type: 'entity', index: Number(target.dataset.index) };
      this._resetGenericMarkerUiScope(scope);
      if (value) this.context.mutate(scope, config => deletePathValue(config, ['markers']), { rerender: true });
      else this._setGenericMarkerList(scope, this._getGenericMarkers(scope), { rerender: true });
      return true;
    }
    if (!kind?.startsWith('generic-marker-')) return false;
    const scope = this._getGenericMarkerScope(target);
    const index = Number(target.dataset.markerIndex);
    // Blur/change can arrive from a row whose index was just reassigned.
    const markerId = target.closest?.('.generic-marker-item')?.dataset?.markerUiId;
    if (markerId && markerId !== this._getGenericMarkerUiIds(scope)[index]) return true;
    if (kind === 'generic-marker-color') {
      const color = this._getGenericMarkers(scope)[index]?.color ?? '#888888';
      if (target?.type === 'color' && isUnchangedColorControl(target, value, color, '#888888')) return true;
    }
    this._setGenericMarkerField(scope, index, kind, value);
    return true;
  }

  handleClick(target) {
    const action = target?.dataset?.action;
    if (target?.disabled) return false;
    if (action === 'toggle-generic-marker') { this._toggleGenericMarkerExpanded(target.dataset.markerUiId); return true; }
    if (action === 'add-generic-marker') {
      const scope = this._getGenericMarkerScope(target);
      const markers = this._getGenericMarkers(scope).slice();
      const markerUiIds = this._getGenericMarkerUiIds(scope, markers.length);
      markers.push({ at: { fixed: 50 } });
      const markerUiId = `marker-${++this._nextGenericMarkerUiId}`;
      markerUiIds.push(markerUiId);
      this._expandedGenericMarkerUiIds.add(markerUiId);
      this._setGenericMarkerList(scope, markers, { rerender: true });
      return true;
    }

    if (action === 'remove-generic-marker' || action === 'move-generic-marker-up' || action === 'move-generic-marker-down') {
      const scope = this._getGenericMarkerScope(target);
      const markerIndex = Number(target.dataset.markerIndex);
      const markers = this._getGenericMarkers(scope).slice();
      const markerUiIds = this._getGenericMarkerUiIds(scope, markers.length);
      if (!Number.isInteger(markerIndex) || markerIndex < 0 || markerIndex >= markers.length) return true;
      if (action === 'remove-generic-marker') {
        markers.splice(markerIndex, 1);
        this._expandedGenericMarkerUiIds.delete(markerUiIds[markerIndex]);
        markerUiIds.splice(markerIndex, 1);
      } else {
        const nextIndex = markerIndex + (action === 'move-generic-marker-up' ? -1 : 1);
        if (nextIndex < 0 || nextIndex >= markers.length) return true;
        [markers[markerIndex], markers[nextIndex]] = [markers[nextIndex], markers[markerIndex]];
        [markerUiIds[markerIndex], markerUiIds[nextIndex]] = [markerUiIds[nextIndex], markerUiIds[markerIndex]];
      }
      this._setGenericMarkerList(scope, markers, { rerender: true });
      return true;
    }
    return false;
  }

  // Structural edits move whole rows. Only a new UI ID needs markup.
  // Source controls own Attribute presence and late native picker upgrades.
  syncStructure(scope = { type: 'card' }) {
    const root = this.ui.root();
    const wrapper = root?.querySelector(scope.type === 'stack'
      ? `.stack-shell[data-item-key="${scope.key}"] .override-group[data-group="markers"]`
      : scope.type === 'entity'
        ? `.entity-shell[data-entity-shell-index="${scope.index}"] .override-group[data-group="markers"]`
        : '.card-subgroup[data-group="generic-markers"]');
    const list = wrapper?.querySelector?.('.generic-marker-list');
    if (!list?.ownerDocument) return false;
    const markers = this._getGenericMarkers(scope), ids = this._getGenericMarkerUiIds(scope, markers.length);
    const oldRows = new Map(Array.from(list.children, row => [row.dataset.markerUiId, row]));
    const active = root.activeElement;
    const owner = active?.closest?.('.generic-marker-item');
    const focus = owner && { id: owner.dataset.markerUiId, kind: active.dataset.kind, action: active.dataset.action };
    const orderedRows = ids.map((id, index) => {
      const row = oldRows.get(id);
      if (!row) {
        const template = list.ownerDocument.createElement('template');
        template.innerHTML = this._renderMarkerRow(scope, markers[index], index, id, markers.length);
        return template.content.firstElementChild;
      }
      row.querySelector('.generic-marker-title').textContent = `Reference marker ${index + 1}`;
      row.querySelector('[data-action="move-generic-marker-up"]').disabled = index === 0;
      row.querySelector('[data-action="move-generic-marker-down"]').disabled = index === ids.length - 1;
      for (const control of row.querySelectorAll('[data-marker-index]')) control.dataset.markerIndex = String(index);
      return row;
    });
    placeKeyedRows(list, orderedRows, { keyAttribute: 'markerUiId' });
    // Moving a row can blur its control. Recover within that same surviving UI
    // ID only; removal intentionally has no other-row focus fallback.
    if (focus && active !== root.activeElement) {
      const row = list.querySelector(`[data-marker-ui-id="${focus.id}"]`);
      const control = focus.kind ? row?.querySelector(`[data-kind="${focus.kind}"]`)
        : focus.action ? row?.querySelector(`[data-action="${focus.action}"]`) : null;
      control?.focus?.({ preventScroll: true });
    }
    return true;
  }

  // The host schedules this pass. The source presenter reconciles dependent
  // Attribute rows while the marker's stable controls stay mounted.
  syncControls(scope = { type: 'card' }, options = {}) {
    const root = this.ui.root();
    const replaced = options.replaced;
    if (!root || scope.type !== 'card' && !this._hasMarkersOverride(scope)) return;
    const markers = this._getGenericMarkers(scope), ids = this._getGenericMarkerUiIds(scope, markers.length);
    markers.forEach((marker, index) => {
      const label = marker?.label ?? {};
      const rowId = markerRowId(scope, ids[index]);
      const source = readResolvableSourceParts(marker?.at);
      syncResolvableSourceControls(root, this._sourceControls(scope, index, rowId, source), options);
      syncResolvableSourceControls(root, this._sourceControls(scope, index, rowId, getMarkerLabelSource(label), true), options);
      const values = {
        lane: marker?.lane ?? 'below', shape: marker?.shape ?? 'circle', direction: normalizeMarkerDirection(marker?.direction),
        'label-text': label.text ?? '', 'label-precision': label.precision ?? label.decimal ?? '',
      };
      syncColorInput(root, `${rowId}-color`, marker?.color ?? '#888888', '#888888', { authored: marker?.color ?? '', cssColorDrafts: options.cssColorDrafts, replaced });
      for (const [field, value] of Object.entries(values)) {
        const control = root.querySelector(`#${rowId}-${field}`);
        if (control?.dataset.liveClear === 'true' && options.numericDrafts) options.numericDrafts.sync(control, value, undefined, replaced);
        else if (control && (control !== root.activeElement || replaced)) control.value = String(value);
      }
      for (const [field, checked] of [['show-marker', marker?.show_marker !== false], ['label-show', label.show === true],
        ['label-show-value', label.show_value !== false], ['label-show-unit', label.show_unit !== false]]) {
        const control = root.querySelector(`#${rowId}-${field}`);
        if (control) control.checked = checked;
      }
      const summary = root.querySelector(`#generic-${ids[index]}-summary`);
      if (summary) {
        const text = this._getGenericMarkerSummary(marker, source);
        // Keep the pressed text node through focusout or WebKit can cancel the click.
        if (summary.textContent !== text) summary.textContent = text;
        summary.setAttribute('title', text);
      }
    });
  }

}

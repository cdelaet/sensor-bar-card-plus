import { parsePercentLiteral } from '../../config/normalize.js';
import { cloneDeep, serializeConfig, isObject, normalizeTextValue, normalizeNumberValue } from '../shared/editor-config.js';
import { escapeAttribute, renderColorInput, normalizeEditorColorValue, isValidCssColor, syncColorInput } from '../shared/editor-controls.js';
import { PaletteSection } from '../shared/palette-section.js';
import { getDefaultPaintGradientStops } from '../shared/paint-editor-paint.js';
import { safeCssColor } from '../../utils/css-values.js';

export class GradientStopsSection extends PaletteSection {
  constructor(context, ui, array) {
    super(context, ui, array, 'gradient_stops');
  }

  _setGradientStops(stops, options = {}) {
    return this._setScopedGradientStops({ type: 'card' }, stops, options);
  }

  _getDefaultGradientStops() {
    return getDefaultPaintGradientStops();
  }

  _normalizeGradientStopPosValue(rawValue) {
    const percent = parsePercentLiteral(rawValue);
    const numericValue = Number.isFinite(percent) ? percent : normalizeNumberValue(rawValue);
    if (numericValue === null || !Number.isFinite(numericValue)) {
      return null;
    }
    if (numericValue < 0 || numericValue > 100) {
      return null;
    }
    return numericValue;
  }

  _sanitizeGradientStopsForEmit(stops) {
    if (!Array.isArray(stops)) {
      return [];
    }

    return stops
      .map((stop) => {
        if (!isObject(stop)) {
          return null;
        }
        const pos = this._normalizeGradientStopPosValue(stop.pos);
        const color = normalizeEditorColorValue(stop.color);
        if (pos === null || !color) {
          return null;
        }
        return {
          ...stop,
          pos,
          color,
        };
      })
      .filter(Boolean)
      .sort((left, right) => left.pos - right.pos);
  }

  _getGradientStopDraftColorDefault(scope = { type: 'card' }) {
    const committedStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue(scope));
    if (committedStops.length) {
      return committedStops[committedStops.length - 1].color ?? '#4CAF50';
    }
    return this._getDefaultGradientStops()[0].color;
  }

  _getNextSuggestedGradientStopPos(scope = { type: 'card' }) {
    const committedStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue(scope));
    if (!committedStops.length) {
      return 0;
    }

    const highest = committedStops[committedStops.length - 1];
    if (highest.pos >= 100) {
      return '';
    }

    let suggestedPos;
    if (committedStops.length === 1) {
      suggestedPos = highest.pos + 25;
    } else {
      const previous = committedStops[committedStops.length - 2];
      suggestedPos = highest.pos + (highest.pos - previous.pos);
    }

    const clampedPos = Math.min(100, Math.max(0, suggestedPos));
    if (committedStops.some((stop) => stop.pos === clampedPos)) {
      return '';
    }
    return clampedPos;
  }

  _getGradientStopPosText(scope = { type: 'card' }, stopIndex, fallbackValue = '') {
    const draft = this._getPaletteSession(scope).getDraft(stopIndex, 'pos');
    if (draft !== undefined) return draft;
    if (fallbackValue === '' || fallbackValue === null || fallbackValue === undefined) {
      return '';
    }
    return String(fallbackValue);
  }

  _setGradientStopPosText(scope, stopIndex, rawValue) {
    this._getPaletteSession(scope).setDraft(stopIndex, 'pos', normalizeTextValue(rawValue));
  }

  _clearGradientStopPosText(scope, stopIndex) {
    this._getPaletteSession(scope).clearDraft(stopIndex, 'pos');
  }

  _getStoredScopedGradientStops(scope = { type: 'card' }) {
    return this.readPaintProperty(scope, 'gradient_stops') ?? null;
  }

  _getFallbackGradientStops(scope = { type: 'card' }) {
    if (scope?.type === 'entity') {
      const stored = this._getStoredScopedGradientStops({ type: 'card' });
      if (Array.isArray(stored) && stored.length === 0) return [];
      const inheritedStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue({ type: 'card' }));
      return inheritedStops.length ? inheritedStops : this._getDefaultGradientStops();
    }
    return this._getDefaultGradientStops();
  }

  _createPendingAdd(scope = { type: 'card' }) {
    const suggestedPos = this._getNextSuggestedGradientStopPos(scope);
    return {
      pos: suggestedPos === '' ? '' : String(suggestedPos),
      color: this._getGradientStopDraftColorDefault(scope),
    };
  }

  _setGradientStopsDraftState(scope, nextDraft, options = {}) {
    this._sessionFor(scope).pendingAdd = {
      pos: nextDraft?.pos ?? '',
      color: nextDraft?.color ?? this._getGradientStopDraftColorDefault(scope),
    };
    if (options?.refreshOnly) {
      this._refreshGradientDraftUi(scope);
      return;
    }
    this.ui.render();
  }

  _setGradientStopsDraftField(scope, field, rawValue) {
    const currentDraft = this._getPendingAdd(scope);
    const nextValue = field === 'color'
      ? normalizeEditorColorValue(rawValue)
      : normalizeTextValue(rawValue);
    this._setGradientStopsDraftState(scope, {
      ...currentDraft,
      [field]: nextValue,
    }, { refreshOnly: true });
    if (field === 'color') this._syncGradientDraftControls(scope);
  }

  _getValidGradientDraftStop(scope = { type: 'card' }) {
    const draft = this._getPendingAdd(scope);
    const pos = this._normalizeGradientStopPosValue(draft.pos);
    const color = normalizeTextValue(draft.color).trim();
    if (pos === null || !color || !isValidCssColor(color)) {
      return null;
    }
    return { pos, color };
  }

  _hasGradientStopDuplicate(scope = { type: 'card' }, candidatePos, excludeIndex = null) {
    return this._getScopedGradientStopsValue(scope).some((stop, index) => (
      index !== excludeIndex && this._normalizeGradientStopPosValue(stop?.pos) === candidatePos
    ));
  }

  _canAddGradientStop(scope = { type: 'card' }) {
    const draftStop = this._getValidGradientDraftStop(scope);
    if (!draftStop) {
      return false;
    }
    return !this._hasGradientStopDuplicate(scope, draftStop.pos);
  }

  _getGradientDraftValidationMessage(scope = { type: 'card' }) {
    const draft = this._getPendingAdd(scope);
    const normalizedPosText = normalizeTextValue(draft.pos).trim();
    const normalizedColor = normalizeTextValue(draft.color).trim();
    if (!normalizedPosText) {
      return 'Enter a position to add a stop.';
    }
    if (this._normalizeGradientStopPosValue(draft.pos) === null) {
      return 'Enter a value from 0 to 100.';
    }
    if (!normalizedColor) {
      return 'Choose a color to add a stop.';
    }
    if (!isValidCssColor(draft.color)) return 'Enter a valid CSS color.';
    if (this._hasGradientStopDuplicate(scope, this._normalizeGradientStopPosValue(draft.pos))) {
      return 'Position already exists.';
    }
    return '';
  }

  _isCurrentGradientStopRow(scope, stopIndex, target) {
    const rows = this._getScopedGradientStopsValue(scope) ?? [];
    const session = this._getPaletteSession(scope);
    const row = target?.closest?.('.gradient-stop-row');
    const generation = Number(target?.dataset?.paletteGeneration ?? row?.dataset.paletteGeneration);
    return Number.isInteger(stopIndex) && stopIndex >= 0 && rows[stopIndex] !== undefined
      && generation === session.generation
      && (!row || row.dataset.paletteGeneration === String(session.generation)
        && row.dataset.paletteIndex === String(stopIndex));
  }

  _clearGradientStopsOverride(scope) {
    const previousUiRowsJson = serializeConfig(this._getUiRows(scope) ?? []);
    const applied = this.clearPaintProperty(scope, 'gradient_stops');
    if (applied === false && previousUiRowsJson !== serializeConfig([])) {
      this.ui.render();
    }
    return applied;
  }

  _getGradientStopsValue() {
    return this._getScopedGradientStopsValue({ type: 'card' });
  }

  _commitGradientStopDraft(scope = { type: 'card' }) {
    const draftStop = this._getValidGradientDraftStop(scope);
    if (!draftStop || this._hasGradientStopDuplicate(scope, draftStop.pos)) {
      this._refreshGradientDraftUi(scope);
      return false;
    }
    const committedStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue(scope));
    const nextStops = [...committedStops, draftStop].sort((left, right) => left.pos - right.pos);
    const applied = this._setScopedGradientStops(scope, nextStops, { rerender: true }, { type: 'add', item: draftStop });
    if (applied !== false) {
      this._sessionFor(scope).pendingAdd = {
        pos: (() => {
          const suggestion = this._getNextSuggestedGradientStopPos(scope);
          return suggestion === '' ? '' : String(suggestion);
        })(),
        color: draftStop.color,
      };
    }
    return applied;
  }

  _getGradientPreviewDomIds(scope = { type: 'card' }) {
    if (scope?.type === 'entity') {
      return {
        previewId: `entity-${scope.index}-gradient-preview`,
        trackId: `entity-${scope.index}-gradient-preview-track`,
        hintId: `entity-${scope.index}-gradient-draft-hint`,
        addSelector: `button[data-action="add-entity-gradient-stop"][data-index="${scope.index}"]`,
        draftInputId: `entity-${scope.index}-gradient-draft-pos`,
      };
    }
    return {
      previewId: 'card-gradient-preview',
      trackId: 'card-gradient-preview-track',
      hintId: 'gradient-draft-hint',
      addSelector: 'button[data-action="add-gradient-stop"]',
      draftInputId: 'gradient-draft-pos',
    };
  }

  _refreshGradientDraftUi(scope = { type: 'card' }) {
    const root = this._getPaletteRoot(scope);
    if (!root) {
      return;
    }
    const getById = id => this._getShadowElementById(id, scope);
    const { previewId, trackId, hintId, addSelector, draftInputId } = this._getGradientPreviewDomIds(scope);
    const addButton = root.querySelector(addSelector);
    if (addButton) {
      addButton.disabled = !this._canAddGradientStop(scope);
    }

    const draftInput = getById(draftInputId);
    if (draftInput && typeof draftInput.closest !== 'function') {
      this.ui.render();
      return;
    }
    const draftContainer = draftInput?.closest('.gradient-stop-draft');
    const nextMessage = this._getGradientDraftValidationMessage(scope);
    const existingHint = getById(hintId);
    if (nextMessage) {
      if (existingHint) {
        existingHint.textContent = nextMessage;
      } else if (draftContainer) {
        const hint = document.createElement('div');
        hint.id = hintId;
        hint.className = 'section-note';
        hint.textContent = nextMessage;
        draftContainer.appendChild(hint);
      }
    } else if (existingHint) {
      existingHint.remove();
    }

    const preview = getById(previewId);
    const track = getById(trackId);
    if (!preview || !track) {
      return;
    }
    track.setAttribute('style', this._getGradientPreviewStyle(scope) ?? '');
    const markerStops = this._buildGradientPreviewEffectiveStops(scope);
    const renderedStops = markerStops.length ? markerStops : this._getDefaultGradientStops();
    track.innerHTML = renderedStops.map((stop, index) => `
      <span
        id="${previewId}-stop-${index}"
        class="gradient-preview-stop"
        style="left:${escapeAttribute(String(stop.pos))}%"
        title="${escapeAttribute(`${stop.pos}%`)}"
      ></span>
    `).join('');
  }

  _commitGradientStopPosEdit(scope = { type: 'card' }, stopIndex, rawValue, inputEl = null, eventType = 'change') {
    const nextPos = this._normalizeGradientStopPosValue(rawValue);
    if (nextPos === null || this._hasGradientStopDuplicate(scope, nextPos, stopIndex)) {
      this._setGradientStopPosText(scope, stopIndex, rawValue);
      if (inputEl?.setCustomValidity) {
        inputEl.setCustomValidity(nextPos === null
          ? 'Enter a value from 0 to 100.'
          : 'Position already exists.');
        if (eventType !== 'input' && inputEl.reportValidity) {
          inputEl.reportValidity();
        }
      }
      return false;
    }

    if (inputEl?.setCustomValidity) {
      inputEl.setCustomValidity('');
    }

    const currentStops = this._getScopedGradientStopsValue(scope);
    if (nextPos === this._normalizeGradientStopPosValue(currentStops[stopIndex]?.pos) && this.ownsPaintProperty(scope, 'gradient_stops')) {
      this._clearGradientStopPosText(scope, stopIndex);
      return false;
    }
    const nextStops = currentStops.map((stop, currentStopIndex) => (
      currentStopIndex === stopIndex
        ? { ...stop, pos: nextPos }
        : stop
    ));
    // Editing order belongs to the mounted rows. Preview and serialization
    // order positions independently, so crossing a neighbor keeps focus.
    const session = this._getPaletteSession(scope);
    const row = inputEl?.closest?.('.gradient-stop-row');
    if (row) row.dataset.paletteGeneration = String(session.generation);
    return this._setScopedGradientStops(scope, nextStops, { sort: false, rerender: false, paletteSource: inputEl }, { type: 'edit', index: stopIndex, field: 'pos', value: nextPos });
  }

  _readLiveRows(scope) {
    if (this.array.rows) return this.array.rows(scope, this);
    const localRows = this._getUiRows(scope);
    if (Array.isArray(localRows)) {
      return localRows;
    }
    const storedStops = this._getStoredScopedGradientStops(scope);
    if (storedStops !== null) {
      return this._sanitizeGradientStopsForEmit(storedStops);
    }
    return cloneDeep(this._getFallbackGradientStops(scope));
  }

  _getScopedGradientStopsValue(scope) {
    const session = this._paletteSessions.get(this._passScopeKey(scope));
    return this._displayRows(session?.editingRows() ?? this._liveRows(scope));
  }

  _hasGradientStopsOverride(scope) {
    if (this.ownsPaintProperty(scope, 'gradient_stops')) {
      return true;
    }
    const localRows = this._getUiRows(scope);
    if (!Array.isArray(localRows)) {
      return false;
    }
    return serializeConfig(this._sanitizeGradientStopsForEmit(localRows))
      !== serializeConfig(this._sanitizeGradientStopsForEmit(this._getFallbackGradientStops(scope)));
  }

  _getGradientStopsSummary(scope) {
    const gradientStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue(scope));
    if (this.fillStyle(scope) !== 'gradient') {
      return 'Inactive fill style';
    }
    const source = this.resolvedPaintState(scope).sources.gradient_stops;
    if (source === 'Default') return 'Default gradient';
    return `${source === 'Inherited' || source === 'Preset' ? `${source} · ` : ''}${gradientStops.length} stops`;
  }

  _buildGradientPreviewEffectiveStops(scope = { type: 'card' }) {
    const committedStops = this._sanitizeGradientStopsForEmit(this._getScopedGradientStopsValue(scope));
    const draftStop = this._getValidGradientDraftStop(scope);
    const previewStops = [...committedStops];
    if (draftStop && !this._hasGradientStopDuplicate(scope, draftStop.pos)) {
      previewStops.push(draftStop);
    }
    return previewStops.sort((left, right) => left.pos - right.pos);
  }

  _buildEditorGradientPreviewStyle(stops) {
    if (!Array.isArray(stops) || !stops.length) {
      return '';
    }
    const cssStops = stops
      .map((stop) => {
        const rawColor = normalizeTextValue(stop.color).trim();
        const pos = this._normalizeGradientStopPosValue(stop.p ?? stop.pos);
        if (!rawColor || pos === null) {
          return null;
        }
        return `${safeCssColor(rawColor, '#4a9eff')} ${pos}%`;
      })
      .filter(Boolean);
    if (!cssStops.length) {
      return '';
    }
    return `background:linear-gradient(to right,${cssStops.join(',')});background-repeat:no-repeat;`;
  }

  _getGradientPreviewStyle(scope = { type: 'card' }) {
    const previewStops = this._buildGradientPreviewEffectiveStops(scope);
    const resolvedStops = previewStops.length >= 2
      ? previewStops.map((stop) => ({ p: stop.pos, color: stop.color }))
      : this._getDefaultGradientStops().map((stop) => ({ p: stop.pos, color: stop.color }));
    return this._buildEditorGradientPreviewStyle(resolvedStops);
  }

  _renderGradientPreview(scope = { type: 'card' }, options = {}) {
    const previewId = options.previewId ?? 'gradient-preview';
    const trackId = options.trackId ?? `${previewId}-track`;
    const effectiveStops = this._buildGradientPreviewEffectiveStops(scope);
    const markerStops = effectiveStops.length ? effectiveStops : this._getDefaultGradientStops();
    return `
      <div id="${previewId}" class="gradient-preview">
        <div id="${trackId}" class="gradient-preview-track" style="${escapeAttribute(this._getGradientPreviewStyle(scope) ?? '')}">
          ${markerStops.map((stop, index) => `
            <span
              id="${previewId}-stop-${index}"
              class="gradient-preview-stop"
              style="left:${escapeAttribute(String(stop.pos))}%"
              title="${escapeAttribute(`${stop.pos}%`)}"
            ></span>
          `).join('')}
        </div>
      </div>
    `;
  }

  _setScopedGradientStops(scope, rows, options = {}, operation) {
    return this._writeRows(scope, rows, options, operation);
  }

  _syncPaletteRows(scope) {
    const entity = scope?.type === 'entity';
    const index = Number(scope?.index);
    const session = this._getPaletteSession(scope);
    const rows = this._getScopedGradientStopsValue(scope) ?? [];
    const changed = this._syncRows(scope, {
      inputSelector: entity ? `input[data-kind="entity-gradient-pos"][data-index="${index}"]` : 'input[data-kind="gradient-pos"]',
      rowSelector: '.list-row.gradient-stop-row',
      memberSelector: '.authored-gradient-stop-row',
      session,
      rowCount: rows.length,
      draftSelector: entity ? `#entity-${index}-gradient-draft-pos` : '#gradient-draft-pos',
    });
    // A color edit keeps row identity but still changes the palette preview.
    this._syncPaletteActivity(scope, 'gradient-stops', this.fillStyle(scope) === 'gradient', this._getGradientStopsSummary(scope));
    if (this._getPaletteRoot(scope)?.ownerDocument) this._refreshGradientDraftUi(scope);
    if (changed) this._syncGradientDraftControls(scope);
    this._syncGradientColorInputs(scope, rows, session);
    return changed;
  }

  _syncGradientColorInputs(scope, rows, session) {
    const prefix = scope?.type === 'entity' ? `entity-${scope.index}-` : '';
    const root = this._getPaletteRoot(scope);
    const local = this.ownsPaintProperty(scope, 'gradient_stops');
    this.syncCoordinates(scope, session, rows, local, ['pos'], value => String(value ?? ''));
    rows.forEach((stop, index) => syncColorInput(root, this.paletteId(`${prefix}gradient-color-${index}`, scope),
      stop?.color ?? '#4a9eff', '#4CAF50', { authored: local ? stop?.color ?? '' : '' }));
    syncColorInput(root, this.paletteId(`${prefix}gradient-draft-color`, scope), this._getPendingAdd(scope).color, '#4CAF50');
  }

  _syncGradientDraftControls(scope) {
    const entity = scope?.type === 'entity';
    const prefix = entity ? `entity-${scope.index}-` : '';
    const draft = this._getPendingAdd(scope);
    const position = this._getShadowElementById(`${prefix}gradient-draft-pos`, scope);
    if (position) position.value = draft.pos;
    syncColorInput(this._getPaletteRoot(scope), this.paletteId(`${prefix}gradient-draft-color`, scope), draft.color, '#4CAF50');
  }

  _renderPalette(scope, renderGroup, { section }) {
    const session = this._getPaletteSession(scope);
    const { generation } = session;
    const local = this.ownsPaintProperty(scope, 'gradient_stops');
    if (scope?.type === 'entity') {
      const index = scope.index;
      const entityGradientStops = this._getScopedGradientStopsValue(scope);
      const entityGradientDraft = this._getPendingAdd(scope);
      const entityGradientDraftMessage = this._getGradientDraftValidationMessage(scope);
      const gradientStopsInherited = !this._hasGradientStopsOverride(scope);
      return `
	                      <div class="field-row">
	                        <div class="toggle">
	                          <input id="entity-${index}-gradient-stops-inherit" type="checkbox" data-kind="entity-gradient-stops-inherit" data-index="${index}"${gradientStopsInherited ? ' checked' : ''}>
                          <label for="entity-${index}-gradient-stops-inherit">Inherit card settings</label>
                        </div>
                      </div>
                      <div class="section-note" data-palette-inactive="gradient-stops"${this.fillStyle(scope) === 'gradient' ? ' hidden' : ''}>Only used with Gradient fill style</div>
                      ${this._renderGradientPreview(scope, {
                        previewId: `entity-${index}-gradient-preview`,
                        trackId: `entity-${index}-gradient-preview-track`,
                      })}
                      <div class="field-row">
                        <label>Gradient stops</label>
                        <div class="list gradient-stop-list">
                          ${this._renderListRows(entityGradientStops, (stop, stopIndex) => `
                            <div class="list-row gradient-stop-row authored-gradient-stop-row" data-palette-index="${stopIndex}" data-palette-generation="${generation}">
                              <input type="number" min="0" max="100" step="any" data-kind="entity-gradient-pos" data-index="${index}" data-stop-index="${stopIndex}" data-palette-generation="${generation}" ${this.coordinateAttributes(session, stopIndex, 'pos', String(stop?.pos ?? ''), local)}>
                              <div class="palette-row-actions">
                                ${renderColorInput({ palette: true,
                                  id: `entity-${index}-gradient-color-${stopIndex}`,
                                  kind: 'entity-gradient-color',
                                  index,
                                  value: stop?.color ?? '#4a9eff', authored: local ? stop?.color ?? '' : '',
                                  fallbackHex: '#4CAF50',
                                  placeholder: 'CSS color value',
                                  extraDataset: { 'stop-index': stopIndex, 'palette-generation': generation },
                                })}
                                <button type="button" data-action="remove-entity-gradient-stop" data-index="${index}" data-stop-index="${stopIndex}" data-palette-generation="${generation}" aria-label="Remove" title="Remove">🗑</button>
                              </div>
                            </div>
                          `)}
                          <div class="gradient-stop-draft" data-palette-generation="${generation}">
                            <div class="list-row gradient-stop-row">
                              <input id="entity-${index}-gradient-draft-pos" type="number" min="0" max="100" step="any" data-kind="entity-gradient-draft-pos" data-index="${index}" data-palette-generation="${generation}" value="${escapeAttribute(entityGradientDraft.pos)}" placeholder="0">
                              <div class="palette-row-actions">
                                ${renderColorInput({ palette: true,
                                  id: `entity-${index}-gradient-draft-color`,
                                  kind: 'entity-gradient-draft-color',
                                  index,
                                  value: entityGradientDraft.color,
                                  fallbackHex: '#4CAF50',
                                  placeholder: 'CSS color value',
                                  extraDataset: { 'palette-generation': generation },
                                })}
                                <button type="button" data-action="add-entity-gradient-stop" data-index="${index}" data-palette-generation="${generation}"${this._canAddGradientStop(scope) ? '' : ' disabled'}>Add</button>
                              </div>
                            </div>
                            ${entityGradientDraftMessage
                              ? `<div id="entity-${index}-gradient-draft-hint" class="section-note">${escapeAttribute(entityGradientDraftMessage)}</div>`
                              : ''
                            }
                          </div>
                        </div>
                      </div>
	                          `;
    }
    const gradientStops = this._getScopedGradientStopsValue(scope);
    const gradientDraft = this._getPendingAdd(scope);
    const gradientDraftMessage = this._getGradientDraftValidationMessage(scope);
    const gradientStopsSummary = this._getGradientStopsSummary(scope);
    const gradientStopsInactive = this.fillStyle(scope) !== 'gradient';
    const group = renderGroup({
	            group: 'gradient-stops',
	            title: 'Gradient Stops',
	            summary: gradientStopsSummary,
	            inactive: gradientStopsInactive,
	            content: `
	              <div class="section-note" data-palette-inactive="gradient-stops"${gradientStopsInactive ? '' : ' hidden'}>Only used with Gradient fill style</div>
	              ${this._renderGradientPreview(scope, {
	                previewId: 'card-gradient-preview',
	                trackId: 'card-gradient-preview-track',
	              })}
	              <div class="field-row">
	                <label>Gradient stops</label>
	                <div class="list gradient-stop-list">
	                  ${this._renderListRows(gradientStops, (stop, index) => `
	                    <div class="list-row gradient-stop-row authored-gradient-stop-row" data-palette-index="${index}" data-palette-generation="${generation}">
	                      <input type="number" min="0" max="100" step="any" data-kind="gradient-pos" data-index="${index}" data-palette-generation="${generation}" ${this.coordinateAttributes(session, index, 'pos', String(stop?.pos ?? ''), local)}>
	                      <div class="palette-row-actions">
	                        ${renderColorInput({ palette: true,
	                          id: `gradient-color-${index}`,
	                          kind: 'gradient-color',
	                          index,
	                          value: stop?.color ?? '#4a9eff', authored: local ? stop?.color ?? '' : '',
	                          fallbackHex: '#4CAF50',
	                          placeholder: 'CSS color value',
                            extraDataset: { 'palette-generation': generation },
	                        })}
	                        <button type="button" data-action="remove-gradient-stop" data-index="${index}" data-palette-generation="${generation}" aria-label="Remove" title="Remove">🗑</button>
	                      </div>
	                    </div>
	                  `)}
	                  <div class="gradient-stop-draft" data-palette-generation="${generation}">
	                    <div class="list-row gradient-stop-row">
	                      <input id="gradient-draft-pos" type="number" min="0" max="100" step="any" data-kind="gradient-draft-pos" data-palette-generation="${generation}" value="${escapeAttribute(gradientDraft.pos)}" placeholder="0">
	                      <div class="palette-row-actions">
	                        ${renderColorInput({ palette: true,
	                          id: 'gradient-draft-color',
	                          kind: 'gradient-draft-color',
	                          index: 'card',
	                          value: gradientDraft.color,
	                          fallbackHex: '#4CAF50',
	                          placeholder: 'CSS color value',
                            extraDataset: { 'palette-generation': generation },
	                        })}
	                        <button type="button" data-action="add-gradient-stop" data-palette-generation="${generation}"${this._canAddGradientStop(scope) ? '' : ' disabled'}>Add</button>
	                      </div>
	                    </div>
	                    ${gradientDraftMessage
	                      ? `<div id="gradient-draft-hint" class="section-note">${escapeAttribute(gradientDraftMessage)}</div>`
	                      : ''
	                    }
	                  </div>
	                </div>
	              </div>
	            `,
    });
    if (!section) return group;
    return `	        <div class="section">
	          <div class="section-head">
	            <h3>Gradient Stops</h3>
	            <div class="section-note">Gradient stops define a smooth color transition from 0 to 100%.</div>
	          </div>
	          ${group}
	        </div>`;
  }
}

import { canAuthorControl } from '../editor/shared/editor-controls.js';
import {
  cloneDeep, serializeConfig, isObject, getPathValue, setPathValue, deletePathValue,
} from '../editor/shared/editor-config.js';
import {
  escapeAttribute, formatScaleValueInput, renderEntitySourceInput, renderEntityAttributeInput, renderWindowOptions,
  renderWindowHelperOptions, getEntityAttributeSuggestions,
  handleCssColorInput, syncColorInput, syncCssColorDrafts,
} from '../editor/shared/editor-controls.js';
import { editorStyles } from '../editor/shared/editor-styles.js';
import { applyEnabledPaintDisclosureDefaults, handlePaintDisclosureClick, renderCardGroup, renderMarkersSection, setDisclosureExpanded } from '../editor/shared/editor-disclosures.js';
import { NumericInputDrafts } from '../editor/shared/editor-numeric-drafts.js';
import { indexedControlSuffix, captureFocusState, restoreFocusState } from '../editor/shared/interaction-state.js';
import { cancelDeferredPaletteSyncs, deferPaletteSyncUntilClick, trackPalettePointerSync } from '../editor/shared/palette-section.js';
import { renderScaleSection, handleScaleField } from '../editor/sections/scale.js';
import { getDirectionSelection } from '../editor/shared/direction-control.js';
import {
  renderFormattingSection, handleFormattingField, getFormattingValue,
} from '../editor/sections/formatting.js';
import {
  renderBarAppearanceSection, handleBarAppearanceField,
  getBarAnimatedValue, syncBarPaintEditor,
} from '../editor/sections/bar-appearance.js';
import { getFeatureScaleSource, patchFeatureScaleSource, getFeatureBaselineSource, patchFeatureBaselineSource, getFeatureTargetSource, patchFeatureTargetSource } from './feature-editor-config.js';

import { createFeaturePaletteArray } from './feature-editor-palettes.js';
import { BAR_PAINT, BASELINE_PAINTS, TARGET_ABOVE_PAINT, PAINT_DESTINATIONS } from '../view-model/paint-destinations.js';
import { handlePaintAction, handlePaintPresetControl, handlePaintPropertyControl, paintSourceSignature, readBarPalette } from '../editor/shared/paint-destination.js';
import { dynamicScaleStateSignature, syncDynamicPaintSwatches } from '../editor/shared/dynamic-paint-swatch.js';
import {
  createPaintSectionPair, paintSectionSelector, scopePaintSectionUi, readPaintPalette, readDirectionalPaintPalettes,
  renderPaintPalette, directionalPaintChildren, syncDirectionalPaintRows, clearPaintSectionState, handlePaintSectionEvent,
  invalidatePresetPaletteDrafts,
} from '../editor/shared/paint-sections.js';

import { NeedleSection } from '../editor/sections/needle.js';
import { BaselineSection } from '../editor/sections/baseline.js';
import { TargetSection } from '../editor/sections/target.js';
import { ExtremaSection, migrateExtremaConfig } from '../editor/sections/extrema.js';
import { ReferenceMarkersSection, getMarkerLabelSource } from '../editor/sections/reference-markers.js';
import { getFeatureReferenceMarkerSource, patchFeatureReferenceMarkerSource, patchFeatureReferenceMarkerLabelSource, patchFeatureReferenceMarker } from './feature-editor-reference-markers.js';
import { patchFeatureExtremumField } from './feature-editor-extrema.js';
import { patchFeatureTargetField } from './feature-editor-target.js';
import { patchFeatureNeedle, patchFeatureBaselineField } from './feature-editor-needle-baseline.js';
import { releaseEditorPaintPresetConsumer, syncEditorPaintPresetConsumer } from '../editor/runtime-handoff.js';

const root = { type: 'card' };

export class SensorBarCardPlusFeatureEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    trackPalettePointerSync(this.shadowRoot);
    this._config = {};
    this._context = {};
    this._chooseEntity = false;
    this._renderEpoch = 0;
    this._lifecycleVersion = 0;
    this._updateComplete = Promise.resolve();
    this._pendingRenderOptions = {};
    this._lifecycleManaged = false;
    this._editorConnected = false;
    this._themeVariableSignature = null;
    this._themeVariableSourceConfig = null;
    this._themeVariableNames = [];
    this._paintScaleStateSignature = null;
    this._windowHelperInventorySignature = null;
    this._attributeSuggestionSignatures = new WeakMap();
    this._paintPresetHandle = null;
    this._paintPresetRegistry = { status: 'loading', presets: {} };
    this._cssColorDrafts = new Map();
    this._numericDrafts = new NumericInputDrafts();
    this._expandedCardGroups = new Set();
    this.shadowRoot.addEventListener('click', event => handlePaintDisclosureClick(this.shadowRoot, event,
      (group, expanded) => setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, group, expanded)), true);
    const context = this._createSectionContext();
    this._needleSection = new NeedleSection(context);
    this._baselineSection = new BaselineSection(context);
    this._targetSection = new TargetSection(context);
    this._extremaSection = new ExtremaSection(context);
    const ui = {
      root: () => this.shadowRoot,
      isRendering: () => this._isRendering,
      owner: () => this,
      render: () => this._requestRender(),
      focus: (selector, _scope, options) => this._focusPaletteControl(selector, options),
      hass: () => this._hass,
    };
    this._referenceMarkersSection = new ReferenceMarkersSection(context, { root: ui.root, render: () => this._requestRender() });
    customElements.whenDefined('ha-entity-attribute-picker').then(() => {
      if (this.isConnected && this.shadowRoot.querySelector('input[data-kind$="-attribute"]')) this._requestRender();
    });
    this._paintSections = Object.fromEntries(PAINT_DESTINATIONS.map(destination => {
      const rootOnly = destination === BAR_PAINT || destination === TARGET_ABOVE_PAINT;
      const paletteUi = scopePaintSectionUi(this.shadowRoot, ui, scope => paintSectionSelector(destination, rootOnly ? root : scope));
      const sections = createPaintSectionPair(context, paletteUi, property => createFeaturePaletteArray(context, property, destination));
      return [destination.id, sections];
    }));
    this._segmentsSection = this._paintSections.bar.segments;
    this._gradientStopsSection = this._paintSections.bar.gradientStops;
    for (const type of ['click', 'keydown']) this.shadowRoot.addEventListener(type, event => {
      if (this._isRendering || this._configReplaced || !canAuthorControl(event.target, this.shadowRoot)) return;
      if (type === 'keydown' && this._numericDrafts.complete(event, this.shadowRoot, edit => this._handleField(edit))) return;
      if (type === 'click') {
        const target = event.target?.closest?.('[data-action]') ?? event.target;
        if (handlePaintAction(this._createSectionContext(), target)) return;
        if (target?.dataset?.action === 'toggle-card-group') {
          this._toggleCardGroup(target.dataset.group);
          return;
        }
        if (this._baselineSection.handleClick(target) || this._targetSection.handleClick(target)) { this._requestRender(); return; }
        if (this._referenceMarkersSection.handleClick(target)) {
          if (target?.dataset?.action === 'add-generic-marker') {
            const markers = this._referenceMarkersSection._getGenericMarkers(root);
            this._pendingReferenceFocusId = this._referenceMarkersSection._getGenericMarkerUiIds(root, markers.length).at(-1);
          }
          this._requestRender();
          return;
        }
      }
      handlePaintSectionEvent(this._paintSections, event);
    });
    const handleField = event => {
      if (event._sbcpEntityPickerHandled || event.target?.tagName === 'HA-ENTITY-PICKER') return;
      this._handleField(event);
    };
    for (const type of ['input', 'change', 'value-changed']) this.shadowRoot.addEventListener(type, handleField);
    this.shadowRoot.addEventListener('focusout', event => {
      if (!this._isRendering && !this._configReplaced) this._numericDrafts.complete(event, this.shadowRoot, edit => this._handleField(edit));
      // Only editable controls can defer reconciliation until blur. Refreshing
      // after a button loses focus can move WebKit's pending click target.
      const kind = event.target?.dataset?.kind ?? '';
      const targetSource = /^(?:target-(?:above-|below-)?entity-source|entity-target-(?:above-|below-)?entity-source)$/.test(kind);
      if (targetSource || !event.target?.matches?.('input, select, ha-entity-picker, ha-entity-attribute-picker')) return;
      if (/^(?:entity-)?(?:segment|gradient)-/.test(kind)) {
        const synchronize = () => this._syncControls();
        if (!deferPaletteSyncUntilClick(event, synchronize, this.shadowRoot, this)) queueMicrotask(synchronize);
      } else {
        const synchronize = () => this._requestRender();
        if (!deferPaletteSyncUntilClick(event, synchronize, this.shadowRoot, this)) synchronize();
      }
    });
    // HA may load its picker after the editor. No polling or global observers.
    customElements.whenDefined('ha-entity-picker').then(() => {
      if (this.isConnected) this._requestRender();
    });
  }

  setConfig(config) {
    if (!isObject(config)) throw new Error('Invalid Sensor Bar Card Plus feature configuration');
    const changed = serializeConfig(config) !== serializeConfig(this._config);
    const migrated = migrateExtremaConfig(config);
    if (migrated) {
      this.setConfig(migrated);
      const signature = serializeConfig(migrated);
      Promise.resolve().then(() => {
        if (serializeConfig(this._config) !== signature || this._lastMigrationSignature === signature) return;
        this._lastMigrationSignature = signature;
        this.dispatchEvent(new CustomEvent('config-changed', {
          bubbles: true, composed: true, detail: { config: cloneDeep(this._config) },
        }));
      });
      return;
    }
    if (changed) {
      for (const destination of PAINT_DESTINATIONS) {
        const sections = this._paintSections[destination.id];
        const changed = paintSourceSignature(config, destination) !== paintSourceSignature(this._config, destination);
        for (const section of [sections.segments, sections.gradientStops]) {
          if (changed) section.clearScopeState(root); else section.prepareExternalSync(root);
        }
      }
      this._lastMigrationSignature = null;
      this._config = cloneDeep(config);
      this._cssColorDrafts.clear();
      this._numericDrafts.reset();
      this._referenceMarkersSection.reset();
      this._chooseEntity = false;
      this._configReplaced = true;
    }
    this._syncPaintPresetRegistry();
    if (changed || !this.shadowRoot?.innerHTML) this._requestRender();
  }

  set hass(value) {
    this._hass = value;
    if (!this._canPerformDomWork()) { this._syncPaintPresetRegistry(); return; }
    this._syncPaintPresetRegistry();
    if (!this.shadowRoot?.innerHTML) { this._requestRender(); return; }
    this._syncStateDependentControls();
  }
  get hass() { return this._hass; }
  set context(value) { this._context = value ?? {}; this._syncPaintPresetRegistry(); this._requestRender({ deferActivePointerSync: true }); }
  get context() { return this._context; }
  get updateComplete() { return this._updateComplete; }
  get _explicitEntity() { return typeof this._config.entity === 'string' ? this._config.entity.trim() : ''; }
  get _effectiveEntity() { return this._explicitEntity || this._context.entity_id || ''; }
  get _showEntityPicker() { return !!this._explicitEntity || this._chooseEntity || !this._context.entity_id; }

  connectedCallback() {
    this._lifecycleManaged = true;
    this._editorConnected = true;
    this._syncPaintPresetRegistry();
    this._requestRender();
  }
  disconnectedCallback() {
    this._lifecycleManaged = true;
    this._editorConnected = false;
    this._lifecycleVersion += 1;
    this._renderEpoch += 1; this._renderScheduled = false;
    this._pendingRenderOptions = {};
    cancelDeferredPaletteSyncs(this);
    releaseEditorPaintPresetConsumer(this);
  }

  _canPerformDomWork() { return !this._lifecycleManaged || this._editorConnected; }

  _syncPaintPresetRegistry() {
    if (!this.isConnected || !this._hass?.connection) {
      releaseEditorPaintPresetConsumer(this, this._hass?.connection
        ? { status: 'loading', presets: {} }
        : { status: 'empty', presets: {}, diagnostic: { code: 'connection_unavailable' } });
      return;
    }
    syncEditorPaintPresetConsumer(this, handle => {
      const synchronize = () => {
        if (!this.isConnected || this._paintPresetHandle !== handle) return;
        if (this.shadowRoot?.innerHTML) this._syncControls();
        else this._requestRender({ deferActivePointerSync: true });
      };
      // Preset feedback can move pressed controls outside the Paint editors.
      if (!deferPaletteSyncUntilClick(null, synchronize, this.shadowRoot, this)) synchronize();
    });
  }

  _syncStateDependentControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const sources = ['min', 'max'].map(key => getFeatureScaleSource(this._config, key))
      .filter(source => typeof source.entity === 'string' && source.entity.trim())
      .map(source => ({ entity: source.entity.trim(), attribute: source.attribute ?? '' }));
    const scaleSignature = dynamicScaleStateSignature(this._hass, sources);
    if (scaleSignature !== this._paintScaleStateSignature) {
      this._paintScaleStateSignature = scaleSignature;
      syncDynamicPaintSwatches(this.shadowRoot, this._createSectionContext(), root, this._paintSections, this._paintPresetRegistry);
    }
    this._syncWindowHelperOptions();
    this._syncPickerHass();
    this._syncAttributePickerDependencies();

    const themeSignature = this._getThemeVariableSignature();
    const themeChanged = this._themeVariableSignature !== null && themeSignature !== this._themeVariableSignature;
    this._themeVariableSignature = themeSignature;
    if (themeChanged) this._syncControls({ deferActivePointerSync: true });
  }

  _getThemeVariableSignature() {
    if (this._themeVariableSourceConfig !== this._config) {
      const configText = serializeConfig(this._config);
      this._themeVariableNames = [...new Set([...configText.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]))].sort();
      this._themeVariableSourceConfig = this._config;
    }
    const style = this.ownerDocument?.defaultView?.getComputedStyle?.(this);
    if (!style) return '';
    return this._themeVariableNames.map(name => `${name}:${style.getPropertyValue(name).trim()}`).join('|');
  }

  _syncPickerHass() {
    for (const picker of this.shadowRoot.querySelectorAll('ha-entity-picker, ha-selector')) {
      if (picker.hass !== this._hass) picker.hass = this._hass;
    }
    for (const picker of this.shadowRoot.querySelectorAll('ha-entity-attribute-picker')) {
      if (picker.hass !== this._hass) picker.hass = this._hass;
    }
  }

  _syncWindowHelperOptions() {
    const signature = this._getWindowHelperInventorySignature();
    if (signature === this._windowHelperInventorySignature) return;
    this._windowHelperInventorySignature = signature;
    const active = this.shadowRoot.activeElement;
    for (const key of ['peak', 'floor']) {
      const control = this.shadowRoot.querySelector(`#${key}-window-entity`);
      if (!control) continue;
      const selected = control === active ? control.value
        : this._extremaSection._getEffectiveMarkerExtras(root, key).windowEntity ?? '';
      const hadFocus = control === active;
      control.innerHTML = renderWindowHelperOptions(this._hass, selected);
      control.value = selected;
      if (hadFocus) control.focus({ preventScroll: true });
    }
  }

  _getWindowHelperInventorySignature() {
    const helpers = Object.entries(this._hass?.states ?? {})
      .filter(([entity]) => /^input_select\.[a-z0-9_]+$/i.test(entity))
      .map(([entity, state]) => [entity, state?.attributes?.friendly_name || entity])
      .sort(([left], [right]) => left.localeCompare(right));
    return JSON.stringify(helpers);
  }

  _getAttributeDependencySource(kind, markerIndex, markers = []) {
    if (kind === 'feature-attribute') return { entity: this._effectiveEntity };
    if (kind === 'scale-min-attribute') return getFeatureScaleSource(this._config, 'min');
    if (kind === 'scale-max-attribute') return getFeatureScaleSource(this._config, 'max');
    if (kind === 'baseline-attribute') return getFeatureBaselineSource(this._config);
    if (kind === 'generic-marker-attribute') {
      return this._referenceMarkersSection._getGenericMarkerSource(markers[markerIndex], root, markerIndex);
    }
    if (kind === 'generic-marker-label-attribute') return getMarkerLabelSource(markers[markerIndex]?.label);
    return null;
  }

  _primeStateDependentSignatures() {
    const sources = ['min', 'max'].map(key => getFeatureScaleSource(this._config, key))
      .filter(source => typeof source.entity === 'string' && source.entity.trim())
      .map(source => ({ entity: source.entity.trim(), attribute: source.attribute ?? '' }));
    this._paintScaleStateSignature = dynamicScaleStateSignature(this._hass, sources);
    this._themeVariableSignature = this._getThemeVariableSignature();
    this._windowHelperInventorySignature = this._getWindowHelperInventorySignature();
    const controls = this.shadowRoot.querySelectorAll('input[data-kind$="-attribute"]');
    const markers = [...controls].some(control => control.dataset.kind.startsWith('generic-marker-'))
      ? this._referenceMarkersSection._getGenericMarkers(root) : [];
    for (const control of controls) {
      if (!control.list) continue;
      const source = this._getAttributeDependencySource(control.dataset.kind, Number(control.dataset.markerIndex), markers);
      this._attributeSuggestionSignatures.set(control.list,
        JSON.stringify(getEntityAttributeSuggestions(this._hass, source?.entity)));
    }
  }

  _syncAttributePickerDependencies() {
    const controls = this.shadowRoot.querySelectorAll('[data-kind$="-attribute"]');
    const markers = [...controls].some(control => control.dataset.kind.startsWith('generic-marker-'))
      ? this._referenceMarkersSection._getGenericMarkers(root) : [];
    for (const control of controls) {
      const source = this._getAttributeDependencySource(control.dataset.kind, Number(control.dataset.markerIndex), markers);
      if (!source) continue;
      const entity = source.entity || '';
      const suggestions = getEntityAttributeSuggestions(this._hass, entity);
      const suggestionsSignature = JSON.stringify(suggestions);
      if (control.tagName === 'HA-ENTITY-ATTRIBUTE-PICKER') {
        if (control.hass !== this._hass) control.hass = this._hass;
        if (control.entityId !== (entity || undefined)) control.entityId = entity || undefined;
        const attributes = this._hass?.states?.[entity]?.attributes ?? {};
        const hidden = Object.entries(attributes).filter(([, value]) => !['string', 'number', 'boolean'].includes(typeof value)).map(([name]) => name);
        const hiddenSignature = JSON.stringify(hidden);
        if (control.dataset.hiddenAttributesSignature !== hiddenSignature) {
          control.dataset.hiddenAttributesSignature = hiddenSignature;
          control.hideAttributes = hidden;
        }
      } else if (control.list && this._attributeSuggestionSignatures.get(control.list) !== suggestionsSignature) {
        this._attributeSuggestionSignatures.set(control.list, suggestionsSignature);
        control.list.innerHTML = suggestions.map(name => `<option value="${escapeAttribute(name)}"></option>`).join('');
      }
    }
  }

  _requestRender(options = {}) {
    if (!this._canPerformDomWork()) return;
    this._pendingRenderOptions = { ...this._pendingRenderOptions, ...options };
    if (this._renderScheduled) return;
    this._renderScheduled = true;
    const epoch = this._renderEpoch;
    this._updateComplete = Promise.resolve().then(() => {
      if (epoch !== this._renderEpoch) return;
      this._renderScheduled = false;
      const renderOptions = this._pendingRenderOptions;
      this._pendingRenderOptions = {};
      this._render(renderOptions);
    });
  }

  _createSectionContext() {
    const editor = this;
    const context = {
      read: (_scope, path) => getPathValue(this._config, path),
      mutate: (_scope, mutation, options) => this._mutate(config => options?.referenceMarkerEdit ? patchFeatureReferenceMarker(config, options.referenceMarkerEdit) : options?.needleEdit
        ? patchFeatureNeedle(config, options.needleEdit)
        : options?.baselineEdit ? patchFeatureBaselineField(config, options.baselineEdit)
          : options?.targetEdit || options?.markerEdit?.key === 'target' ? patchFeatureTargetField(config, options.targetEdit ?? options.markerEdit)
            : options?.extremumEdit || ['peak', 'floor'].includes(options?.markerEdit?.key) ? patchFeatureExtremumField(config, options.extremumEdit ?? options.markerEdit) : mutation(config), options),
      source: (_scope, key) => key?.type === 'reference-marker' ? getFeatureReferenceMarkerSource(key.marker) : key === 'baseline' ? getFeatureBaselineSource(this._config) : key === 'target' ? getFeatureTargetSource(this._config) : getFeatureScaleSource(this._config, key),
      setSource: (_scope, key, part, value) => this._mutate(config => key?.type === 'reference-marker' ? patchFeatureReferenceMarkerSource(config, key.index, part, value) : key?.type === 'reference-marker-label' ? patchFeatureReferenceMarkerLabelSource(config, key.index, part, value) : key === 'baseline' ? patchFeatureBaselineSource(config, part, value) : key === 'target' ? patchFeatureTargetSource(config, part, value) : patchFeatureScaleSource(config, key, part, value), key === 'target' ? { syncTargetControls: true } : {}),
    };
    Object.defineProperty(context, 'clearPaintPaletteState', {
      configurable: true,
      value: (scope, destination = BAR_PAINT, property) => clearPaintSectionState(this._paintSections[destination.id], scope, property),
      writable: true,
    });
    Object.defineProperty(context, 'invalidatePresetPaletteDrafts', {
      value: (scope, destination) => invalidatePresetPaletteDrafts(this._paintSections[destination.id], scope),
    });
    Object.defineProperty(context, 'hass', { get: () => editor._hass });
    Object.defineProperty(context, 'paintPresetRegistry', { get: () => editor._paintPresetRegistry });
    return context;
  }

  _mutate(mutation, options = {}) {
    const next = mutation(this._config);
    if (serializeConfig(next) === serializeConfig(this._config)) return false;
    if (this._cssColorDrafts.size && readBarPalette(next, 'segments')?.length !== readBarPalette(this._config, 'segments')?.length) {
      for (const key of this._cssColorDrafts.keys()) if (key.startsWith('segment-')) this._cssColorDrafts.delete(key);
    }
    this._config = next;
    this._paintScaleStateSignature = null;
    this._forceTargetSync = options.forceTargetSyncScope?.type === 'card';
    if (options.syncTargetControls && this._canPerformDomWork()) this._syncTargetControls();
    else if (options.paletteEdit) {
      const synchronize = () => {
        if (!this._canPerformDomWork()) return;
        this._syncControls();
        this._applyPendingPaletteFocus();
      };
      const pointerTarget = options.paletteAction ? null : this.shadowRoot?.querySelector(':active');
      if (this._canPerformDomWork() && pointerTarget !== options.paletteSource
        && !deferPaletteSyncUntilClick(null, synchronize, this.shadowRoot, this)) synchronize();
    }
    else this._requestRender();
    this.dispatchEvent(new CustomEvent('config-changed', {
      bubbles: true, composed: true, detail: { config: cloneDeep(next) },
    }));
    return true;
  }

  _handleField(event) {
    const target = event.target;
    // Replacing focused native controls can dispatch change from the old DOM.
    if (this._isRendering || this._configReplaced || !canAuthorControl(target, this.shadowRoot)) return;
    if (event.type === 'input' && target?.type === 'checkbox' && (target.dataset.paintProperty || target.dataset.paintEnabled)) return;
    // Picker input/change events are internal; HA's value-changed is authoritative.
    if (['HA-ENTITY-PICKER', 'HA-ENTITY-ATTRIBUTE-PICKER'].includes(target?.tagName) && event.type !== 'value-changed') return;
    if (this._numericDrafts.handle(event, this._isRendering)) return;
    const field = target?.dataset?.field?.replace(/-text-fallback$/, '');
    const kind = target?.dataset?.kind?.replace(/-text-fallback$/, '');
    const value = event.type === 'value-changed' ? event.detail?.value
      : target?.type === 'checkbox' ? target.checked : target?.value;
    if (!handleCssColorInput(target, this._cssColorDrafts, value)) return;
    if (field === 'feature-entity-override') {
      this._chooseEntity = !!value;
      if (!value) this._mutate(config => deletePathValue(config, ['entity']));
      this._requestRender();
      return;
    }
    if (kind === 'feature-entity-source') {
      const entity = typeof value === 'string' ? value.trim() : '';
      this._chooseEntity = false;
      this._mutate(config => entity ? setPathValue(config, ['entity'], entity) : deletePathValue(config, ['entity']));
      this._requestRender();
      return;
    }
    if (kind === 'feature-attribute') {
      this._mutate(config => {
        const attribute = typeof value === 'string' ? value.trim() : '';
        return attribute ? setPathValue(config, ['attribute'], attribute) : deletePathValue(config, ['attribute']);
      });
      return;
    }
    if (kind?.startsWith('generic-marker-')) {
      const markerId = target.closest?.('.generic-marker-item')?.dataset?.markerUiId;
      const ids = this._referenceMarkersSection._getGenericMarkerUiIds(root, this._referenceMarkersSection._getGenericMarkers(root).length);
      // Native blur/change can fire during structural replacement or reorder.
      // Its old row index must never write into a different current raw item.
      if (markerId && markerId !== ids[Number(target.dataset.markerIndex)]) return;
    }
    if (this._referenceMarkersSection.handleField({ target, kind, value })) return;
    if (handlePaintSectionEvent(this._paintSections, event)) {
      return;
    }
    if (handlePaintPresetControl(this._createSectionContext(), target, value, { eventType: event.type })) return;
    if (handlePaintPropertyControl(this._createSectionContext(), target, value)) return;
    if (this._needleSection.handleField({ field, kind, value }) || this._baselineSection.handleField({ field, kind, value }) || this._targetSection.handleField({ target, field, kind, value }) || this._extremaSection.handleField({ field, kind, value })) return;
    const context = this._createSectionContext();
    if (handleScaleField(context, { field, kind, value })) return;
    if (handleFormattingField(context, { field, kind, value })) return;
    handleBarAppearanceField(context, { field, kind, value }, { animation: true });
  }

  _entityDescription() {
    if (this._explicitEntity) return `Using explicit entity: ${this._explicitEntity}`;
    if (this._context.entity_id) return `Using parent card entity: ${this._context.entity_id}`;
    return 'An entity is required. Select an entity below.';
  }

  _renderEntitySection() {
    return `<div class="section">
      <div class="section-head"><h3>Entities</h3></div>
      <div id="feature-entity-status" class="section-note" role="status">${escapeAttribute(this._entityDescription())}</div>
      ${this._context.entity_id || this._explicitEntity ? `<div class="toggle">
        <input id="feature-entity-override" type="checkbox" data-field="feature-entity-override"${this._explicitEntity || this._chooseEntity ? ' checked' : ''}>
        <label for="feature-entity-override">Use explicit entity</label>
      </div>` : ''}
      ${this._showEntityPicker ? `<div class="field-row">
        <label for="feature-entity">Entity override</label>
        ${renderEntitySourceInput('feature-entity-source', 'feature', this._explicitEntity)}
      </div>` : ''}
      ${this._effectiveEntity ? `<div class="field-row">
        <label>Attribute</label>
        ${renderEntityAttributeInput('feature-attribute', null, this._config.attribute, this._effectiveEntity, this._hass).replace('data-kind="feature-attribute"', 'id="feature-attribute" data-kind="feature-attribute"')}
      </div>` : ''}
      <div class="field-row">
        <label for="formatting-unit">Unit</label>
        <input id="formatting-unit" type="text" data-field="formatting-unit" value="${escapeAttribute(getFormattingValue(this._createSectionContext(), root, 'unit'))}" placeholder="Entity unit" data-live-clear="true">
      </div>
    </div>`;
  }

  _renderCardGroup(options) { return renderCardGroup(options, this._expandedCardGroups.has(options.group)); }

  _toggleCardGroup(group) {
    const opening = !this._expandedCardGroups.has(group);
    setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, group, opening);
    if (opening && group === 'baseline') {
      applyEnabledPaintDisclosureDefaults(['above', 'below'].map(direction =>
        this.shadowRoot.querySelector(`#baseline-${direction}-paint-editor`)), (childGroup, expanded) =>
        setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, childGroup, expanded));
    } else if (opening && group === 'marker-target') {
      this._targetSection.applyContextualExpansion(root, this.shadowRoot, (childGroup, expanded) =>
        setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, childGroup, expanded));
    }
    this._syncDisclosures();
  }

  _syncDisclosures() {
    const summaries = {
      'target-above-segments': this._paintSections['target-above'].segments._getSegmentsSummary(root),
      'target-above-gradient-stops': this._paintSections['target-above'].gradientStops._getGradientStopsSummary(root),
      'target-below-segments': this._paintSections['target-below'].segments._getSegmentsSummary(root),
      'target-below-gradient-stops': this._paintSections['target-below'].gradientStops._getGradientStopsSummary(root),
      'marker-target': this._targetSection._getCardTargetMarkerSummary(),
      'marker-peak': this._extremaSection._getMarkerResetSummary('peak'),
      'marker-floor': this._extremaSection._getMarkerResetSummary('floor'),
      'generic-markers': this._referenceMarkersSection._getGenericMarkersSummary(root),
      baseline: this._baselineSection._getCardBaselineSummary(),
      segments: this._segmentsSection._getSegmentsSummary(root),
      'gradient-stops': this._gradientStopsSection._getGradientStopsSummary(root),
    };
    for (const { id } of BASELINE_PAINTS) {
      summaries[`${id}-segments`] = this._paintSections[id].segments._getSegmentsSummary(root);
      summaries[`${id}-gradient-stops`] = this._paintSections[id].gradientStops._getGradientStopsSummary(root);
    }
    for (const [group, summary] of Object.entries(summaries)) {
      const button = this.shadowRoot.querySelector(`#card-group-${group}`);
      const wrapper = button?.closest?.('.override-group');
      const expanded = this._expandedCardGroups.has(group);
      button?.setAttribute('aria-expanded', String(expanded));
      wrapper?.setAttribute('data-expanded', String(expanded));
      const title = this.shadowRoot.querySelector(`#card-group-${group}-title`);
      if (title?.textContent) title.textContent = `${expanded ? '▾' : '▸'} ${title.textContent.slice(2)}`;
      const label = this.shadowRoot.querySelector(`#card-group-${group}-summary`);
      if (label) label.textContent = summary;
      const body = wrapper?.querySelector('.override-group-body');
      if (body) body.style.display = expanded ? 'grid' : 'none';
    }
    for (const row of this.shadowRoot.querySelectorAll('.generic-marker-item')) {
      const expanded = this._referenceMarkersSection._expandedGenericMarkerUiIds.has(row.dataset.markerUiId);
      row.setAttribute('data-expanded', String(expanded));
      row.querySelector('.generic-marker-toggle').setAttribute('aria-expanded', String(expanded));
      row.querySelector('.generic-marker-body').style.display = expanded ? 'grid' : 'none';
    }
  }

  _captureFocus() {
    const active = this.shadowRoot.activeElement;
    if (!active) return null;
    const markerId = active.closest?.('.generic-marker-item')?.dataset?.markerUiId;
    const selector = active.id ? `#${active.id}`
      : active.dataset.field ? `[data-field="${active.dataset.field}"]`
      : active.dataset.kind ? `[data-kind="${active.dataset.kind}"]`
      : markerId && active.dataset.action ? `.generic-marker-item[data-marker-ui-id="${markerId}"] [data-action="${active.dataset.action}"]` : active.dataset.action ? `[data-action="${active.dataset.action}"]` : null;
    const rowSelector = selector && active.dataset.kind ? `${selector}${indexedControlSuffix(active.dataset)}` : selector;
    return captureFocusState(this, active, rowSelector);
  }

  _focusPaletteControl(selector, { immediate = false } = {}) {
    if (immediate) this.shadowRoot?.querySelector(selector)?.focus?.({ preventScroll: true });
    else this._pendingPaletteFocus = selector;
  }

  _applyPendingPaletteFocus() {
    if (!this._pendingPaletteFocus) return;
    const selector = this._pendingPaletteFocus;
    this._pendingPaletteFocus = null;
    this.shadowRoot.querySelector(selector)?.focus?.({ preventScroll: true });
  }

  _render(options = {}) {
    if (!this._canPerformDomWork()) return;
    const paletteValues = readPaintPalette(this._paintSections.bar, root);
    const markers = this._referenceMarkersSection._getGenericMarkers(root);
    const markerIds = this._referenceMarkersSection._getGenericMarkerUiIds(root, markers.length);
    const markerSignature = JSON.stringify(markers.map((marker, index) => [markerIds[index], this._referenceMarkersSection._getGenericMarkerSource(marker, root, index).mode]));
    const signature = JSON.stringify([
      !!(this._context.entity_id || this._explicitEntity), this._showEntityPicker,
      !!getFeatureScaleSource(this._config, 'min').entity, !!getFeatureScaleSource(this._config, 'max').entity,
      !!getFeatureBaselineSource(this._config).entity,
      !!customElements.get('ha-entity-picker'), !!customElements.get('ha-entity-attribute-picker'),
    ]);
    // Keep active controls mounted through their native input/change sequence.
    const activeField = this.shadowRoot.activeElement?.dataset?.field;
    const activeKind = this.shadowRoot.activeElement?.dataset?.kind;
    const defer = !this._configReplaced && (activeKind?.endsWith('-text-fallback') || activeField?.endsWith('-text-fallback')
      || activeField === 'feature-entity-override' && !this._context.entity_id && !this._explicitEntity
    );
    const structureChanged = signature !== this._structureSignature || markerSignature !== this._referenceStructureSignature;
    if (!defer && structureChanged
      && deferPaletteSyncUntilClick(null, () => this._requestRender(options), this.shadowRoot, this)) return;
    let replaceReferences = false;
    if (markerSignature !== this._referenceStructureSignature && !defer) {
      this._isRendering = true;
      try { replaceReferences = !this._referenceMarkersSection.syncStructure(root); }
      finally { this._isRendering = false; }
    }
    if ((signature !== this._structureSignature || replaceReferences) && !defer) {
      const focus = this._captureFocus();
      const context = this._createSectionContext();
      this._isRendering = true;
      try {
      const html = `<style>${editorStyles}
        :host { container-type: inline-size; }
        @container (max-width: 320px) {
          .generic-marker-header { flex-wrap: wrap; }
          .generic-marker-toggle { flex-basis: 100%; }
          .generic-marker-actions { width: 100%; }
          .generic-marker-actions button { flex: 1 1 auto; }
          .generic-marker-pair, .generic-marker-options { grid-template-columns: minmax(0, 1fr); }
        }
        .inline-row { grid-template-columns: repeat(auto-fit, minmax(min(160px, 100%), 1fr)); }
        .section-note { overflow-wrap: anywhere; }
        ha-entity-picker { display: block; min-width: 0; max-width: 100%; }
      </style><div class="editor">
        ${this._renderEntitySection()}
        ${renderScaleSection(context, root)}
        ${renderMarkersSection({
          renderGroup: options => this._renderCardGroup(options),
          target: { summary: this._targetSection._getCardTargetMarkerSummary(), content: this._targetSection.render(root, this._targetRenderOptions(root)) },
          peak: { summary: this._extremaSection._getMarkerResetSummary('peak'), content: this._extremaSection.render(root, 'peak') },
          floor: { summary: this._extremaSection._getMarkerResetSummary('floor'), content: this._extremaSection.render(root, 'floor') },
          references: { summary: this._referenceMarkersSection._getGenericMarkersSummary(root), content: this._referenceMarkersSection.render(root) },
        })}
        ${renderBarAppearanceSection(context, root, () => `${this._baselineSection.render(root, options => this._renderCardGroup(options), {
          root: this.shadowRoot, registry: this._paintPresetRegistry,
          paletteValues: (paintScope, direction) => readPaintPalette(this._paintSections[`baseline-${direction}`], paintScope),
          paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)),
        })}${this._needleSection.render(root)}`, { animation: true, root: this.shadowRoot, paintPresetRegistry: this._paintPresetRegistry,
          paletteValues,
          paintChildren: () => renderPaintPalette(this._paintSections.bar, root, opts => this._renderCardGroup(opts)),
        })}
        ${renderFormattingSection(context, root, { includeUnit: false })}
      </div>`;
      const active = this.shadowRoot.activeElement;
      if (!this._configReplaced && active?.type === 'number' && active.dataset.liveClear === 'true') {
        const template = this.ownerDocument.createElement('template');
        template.innerHTML = html;
        this._numericDrafts.transfer(active, template.content);
        this.shadowRoot.replaceChildren(template.content);
      } else this.shadowRoot.innerHTML = html;
      } finally { this._isRendering = false; }
      this._structureSignature = signature;
      this._syncControls(options);
      restoreFocusState(this.shadowRoot, focus);
    } else {
      this._syncControls(options);
    }
    if (!defer) this._referenceStructureSignature = markerSignature;
    this._applyPendingPaletteFocus();
    if (this._pendingReferenceFocusId) {
      const heading = this.shadowRoot.querySelector(`.generic-marker-item[data-marker-ui-id="${this._pendingReferenceFocusId}"] .generic-marker-toggle`);
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      this._pendingReferenceFocusId = null;
    }
    this._configReplaced = false;
    this._primeStateDependentSignatures();
  }

  _syncControls(options = {}) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const activePaintControl = options.deferActivePointerSync
      ? this.shadowRoot.querySelector('.paint-editor :active') : null;
    if (activePaintControl
      && deferPaletteSyncUntilClick(activePaintControl, () => this._syncControls(options), this.shadowRoot, this)) return;
    for (const picker of this.shadowRoot.querySelectorAll('ha-entity-picker')) {
      if (!picker._sbcpEntityChangeHandler && typeof picker.addEventListener === 'function') {
        picker._sbcpEntityChangeHandler = event => {
          if (!event.detail || !Object.prototype.hasOwnProperty.call(event.detail, 'value')) return;
          event._sbcpEntityPickerHandled = true;
          this._handleField(event);
        };
        picker.addEventListener('value-changed', picker._sbcpEntityChangeHandler);
      }
    }
    const context = this._createSectionContext();
    const colorOptions = { cssColorDrafts: this._cssColorDrafts, replaced: this._configReplaced };
    syncBarPaintEditor(this.shadowRoot, context, root, readPaintPalette(this._paintSections.bar, root),
      { numericDrafts: this._numericDrafts, ...colorOptions, registry: this._paintPresetRegistry });
    const needle = this._needleSection._getEffectiveScopedNeedleConfig(root);
    syncColorInput(this.shadowRoot, 'bar-needle-color', needle.color, '#ffffff', colorOptions);
    for (const key of ['peak', 'floor']) {
      const marker = { ...this._extremaSection._getMarkerConfig(root, key), ...this._extremaSection._getEffectiveMarkerExtras(root, key) };
      syncColorInput(this.shadowRoot, `${key}-color`, marker.color, key === 'peak' ? '#888' : '#888888', colorOptions);
    }
    const baselinePaletteValues = readDirectionalPaintPalettes(this._paintSections, 'baseline', root);
    this._baselineSection.syncPaintEditors(this.shadowRoot, root, baselinePaletteValues, this._paintPresetRegistry,
      { numericDrafts: this._numericDrafts, ...colorOptions,
        paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)) });
    const rowOptions = { deferActivePointerSync: options.deferActivePointerSync };
    syncDirectionalPaintRows(this._paintSections, 'baseline', root, rowOptions);
    this._targetSection.syncControls(this.shadowRoot, root, { ...this._targetRenderOptions(root),
      numericDrafts: this._numericDrafts, cssColorDrafts: this._cssColorDrafts,
      replaced: this._configReplaced || this._forceTargetSync });
    this._forceTargetSync = false;
    syncDirectionalPaintRows(this._paintSections, 'target', root, rowOptions);
    const segmentsRebuilt = this._segmentsSection.syncRows(root, rowOptions);
    const gradientStopsRebuilt = this._gradientStopsSection.syncRows(root, rowOptions);
    const paletteRoot = this._segmentsSection._getPaletteRoot(root);
    const values = {
      'scale-min': getFeatureScaleSource(this._config, 'min').fixed,
      'scale-max': getFeatureScaleSource(this._config, 'max').fixed,
      'scale-direction': getDirectionSelection(context, root, ['scale', 'direction']),
      'bar-direction': getDirectionSelection(context, root, ['bar', 'direction']),
      'bar-needle-mode': this._needleSection._getScopedNeedleConfig(root).mode === 'enabled',
      'baseline-value': formatScaleValueInput(getFeatureBaselineSource(this._config)),
      'formatting-unit': getFormattingValue(context, root, 'unit'),
      'formatting-decimal': getFormattingValue(context, root, 'decimal'),
    };
    for (const key of ['peak', 'floor']) {
      const marker = this._extremaSection._getMarkerConfig(root, key);
      const label = this._extremaSection._getBuiltinMarkerLabelOptions(root, key);
      Object.assign(values, {
        [`${key}-window`]: this._extremaSection._getEffectiveMarkerExtras(root, key).window,
        [`${key}-window-entity`]: this._extremaSection._getEffectiveMarkerExtras(root, key).windowEntity ?? '',
        [`${key}-direction`]: this._extremaSection._getEffectiveMarkerDirection(root, key),
        [`${key}-label-text`]: label.text,
        [`${key}-label-precision`]: label.precision,
      });
      for (const [suffix, checked] of [['show', marker.mode === 'enabled'], ['label-show', label.show],
        ['label-show-value', label.showValue], ['label-show-unit', label.showUnit]]) {
        const control = this.shadowRoot.querySelector(`#${key}-${suffix}`);
        if (control) control.checked = checked;
      }
    }
    for (const [field, value] of Object.entries(values)) {
      const control = this.shadowRoot?.querySelector(`[data-field="${field}"]`);
      if (control && /^(peak|floor)-window$/.test(field) && control.options
        && ![...control.options].some(option => option.value === String(value))) control.innerHTML = renderWindowOptions(value);
      if (control?.dataset?.liveClear === 'true') {
        this._numericDrafts.sync(control, value, undefined, this._configReplaced);
        continue;
      }
      if (control && (control !== this.shadowRoot.activeElement || this._configReplaced)) {
        if (control.type === 'checkbox') control.checked = !!value;
        else control.value = String(value);
      }
    }
    for (const [id, checked] of [['baseline-show', this._baselineSection._getBaselineShow(root)]]) {
      const control = this.shadowRoot.querySelector(`#${id}`);
      if (control) control.checked = checked;
    }
    for (const [section, rebuilt] of [[this._segmentsSection, segmentsRebuilt], [this._gradientStopsSection, gradientStopsRebuilt]]) {
      const segment = section === this._segmentsSection;
      const rows = segment ? section._getScopedSegmentsValue(root) : section._getScopedGradientStopsValue(root);
      for (const field of segment ? ['from', 'to'] : ['pos']) {
        for (const control of paletteRoot?.querySelectorAll(`input[data-kind="${segment ? 'segment' : 'gradient'}-${field}"]`) ?? []) {
          const index = Number(control.dataset.index), row = rows[index];
          if (!row) continue;
          const value = segment ? section._getSegmentBoundaryText(root, index, field, row[field])
            : section._getGradientStopPosText(root, index, row.pos ?? '');
          if (rebuilt) control.value = value ?? '';
        }
      }
    }
    this._referenceMarkersSection.syncControls(this._hass, this._configReplaced, root, { numericDrafts: this._numericDrafts, cssColorDrafts: this._cssColorDrafts });
    const animated = this.shadowRoot.querySelector('#bar-animated');
    if (animated) animated.checked = getBarAnimatedValue(context, root);
    const override = this.shadowRoot.querySelector('#feature-entity-override');
    if (override) override.checked = !!this._explicitEntity || this._chooseEntity;
    const status = this.shadowRoot.querySelector('#feature-entity-status');
    if (status) status.textContent = this._entityDescription();
    for (const [kind, value, label, id] of [
      ['feature-entity-source', this._explicitEntity, 'Entity override', 'feature-entity'],
      ['scale-min-entity-source', getFeatureScaleSource(this._config, 'min').entity, 'Min entity', 'feature-scale-min-entity'],
      ['baseline-entity-source', getFeatureBaselineSource(this._config).entity, 'Baseline entity', 'feature-baseline-entity'],
      ['scale-max-entity-source', getFeatureScaleSource(this._config, 'max').entity, 'Max entity', 'feature-scale-max-entity'],
    ]) {
      for (const tag of ['input', 'ha-entity-picker']) {
        for (const control of this.shadowRoot.querySelectorAll(`${tag}[data-kind="${kind}"]`)) {
          control.id = id;
          control.setAttribute('aria-label', label);
          if (kind === 'feature-entity-source') {
            control.setAttribute('aria-describedby', 'feature-entity-status');
            control.setAttribute('aria-required', this._effectiveEntity ? 'false' : 'true');
          }
          if (control !== this.shadowRoot.activeElement || this._configReplaced) control.value = value;
          if (tag === 'ha-entity-picker') {
            control.hass = this._hass;
            control.label = label;
            control.allowCustomEntity = true;
          }
        }
      }
    }
    const sourceForKind = kind => {
      if (kind === 'scale-min-attribute') return { entity: getFeatureScaleSource(this._config, 'min').entity, attribute: getFeatureScaleSource(this._config, 'min').attribute, label: 'Min attribute' };
      if (kind === 'scale-max-attribute') return { entity: getFeatureScaleSource(this._config, 'max').entity, attribute: getFeatureScaleSource(this._config, 'max').attribute, label: 'Max attribute' };
      if (kind === 'baseline-attribute') return { entity: getFeatureBaselineSource(this._config).entity, attribute: getFeatureBaselineSource(this._config).attribute, label: 'Baseline attribute' };
      return null;
    };
    for (const control of this.shadowRoot.querySelectorAll('[data-kind$="-attribute"]')) {
      let source = control.dataset.kind === 'feature-attribute'
        ? { entity: this._effectiveEntity, attribute: this._config.attribute ?? '', label: 'Entity attribute' }
        : sourceForKind(control.dataset.kind);
      if (!source) continue;
      if (control !== this.shadowRoot.activeElement || this._configReplaced) control.value = source.attribute ?? '';
      if (control.tagName === 'HA-ENTITY-ATTRIBUTE-PICKER') {
        control.hass = this._hass;
        control.entityId = source.entity || undefined;
        if (control !== this.shadowRoot.activeElement || this._configReplaced) control.value = source.attribute ?? '';
        control.label = source.label;
        control.allowCustomValue = true;
        const attrs = this._hass?.states?.[source.entity]?.attributes ?? {};
        control.hideAttributes = Object.entries(attrs).filter(([, item]) => !['string', 'number', 'boolean'].includes(typeof item)).map(([key]) => key);
      } else if (control.list) {
        control.list.innerHTML = getEntityAttributeSuggestions(this._hass, source.entity).map(key => `<option value="${escapeAttribute(key)}"></option>`).join('');
      }
    }
    this._syncDisclosures();
    this._numericDrafts.apply(this.shadowRoot);
    syncCssColorDrafts(this.shadowRoot, this._cssColorDrafts);
  }

  _syncTargetControls() {
    this._targetSection.syncControls(this.shadowRoot, root, { ...this._targetRenderOptions(root),
      numericDrafts: this._numericDrafts, cssColorDrafts: this._cssColorDrafts,
      replaced: this._configReplaced || this._forceTargetSync });
    this._forceTargetSync = false;
    const summary = this.shadowRoot.querySelector('#card-group-marker-target-summary');
    if (summary) summary.textContent = this._targetSection._getCardTargetMarkerSummary();
  }

  _targetRenderOptions(scope) {
    return { root: this.shadowRoot, registry: this._paintPresetRegistry, entityInputId: 'feature-target-entity',
      paletteValues: readDirectionalPaintPalettes(this._paintSections, 'target', scope),
      paintChildren: directionalPaintChildren(this._paintSections, 'target', opts => this._renderCardGroup(opts)) };
  }
}

import { normalizeBarConfig, normalizeCardConfig, normalizeScaleConfig, normalizeStructuredResolvableValue, normalizeMarkerDirection, normalizeTargetMarkerShape } from '../config/normalize.js';
import { validateNormalizedConfig } from '../config/validate.js';
import { getNumericValue, getResolvedScale } from '../config/resolve.js';
import { isPaintPresetCompatible } from '../view-model/paint-preset-resolver.js';
import {
  cloneContainer, cloneDeep, serializeConfig, isObject, hasExplicitOverrideValue, hasResolvableOverride, getEffectiveDisplayValue,
  setPathValue, deletePathValue, getPathValue, hasPath,
  normalizeTextValue, normalizeOptionalEnabled, normalizeNumberValue, normalizeDecimalValue,
  getScopedPath, normalizePath, removePathsFromTarget, pruneEmptyObjectsInTarget,
} from './shared/editor-config.js';
import {
  renderEntityAttributeInput, renderEntityInput, renderEntitySourceInput, renderBuiltinMarkerLabelControls,
  renderWindowOptions, renderWindowHelperOptions, escapeAttribute, isHexColorValue, expandHexColor,
  normalizeColorComparisonValue, renderColorInput, formatScaleValueInput, getEntityAttributeSuggestions,
  handleCssColorInput, syncColorInput, syncCssColorDrafts, cssColorDraftKeyFor,
} from './shared/editor-controls.js';
import { editorStyles } from './shared/editor-styles.js';
import { applyEnabledPaintDisclosureDefaults, handlePaintDisclosureClick, renderCardGroup, renderMarkersSection, setDisclosureExpanded } from './shared/editor-disclosures.js';
import { NumericInputDrafts, draftKeyFor } from './shared/editor-numeric-drafts.js';
import { indexedControlSuffix, captureViewport, restoreViewport, captureFocusState, restoreFocusState } from './shared/interaction-state.js';
import { EditorBarSession } from './shared/editor-session.js';
import { buildBarSequence, writeBarOrder, writeComponentOrder } from './shared/editor-bar-order.js';
import { placeKeyedRows, keyedRow } from './shared/keyed-rows.js';
import { createEditorReorderController } from './shared/editor-reorder.js';
import { buildBarDescriptors } from '../view-model/bar-descriptor.js';
import { cancelDeferredPaletteSyncs, deferPaletteSyncUntilClick, trackPalettePointerSync } from './shared/palette-section.js';
import { releasePaintPresetConsumer, syncPaintPresetConsumer } from '../dashboard/paint-preset-consumer.js';

import {
  getScaleFixedValue, getScaleEntityValue, setScalePart,
  clearScaleOverride, getScaleOverrideSummary, hasScaleOverride, renderScaleSection, handleScaleField,
} from './sections/scale.js';
import {
  getFormattingValue, getEffectiveFormattingValue, setFormattingUnit, setFormattingDecimal,
  clearFormattingOverride, hasFormattingOverride, getFormattingSummary,
  renderFormattingSection, handleFormattingField,
} from './sections/formatting.js';

import {
  getFillStyleFromColorMode, getFillStyleValue, getEffectiveFillStyleValue,
  getBarColorValue, getEffectiveBarColorValue, setBarFillStyle, setBarColor,
  getBarSolidFillValue, getEffectiveBarSolidFillValue, setBarSolidFill,
  clearBarAppearanceOverride, hasBarAppearanceOverride, getBarAppearanceSummary, getBarAnimatedValue,
  renderBarAppearanceSection, handleBarAppearanceField, getBarPaintEditorState,
  syncBarPaintEditor, clearBarPaintPropertyOverride,
} from './sections/bar-appearance.js';

import { createBarPaintBindings, usesGroupedBarPaint, prepareBarPaintSegments } from './shared/bar-paint-bindings.js';
import { renderPaintEditor, renderPaletteFields, syncPaintEditor, describePaint } from './shared/paint-editor.js';
import { renderPaintSwatch, syncPaintSwatch, getPaintPreviewScale } from './shared/paint-swatch.js';
import { dynamicScaleStateSignature, syncDynamicPaintSwatches } from './shared/dynamic-paint-swatch.js';
import { resolvePaintEditorPaint } from './shared/paint-editor-paint.js';
import { BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT, BAR_PAINT, STACK_PAINT, COMPONENT_PAINT, PAINT_DESTINATIONS, createPaintInventory, preparePaintState } from '../view-model/paint-destinations.js';
import {
  collectInapplicableCardNotes,
  collectStackDiagnostics,
  getComponentBadge,
  getComponentSummary,
  getOccupiedAvailableSides,
  getStackSubtitle,
  mutateStackComponentField,
  mutateStackField,
  readStackSourceParts,
  renderDiagnosticNotes,
  renderStackBody,
  renderStackComponentRow,
  resolveAvailableConversionSide,
} from './sections/stack.js';
import { createDestinationBindings, getDestinationEditorState, handlePaintAction, handlePaintPresetControl, handlePaintPropertyControl, paintSourceSignature } from './shared/paint-destination.js';
import {
  createPaintSectionPair, paintSectionSelector, scopePaintSectionUi, readPaintPalette, readDirectionalPaintPalettes,
  renderPaintPalette, directionalPaintChildren, syncPaintSectionRows, syncDirectionalPaintRows, clearPaintSectionState,
  handlePaintPaletteEvent, handlePaintSectionEvent, invalidatePresetPaletteDrafts,
} from './shared/paint-sections.js';

function paletteComparableConfig(config) {
  let comparable = cloneDeep(config ?? {});
  const palettePaths = [
    ['bar', 'segments'], ['bar', 'gradient_stops'], ['bar', 'paint', 'segments'],
    ['bar', 'paint', 'gradient_stops'], ['bar', 'paint', 'preset'],
    ['segments'], ['severity'], ['gradient_stops'],
    ...[...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT].flatMap(destination => ['segments', 'gradient_stops', 'preset'].map(property => [...destination.path, property])),
  ];
  const stackPalettePaths = ['segments', 'gradient_stops', 'preset'].map(property => ['paint', property]);
  for (const path of palettePaths) comparable = deletePathValue(comparable, path);
  if (Array.isArray(comparable.entities)) {
    comparable.entities = comparable.entities.map(entity => {
      let paletteFreeEntity = entity;
      for (const path of palettePaths) paletteFreeEntity = deletePathValue(paletteFreeEntity, path);
      return paletteFreeEntity;
    });
  }
  if (Array.isArray(comparable.stacks)) {
    comparable.stacks = comparable.stacks.map(stack => {
      if (!isObject(stack)) return stack;
      let nextStack = stack;
      for (const path of stackPalettePaths) nextStack = deletePathValue(nextStack, path);
      if (Array.isArray(nextStack.components)) {
        nextStack.components = nextStack.components.map(comp => {
          if (!isObject(comp)) return comp;
          let nextComp = comp;
          for (const path of stackPalettePaths) nextComp = deletePathValue(nextComp, path);
          return nextComp;
        });
      }
      return nextStack;
    });
  }
  return comparable;
}

function withoutTarget(config) {
  const strip = value => Object.fromEntries(Object.entries(value ?? {}).filter(([key]) =>
    !['target', 'target_entity', 'target_color', 'show_target_label', 'above_target_color'].includes(key)));
  const comparable = strip(config);
  if (Array.isArray(comparable.entities)) comparable.entities = comparable.entities.map(entry => typeof entry === 'string' ? entry : strip(entry));
  return comparable;
}

const STACK_PAINT_PARENT_PATHS = [BAR_PAINT.path, ...Object.values(BAR_PAINT.aliases).flat(), ['bar', 'segment_space']];

function stackPaintParentSignature(config) {
  const scale = normalizeScaleConfig(config, null);
  return serializeConfig([scale, scale.min.fixed_explicit, scale.max.fixed_explicit,
    STACK_PAINT_PARENT_PATHS.map(path => getPathValue(config, path))]);
}

function paletteSourceSignature(config, destination = BAR_PAINT) {
  return serializeConfig({
    root: paintSourceSignature(config, destination),
    entities: Array.isArray(config?.entities) ? config.entities.map(entity => paintSourceSignature(entity, destination)) : [],
  });
}

function stackPaletteSourceSignature(config, destination = STACK_PAINT) {
  return serializeConfig({
    cardBar: paintSourceSignature(config, BAR_PAINT),
    stacks: Array.isArray(config?.stacks) ? config.stacks.map(stack => {
      if (!isObject(stack)) return null;
      const base = [stack.mode ?? null, paintSourceSignature(stack, STACK_PAINT)];
      if (destination === COMPONENT_PAINT) {
        base.push(Array.isArray(stack.components)
          ? stack.components.map(comp => (isObject(comp) ? paintSourceSignature(comp, COMPONENT_PAINT) : null))
          : []);
      }
      return base;
    }) : [],
  });
}

import { NeedleSection } from './sections/needle.js';
import { BaselineSection } from './sections/baseline.js';
import { TargetSection } from './sections/target.js';
import { ExtremaSection, migrateExtremaConfig } from './sections/extrema.js';
import { ReferenceMarkersSection, getReferenceMarkerSource, getMarkerLabelSource } from './sections/reference-markers.js';
import {
  getDecorativeEffectsContextKey,
  handleDecorativeEffectsField,
  removeDashboardDecorativeEffects,
  renderDecorativeEffectsSection,
  syncDecorativeEffectsContext,
  syncDecorativeEffectsControls,
} from './sections/decorative-effects.js';
import { subscribeCalendarBoundary } from '../seasonal/calendar.js';
import { getBuiltinMarkerLabelOptions, setBuiltinMarkerLabelField, getEffectiveMarkerDirection, setMarkerDirection } from './shared/editor-marker-controls.js';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from './shared/resolvable-source.js';

export class SensorBarCardPlusEditor extends HTMLElement {

  get _genericMarkerUiIds() { return this._referenceMarkersSection._genericMarkerUiIds; }
  get _expandedGenericMarkerUiIds() { return this._referenceMarkersSection._expandedGenericMarkerUiIds; }
  get _nextGenericMarkerUiId() { return this._referenceMarkersSection._nextGenericMarkerUiId; }
  set _nextGenericMarkerUiId(value) { this._referenceMarkersSection._nextGenericMarkerUiId = value; }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    const barArrays = {
      segments: { write: (scope, rows, options, operation) => this._setScopedSegments(scope, rows,
        { ...options, paletteEdit: true, paletteAction: options?.paletteAction ?? operation?.type !== 'edit' }, operation) },
      gradient_stops: { write: (scope, rows, options) => this._setScopedGradientStops(scope, rows,
        { ...options, paletteEdit: true }) },
    };
    const ui = this._paletteUi();
    const targetUi = { ...ui, render: () => { this._syncTargetEditors(); this._applyPendingFocus(); } };
    const repeatedPaintUi = { ...ui, render: () => { this._syncStackPaintEditors(); this._applyPendingFocus(); } };
    this._paintSections = Object.fromEntries([...PAINT_DESTINATIONS, STACK_PAINT, COMPONENT_PAINT].map(destination => {
      const context = this._createSectionContext();
      const destinationUi = destination === TARGET_ABOVE_PAINT || destination === TARGET_BELOW_PAINT
        ? targetUi
        : (destination === STACK_PAINT || destination === COMPONENT_PAINT ? repeatedPaintUi : ui);
      const paletteUi = scopePaintSectionUi(this.shadowRoot, destinationUi, scope => paintSectionSelector(destination, scope));
      const sections = createPaintSectionPair(context, paletteUi, property => destination === BAR_PAINT ? barArrays[property] : {
        destination, autoEnds: property === 'segments',
        write: (scope, rows, options) => createDestinationBindings(context, scope, destination).set(property, rows, options),
      });
      return [destination.id, sections];
    }));
    this._segmentsSection = this._paintSections.bar.segments;
    this._gradientStopsSection = this._paintSections.bar.gradientStops;
    this._needleSection = new NeedleSection(this._createSectionContext());
    this._baselineSection = new BaselineSection(this._createSectionContext());
    this._targetSection = new TargetSection(this._createSectionContext());
    this._extremaSection = new ExtremaSection(this._createSectionContext());
    this._referenceMarkersSection = new ReferenceMarkersSection(this._createSectionContext(), {
      ...this._paletteUi(),
      render: (scope = { type: 'card' }) => {
        if (!this._canPerformDomWork()) return;
        let synced;
        this._isRendering = true;
        try { synced = this._referenceMarkersSection.syncStructure(scope); }
        finally { this._isRendering = false; }
        if (!synced) { this._render(); return; }
        this._referenceMarkersSection.syncControls(this._hass, false, scope);
        this._syncEntityPickers();
        this._numericDrafts.apply(this.shadowRoot);
      },
    });
    this._config = {};
    this._numericDrafts = new NumericInputDrafts();
    this._detachedNativeNumberBuffers = new Map();
    this._cssColorDrafts = new Map();
    this._expandedBarKey = null;
    this._expandedBarInitialized = false;
    this._addBarMenuOpen = false;
    this._stackIconCustomPending = new Set();
    this._stackCapacitySourceModes = new Map();
    this._stackComponentSourceModes = new Map();
    this._expandedStackComponents = new Set();
    this._visitedStackKeys = new Set();
    this._visitedComponentKeys = new Set();
    this._barSession = new EditorBarSession();
    this._draftConfig = {};
    this._pendingEmissions = [];
    this._hass = null;
    this._paintPresetHandle = null;
    this._paintPresetRegistry = { status: 'loading', presets: {} };
    this._decorativeEffectsContextKey = null;
    this._decorativeEffectsCalendarUnsubscribe = null;
    this._selectedPaintPresetName = null;
    this._paintPresetLibraryMessage = '';
    this._presetPaintSections = null;
    this._isRendering = false;
    this._renderScheduled = false;
    this._renderTimer = null;
    this._focusTimer = null;
    this._lifecycleManaged = false;
    this._editorConnected = false;
    this._lifecycleVersion = 0;
    this._themeVariableSignature = null;
    this._themeVariableSourceConfig = null;
    this._themeVariableNames = [];
    this._paintScaleStateSignature = null;
    this._windowHelperInventorySignature = null;
    this._windowHelperOptionsCache = new Map();
    this._scheduledRenderViewport = null;
    this._lastRenderedConfigJson = null;
    this._mountedDraftConfig = null;
    this._lastEmittedConfigJson = null;
    this._shadowListenersAttached = false;
    this._expandedEntityOverrides = new Set();
    this._entityIconCustomPending = new Set();
    this._expandedOverrideGroups = new Set();
    this._expandedCardGroups = new Set();
    this.shadowRoot.addEventListener('click', event => handlePaintDisclosureClick(this.shadowRoot, event,
      (group, expanded, button) => button?.dataset.action === 'toggle-override-group'
        ? setDisclosureExpanded(this.shadowRoot, this._expandedOverrideGroups,
          `${this._resolveOwnedBar(button)?.key ?? this._entityItemKey(button.dataset.index)}:${button.dataset.group}`, expanded, button)
        : setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, group, expanded)), true);
    this._pendingFocusSelector = null;
    this._pendingFocusViewport = null;
    this._reorderController = createEditorReorderController({
      root: this.shadowRoot,
      getList: () => this._getBarsList(),
      onDrop: (key, index) => this._moveBarToIndex(key, index),
    });
    this._componentReorderController = createEditorReorderController({
      root: this.shadowRoot,
      getList: () => this._getActiveStackComponentsList(),
      onDrop: (componentKey, index) => this._moveStackComponentToIndex(componentKey, index),
      itemSelector: '.stack-component-shell',
      handleSelector: '[data-action="drag-component"]',
      keyAttribute: 'componentKey',
    });
    this._boundHandleClick = (event) => this._handleClick(event);
    this._boundHandleChange = (event) => this._handleChange(event);
    this._boundHandleInput = (event) => this._handleInput(event);
    this._boundHandleValueChanged = (event) => this._handleValueChanged(event);
    this._boundHandleKeydown = (event) => this._handleKeydown(event);
    customElements.whenDefined?.('ha-entity-attribute-picker').then(() => {
      const upgrade = () => this._upgradeAttributePickers();
      if (deferPaletteSyncUntilClick(null, upgrade, this.shadowRoot, this)) return;
      upgrade();
    }).catch(() => {});
  }

  _captureControlFocus() {
    const active = this.shadowRoot?.activeElement;
    const selector = active?.id ? `#${active.id}`
      : active?.dataset?.kind ? `[data-kind="${active.dataset.kind}"]${indexedControlSuffix(active.dataset)}`
      : active?.dataset?.field ? `[data-field="${active.dataset.field}"]`
      : active?.dataset?.action ? `[data-action="${active.dataset.action}"]` : null;
    return captureFocusState(this, active, selector);
  }

  setConfig(config) {
    const migrated = migrateExtremaConfig(config ?? {});
    if (migrated) {
      this.setConfig(migrated);
      const signature = this._serializeConfig(migrated);
      Promise.resolve().then(() => {
        if (this._serializeConfig(this._draftConfig) === signature) this._emitConfigChanged({ preserveRawConfig: true });
      });
      return;
    }
    const nextConfig = this._cloneDeep(config ?? {});
    const nextConfigJson = this._serializeConfig(nextConfig);
    const currentConfigJson = this._serializeConfig(this._config);
    const currentDraftJson = this._serializeConfig(this._draftConfig);

    // HA supplies payloads without an origin token. Keep older payloads in the
    // bounded sequence so repeated echoes are suppressed until its latest ack.
    if (this._pendingEmissions.includes(nextConfigJson)) {
      if (this._pendingEmissions.at(-1) === nextConfigJson) {
        this._pendingEmissions.length = 0;
        this._config = nextConfig;
      }
      return;
    }

    if (nextConfigJson === currentConfigJson) {
      return;
    }

    if (nextConfigJson === currentDraftJson
      || nextConfigJson === this._lastEmittedConfigJson
      || this._getEmittedConfigJson(nextConfig) === this._getEmittedConfigJson(this._draftConfig)) {
      this._pendingEmissions.length = 0;
      this._config = nextConfig;
      return;
    }

    this._reorderController?.cancel();
    this._componentReorderController?.cancel();
    this._mountedDraftConfig = null;
    if (!this._canPerformDomWork()) {
      this._config = nextConfig;
      this._draftConfig = this._cloneDeep(nextConfig);
      this._lastEmittedConfigJson = null;
      this._lastRenderedConfigJson = null;
      this._segmentsSection.reset();
      this._gradientStopsSection.reset();
      for (const sections of Object.values(this._paintSections)) {
        sections.segments.reset();
        sections.gradientStops.reset();
      }
      this._referenceMarkersSection.reset();
      this._numericDrafts.reset();
      this._detachedNativeNumberBuffers.clear();
      this._cssColorDrafts.clear();
      this._pendingEmissions.length = 0;
      this._barSession.reset();
      this._expandedBarKey = null;
      this._expandedBarInitialized = false;
      this._visitedStackKeys.clear();
      this._visitedComponentKeys.clear();
      this._syncBarSession();
      return;
    }

    const restoringRenderedConfig = nextConfigJson === this._lastRenderedConfigJson;
    const reconcile = update => {
      if (!restoringRenderedConfig) return update();
      const focus = this._captureControlFocus();
      const viewport = focus ? null : captureViewport(this);
      update();
      if (focus) restoreFocusState(this.shadowRoot, focus);
      else restoreViewport(viewport);
    };
    const sourceChanged = paletteSourceSignature(nextConfig) !== paletteSourceSignature(this._config);
    let stackSourceChanged = false;
    for (const destination of [STACK_PAINT, COMPONENT_PAINT]) {
      const sections = this._paintSections[destination.id];
      const changed = stackPaletteSourceSignature(nextConfig, destination) !== stackPaletteSourceSignature(this._config, destination);
      if (changed) stackSourceChanged = true;
      for (const section of [sections.segments, sections.gradientStops]) {
        if (changed) section.reset(); else section.prepareExternalSync();
      }
    }
    const paletteOnlyReplacement = !sourceChanged && !stackSourceChanged && this.shadowRoot?.innerHTML
      && this._serializeConfig(paletteComparableConfig(nextConfig))
        === this._serializeConfig(paletteComparableConfig(this._config));
    this._segmentsSection.prepareExternalSync();
    this._gradientStopsSection.prepareExternalSync();
    for (const destination of [...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) {
      const sections = this._paintSections[destination.id];
      const changed = paletteSourceSignature(nextConfig, destination) !== paletteSourceSignature(this._config, destination);
      for (const section of [sections.segments, sections.gradientStops]) {
        if (changed) section.reset(); else section.prepareExternalSync();
      }
    }
    const targetOnlyReplacement = this.shadowRoot?.innerHTML && this._serializeConfig(withoutTarget(nextConfig))
      === this._serializeConfig(withoutTarget(this._config));
    if (paletteOnlyReplacement || targetOnlyReplacement) {
      this._lastEmittedConfigJson = null;
      this._pendingEmissions.length = 0;
      this._config = nextConfig;
      this._draftConfig = this._cloneDeep(nextConfig);
      this._barSession.ensure(this._rawEntityList(nextConfig), this._rawStackList(nextConfig));
      this._cssColorDrafts.clear();
      if (targetOnlyReplacement) this._numericDrafts.pruneMatching(
        key => /(?:^|::)target-/.test(key),
      );
      this._targetConfigReplaced = !!targetOnlyReplacement;
      reconcile(() => {
        this._syncPaintEditors({ replaced: true, skipStackPaintSync: targetOnlyReplacement });
        this._syncEntityPickers();
      });
      this._targetConfigReplaced = false;
      this._lastRenderedConfigJson = nextConfigJson;
      this._mountedDraftConfig = this._draftConfig;
      return;
    }

    this._lastEmittedConfigJson = null;
    this._entityIconCustomPending.clear();
    this._config = nextConfig;
    this._draftConfig = this._cloneDeep(nextConfig);
    this._pendingEmissions.length = 0;
    this._syncBarSession();
    if (sourceChanged) {
      this._segmentsSection.reset();
      this._gradientStopsSection.reset();
    }
    this._referenceMarkersSection.reset();
    this._numericDrafts.reset();
    this._detachedNativeNumberBuffers.clear();
    this._cssColorDrafts.clear();

    // In-place edits can leave the DOM different from the last rendered config.
    // Let a disclosure click finish safely before replacing the old controls.
    const lifecycleVersion = this._lifecycleVersion;
    const render = () => {
      if (lifecycleVersion !== this._lifecycleVersion) return;
      reconcile(() => this._render());
    };
    const disclosure = this.shadowRoot?.querySelector('[data-action="toggle-card-group"]:active');
    if (disclosure && deferPaletteSyncUntilClick(disclosure, render, this.shadowRoot, this)) return;
    render();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._canPerformDomWork()) return;
    this._ensureDecorativeEffectsCalendar();
    this._syncDecorativeEffectsContext();
    this._syncPaintPresetRegistry();
    if (!this.shadowRoot?.innerHTML) {
      this._render();
      return;
    }
    this._syncEntityPickers();
    this._syncWindowHelperOptions();
    this._syncEntityAttributePickers();
    this._syncActionSelectors();
    this._syncStateDependentEditorControls();
  }

  connectedCallback() {
    this._lifecycleManaged = true;
    this._editorConnected = true;
    this._ensureDecorativeEffectsCalendar();
    this._syncDecorativeEffectsContext();
    if (this._mountedDraftConfig !== this._draftConfig) this._render();
    else this._syncPaintEditors({ deferActivePointerSync: true });
    this._numericDrafts.apply(this.shadowRoot);
    syncCssColorDrafts(this.shadowRoot, this._cssColorDrafts);
    this._syncEntityPickers();
    this._syncWindowHelperOptions();
    this._syncEntityAttributePickers();
    this._syncActionSelectors();
    this._syncStateDependentEditorControls();
    this._syncPaintPresetRegistry();
    this._applyPendingFocus();
  }

  disconnectedCallback() {
    this._lifecycleManaged = true;
    this._editorConnected = false;
    this._lifecycleVersion += 1;
    if (this._renderTimer !== null) clearTimeout(this._renderTimer);
    if (this._focusTimer !== null) clearTimeout(this._focusTimer);
    this._renderTimer = null;
    this._focusTimer = null;
    this._renderScheduled = false;
    this._scheduledRenderViewport = null;
    this._reorderController?.cancel();
    this._componentReorderController?.cancel();
    this._detachAddBarMenuDocumentListeners();
    this._releaseDecorativeEffectsCalendar();
    cancelDeferredPaletteSyncs(this);
    releasePaintPresetConsumer(this);
  }

  _ensureDecorativeEffectsCalendar() {
    if (this._decorativeEffectsCalendarUnsubscribe || !this.isConnected) return;
    this._decorativeEffectsCalendarUnsubscribe = subscribeCalendarBoundary(() => {
      if (!this._canPerformDomWork()) return;
      this._syncDecorativeEffectsContext(true);
    });
  }

  _releaseDecorativeEffectsCalendar() {
    this._decorativeEffectsCalendarUnsubscribe?.();
    this._decorativeEffectsCalendarUnsubscribe = null;
    this._decorativeEffectsContextKey = null;
  }

  _canPerformDomWork() {
    if (this._lifecycleManaged) return this._editorConnected;
    if (this.ownerDocument?.defaultView?.customElements) return this.isConnected;
    return true;
  }

  _syncPaintPresetRegistry() {
    if (!this.isConnected || !this._hass?.connection) {
      releasePaintPresetConsumer(this, this._hass?.connection
        ? { status: 'loading', presets: {} }
        : { status: 'empty', presets: {}, diagnostic: { code: 'connection_unavailable' } });
      return;
    }
    syncPaintPresetConsumer(this, () => {
      this._syncPresetMasterControls();
      this._syncDecorativeEffectsControls();
      this._syncPaintEditors({ deferActivePointerSync: true });
    });
  }

  _syncDecorativeEffectsControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    syncDecorativeEffectsControls(this.shadowRoot, this._createSectionContext());
  }

  _syncDecorativeEffectsContext(force = false) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const key = getDecorativeEffectsContextKey(new Date(), this._hass?.locale);
    if (!force && key === this._decorativeEffectsContextKey) return;
    this._decorativeEffectsContextKey = key;
    syncDecorativeEffectsContext(this.shadowRoot, this._createSectionContext());
  }

  _syncPaintEditors(options = {}) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const lifecycleVersion = this._lifecycleVersion;
    const synchronize = () => {
      if (lifecycleVersion === this._lifecycleVersion) this._syncPaintEditors(options);
    };
    const activePaintControl = options.deferActivePointerSync
      ? this.shadowRoot.querySelector('.paint-editor :active') : null;
    if (activePaintControl && deferPaletteSyncUntilClick(activePaintControl, synchronize, this.shadowRoot, this)) return;
    const context = this._createSectionContext();
    const rowOptions = { deferActivePointerSync: options.deferActivePointerSync };
    const colorOptions = { cssColorDrafts: this._cssColorDrafts, replaced: options.replaced };
    const targetScope = options.paintScope ?? options.paletteScope ?? null;
    if (targetScope?.type === 'component') {
      const stackKey = targetScope.key ?? this._barSession.keyAt('stack', Number(targetScope.stackIndex));
      if (stackKey && targetScope.componentKey) {
        this._syncStackPaintEditors(colorOptions, { key: stackKey, componentKey: targetScope.componentKey });
      }
      return;
    }
    if (targetScope?.type === 'stack') {
      const stackKey = targetScope.key ?? this._barSession.keyAt('stack', Number(targetScope.index));
      if (stackKey) {
        this._syncStackPaintEditors(colorOptions, stackKey);
        const stackIndex = this._barSession.indexOf('stack', stackKey);
        if (stackIndex >= 0 && this._rawStackList()[stackIndex]?.mode === 'actual') {
          this._syncTargetControls({ type: 'stack', index: stackIndex, key: stackKey }, options);
        }
      }
      return;
    }
    const entityIndex = targetScope?.type === 'entity' ? this._resolveScopeIndex(targetScope) : -1;
    const scopes = targetScope?.type === 'entity'
      ? (entityIndex >= 0 ? [{ type: 'entity', index: entityIndex }] : [])
      : [{ type: 'card' }, ...this._getEntitiesValue().map((_, index) => ({ type: 'entity', index }))];
    for (const scope of scopes) {
      syncBarPaintEditor(this.shadowRoot, context, scope, this._paintPaletteValues(scope), {
        numericDrafts: this._numericDrafts, ...colorOptions, registry: this._paintPresetRegistry,
      });
      const baselinePalettes = readDirectionalPaintPalettes(this._paintSections, 'baseline', scope);
      this._baselineSection.syncPaintEditors(this.shadowRoot, scope, baselinePalettes, this._paintPresetRegistry,
        { numericDrafts: this._numericDrafts, ...colorOptions,
          paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)) });
      syncDirectionalPaintRows(this._paintSections, 'baseline', scope, rowOptions);
      this._syncTargetControls(scope, options);
      syncPaintSectionRows(this._paintSections.bar, scope, rowOptions);
    }
    if (!targetScope || targetScope.type === 'card') {
      this._syncPresetPaintEditor(colorOptions);
      if (!options.skipStackPaintSync) this._syncStackPaintEditors(colorOptions);
      this._rawStackList().forEach((stack, index) => {
        if (!this._isObject(stack) || stack.mode !== 'actual') return;
        const key = this._barSession.keyAt('stack', index);
        if (key) this._syncTargetControls({ type: 'stack', index, key }, options);
      });
    }
    this._syncStandaloneColorControls(colorOptions, scopes);
  }

  _preparedEditorPaint() {
    const registry = this._paintPresetRegistry;
    if (this._editorPaintCache?.config === this._draftConfig
      && this._editorPaintCache.registry === registry) return this._editorPaintCache.value;
    const normalized = normalizeCardConfig(this._draftConfig);
    const inventory = createPaintInventory(normalized);
    const prepared = preparePaintState(inventory, registry);
    const value = { normalized, prepared };
    this._editorPaintCache = { config: this._draftConfig, registry, value };
    return value;
  }

  _getValidationDiagnostics() {
    const { normalized } = this._preparedEditorPaint();
    if (this._editorValidationCache?.normalized === normalized) {
      return this._editorValidationCache.issues;
    }
    const validationResult = validateNormalizedConfig(normalized);
    const issues = [
      ...(validationResult?.errors ?? []),
      ...(validationResult?.warnings ?? []),
    ];
    this._editorValidationCache = { normalized, issues };
    return issues;
  }

  _syncStackDiagnostics(stackKey) {
    if (!this._canPerformDomWork() || !stackKey) return;
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    if (stackIndex < 0) return;
    const row = this._barRowByKey(stackKey);
    if (!row) return;
    const diagnostics = collectStackDiagnostics(this._getValidationDiagnostics(), stackIndex);
    const updateSlot = (el, issues) => {
      if (!el) return;
      const html = renderDiagnosticNotes(issues);
      if (el.innerHTML !== html) el.innerHTML = html;
    };
    updateSlot(row.querySelector('.stack-root-diagnostics'), diagnostics.stack);
    updateSlot(row.querySelector('.stack-capacity-root-diagnostics'), diagnostics.capacity.root);
    updateSlot(row.querySelector('.stack-capacity-side-diagnostics[data-capacity-side="positive"]'), diagnostics.capacity.positive);
    updateSlot(row.querySelector('.stack-capacity-side-diagnostics[data-capacity-side="negative"]'), diagnostics.capacity.negative);
    row.querySelectorAll('.stack-component-shell[data-component-key]').forEach(compRow => {
      const compKey = compRow.dataset.componentKey;
      const compIndex = this._barSession.componentIndexOf(stackKey, compKey);
      if (compIndex < 0) return;
      updateSlot(compRow.querySelector('.stack-component-diagnostics'), diagnostics.components.get(compIndex));
    });
  }

  _getStackPaintEditorState(scope, destination = STACK_PAINT) {
    const isComponent = destination === COMPONENT_PAINT || scope?.type === 'component';
    const stackScope = isComponent ? { type: 'stack', index: scope.stackIndex, key: scope.key } : scope;
    const index = this._resolveScopeIndex(stackScope);
    const stack = this._rawStackList()[index];
    if (!this._isObject(stack)) return null;
    const compIndex = isComponent
      ? (scope.componentKey ? this._barSession.componentIndexOf(stackScope.key, scope.componentKey) : Number(scope.index))
      : -1;
    const rawTarget = isComponent ? stack.components?.[compIndex] : stack;
    if (isComponent && !this._isObject(rawTarget)) return null;

    const { normalized, prepared } = this._preparedEditorPaint();
    const normalizedStack = normalized.stacks?.find(item => item.stack_index === index);
    const normalizedTarget = isComponent
      ? normalizedStack?.components?.find(item => item.index === compIndex)
      : normalizedStack;
    const scopeState = normalizedTarget ? prepared.scopes.get(normalizedTarget) : null;
    const dest = isComponent ? COMPONENT_PAINT : STACK_PAINT;
    const record = scopeState?.records?.get(dest.id);
    if (!record) return null;
    const parentScopeState = isComponent
      ? (normalizedStack ? prepared.scopes.get(normalizedStack) : null)
      : prepared.root;
    const parentRecord = parentScopeState?.records?.get(isComponent ? STACK_PAINT.id : BAR_PAINT.id);
    const rawPaint = this._isObject(rawTarget.paint) ? rawTarget.paint : null;
    const overrides = rawPaint
      ? Object.fromEntries(['preset', 'fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops', 'opacity']
        .map(property => [property, Object.prototype.hasOwnProperty.call(rawPaint, property)]))
      : {};
    const proportional = stack.mode === 'proportional';
    const anchorSpace = proportional ? 'composition' : 'scale';
    const resolvedScale = proportional
      ? { min: 0, max: 100 }
      : getResolvedScale(this._hass, normalizedStack?.scale);
    const scale = {
      minValue: resolvedScale.min,
      maxValue: resolvedScale.max,
      scaleDirection: normalizedStack?.scale?.direction ?? 'normal',
    };
    const presetReference = record.presetReference;
    const ownPreset = rawPaint && Object.prototype.hasOwnProperty.call(rawPaint, 'preset') ? rawPaint.preset : undefined;
    const presetInherited = ownPreset === undefined && !record.authored && presetReference === parentRecord?.presetReference;
    const registryPresets = this._paintPresetRegistry?.presets ?? {};
    const presetOptions = Object.keys(registryPresets)
      .filter(name => name.trim() && isPaintPresetCompatible(this._cloneDeep(registryPresets[name]), anchorSpace))
      .map(name => ({ value: name, label: name }));
    const presetName = String(presetReference ?? '');
    const conflicts = this._paintPresetRegistry?.conflicts;
    const conflictCount = conflicts && Object.hasOwn(conflicts, presetName) ? conflicts[presetName] : 0;
    if (presetReference !== undefined && presetReference !== null
      && !presetOptions.some(option => option.value === presetName)) {
      const existsInRegistry = Object.hasOwn(registryPresets, presetName);
      const incompatible = existsInRegistry
        && !isPaintPresetCompatible(this._cloneDeep(registryPresets[presetName]), anchorSpace);
      const statusLabel = conflictCount > 1
        ? 'conflict'
        : (incompatible ? 'incompatible' : 'unavailable');
      presetOptions.push({
        value: presetName,
        label: `${String(presetName || '(empty name)')} (${statusLabel})`,
        disabled: incompatible,
      });
    }
    const hasLocalOverrides = ['fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops', 'opacity']
      .some(property => overrides[property]);
    const canReapplyPreset = typeof ownPreset === 'string' && ownPreset.trim() !== '' && hasLocalOverrides;
    const resolvedScope = isComponent
      ? { type: 'component', stackIndex: index, index: compIndex, key: stackScope.key, componentKey: scope.componentKey }
      : { type: 'stack', index, key: stackScope.key };
    return {
      bindings: createDestinationBindings(this._createSectionContext(), resolvedScope, dest),
      paint: record.paint,
      enabled: true,
      destination: dest.id,
      inherited: !record.authored,
      resetDisabled: !record.authored,
      presetReference,
      presetInherited,
      presetEntity: true,
      presetInheritedReference: parentRecord?.presetReference,
      presetOptions,
      overrides,
      canReapplyPreset,
      sources: record.provenance,
      diagnostics: record.diagnostics,
      registryStatus: this._paintPresetRegistry?.status ?? 'loading',
      scale,
      previewScale: getPaintPreviewScale(record.paint, scale),
    };
  }

  _shouldMountStackPaintPalette(key) {
    if (!key) return false;
    if (key === this._expandedBarKey || this._visitedStackKeys.has(key)) return true;
    return this.shadowRoot?.querySelector(`#stack-${key}-paint-editor`)?.open === true;
  }

  _shouldMountComponentPaintPalette(stackKey, componentKey) {
    if (!stackKey || !componentKey) return false;
    const compoundKey = `${stackKey}:${componentKey}`;
    if ((stackKey === this._expandedBarKey || this._visitedStackKeys.has(stackKey))
      && (this._expandedStackComponents.has(compoundKey) || this._visitedComponentKeys.has(compoundKey))) {
      return true;
    }
    return this.shadowRoot?.querySelector(`#stack-${stackKey}-component-${componentKey}-paint-editor`)?.open === true;
  }

  _hydrateStackPaintPalette(key) {
    if (!key) return false;
    this._visitedStackKeys.add(key);
    const editorEl = this.shadowRoot?.querySelector(`#stack-${key}-paint-editor`);
    const placeholder = editorEl?.querySelector('.paint-palette-lazy');
    if (!placeholder) return false;
    const index = this._barSession.indexOf('stack', key);
    if (index < 0 || !this._isObject(this._rawStackList()[index])) return false;
    const scope = { type: 'stack', index, key };
    const state = this._getStackPaintEditorState(scope, STACK_PAINT);
    if (!state) return false;
    const paletteFields = renderPaintPalette(
      this._paintSections.stack,
      scope,
      opts => this._renderCardGroup({ ...opts, group: `stack-${key}-paint-${opts.group}` }),
      { paintState: state },
    );
    const template = this.ownerDocument.createElement('template');
    template.innerHTML = renderPaletteFields(paletteFields, { ...state, fields: {} });
    placeholder.replaceWith(template.content);
    this._numericDrafts.apply(editorEl);
    return true;
  }

  _hydrateComponentPaintPalette(stackKey, componentKey) {
    if (!stackKey || !componentKey) return false;
    this._visitedStackKeys.add(stackKey);
    this._visitedComponentKeys.add(`${stackKey}:${componentKey}`);
    const editorEl = this.shadowRoot?.querySelector(`#stack-${stackKey}-component-${componentKey}-paint-editor`);
    const placeholder = editorEl?.querySelector('.paint-palette-lazy');
    if (!placeholder) return false;
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const compIndex = this._barSession.componentIndexOf(stackKey, componentKey);
    const stack = this._rawStackList()[stackIndex];
    if (stackIndex < 0 || compIndex < 0 || !this._isObject(stack?.components?.[compIndex])) return false;
    const scope = { type: 'component', stackIndex, index: compIndex, key: stackKey, componentKey };
    const state = this._getStackPaintEditorState(scope, COMPONENT_PAINT);
    if (!state) return false;
    const paletteFields = renderPaintPalette(
      this._paintSections.component,
      scope,
      opts => this._renderCardGroup({ ...opts, group: `stack-${stackKey}-comp-${componentKey}-paint-${opts.group}` }),
      { paintState: state },
    );
    const template = this.ownerDocument.createElement('template');
    template.innerHTML = renderPaletteFields(paletteFields, { ...state, fields: {} });
    placeholder.replaceWith(template.content);
    this._numericDrafts.apply(editorEl);
    return true;
  }

  _renderStackPaintEditor(stack, index, key) {
    const scope = { type: 'stack', index, key };
    const state = this._getStackPaintEditorState(scope, STACK_PAINT);
    if (!state) return '';
    const id = `stack-${key}-paint-editor`;
    const fields = {
      preset: { id: `stack-${key}-paint-preset`, kind: 'stack-paint-preset' },
      fill_style: { id: `stack-${key}-paint-fill-style`, kind: 'stack-paint-fill_style' },
      color: { id: `stack-${key}-paint-color`, kind: 'stack-paint-color' },
      solid_fill: { id: `stack-${key}-paint-solid-fill`, kind: 'stack-paint-solid_fill' },
      opacity: { id: `stack-${key}-paint-opacity`, kind: 'stack-paint-opacity' },
    };
    const mountPalette = this._shouldMountStackPaintPalette(key);
    const paletteFields = mountPalette
      ? renderPaintPalette(
        this._paintSections.stack,
        scope,
        opts => this._renderCardGroup({ ...opts, group: `stack-${key}-paint-${opts.group}` }),
        { paintState: state },
      )
      : null;
    return renderPaintEditor({
      ...state,
      id,
      root: this.shadowRoot,
      fields,
      scopeKind: 'stack',
      scopeKey: key,
      resetLabel: 'Reset Stack paint',
      paletteFields,
      paletteContent: mountPalette ? '' : '<div class="paint-palette-lazy" data-lazy-palette="stack"></div>',
    });
  }

  _renderComponentPaintEditor(stack, stackIndex, stackKey, componentIndex, componentKey) {
    const scope = { type: 'component', stackIndex, index: componentIndex, key: stackKey, componentKey };
    const state = this._getStackPaintEditorState(scope, COMPONENT_PAINT);
    if (!state) return '';
    const id = `stack-${stackKey}-component-${componentKey}-paint-editor`;
    const fields = {
      preset: { id: `stack-${stackKey}-comp-${componentKey}-paint-preset`, kind: 'component-paint-preset' },
      fill_style: { id: `stack-${stackKey}-comp-${componentKey}-paint-fill-style`, kind: 'component-paint-fill_style' },
      color: { id: `stack-${stackKey}-comp-${componentKey}-paint-color`, kind: 'component-paint-color' },
      solid_fill: { id: `stack-${stackKey}-comp-${componentKey}-paint-solid-fill`, kind: 'component-paint-solid_fill' },
      opacity: { id: `stack-${stackKey}-comp-${componentKey}-paint-opacity`, kind: 'component-paint-opacity' },
    };
    const mountPalette = this._shouldMountComponentPaintPalette(stackKey, componentKey);
    const paletteFields = mountPalette
      ? renderPaintPalette(
        this._paintSections.component,
        scope,
        opts => this._renderCardGroup({ ...opts, group: `stack-${stackKey}-comp-${componentKey}-paint-${opts.group}` }),
        { paintState: state },
      )
      : null;
    return renderPaintEditor({
      ...state,
      id,
      root: this.shadowRoot,
      fields,
      scopeKind: 'component',
      scopeKey: stackKey,
      resetLabel: 'Reset Component paint',
      paletteFields,
      paletteContent: mountPalette ? '' : '<div class="paint-palette-lazy" data-lazy-palette="component"></div>',
    });
  }

  _syncStackPaintEditors(colorOptions = {}, targetKey = null) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const rawStacks = this._rawStackList();
    const rowOptions = { deferActivePointerSync: colorOptions.deferActivePointerSync };
    const syncOneStack = (index, key, onlyComponentKey = null) => {
      if (index < 0 || !this._isObject(rawStacks[index])) return;
      if (!onlyComponentKey) {
        const stackEditorId = `stack-${key}-paint-editor`;
        const stackEditorEl = this.shadowRoot.querySelector(`#${stackEditorId}`);
        if (stackEditorEl) {
          const stackScope = { type: 'stack', index, key };
          const state = this._getStackPaintEditorState(stackScope, STACK_PAINT);
          if (state) {
            syncPaintEditor(this.shadowRoot, stackEditorId, state, {
              numericDrafts: this._numericDrafts, ...colorOptions, showPresetSelector: true,
            });
            if (!stackEditorEl.querySelector('.paint-palette-lazy')) {
              syncPaintSectionRows(this._paintSections.stack, stackScope, { ...rowOptions, paintState: state });
            }
          }
        }
      }
      const components = Array.isArray(rawStacks[index].components) ? rawStacks[index].components : [];
      for (let compIndex = 0; compIndex < components.length; compIndex += 1) {
        if (!this._isObject(components[compIndex])) continue;
        const componentKey = this._barSession.componentKeyAt(key, compIndex);
        if (!componentKey || (onlyComponentKey && componentKey !== onlyComponentKey)) continue;
        const compEditorId = `stack-${key}-component-${componentKey}-paint-editor`;
        const compEditorEl = this.shadowRoot.querySelector(`#${compEditorId}`);
        if (!compEditorEl) continue;
        const compScope = { type: 'component', stackIndex: index, index: compIndex, key, componentKey };
        const compState = this._getStackPaintEditorState(compScope, COMPONENT_PAINT);
        if (!compState) continue;
        syncPaintEditor(this.shadowRoot, compEditorId, compState, {
          numericDrafts: this._numericDrafts, ...colorOptions, showPresetSelector: true,
        });
        if (!compEditorEl.querySelector('.paint-palette-lazy')) {
          syncPaintSectionRows(this._paintSections.component, compScope, { ...rowOptions, paintState: compState });
        }
      }
    };
    if (targetKey) {
      const stackKey = typeof targetKey === 'object' ? targetKey.key : targetKey;
      const onlyComponentKey = typeof targetKey === 'object' ? (targetKey.componentKey ?? null) : null;
      const index = this._barSession.indexOf('stack', stackKey);
      syncOneStack(index, stackKey, onlyComponentKey);
      return;
    }
    for (let index = 0; index < rawStacks.length; index += 1) {
      if (!this._isObject(rawStacks[index])) continue;
      const key = this._barSession.keyAt('stack', index);
      if (!key) continue;
      syncOneStack(index, key);
    }
  }

  _syncStandaloneColorControls(colorOptions, scopes = [{ type: 'card' }, ...this._getEntitiesValue().map((_, index) => ({ type: 'entity', index }))]) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    for (const scope of scopes) {
      const prefix = scope.type === 'entity' ? `entity-${scope.index}-` : '';
      const needle = this._needleSection._getEffectiveScopedNeedleConfig(scope);
      syncColorInput(this.shadowRoot, `${prefix}${scope.type === 'entity' ? 'needle-color' : 'bar-needle-color'}`,
        needle.color, '#ffffff', colorOptions);
      for (const key of ['peak', 'floor']) {
        const marker = { ...this._extremaSection._getMarkerConfig(scope, key), ...this._extremaSection._getEffectiveMarkerExtras(scope, key) };
        syncColorInput(this.shadowRoot, `${prefix}${key}-color`, marker.color, key === 'peak' ? '#888' : '#888888', colorOptions);
      }
      this._referenceMarkersSection.syncControls(this._hass, false, scope, colorOptions);
    }
    syncCssColorDrafts(this.shadowRoot, this._cssColorDrafts);
  }

  _syncStateDependentEditorControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const scaleDependencies = this._getDynamicPaintScaleDependencies();
    const scaleSignature = this._serializeConfig(scaleDependencies.map(({ scope, sources }) =>
      [scope, dynamicScaleStateSignature(this._hass, sources)]));
    if (this._paintScaleStateSignature !== scaleSignature) {
      this._paintScaleStateSignature = scaleSignature;
      this._syncDynamicPaintSwatches(scaleDependencies.map(({ scope }) => scope));
    }
    const signature = this._getThemeVariableSignature();
    const themeChanged = this._themeVariableSignature !== null && signature !== this._themeVariableSignature;
    if (themeChanged) {
      // Theme variables affect resolved color picker values. Refresh Paint only
      // when its actual CSS variable dependencies change, never on ordinary
      // state updates.
      this._syncPaintEditors();
    }
    this._themeVariableSignature = signature;
    if (!themeChanged) this._syncReferenceMarkerPickerHass();
  }

  _getThemeVariableSignature() {
    if (this._themeVariableSourceConfig !== this._draftConfig) {
      const configText = this._serializeConfig(this._draftConfig);
      this._themeVariableNames = [...new Set([...configText.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]))].sort();
      this._themeVariableSourceConfig = this._draftConfig;
    }
    const view = this.ownerDocument?.defaultView;
    const style = view?.getComputedStyle?.(this);
    if (!style) return '';
    return this._themeVariableNames.map(name => `${name}:${style.getPropertyValue(name).trim()}`).join('|');
  }

  _syncReferenceMarkerPickerHass() {
    for (const picker of this.shadowRoot.querySelectorAll('ha-entity-picker[data-kind="generic-marker-entity"], ha-entity-picker[data-kind="generic-marker-label-entity"]')) {
      if (picker.hass !== this._hass) picker.hass = this._hass;
    }
  }

  _getDynamicPaintScaleDependencies() {
    const dependencies = [];
    const context = this._createSectionContext();
    for (const scope of [{ type: 'card' }, ...this._getEntitiesValue().map((_, index) => ({ type: 'entity', index }))]) {
      const sources = ['min', 'max'].map(key => this._getEffectiveResolvableScopedValue(scope, key))
        .filter(parts => typeof parts.entity === 'string' && parts.entity.trim())
        .map(parts => ({ entity: parts.entity.trim(), attribute: parts.attribute ?? '' }));
      if (sources.length) dependencies.push({ scope, sources, context });
    }
    const rawStacks = this._rawStackList();
    if (rawStacks.length) {
      const { normalized } = this._preparedEditorPaint();
      for (const stack of normalized.stacks ?? []) {
        if (stack.mode === 'proportional') continue;
        const sources = ['min', 'max'].map(key => stack.scale?.[key])
          .filter(parts => typeof parts?.entity === 'string' && parts.entity.trim())
          .map(parts => ({ entity: parts.entity.trim(), attribute: parts.attribute ?? '' }));
        const key = this._barSession.keyAt('stack', stack.stack_index);
        if (sources.length && key) {
          dependencies.push({ scope: { type: 'stack', index: stack.stack_index, key }, sources, context });
        }
      }
    }
    return dependencies;
  }

  _syncDynamicPaintSwatches(scopes) {
    if (!scopes.length) return;
    const context = this._createSectionContext();
    for (const scope of scopes) {
      if (scope.type === 'stack') {
        const swatch = this.shadowRoot?.querySelector(`#stack-${scope.key}-paint-editor .paint-editor-swatch`);
        const state = swatch ? this._getStackPaintEditorState(scope, STACK_PAINT) : null;
        if (swatch && state) syncPaintSwatch(swatch, state.paint, state.previewScale ?? state.scale);
        const rawStack = this._rawStackList()[scope.index];
        const components = Array.isArray(rawStack?.components) ? rawStack.components : [];
        for (let compIndex = 0; compIndex < components.length; compIndex += 1) {
          if (!this._isObject(components[compIndex])) continue;
          const componentKey = this._barSession.componentKeyAt(scope.key, compIndex);
          if (!componentKey) continue;
          const compSwatch = this.shadowRoot?.querySelector(`#stack-${scope.key}-component-${componentKey}-paint-editor .paint-editor-swatch`);
          if (!compSwatch) continue;
          const compScope = { type: 'component', stackIndex: scope.index, index: compIndex, key: scope.key, componentKey };
          const compState = this._getStackPaintEditorState(compScope, COMPONENT_PAINT);
          if (compState) syncPaintSwatch(compSwatch, compState.paint, compState.previewScale ?? compState.scale);
        }
        continue;
      }
      syncDynamicPaintSwatches(this.shadowRoot, context, scope, this._paintSections, this._paintPresetRegistry);
    }
  }

  _syncPresetMasterControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.innerHTML) return;
    const lifecycleVersion = this._lifecycleVersion;
    if (deferPaletteSyncUntilClick(null, () => {
      if (lifecycleVersion === this._lifecycleVersion) this._syncPresetMasterControls();
    }, this.shadowRoot, this)) return;
    const current = this.shadowRoot?.querySelector('.preset-master-section');
    if (current) this._syncPresetMasterWarnings(current);
  }

  _getPresetLibraryConflictWarnings() {
    const paint = this._getPaintPresetLibrary().paint;
    const conflicts = this._paintPresetRegistry?.conflicts;
    if (!this._isObject(paint) || !this._isObject(conflicts)) return [];
    return Object.keys(paint)
      .filter(name => Object.hasOwn(conflicts, name) && Number.isInteger(conflicts[name]) && conflicts[name] > 1)
      .map(name => ({ name, ownerCount: conflicts[name] }));
  }

  _syncPresetMasterWarnings(section) {
    if (!section) return;
    const container = section.querySelector('.paint-preset-authoring-warnings');
    if (!container) return;
    const warnings = this._getPresetLibraryConflictWarnings();
    const byName = new Map();
    for (const node of [...container.children]) {
      const name = node.dataset.presetName;
      if (!warnings.some(warning => warning.name === name) || byName.has(name)) node.remove();
      else byName.set(name, node);
    }
    for (const { name, ownerCount } of warnings) {
      let node = byName.get(name);
      if (!node) {
        node = this.ownerDocument.createElement('div');
        node.className = 'paint-preset-feedback paint-preset-authoring-warning';
        node.dataset.presetName = name;
        node.setAttribute('role', 'status');
        container.append(node);
      }
      const message = `Paint preset "${name}" is defined by ${ownerCount} Cards in this dashboard. Rename or remove this definition so only one Card defines it.`;
      if (node.textContent !== message) node.textContent = message;
    }
    container.hidden = warnings.length === 0;
  }

  _cloneContainer(value) {
    return cloneContainer(value);
  }

  _cloneDeep(value) {
    return cloneDeep(value);
  }

  _serializeConfig(value) {
    return serializeConfig(value);
  }

  _getEmittedConfigJson(config) {
    // Equality must not collapse sources or explicit inheritance overrides.
    return this._serializeConfig(config);
  }

  _isObject(value) {
    return isObject(value);
  }

  _setPathValue(target, path, value) {
    return setPathValue(target, path, value);
  }

  _deletePathValue(target, path) {
    return deletePathValue(target, path);
  }

  _getPathValue(target, path) {
    return getPathValue(target, path);
  }

  _hasPath(target, path) {
    return hasPath(target, path);
  }

  _normalizeTextValue(value) {
    return normalizeTextValue(value);
  }

  _normalizeOptionalEnabled(value) {
    return normalizeOptionalEnabled(value);
  }

  _normalizeNumberValue(value) {
    return normalizeNumberValue(value);
  }

  _normalizeDecimalValue(value) {
    return normalizeDecimalValue(value);
  }

  _preferStructuredPath(structuredPath, legacyPath = null) {
    if (this._hasPath(this._draftConfig, structuredPath.slice(0, -1))) {
      return structuredPath;
    }
    if (this._hasPath(this._draftConfig, structuredPath)) {
      return structuredPath;
    }
    if (legacyPath && this._hasPath(this._draftConfig, legacyPath)) {
      return legacyPath;
    }
    return structuredPath;
  }

  _getEntitiesValue() {
    if (Array.isArray(this._draftConfig.entities)) {
      return this._draftConfig.entities.map((entry) => (
        typeof entry === 'string'
          ? { entity: entry }
          : {
            entity: entry?.entity ?? '',
            name: entry?.name ?? '',
            icon: entry?.icon ?? '',
            attribute: entry?.attribute ?? '',
          }
      ));
    }
    if (this._draftConfig.entity) {
      return [{
        entity: this._draftConfig.entity,
        name: this._draftConfig.name ?? '',
        icon: this._draftConfig.icon ?? '',
        attribute: this._draftConfig.attribute ?? '',
      }];
    }
    return [];
  }

  _rawEntityList(config = this._draftConfig) {
    if (Array.isArray(config.entities)) return config.entities;
    if (config.entity !== undefined) {
      const hasTopLevelIdentity = config.name !== undefined || config.icon !== undefined || config.attribute !== undefined;
      if (!hasTopLevelIdentity) return [config.entity];
      return [{
        entity: config.entity,
        ...(config.name !== undefined ? { name: config.name } : {}),
        ...(config.icon !== undefined ? { icon: config.icon } : {}),
        ...(config.attribute !== undefined ? { attribute: config.attribute } : {}),
      }];
    }
    return [];
  }

  _rawStackList(config = this._draftConfig) {
    return Array.isArray(config.stacks) ? config.stacks : [];
  }

  _syncBarSession(config = this._draftConfig) {
    this._barSession.sync(this._rawEntityList(config), this._rawStackList(config));
    return this._barSession;
  }

  _buildEntityConfigEntries(entities) {
    const usesShorthand = !Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined;
    const source = Array.isArray(this._draftConfig.entities)
      ? this._draftConfig.entities
      : this._draftConfig.entity !== undefined
        ? [{
          entity: this._draftConfig.entity,
          ...(this._draftConfig.name !== undefined ? { name: this._draftConfig.name } : {}),
          ...(this._draftConfig.icon !== undefined ? { icon: this._draftConfig.icon } : {}),
          ...(this._draftConfig.attribute !== undefined ? { attribute: this._draftConfig.attribute } : {}),
        }]
        : [];

    const entries = entities.map((entry, index) => {
      const rawEntry = source[index];
      if (this._isObject(rawEntry)) {
        const mergedEntry = {
          ...rawEntry,
          entity: entry.entity,
        };
        const normalizedName = this._normalizeTextValue(entry.name).trim();
        if (normalizedName) {
          mergedEntry.name = normalizedName;
        } else {
          delete mergedEntry.name;
        }
        const rawIconValue = entry?.icon;
        const normalizedIcon = typeof rawIconValue === 'string'
          ? rawIconValue.trim()
          : rawIconValue;
        if (normalizedIcon === false) {
          mergedEntry.icon = false;
        } else if (typeof normalizedIcon === 'string' && normalizedIcon) {
          mergedEntry.icon = normalizedIcon;
        } else if (rawEntry.icon === false) {
          mergedEntry.icon = false;
        } else {
          delete mergedEntry.icon;
        }
        return mergedEntry;
      }
      const nextEntry = {
        entity: entry.entity,
      };
      const normalizedName = this._normalizeTextValue(entry.name).trim();
      if (normalizedName) {
        nextEntry.name = normalizedName;
      }
      const normalizedIcon = typeof entry?.icon === 'string'
        ? entry.icon.trim()
        : entry?.icon;
      if (normalizedIcon === false) {
        nextEntry.icon = false;
      } else if (typeof normalizedIcon === 'string' && normalizedIcon) {
        nextEntry.icon = normalizedIcon;
      }
      return nextEntry;
    });

    if (!usesShorthand) {
      return entries.map((entry) => {
        if (this._isObject(entry) && Object.keys(entry).length === 1 && entry.entity !== undefined) {
          return entry.entity;
        }
        return entry;
      });
    }

    return entries;
  }

  _updateConfig(nextConfig) {
    this._draftConfig = this._cloneDeep(nextConfig);
  }

  _recordPendingEmission(json) {
    this._pendingEmissions.push(json);
    if (this._pendingEmissions.length > 16) {
      this._pendingEmissions.splice(0, this._pendingEmissions.length - 16);
    }
  }

  _prepareEmittedConfig(config, { preserveRawConfig = false } = {}) {
    const draft = this._cloneDeep(config);
    return preserveRawConfig
      ? this._orderEditorConfigKeys(draft)
      : this._cleanupEditorEmittedConfig(draft);
  }

  _emitConfigChanged({ preserveRawConfig = false, preparedPayload = null } = {}) {
    const emittedConfig = preparedPayload
      ? this._cloneDeep(preparedPayload)
      : this._prepareEmittedConfig(this._draftConfig, { preserveRawConfig });
    const nextConfigJson = this._serializeConfig(emittedConfig);
    if (nextConfigJson === this._lastEmittedConfigJson) {
      return false;
    }

    this._lastEmittedConfigJson = nextConfigJson;
    this._recordPendingEmission(nextConfigJson);
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: emittedConfig },
      bubbles: true,
      composed: true,
    }));
    return true;
  }

  _scheduleRender(viewport = null) {
    if (this._isRendering || !this._canPerformDomWork()) return;
    if (this._renderScheduled) {
      if (viewport) this._scheduledRenderViewport = viewport;
      return;
    }
    this._renderScheduled = true;
    this._scheduledRenderViewport = viewport;
    this._renderTimer = setTimeout(() => {
      this._renderTimer = null;
      if (!this._canPerformDomWork()) return;
      this._renderScheduled = false;
      this._render();
      const pendingViewport = this._scheduledRenderViewport;
      this._scheduledRenderViewport = null;
      restoreViewport(pendingViewport);
    }, 0);
  }

  _applyUserConfig(nextConfig, options = {}) {
    return this._commitConfigChange(nextConfig, options);
  }

  _commitConfigChange(nextConfig, options = {}) {
    const { rerender = false, structural = null } = options;
    const nextConfigJson = this._serializeConfig(nextConfig);
    const currentDraftJson = this._serializeConfig(this._draftConfig);
    if (nextConfigJson === currentDraftJson) {
      return false;
    }

    const emittedConfig = this._prepareEmittedConfig(nextConfig, options);
    const mountedCurrentDraft = this._mountedDraftConfig === this._draftConfig;
    if (structural) {
      if (!this._validateBarPayload(emittedConfig, structural.expectedKeys, structural.componentCheck ?? null)) {
        return false;
      }
      if (structural.kind === 'components') {
        const active = this.shadowRoot?.activeElement;
        const isComponentActionButton = [
          'move-stack-component-up', 'move-stack-component-down',
          'remove-stack-component', 'duplicate-stack-component',
        ].includes(active?.dataset?.action ?? '');
        if (isComponentActionButton) active?.blur?.();
        const savedFocus = structural.focus !== undefined
          ? structural.focus
          : isComponentActionButton ? null : this._captureBarFocus();
        const viewport = savedFocus ? null : captureViewport(this);
        this._updateConfig(nextConfig);
        if (structural.sessions) {
          this._barSession.installComponents(
            structural.stackKey,
            structural.sessions,
            structural.nextCounter ?? this._barSession.next,
          );
        } else {
          this._barSession.syncComponents(structural.stackKey, structural.nextComponents ?? []);
        }
        this._barSession.refreshSnapshots(this._rawEntityList(), this._rawStackList());
        if (structural.expandComponentKey) {
          this._expandedStackComponents.add(`${structural.stackKey}:${structural.expandComponentKey}`);
        }
        for (const removedCompKey of structural.removedComponentKeys ?? []) {
          this._pruneComponentState(structural.stackKey, removedCompKey);
        }
        this._reconcileStackComponentRows(structural.stackKey, {
          focus: savedFocus,
          revealComponentKey: structural.revealComponentKey ?? null,
          revealControl: structural.revealControl ?? null,
        });
        if (mountedCurrentDraft) this._mountedDraftConfig = this._draftConfig;
        if (!savedFocus && !structural.revealComponentKey) restoreViewport(viewport);
        this._emitConfigChanged({ preparedPayload: emittedConfig });
        return true;
      }
      const active = this.shadowRoot?.activeElement;
      const isStructuralActionButton = ['move-entity-up', 'move-entity-down', 'move-bar-up', 'move-bar-down',
        'remove-entity', 'remove-stack', 'duplicate-entity', 'duplicate-stack'].includes(active?.dataset?.action ?? '');
      if (isStructuralActionButton) active?.blur?.();
      const savedFocus = structural.focus !== undefined
        ? structural.focus
        : isStructuralActionButton ? null : this._captureBarFocus();
      const viewport = savedFocus ? null : captureViewport(this);
      if (structural.expandedBarKey !== undefined) {
        this._expandedBarInitialized = true;
        this._expandedBarKey = structural.expandedBarKey;
      }
      if (structural.closeAddBarMenu) {
        this._setAddBarMenuOpen(false);
      }
      this._updateConfig(nextConfig);
      this._barSession.install(structural.sessions.entities, structural.sessions.stacks, structural.nextCounter);
      this._barSession.refreshSnapshots(this._rawEntityList(), this._rawStackList());
      for (const removedKey of structural.removedKeys ?? []) this._pruneBarState(removedKey);
      this._reconcileBarRows({
        focus: savedFocus,
        revealKey: structural.revealKey ?? null,
        revealControl: structural.revealControl ?? null,
      });
      if (mountedCurrentDraft) this._mountedDraftConfig = this._draftConfig;
      if (!savedFocus && !structural.revealKey) restoreViewport(viewport);
      this._emitConfigChanged({ preparedPayload: emittedConfig });
      return true;
    }

    const targetOnly = rerender && this.shadowRoot?.innerHTML
      && this._serializeConfig(withoutTarget(nextConfig)) === this._serializeConfig(withoutTarget(this._draftConfig));
    const interaction = options.preservePaintViewport
      ? { focus: this._captureControlFocus(), viewport: null }
      : null;
    if (interaction && !interaction.focus) interaction.viewport = captureViewport(this);
    const viewport = rerender && !targetOnly && !options.rerenderItemKey ? captureViewport(this) : null;
    const skipStackPaintSync = !options.paintScope && this._rawStackList().some(isObject)
      && stackPaintParentSignature(nextConfig) === stackPaintParentSignature(this._draftConfig);
    this._updateConfig(nextConfig);
    this._barSession.ensure(this._rawEntityList(), this._rawStackList());
    if (rerender && !targetOnly && options.rerenderItemKey) {
      this._refreshDerivedEditorUi({ ...options, skipPaintSync: true });
      this._rerenderBarItem(options.rerenderItemKey);
    } else {
      this._refreshDerivedEditorUi({ ...options, skipStackPaintSync });
      if (rerender && !targetOnly) {
        this._scheduleRender(viewport);
      } else if (options.preservePaintViewport) {
        if (interaction?.focus) restoreFocusState(this.shadowRoot, interaction.focus);
        else restoreViewport(interaction?.viewport);
      }
      if (targetOnly) this._applyPendingFocus();
    }
    if (mountedCurrentDraft && !this._renderScheduled) this._mountedDraftConfig = this._draftConfig;
    this._emitConfigChanged({ preparedPayload: emittedConfig });
    return true;
  }

  _getShadowElementById(id) {
    if (!this.shadowRoot) {
      return null;
    }
    return this.shadowRoot.getElementById?.(id)
      ?? this.shadowRoot.querySelector?.(`#${id}`)
      ?? null;
  }

  _setElementChecked(id, checked) {
    const element = this._getShadowElementById(id);
    if (element) {
      element.checked = !!checked;
    }
  }

  _setElementValue(id, value) {
    const element = this._getShadowElementById(id);
    if (element && element !== this.shadowRoot.activeElement && !this._numericDrafts.values.has(draftKeyFor(element))) {
      const nextValue = value === undefined || value === null ? '' : String(value);
      if (element.value !== nextValue) element.value = nextValue;
    }
  }

  _setElementText(id, value) {
    const element = this._getShadowElementById(id);
    if (element) {
      element.textContent = value;
    }
  }

  _refreshDerivedEditorUi(options = {}) {
    if (!this.shadowRoot || !this._canPerformDomWork()) {
      return;
    }
    if (options.paintScope?.type !== 'stack') {
      this._refreshCardDerivedUi();
      this._refreshEntityDerivedUi();
      this._syncActionSelectors();
    }
    if (options.skipPaintSync || options.entitySelection || options.entityStructure || options.paletteEdit && options.rerender) return;
    const lifecycleVersion = this._lifecycleVersion;
    const syncPaintEditors = () => {
      if (lifecycleVersion === this._lifecycleVersion) this._syncPaintEditors(options);
    };
    const pointerTarget = options.paletteEdit && !options.paletteAction
      ? this.shadowRoot.querySelector(':active') : null;
    if (pointerTarget !== options.paletteSource && deferPaletteSyncUntilClick(null, syncPaintEditors, this.shadowRoot, this)) return;
    syncPaintEditors();
  }

  _refreshCardDerivedUi() {
    this._syncDecorativeEffectsControls();
    this._setElementChecked('bar-animated', getBarAnimatedValue(this._createSectionContext(), { type: 'card' }));
    this._setElementText('card-group-marker-target-summary', this._getCardTargetMarkerSummary());
    this._setElementText('card-group-needle-summary', this._getNeedleSummary({ type: 'card' }));
    this._setElementChecked('bar-needle-mode', this._needleSection._getScopedNeedleConfig({ type: 'card' }).mode === 'enabled');
    this._setElementText('card-group-marker-peak-summary', this._getMarkerResetSummary('peak'));
    this._setElementText('card-group-marker-floor-summary', this._getMarkerResetSummary('floor'));
    this._setElementText('card-group-baseline-summary', this._getCardBaselineSummary());
    this._setElementText('card-group-generic-markers-summary', this._getGenericMarkersSummary({ type: 'card' }));
    this._setElementText('card-group-segments-summary', this._getSegmentsSummary({ type: 'card' }));
    this._setElementText('card-group-gradient-stops-summary', this._getGradientStopsSummary({ type: 'card' }));
  }

  _refreshEntityDerivedUi() {
    const count = this._getEntitiesValue().length;
    for (let index = 0; index < count; index += 1) {
      const scope = { type: 'entity', index };
      const formattingContext = this._createSectionContext();
      this._setElementValue(`entity-${index}-min`, this._getEffectiveResolvableScopedValue(scope, 'min').fixed);
      this._setElementValue(`entity-${index}-max`, this._getEffectiveResolvableScopedValue(scope, 'max').fixed);
      this._setElementValue(`entity-${index}-label-width`, this._getEffectiveScopedLayoutValue(scope, 'width'));
      this._setElementValue(`entity-${index}-baseline-value`, formatScaleValueInput(this._getEffectiveBaselineResolvableValue(scope)));
      this._setElementValue(`entity-${index}-formatting-unit`, getEffectiveFormattingValue(formattingContext, scope, 'unit'));
      this._setElementValue(`entity-${index}-formatting-decimal`, getEffectiveFormattingValue(formattingContext, scope, 'decimal'));
      this._setElementChecked(`entity-${index}-scale-inherit`, !hasScaleOverride(this._createSectionContext(), scope));
      this._setElementChecked(`entity-${index}-baseline-inherit`, !this._hasBaselineOverride(scope));
      this._setElementChecked(`entity-${index}-needle-inherit`, !this._hasNeedleOverride(scope));
      this._setElementChecked(`entity-${index}-needle-mode`, this._needleSection._getEffectiveScopedNeedleConfig(scope).mode === 'enabled');
      this._setElementChecked(`entity-${index}-peak-inherit`, !this._hasPeakOverride(scope));
      this._setElementChecked(`entity-${index}-floor-inherit`, !this._hasExtremumOverride(scope, 'floor'));
      this._setElementChecked(`entity-${index}-markers-inherit`, !this._hasMarkersOverride(scope));
      this._setElementChecked(`entity-${index}-bar-inherit`, !this._hasEntityBarAppearanceOverride(scope));
      this._setElementChecked(`entity-${index}-bar-animated`, getBarAnimatedValue(this._createSectionContext(), scope));
      this._setElementChecked(`entity-${index}-segments-inherit`, !this._hasSegmentsOverride(scope));
      this._setElementChecked(`entity-${index}-gradient-stops-inherit`, !this._hasGradientStopsOverride(scope));
      this._setElementChecked(`entity-${index}-layout-inherit`, !this._hasLayoutOverride(scope));
      this._setElementChecked(`entity-${index}-formatting-inherit`, !this._hasFormattingOverride(scope));

      this._setElementText(`entity-${index}-group-scale-summary`, this._getScaleOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-target-summary`, this._getTargetOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-baseline-summary`, this._getBaselineOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-bar-summary`, this._getBarAppearanceSummary(scope));
      this._setElementText(`entity-${index}-group-needle-summary`, this._getNeedleSummary(scope));
      this._setElementText(`entity-${index}-group-peak-summary`, this._getPeakSummary(scope));
      this._setElementText(`entity-${index}-group-floor-summary`, this._getFloorSummary(scope));
      this._setElementText(`entity-${index}-group-markers-summary`, this._getGenericMarkersSummary(scope));
      this._setElementText(`entity-${index}-group-segments-summary`, this._getSegmentsSummary(scope));
      this._setElementText(`entity-${index}-group-gradient-stops-summary`, this._getGradientStopsSummary(scope));
      for (const destination of [...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) {
        const sections = this._paintSections[destination.id];
        this._setElementText(`card-group-entity-${index}-${destination.id}-segments-summary`, sections.segments._getSegmentsSummary(scope));
        this._setElementText(`card-group-entity-${index}-${destination.id}-gradient-stops-summary`, sections.gradientStops._getGradientStopsSummary(scope));
      }
      this._setElementText(`entity-${index}-group-layout-summary`, this._getLayoutSummary(scope));
      this._setElementText(`entity-${index}-group-formatting-summary`, this._getFormattingSummary(scope));
    }
  }

  _queuePostRenderFocus(selector) {
    this._pendingFocusSelector = selector || null;
  }

  _focusPaletteControl(selector, { immediate = false, preserveViewport = false } = {}) {
    if (!this._canPerformDomWork()) {
      this._queuePostRenderFocus(selector);
      this._pendingFocusViewport = preserveViewport ? captureViewport(this) : null;
      return;
    }
    if (immediate) {
      this._pendingFocusViewport = null;
      this.shadowRoot?.querySelector(selector)?.focus?.({ preventScroll: true });
    } else {
      this._queuePostRenderFocus(selector);
      this._pendingFocusViewport = preserveViewport ? captureViewport(this) : null;
    }
  }

  _applyPendingFocus() {
    if (!this._pendingFocusSelector || !this.shadowRoot || !this._canPerformDomWork()) {
      return;
    }
    const selector = this._pendingFocusSelector;
    this._pendingFocusSelector = null;
    const viewport = this._pendingFocusViewport;
    this._pendingFocusViewport = null;
    this._focusTimer = setTimeout(() => {
      this._focusTimer = null;
      if (!this._canPerformDomWork()) return;
      const element = this.shadowRoot?.querySelector?.(selector);
      if (element && typeof element.focus === 'function') {
        try {
          element.focus({ preventScroll: true });
        } catch (_error) {
          element.focus();
        }
      }
      restoreViewport(viewport);
    }, 0);
  }

  _setValueAtPath(path, value, options = {}) {
    const nextConfig = value === undefined
      ? this._deletePathValue(this._draftConfig, path)
      : this._setPathValue(this._draftConfig, path, value);
    return this._applyUserConfig(nextConfig, options);
  }

  _setTitle(value) {
    this._setValueAtPath(['title'], value);
  }

  _setEntityField(index, key, value) {
    const normalizedValue = this._normalizeTextValue(value);
    if (!Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined && index === 0) {
      if (!normalizedValue.trim()) {
        return this._setValueAtPath([key], undefined);
      }
      return this._setValueAtPath([key], normalizedValue.trim());
    }
    const nextConfig = this._withEntityScopeConfig((entries) => {
      const rawEntry = entries[index];
      const nextEntry = this._isObject(rawEntry)
        ? this._cloneDeep(rawEntry)
        : { entity: rawEntry?.entity ?? '' };
      if (!normalizedValue.trim()) {
        delete nextEntry[key];
      } else {
        nextEntry[key] = normalizedValue.trim();
      }
      entries[index] = nextEntry;
      return entries;
    });
    return this._applyUserConfig(nextConfig);
  }

  _actionLabel(slot) {
    return ({ tap_action: 'Tap action', hold_action: 'Hold action', double_tap_action: 'Double tap action' })[slot] ?? 'Action';
  }

  _renderActionSelector(slot, scope = { type: 'card' }) {
    const isBar = scope.type === 'entity' || scope.type === 'stack';
    const rawValue = scope.type === 'entity'
      ? this._getEntityRawEntry(scope.index)?.[slot]
      : scope.type === 'stack'
        ? this._rawStackList()[this._resolveScopeIndex(scope)]?.[slot]
        : this._draftConfig[slot];
    return `<div class="field-row">
      <label>${this._actionLabel(slot)}</label>
      <ha-selector data-kind="${isBar ? 'entity-action' : 'card-action'}" data-slot="${slot}"${isBar ? ` data-index="${scope.index}"` : ''}></ha-selector>
      ${isBar && rawValue === undefined ? '<div class="section-note">Inherit the card action.</div>' : ''}
    </div>`;
  }

  _syncActionSelectors(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('ha-selector[data-kind="card-action"], ha-selector[data-kind="entity-action"]').forEach((selector) => {
      const kind = selector.dataset?.kind;
      const slot = selector.dataset?.slot;
      const owned = kind === 'entity-action' ? this._resolveOwnedBar(selector) : null;
      const isStack = owned?.kind === 'stack';
      const index = kind === 'entity-action'
        ? (owned?.index ?? Number(selector.dataset?.index))
        : -1;
      const explicit = kind === 'entity-action'
        ? (isStack ? this._rawStackList()[index]?.[slot] : this._getEntityRawEntry(index)?.[slot])
        : this._draftConfig[slot];
      const fallback = { action: !isStack && slot === 'tap_action' ? 'more-info' : 'none' };
      const inheritedDefault = Object.prototype.hasOwnProperty.call(this._draftConfig, slot)
        ? this._draftConfig[slot]
        : fallback;
      const defaultAction = kind === 'entity-action' ? inheritedDefault : fallback;
      const schema = { ui_action: { default_action: this._cloneDeep(defaultAction) } };
      selector.hass = this._hass;
      if (!selector._sbcpActionSelectorSchema || this._serializeConfig(selector._sbcpActionSelectorSchema) !== this._serializeConfig(schema)) {
        selector._sbcpActionSelectorSchema = schema;
        selector.selector = schema;
      }
      selector.label = kind === 'entity-action'
        ? `${isStack ? 'Stack' : 'Entity'} ${index + 1} ${this._actionLabel(slot)}`
        : this._actionLabel(slot);
      if (this._serializeConfig(selector.value) !== this._serializeConfig(explicit)) {
        selector.value = explicit === undefined ? undefined : this._cloneDeep(explicit);
      }
    });
  }

  _setEntityAction(index, slot, value) {
    const nextConfig = this._withEntityScopeConfig((entries) => {
      const entry = entries[index] ?? { entity: '' };
      if (value === undefined || value === null || value === '') delete entry[slot];
      else entry[slot] = this._cloneDeep(value);
      entries[index] = entry;
      return entries;
    });
    return this._applyUserConfig(nextConfig);
  }

  _setEntityIcon(index, value) {
    const nextConfig = this._withEntityScopeConfig((entries) => {
      if (!entries[index]) return entries;
      if (value === undefined) delete entries[index].icon;
      else entries[index].icon = value;
      return entries;
    });
    const changed = this._applyUserConfig(nextConfig);
    this._syncEntityIconControls(index);
    return changed;
  }

  _getEntityIconMode(entry, index) {
    if (entry?.icon === false) return 'off';
    if (typeof entry?.icon === 'string' && entry.icon.trim()) return 'custom';
    const key = this._barSession.keyAt('entity', index);
    return key && this._entityIconCustomPending.has(key) ? 'custom' : 'default';
  }

  _syncEntityIconControls(index) {
    if (!this.shadowRoot) return;
    const key = this._barSession.keyAt('entity', index);
    const row = key ? this._barRowByKey(key) : null;
    if (!row) return;
    const entry = this._getEntitiesValue()[index];
    const mode = this._getEntityIconMode(entry, index);
    row.querySelectorAll('input[data-kind="entity-icon-mode"]').forEach((radio) => {
      radio.checked = radio.value === mode;
    });
    const input = row.querySelector('input[data-kind="entity-icon-value"]');
    if (input) {
      input.disabled = mode !== 'custom';
      const nextValue = mode === 'custom' && typeof entry?.icon === 'string' ? entry.icon : '';
      if (input !== this.shadowRoot.activeElement && input.value !== nextValue) input.value = nextValue;
    }
    this._syncEntityIconPickers(row);
  }

  _cleanupEntityIdentityForEmit(target) {
    if (!this._isObject(target)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const normalizedName = this._normalizeTextValue(nextTarget.name).trim();
    if (!normalizedName) {
      delete nextTarget.name;
    } else {
      nextTarget.name = normalizedName;
    }

    if (nextTarget.icon === false) {
      return nextTarget;
    }
    const normalizedIcon = this._normalizeTextValue(nextTarget.icon).trim();
    if (!normalizedIcon) {
      delete nextTarget.icon;
    } else {
      nextTarget.icon = normalizedIcon;
    }
    return nextTarget;
  }

  _cleanupNeedleForEmit(target, scope = { type: 'card' }) {
    if (!this._isObject(target) || !this._isObject(target.bar)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const rawNeedle = nextTarget.bar?.needle;
    if (rawNeedle === undefined) {
      return nextTarget;
    }

    const defaultColor = this._normalizeColorComparisonValue('#ffffff');
    let nextNeedle = null;

    if (rawNeedle === true) {
      nextNeedle = { show: true };
    } else if (rawNeedle === false) {
      nextNeedle = scope?.type === 'entity' ? { show: false } : null;
    } else if (this._isObject(rawNeedle)) {
      const color = this._normalizeTextValue(rawNeedle.color).trim();
      if (rawNeedle.show === true) {
        nextNeedle = { show: true };
      } else if (rawNeedle.show === false) {
        nextNeedle = scope?.type === 'entity' ? { show: false } : null;
      } else if (scope?.type === 'entity' && color && this._normalizeColorComparisonValue(color) !== defaultColor) {
        nextNeedle = {};
      }
      if (nextNeedle && color && this._normalizeColorComparisonValue(color) !== defaultColor) {
        nextNeedle.color = color;
      }
    } else {
      nextNeedle = null;
    }

    if (nextNeedle) {
      nextTarget.bar.needle = nextNeedle;
    } else {
      delete nextTarget.bar.needle;
      if (!Object.keys(nextTarget.bar).length) {
        delete nextTarget.bar;
      }
    }
    return nextTarget;
  }

  _cleanupResolvableValueForEmit(value) {
    if (this._isObject(value) || value === null || typeof value === 'string' && this._normalizeNumberValue(value) === null) {
      return this._cloneDeep(value);
    }
    const fixed = this._normalizeNumberValue(value);
    return fixed === null ? null : { fixed };
  }

  _cleanupScaleForEmit(target) {
    if (!this._isObject(target) || !this._isObject(target.scale)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextScale = this._cloneDeep(nextTarget.scale);

    ['min', 'max'].forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(nextScale, key)) {
        return;
      }
      const cleanedValue = this._cleanupResolvableValueForEmit(nextScale[key]);
      if (cleanedValue || nextScale[key] === null) {
        nextScale[key] = cleanedValue;
        delete nextTarget[key];
        delete nextTarget[`${key}_entity`];
      } else {
        delete nextScale[key];
      }
    });

    if (Object.keys(nextScale).length) {
      nextTarget.scale = nextScale;
    } else {
      delete nextTarget.scale;
    }

    return nextTarget;
  }

  _cleanupFormattingForEmit(target) {
    if (!this._isObject(target) || !this._isObject(target.formatting)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextFormatting = this._cloneDeep(nextTarget.formatting);
    const unit = this._normalizeTextValue(nextFormatting.unit).trim();
    const decimal = this._normalizeDecimalValue(nextFormatting.decimal);

    if (unit) {
      nextFormatting.unit = unit;
      delete nextTarget.unit;
    } else {
      delete nextFormatting.unit;
    }

    if (decimal !== null) {
      nextFormatting.decimal = decimal;
      delete nextTarget.decimal;
    } else {
      delete nextFormatting.decimal;
    }

    if (Object.keys(nextFormatting).length) {
      nextTarget.formatting = nextFormatting;
    } else {
      delete nextTarget.formatting;
    }

    return nextTarget;
  }

  _cleanupLayoutForEmit(target) {
    if (!this._isObject(target) || !this._isObject(target.layout)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextLayout = this._cloneDeep(nextTarget.layout);
    const nextLabel = this._isObject(nextLayout.label) ? this._cloneDeep(nextLayout.label) : null;
    const nextHero = this._isObject(nextLayout.hero) ? this._cloneDeep(nextLayout.hero) : null;
    const height = this._normalizeNumberValue(nextLayout.height);
    const width = this._normalizeNumberValue(nextLabel?.width);
    const valueSize = this._normalizeHeroValueSizeValue(nextHero?.value_size);
    const position = this._normalizeTextValue(nextLabel?.position).trim();

    if (height !== null && height >= 24) {
      nextLayout.height = height;
      delete nextTarget.height;
    } else {
      delete nextLayout.height;
    }

    if (nextLabel) {
      if (position) {
        nextLabel.position = position;
        delete nextTarget.label_position;
      } else {
        delete nextLabel.position;
      }

      if (width !== null) {
        nextLabel.width = width;
        delete nextTarget.label_width;
      } else {
        delete nextLabel.width;
      }

      if (Object.keys(nextLabel).length) {
        nextLayout.label = nextLabel;
      } else {
        delete nextLayout.label;
      }
    }

    if (nextHero) {
      if (valueSize !== null) {
        nextHero.value_size = valueSize;
      } else {
        delete nextHero.value_size;
      }

      if (Object.keys(nextHero).length) {
        nextLayout.hero = nextHero;
      } else {
        delete nextLayout.hero;
      }
    }

    if (Object.keys(nextLayout).length) {
      nextTarget.layout = nextLayout;
    } else {
      delete nextTarget.layout;
    }

    return nextTarget;
  }

  _cleanupTargetForEmit(target, scope = { type: 'card' }) {
    if (!this._isObject(target) || !this._isObject(target.target)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextMarker = this._cloneDeep(nextTarget.target);
    const cleanedAt = this._cleanupResolvableValueForEmit(nextMarker.at);
    const color = this._normalizeTextValue(nextMarker.color).trim();
    const label = this._cleanBuiltinMarkerLabelForEmit(nextMarker.label, scope, 'target');
    const fillColor = this._normalizeTextValue(nextMarker.when_exceeded?.fill_color).trim();
    const hasShape = Object.prototype.hasOwnProperty.call(nextMarker, 'shape');
    const shape = hasShape ? normalizeTargetMarkerShape(nextMarker.shape) : null;
    const direction = Object.prototype.hasOwnProperty.call(nextMarker, 'direction')
      ? normalizeMarkerDirection(nextMarker.direction)
      : null;

    if (typeof nextMarker.enabled !== 'boolean') {
      delete nextMarker.enabled;
    }

    if (cleanedAt || nextMarker.at === null) {
      nextMarker.at = cleanedAt;
      delete nextTarget.target_entity;
    } else {
      delete nextMarker.at;
    }

    if (color && this._normalizeColorComparisonValue(color) !== this._normalizeColorComparisonValue('#888')) {
      nextMarker.color = color;
      delete nextTarget.target_color;
    } else {
      delete nextMarker.color;
    }

    if (Object.keys(label).length) {
      nextMarker.label = label;
      if (label.show === true) delete nextTarget.show_target_label;
    } else {
      delete nextMarker.label;
      delete nextTarget.show_target_label;
    }

    if (fillColor) {
      nextMarker.when_exceeded = {
        ...(this._isObject(nextMarker.when_exceeded) ? nextMarker.when_exceeded : {}),
        fill_color: fillColor,
      };
      delete nextTarget.above_target_color;
    } else {
      delete nextMarker.when_exceeded;
    }

    if (scope?.type === 'card' && shape === 'diamond') {
      delete nextMarker.shape;
    } else if (shape) {
      nextMarker.shape = shape;
    } else {
      delete nextMarker.shape;
    }

    if (direction === 'inward' && scope?.type !== 'entity') {
      delete nextMarker.direction;
    } else if (direction) {
      nextMarker.direction = direction;
    }

    if (Object.keys(nextMarker).length) {
      nextTarget.target = nextMarker;
    } else {
      delete nextTarget.target;
    }

    return nextTarget;
  }

  _cleanupBaselineForEmit(target, scope = { type: 'card' }) {
    if (!this._isObject(target) || !this._isObject(target.baseline)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextBaseline = this._cloneDeep(nextTarget.baseline);
    const cleanedAt = this._cleanupResolvableValueForEmit(nextBaseline.at);

    if (typeof nextBaseline.enabled !== 'boolean') {
      delete nextBaseline.enabled;
    }

    if (cleanedAt || nextBaseline.at === null) {
      nextBaseline.at = cleanedAt;
    } else {
      delete nextBaseline.at;
    }

    ['above', 'below'].forEach((direction) => {
      if (!this._isObject(nextBaseline[direction])) {
        delete nextBaseline[direction];
        return;
      }
      const color = this._normalizeTextValue(nextBaseline[direction].color).trim();
      if (color) {
        nextBaseline[direction] = { ...nextBaseline[direction], color };
      } else if (scope?.type !== 'entity' || nextBaseline[direction].color !== null) {
        delete nextBaseline[direction];
      }
    });

    if (Object.keys(nextBaseline).length) {
      nextTarget.baseline = nextBaseline;
    } else {
      delete nextTarget.baseline;
    }

    return nextTarget;
  }

  _cleanupPeakForEmit(target, scope = { type: 'card' }) {
    if (!this._isObject(target) || !this._isObject(target.peak)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextPeak = this._cloneDeep(nextTarget.peak);
    const color = this._normalizeTextValue(nextPeak.color).trim();
    const direction = Object.prototype.hasOwnProperty.call(nextPeak, 'direction')
      ? normalizeMarkerDirection(nextPeak.direction)
      : null;

    if (typeof nextPeak.enabled !== 'boolean') {
      delete nextPeak.enabled;
    }
    if (scope?.type !== 'entity' && nextPeak.reset === 'never') {
      delete nextPeak.reset;
    }
    if (direction === 'inward' && scope?.type !== 'entity') {
      delete nextPeak.direction;
    } else if (direction) {
      nextPeak.direction = direction;
    }

    if (color && this._normalizeColorComparisonValue(color) !== this._normalizeColorComparisonValue('#888')) {
      nextPeak.color = color;
      delete nextTarget.peak_color;
    } else {
      delete nextPeak.color;
    }
    nextPeak.label = this._cleanBuiltinMarkerLabelForEmit(nextPeak.label, scope, 'peak');
    if (!Object.keys(nextPeak.label).length) delete nextPeak.label;

    if (Object.keys(nextPeak).length) {
      nextTarget.peak = nextPeak;
    } else {
      delete nextTarget.peak;
    }

    return nextTarget;
  }

  _cleanupFloorForEmit(target, scope = { type: 'card' }) {
    if (!this._isObject(target) || !this._isObject(target.floor)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextFloor = this._cloneDeep(nextTarget.floor);
    const color = this._normalizeTextValue(nextFloor.color).trim();
    const direction = Object.prototype.hasOwnProperty.call(nextFloor, 'direction')
      ? normalizeMarkerDirection(nextFloor.direction)
      : null;
    if (typeof nextFloor.enabled !== 'boolean') delete nextFloor.enabled;
    if (color && this._normalizeColorComparisonValue(color) !== this._normalizeColorComparisonValue('#888888')) {
      nextFloor.color = color;
    } else {
      delete nextFloor.color;
    }
    if (this._isObject(nextFloor.label)) {
      nextFloor.label = this._cleanBuiltinMarkerLabelForEmit(nextFloor.label, scope, 'floor');
      if (!Object.keys(nextFloor.label).length) delete nextFloor.label;
    }
    if ((scope?.type !== 'entity' && nextFloor.reset === 'never')
      || nextFloor.reset === undefined || nextFloor.reset === null || nextFloor.reset === '') {
      delete nextFloor.reset;
    }
    if (direction === 'inward' && scope?.type !== 'entity') {
      delete nextFloor.direction;
    } else if (direction) {
      nextFloor.direction = direction;
    }
    if (Object.keys(nextFloor).length) nextTarget.floor = nextFloor;
    else delete nextTarget.floor;
    return nextTarget;
  }

  _cleanBuiltinMarkerLabelForEmit(rawLabel, scope, key) {
    const label = this._isObject(rawLabel) ? this._cloneDeep(rawLabel) : {};
    if (label.show === false && scope?.type !== 'entity') delete label.show;
    if (label.show_value === true && scope?.type !== 'entity') delete label.show_value;
    if (label.show_unit === true && scope?.type !== 'entity') delete label.show_unit;
    if (typeof label.text === 'string') {
      label.text = label.text.replace(/\s+/g, ' ').trim();
      if (!label.text && scope?.type !== 'entity') delete label.text;
    }
    const precision = this._normalizeDecimalValue(label.precision ?? label.decimal);
    delete label.decimal;
    if (precision === null) delete label.precision;
    else label.precision = precision;
    return label;
  }

  _cleanupBarForEmit(target, scope = { type: 'card' }, cardConfig = null, inheritedSegmentSpace = null) {
    if (!this._isObject(target) || !this._isObject(target.bar)) {
      return target;
    }
    const nextTarget = this._cloneDeep(target);
    const nextBar = this._cloneDeep(nextTarget.bar);
    const scopedSegmentSpace = ['percent', 'scale'].includes(nextBar.segment_space)
      ? nextBar.segment_space
      : (scope?.type === 'entity' && ['percent', 'scale'].includes(inheritedSegmentSpace) ? inheritedSegmentSpace : null);
    const legacySegmentSpace = scopedSegmentSpace;
    if (legacySegmentSpace === 'percent') {
      const asLegacyPercent = (boundary) => {
        if (typeof boundary === 'number' && Number.isFinite(boundary)) return `${boundary}%`;
        if (typeof boundary === 'string' && boundary.trim() !== '' && !boundary.includes('%') && Number.isFinite(Number(boundary.trim()))) {
          return `${Number(boundary.trim())}%`;
        }
        return boundary;
      };
      const convert = palette => palette.map((segment) => ({
        ...segment,
        from: asLegacyPercent(segment?.from),
        ...(Object.prototype.hasOwnProperty.call(segment ?? {}, 'to') ? { to: asLegacyPercent(segment.to) } : {}),
      }));
      if (Array.isArray(nextBar.segments)) nextBar.segments = convert(nextBar.segments);
      if (Array.isArray(nextBar.paint?.segments)) nextBar.paint.segments = convert(nextBar.paint.segments);
    }
    delete nextBar.segment_space;
    const fillStyle = this._normalizeTextValue(nextBar.fill_style).trim();
    const color = this._normalizeTextValue(nextBar.color).trim();
    const segments = Array.isArray(nextBar.segments) ? nextBar.segments : null;
    const gradientStops = Array.isArray(nextBar.gradient_stops) ? nextBar.gradient_stops : null;

    if (fillStyle) {
      const withoutLocalFillStyle = this._cloneDeep(nextTarget);
      delete withoutLocalFillStyle.bar.fill_style;
      const inheritedStyle = normalizeBarConfig(
        withoutLocalFillStyle,
        scope?.type === 'entity' ? cardConfig : null,
        { isCardScope: scope?.type !== 'entity' }
      ).fill_style;
      if (fillStyle === 'bands' && inheritedStyle === 'bands') delete nextBar.fill_style;
      else nextBar.fill_style = fillStyle;
      delete nextTarget.color_mode;
    } else {
      delete nextBar.fill_style;
    }

    if (color && this._normalizeColorComparisonValue(color) !== this._normalizeColorComparisonValue('#4a9eff')) {
      nextBar.color = color;
      delete nextTarget.color;
    } else {
      delete nextBar.color;
    }

    if (nextBar.solid_fill === true) {
      nextBar.solid_fill = true;
    } else {
      delete nextBar.solid_fill;
    }

    if (segments && (!segments.length || legacySegmentSpace || !this._segmentsEqualForEditor(segments, this._getDefaultSegments()))) {
      nextBar.segments = segments;
      delete nextTarget.segments;
      delete nextTarget.severity;
    } else {
      delete nextBar.segments;
    }

    if (gradientStops && (!gradientStops.length || gradientStops.length >= 2 && !this._isDefaultGradientStops(gradientStops))) {
      nextBar.gradient_stops = this._sanitizeGradientStopsForEmit(gradientStops);
      delete nextTarget.gradient_stops;
    } else {
      delete nextBar.gradient_stops;
    }

    if (Object.keys(nextBar).length) {
      nextTarget.bar = nextBar;
    } else {
      delete nextTarget.bar;
    }

    return nextTarget;
  }

  _getEditorKnownKeyOrder(path = []) {
    const pathKey = path.join('.');
    switch (pathKey) {
      case '':
        return ['type', 'title', 'entities', 'stacks', 'scale', 'target', 'baseline', 'peak', 'floor', 'layout', 'formatting', 'bar'];
      case 'entities.*':
        return ['entity', 'name', 'icon', 'order', 'scale', 'target', 'baseline', 'peak', 'floor', 'layout', 'formatting', 'bar'];
      case 'stacks.*':
        return ['name', 'icon', 'mode', 'order', 'display', 'capacity', 'components', 'paint', 'scale', 'layout', 'formatting', 'target', 'markers', 'tap_action', 'hold_action', 'double_tap_action'];
      case 'stacks.*.components.*':
        return ['name', 'available', 'side', 'value', 'paint'];
      case 'scale':
        return ['min', 'max'];
      case 'scale.min':
      case 'scale.max':
      case 'target.at':
      case 'baseline.at':
        return ['fixed', 'entity'];
      case 'target':
        return ['enabled', 'at', 'shape', 'color', 'label', 'when_exceeded'];
      case 'target.label':
        return ['show', 'decimal'];
      case 'target.when_exceeded':
        return ['fill_color'];
      case 'baseline':
        return ['enabled', 'at', 'above', 'below'];
      case 'baseline.above':
      case 'baseline.below':
        return ['color'];
      case 'peak':
        return ['enabled', 'color', 'reset', 'label'];
      case 'floor':
        return ['enabled', 'color', 'reset', 'label'];
      case 'peak.label':
      case 'floor.label':
        return ['show', 'decimal'];
      case 'layout':
        return ['height', 'label', 'hero'];
      case 'layout.label':
        return ['position', 'hero_size', 'width'];
      case 'layout.hero':
        return ['size', 'value_size'];
      case 'formatting':
        return ['unit', 'decimal'];
      case 'bar':
        return ['fill_style', 'color', 'solid_fill', 'needle', 'segments', 'gradient_stops'];
      case 'bar.needle':
        return ['show', 'color'];
      default:
        return null;
    }
  }

  _orderEditorConfigKeys(value, path = []) {
    if (Array.isArray(value)) {
      const nextPath = path[0] === 'entities'
        ? ['entities', '*']
        : path.length === 1 && path[0] === 'stacks'
          ? ['stacks', '*']
          : path.length === 3 && path[0] === 'stacks' && path[2] === 'components'
            ? ['stacks', '*', 'components', '*']
            : path;
      return value.map((entry) => this._orderEditorConfigKeys(entry, nextPath));
    }
    if (!this._isObject(value)) {
      return value;
    }

    const orderedValue = {};
    const knownOrder = this._getEditorKnownKeyOrder(path) ?? [];
    const seenKeys = new Set();

    knownOrder.forEach((key) => {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        return;
      }
      orderedValue[key] = this._orderEditorConfigKeys(value[key], [...path, key]);
      seenKeys.add(key);
    });

    Object.keys(value).forEach((key) => {
      if (seenKeys.has(key)) {
        return;
      }
      orderedValue[key] = this._orderEditorConfigKeys(value[key], [...path, key]);
    });

    return orderedValue;
  }

  _cleanupEditorEmittedConfig(config) {
    if (!this._isObject(config)) {
      return config;
    }
    const inheritedSegmentSpace = config.bar?.segment_space;
    let nextConfig = this._cleanupEntityIdentityForEmit(config);
    nextConfig = this._cleanupScaleForEmit(nextConfig);
    nextConfig = this._cleanupTargetForEmit(nextConfig, { type: 'card' });
    nextConfig = this._cleanupBaselineForEmit(nextConfig, { type: 'card' });
    nextConfig = this._cleanupPeakForEmit(nextConfig, { type: 'card' });
    nextConfig = this._cleanupFloorForEmit(nextConfig, { type: 'card' });
    nextConfig = this._cleanupGenericMarkersForEmit(nextConfig);
    nextConfig = this._cleanupLayoutForEmit(nextConfig);
    nextConfig = this._cleanupFormattingForEmit(nextConfig);
    nextConfig = this._cleanupNeedleForEmit(nextConfig, { type: 'card' });
    nextConfig = this._cleanupBarForEmit(nextConfig, { type: 'card' });

    if (Array.isArray(nextConfig.entities)) {
      nextConfig.entities = nextConfig.entities.map((entry, index) => {
        if (!this._isObject(entry)) {
          return entry;
        }
        let cleanedEntry = this._cleanupEntityIdentityForEmit(entry);
        cleanedEntry = this._cleanupScaleForEmit(cleanedEntry);
        cleanedEntry = this._cleanupTargetForEmit(cleanedEntry, { type: 'entity', index });
        cleanedEntry = this._cleanupBaselineForEmit(cleanedEntry, { type: 'entity', index });
        cleanedEntry = this._cleanupPeakForEmit(cleanedEntry, { type: 'entity', index });
        cleanedEntry = this._cleanupFloorForEmit(cleanedEntry, { type: 'entity', index });
        cleanedEntry = this._cleanupGenericMarkersForEmit(cleanedEntry);
        cleanedEntry = this._cleanupLayoutForEmit(cleanedEntry);
        cleanedEntry = this._cleanupFormattingForEmit(cleanedEntry);
        cleanedEntry = this._cleanupNeedleForEmit(cleanedEntry, { type: 'entity' });
        cleanedEntry = this._cleanupBarForEmit(cleanedEntry, { type: 'entity', index }, nextConfig, inheritedSegmentSpace);
        return cleanedEntry;
      });
    }

    // Cleanup is optional. Compare normalized feature semantics at both scopes
    // before dropping explicit input; never emit the normalized runtime object.
    const meaning = (raw) => {
      const normalized = normalizeCardConfig({ ...raw, ...(!raw.entities && !raw.entity ? { entities: [] } : {}) });
      const featureKeys = ['layout', 'scale', 'bar', 'baseline', 'formatting', 'target_marker', 'peak_marker', 'floor_marker', 'generic_markers'];
      const scope = (value) => ({
        ...Object.fromEntries(featureKeys.map(key => [key, value[key]])),
        scale: Object.fromEntries(['min', 'max'].map(key => [key, {
          ...value.scale[key], fixed_explicit: value.scale[key].fixed_explicit !== false,
        }])),
      });
      const canonical = (value, key = '') => {
        if (Array.isArray(value)) return value.map(entry => canonical(entry));
        if (this._isObject(value)) return Object.fromEntries(Object.entries(value)
          .filter(([name]) => !['severity', 'segment_space', 'label_precision_key'].includes(name)
            && !/invalid/i.test(name))
          .map(([name, entry]) => [name, canonical(entry, name)]));
        if (key === 'fixed') return getNumericValue(null, value);
        if (/color/i.test(key) && typeof value === 'string') return this._normalizeColorComparisonValue(value);
        return value;
      };
      return this._serializeConfig(canonical({ card: scope(normalized), entities: normalized.entities.map(row => ({
        entity: row.entity, name: row.name, icon: row.icon, attribute: row.attribute, ...scope(row),
      })) }));
    };
    try {
      if (meaning(config) !== meaning(nextConfig)) nextConfig = this._cloneDeep(config);
    } catch (_error) {
      // An incomplete/unsupported draft cannot prove cleanup equivalence.
      nextConfig = this._cloneDeep(config);
    }
    return this._orderEditorConfigKeys(nextConfig);
  }

  _getScopedPath(scope, keyPath) {
    return getScopedPath(scope, keyPath);
  }

  _normalizePath(keyPath) {
    return normalizePath(keyPath);
  }

  _getEntityRawEntries() {
    if (Array.isArray(this._draftConfig.entities)) {
      return this._draftConfig.entities.map((entry) => (
        this._isObject(entry) ? this._cloneDeep(entry) : { entity: entry }
      ));
    }
    if (this._draftConfig.entity !== undefined) {
      return [{
        entity: this._draftConfig.entity,
        ...(this._draftConfig.name !== undefined ? { name: this._draftConfig.name } : {}),
        ...(this._draftConfig.icon !== undefined ? { icon: this._draftConfig.icon } : {}),
        ...(this._draftConfig.attribute !== undefined ? { attribute: this._draftConfig.attribute } : {}),
      }];
    }
    return [];
  }

  _getEntityRawEntry(index) {
    if (Array.isArray(this._draftConfig.entities)) {
      const entry = this._draftConfig.entities[index];
      return this._isObject(entry) ? this._cloneDeep(entry) : entry === undefined ? undefined : { entity: entry };
    }
    if (index !== 0 || this._draftConfig.entity === undefined) return undefined;
    return {
      entity: this._draftConfig.entity,
      ...(this._draftConfig.name !== undefined ? { name: this._draftConfig.name } : {}),
      ...(this._draftConfig.icon !== undefined ? { icon: this._draftConfig.icon } : {}),
      ...(this._draftConfig.attribute !== undefined ? { attribute: this._draftConfig.attribute } : {}),
    };
  }

  _withEntityScopeConfig(mutator) {
    const rawEntries = this._getEntityRawEntries();
    const nextEntries = mutator(rawEntries.map((entry) => this._cloneDeep(entry)));
    let nextConfig = this._setPathValue(this._draftConfig, ['entities'], nextEntries);
    if (!Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined) {
      nextConfig = this._deletePathValue(nextConfig, ['entity']);
      if (this._draftConfig.name !== undefined) {
        nextConfig = this._deletePathValue(nextConfig, ['name']);
      }
      if (this._draftConfig.icon !== undefined) {
        nextConfig = this._deletePathValue(nextConfig, ['icon']);
      }
      if (this._draftConfig.attribute !== undefined) {
        nextConfig = this._deletePathValue(nextConfig, ['attribute']);
      }
    }
    return nextConfig;
  }

  _structuralCandidate(entities, stacks) {
    let nextConfig = this._cloneDeep(this._draftConfig);
    if (!Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined) {
      nextConfig = this._deletePathValue(nextConfig, ['entity']);
      nextConfig = this._deletePathValue(nextConfig, ['name']);
      nextConfig = this._deletePathValue(nextConfig, ['icon']);
      nextConfig = this._deletePathValue(nextConfig, ['attribute']);
    }
    nextConfig = this._setPathValue(nextConfig, ['entities'], this._cloneDeep(entities));
    if (Array.isArray(this._draftConfig.stacks) || (stacks ?? []).length) {
      nextConfig = this._setPathValue(nextConfig, ['stacks'], this._cloneDeep(stacks));
    }
    return nextConfig;
  }

  _validateBarPayload(candidate, expectedKeys, componentCheck = null) {
    try {
      const normalized = normalizeCardConfig(candidate);
      const descriptors = buildBarDescriptors(normalized, candidate);
      const actual = descriptors.map(descriptor => descriptor.key);
      if (actual.length !== expectedKeys.length
        || !actual.every((key, index) => key === expectedKeys[index])) {
        return false;
      }
      if (componentCheck) {
        const normalizedStack = normalized.stacks?.find(item => item.stack_index === componentCheck.stackIndex);
        if (!normalizedStack) return false;
        const actualIndices = (normalizedStack.components ?? []).map(item => item.index);
        if (actualIndices.length !== componentCheck.expectedIndices.length
          || !actualIndices.every((idx, pos) => idx === componentCheck.expectedIndices[pos])) {
          return false;
        }
      }
      return true;
    } catch (_error) {
      return false;
    }
  }

  _captureBarFocus() {
    const active = this.shadowRoot?.activeElement;
    const barRow = active?.closest?.('.bar-shell[data-item-key]');
    if (!barRow?.dataset?.itemKey) return null;
    const compRow = active?.closest?.('.stack-component-shell[data-component-key]');
    return {
      key: barRow.dataset.itemKey,
      componentKey: compRow?.dataset?.componentKey ?? null,
      id: active.id || null,
      kind: active.dataset?.kind ?? null,
      field: active.dataset?.field ?? null,
      action: active.dataset?.action ?? null,
    };
  }

  _restoreBarFocus(focus) {
    if (!focus) return;
    const barRow = this._barRowByKey(focus.key);
    if (!barRow) return;
    const scopeRoot = focus.componentKey
      ? barRow.querySelector(`.stack-component-shell[data-component-key="${focus.componentKey}"]`)
      : barRow;
    if (!scopeRoot) return;
    const control = (focus.id && scopeRoot.querySelector(`#${focus.id}`))
      || (focus.kind && scopeRoot.querySelector(`[data-kind="${focus.kind}"]`))
      || (focus.field && scopeRoot.querySelector(`[data-field="${focus.field}"]`))
      || (focus.action && scopeRoot.querySelector(`[data-action="${focus.action}"]`))
      || scopeRoot.querySelector(focus.componentKey
        ? '[data-action="drag-component"], input, select, button'
        : '[data-action="drag-bar"], input, select, button');
    control?.focus?.({ preventScroll: true });
  }

  _barRowByKey(key) {
    return keyedRow(this._getBarsList(), key);
  }

  _resolveOwnedBar(element) {
    const row = element?.closest?.('.bar-shell[data-item-key]');
    const key = row?.dataset?.itemKey;
    if (!key) return null;
    const kind = row.dataset.barKind === 'stack' ? 'stack' : 'entity';
    const index = this._barSession.indexOf(kind, key);
    return index >= 0 ? { kind, key, index, row } : null;
  }

  _resolveOwnedComponent(element) {
    const compRow = element?.closest?.('.stack-component-shell[data-component-key]');
    const componentKey = compRow?.dataset?.componentKey;
    if (!componentKey) return null;
    const ownedBar = this._resolveOwnedBar(compRow);
    if (!ownedBar || ownedBar.kind !== 'stack') return null;
    const compIndex = this._barSession.componentIndexOf(ownedBar.key, componentKey);
    return compIndex >= 0
      ? { type: 'component', stackIndex: ownedBar.index, index: compIndex, key: ownedBar.key, componentKey, row: compRow }
      : null;
  }

  _resolveControlScope(element) {
    const component = this._resolveOwnedComponent(element);
    if (component) return { type: 'component', stackIndex: component.stackIndex, index: component.index, key: component.key, componentKey: component.componentKey };
    const owned = this._resolveOwnedBar(element);
    return owned ? { type: owned.kind, index: owned.index, key: owned.key } : null;
  }

  _barEntries() {
    this._syncBarSession();
    return buildBarSequence(this._rawEntityList(), this._rawStackList()).map(({ kind, index, item }) => {
      const session = kind === 'entity' ? this._barSession.entities[index] : this._barSession.stacks[index];
      return { kind, index, item, session };
    });
  }

  _commitDesiredBars(desired, options = {}) {
    const written = writeBarOrder(this._rawEntityList(), this._rawStackList(), desired);
    const candidate = this._structuralCandidate(written.entities, written.stacks);
    const expectedKeys = written.keys.map(entry => entry.key);
    return this._commitConfigChange(candidate, {
      preserveRawConfig: true,
      structural: {
        expectedKeys,
        sessions: written.sessions,
        nextCounter: options.nextCounter,
        removedKeys: options.removedKeys,
        expandedBarKey: options.expandedBarKey,
        closeAddBarMenu: options.closeAddBarMenu,
        focus: options.focus,
        revealKey: options.revealKey ?? null,
        revealControl: options.revealControl ?? null,
      },
    });
  }

  _stashNativeNumberBuffers(root, itemKey = null) {
    if (!root?.querySelectorAll) return;
    root.querySelectorAll('input[type="number"]').forEach((input) => {
      if (!input.id) return;
      if (input.validity?.badInput) {
        const ownerKey = itemKey ?? input.closest?.('.bar-shell[data-item-key]')?.dataset?.itemKey ?? null;
        this._detachedNativeNumberBuffers.set(input.id, { itemKey: ownerKey, input });
      } else {
        this._detachedNativeNumberBuffers.delete(input.id);
      }
    });
  }

  _restoreNativeNumberBuffers(root, itemKey = null) {
    if (!root?.querySelectorAll || !this._detachedNativeNumberBuffers.size) return;
    const nextById = new Map();
    root.querySelectorAll('input[type="number"]').forEach((input) => {
      if (input.id) nextById.set(input.id, input);
    });
    for (const [id, entry] of [...this._detachedNativeNumberBuffers.entries()]) {
      if (itemKey && entry.itemKey && entry.itemKey !== itemKey) continue;
      const replacement = nextById.get(id);
      if (!replacement) continue;
      if (entry.input?.validity?.badInput) {
        replacement.replaceWith(entry.input);
      }
      this._detachedNativeNumberBuffers.delete(id);
    }
  }

  _preserveNativeNumberBuffers(previousRow, nextRow, itemKey = null) {
    const ownerKey = itemKey ?? nextRow?.dataset?.itemKey ?? previousRow?.dataset?.itemKey ?? null;
    if (previousRow) this._stashNativeNumberBuffers(previousRow, ownerKey);
    if (nextRow) this._restoreNativeNumberBuffers(nextRow, ownerKey);
  }

  _initializeMountedControls({ root = this.shadowRoot, numericFocus = null, paintScope = null, syncPaint = true } = {}) {
    if (!root) return;
    this._syncEntityPickers(root);
    this._syncWindowHelperOptions();
    this._syncEntityAttributePickers(root);
    this._syncEntityIconPickers(root);
    this._syncActionSelectors(root);
    this._numericDrafts.apply(root, numericFocus);
    if (syncPaint) this._syncPaintEditors(paintScope ? { paintScope } : {});
  }

  _reindexEntityRow(row, oldIndex, nextIndex) {
    if (oldIndex === nextIndex) return;
    const replace = value => String(value).replace(new RegExp(`entity-${oldIndex}(?=\\b|$)`, 'g'), `entity-${nextIndex}`);
    for (const node of [row, ...row.querySelectorAll('*')]) {
      for (const attribute of ['id', 'for', 'name', 'aria-label']) {
        const value = node.getAttribute?.(attribute);
        if (value) node.setAttribute(attribute, replace(value));
      }
      if (node.dataset?.index !== undefined) node.dataset.index = String(nextIndex);
    }
  }

  _refreshBarRow(row, { kind, index, totalBars, barPosition = index }) {
    const key = row.dataset.itemKey;
    const expanded = key === this._expandedBarKey;
    row.dataset.expanded = String(expanded);
    const barToggle = row.querySelector('.entity-header [data-action="toggle-bar"]');
    if (barToggle) {
      barToggle.dataset.barKey = key;
      barToggle.setAttribute('aria-expanded', String(expanded));
      const chevron = barToggle.querySelector('.bar-disclosure-chevron');
      if (chevron) chevron.textContent = expanded ? '▾' : '▸';
    }
    const barBody = Array.from(row.children).find(child => child.classList?.contains('bar-body'));
    if (barBody) {
      if (kind === 'stack' && expanded) this._hydrateStackPaintPalette(key);
      barBody.style.display = expanded ? 'grid' : 'none';
    }

    if (kind === 'entity') {
      const oldIndex = Number(row.dataset.entityShellIndex ?? index);
      this._reindexEntityRow(row, oldIndex, index);
      row.dataset.entityShellIndex = String(index);
      row.dataset.barKind = 'entity';
      const entry = this._getEntitiesValue()[index] ?? { entity: '' };
      const title = row.querySelector('.entity-title');
      if (title) title.textContent = entry.name?.trim() || `Entity ${index + 1}`;
      const subtitle = row.querySelector('.entity-subtitle');
      if (subtitle) subtitle.textContent = entry.entity || 'Configure entity';
      const up = row.querySelector('[data-action="move-entity-up"]');
      const down = row.querySelector('[data-action="move-entity-down"]');
      const remove = row.querySelector('[data-action="remove-entity"]');
      if (up) { up.dataset.index = String(index); up.disabled = barPosition === 0; }
      if (down) { down.dataset.index = String(index); down.disabled = barPosition === totalBars - 1; }
      if (remove) { remove.dataset.index = String(index); remove.disabled = totalBars <= 1; }
      const duplicate = row.querySelector('[data-action="duplicate-entity"]');
      if (duplicate) duplicate.dataset.index = String(index);
      const handle = row.querySelector('[data-action="drag-bar"]');
      if (handle) {
        handle.dataset.barKey = key;
        handle.setAttribute('aria-label', `Reorder ${entry.name || entry.entity || 'entity bar'}`);
      }
      const overrideExpanded = this._isEntityOverrideExpanded(index);
      const toggle = row.querySelector('[data-action="toggle-entity-overrides"]');
      if (toggle) {
        toggle.dataset.index = String(index);
        toggle.setAttribute('aria-expanded', String(overrideExpanded));
        toggle.textContent = `${overrideExpanded ? '▾' : '▸'} Overrides`;
      }
      const panel = toggle?.nextElementSibling;
      if (panel?.classList?.contains('override-panel')) panel.style.display = overrideExpanded ? 'grid' : 'none';
      return;
    }

    row.dataset.stackIndex = String(index);
    row.dataset.barKind = 'stack';
    const stack = this._rawStackList()[index] ?? {};
    const name = typeof stack.name === 'string' && stack.name.trim() ? stack.name.trim() : `Stack ${index + 1}`;
    const title = row.querySelector('.entity-title');
    if (title) title.textContent = name;
    const subtitle = row.querySelector('.entity-subtitle');
    if (subtitle) subtitle.textContent = getStackSubtitle(stack);
    const handle = row.querySelector('[data-action="drag-bar"]');
    if (handle) {
      handle.dataset.barKey = key;
      handle.setAttribute('aria-label', `Reorder ${name}`);
    }
    const up = row.querySelector('[data-action="move-bar-up"]');
    const down = row.querySelector('[data-action="move-bar-down"]');
    if (up) { up.dataset.barKey = key; up.disabled = barPosition === 0; }
    if (down) { down.dataset.barKey = key; down.disabled = barPosition === totalBars - 1; }
    const duplicate = row.querySelector('[data-action="duplicate-stack"]');
    const remove = row.querySelector('[data-action="remove-stack"]');
    if (duplicate) duplicate.dataset.stackIndex = String(index);
    if (remove) { remove.dataset.stackIndex = String(index); remove.disabled = totalBars <= 1; }
  }

  _reconcileBarRows({ focus = null, revealKey = null, revealControl = null } = {}) {
    const list = this._getBarsList();
    if (!list?.insertBefore || !list?.children) {
      this._render();
      return;
    }
    this._syncBarSession();
    const entities = this._rawEntityList();
    const stacks = this._rawStackList();
    const entries = this._getEntitiesValue();
    const sequence = buildBarSequence(entities, stacks);
    this._ensureExpandedBar(sequence);
    const totalBars = sequence.length;
    const byKey = new Map(Array.from(list.children, row => [row.dataset.itemKey, row]));
    const insertedScopes = [];
    const rows = sequence.map(({ kind, index }, barPosition) => {
      const key = kind === 'entity'
        ? this._barSession.keyAt('entity', index)
        : this._barSession.keyAt('stack', index);
      let row = byKey.get(key);
      if (!row) {
        const html = kind === 'entity'
          ? this._renderEntityBarRow(entries[index] ?? { entity: '' }, index, key, totalBars, barPosition)
          : this._renderStackBarRow(stacks[index], index, key, totalBars, barPosition);
        const template = this.ownerDocument.createElement('template');
        template.innerHTML = html;
        row = template.content.firstElementChild;
        if (row) insertedScopes.push({ type: kind, index, key });
      }
      this._refreshBarRow(row, { kind, index, totalBars, barPosition });
      return row;
    });
    placeKeyedRows(list, rows);
    this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
    this._initializeMountedControls({ root: list, numericFocus: null, syncPaint: false });
    for (const paintScope of insertedScopes) {
      this._syncPaintEditors({ paintScope });
    }
    this._restoreBarFocus(focus);
    if (revealKey) {
      const row = this._barRowByKey(revealKey);
      row?.scrollIntoView?.({ block: 'nearest' });
      const control = revealControl ? row?.querySelector?.(revealControl) : null;
      control?.focus?.({ preventScroll: true });
    }
  }

  _rerenderBarItem(key) {
    const list = this._getBarsList();
    const row = this._barRowByKey(key);
    if (!list || !row || !this.ownerDocument?.createElement) {
      this._render();
      return;
    }
    const focusState = this._captureControlFocus();
    const numericFocus = this._numericDrafts.captureFocus(this.shadowRoot);
    const barFocus = focusState ? null : this._captureBarFocus();
    const viewport = captureViewport(this);
    const entities = this._getEntitiesValue();
    const stacks = this._rawStackList();
    const sequence = buildBarSequence(this._rawEntityList(), stacks);
    const index = sequence.findIndex(item => this._barSession.keyAt(item.kind, item.index) === key);
    if (index < 0) return;
    const item = sequence[index];
    const html = item.kind === 'entity'
      ? this._renderEntityBarRow(entities[item.index] ?? { entity: '' }, item.index, key, sequence.length)
      : this._renderStackBarRow(stacks[item.index], item.index, key, sequence.length);
    const template = this.ownerDocument.createElement('template');
    template.innerHTML = html;
    const next = template.content.firstElementChild;
    if (!next) return;
    this._preserveNativeNumberBuffers(row, next, key);
    row.replaceWith(next);
    this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
    this._initializeMountedControls({
      root: next,
      numericFocus,
      paintScope: { type: item.kind, index: item.index, key },
      syncPaint: true,
    });
    if (focusState) restoreFocusState(this.shadowRoot, focusState);
    else this._restoreBarFocus(barFocus);
    restoreViewport(viewport);
  }

  _moveBarToIndex(key, targetIndex) {
    const entries = this._barEntries();
    const current = entries.findIndex(entry => entry.session?.key === key);
    if (current < 0) return false;
    const [item] = entries.splice(current, 1);
    entries.splice(Math.max(0, Math.min(entries.length, targetIndex)), 0, item);
    return this._commitDesiredBars(entries);
  }

  _moveBarStep(key, delta) {
    const entries = this._barEntries();
    const current = entries.findIndex(entry => entry.session?.key === key);
    if (current < 0) return false;
    const [item] = entries.splice(current, 1);
    entries.splice(Math.max(0, Math.min(entries.length, current + delta)), 0, item);
    return this._commitDesiredBars(entries);
  }

  _duplicateBarRow(kind, index) {
    const entries = this._barEntries();
    const source = entries.find(entry => entry.kind === kind && entry.index === Number(index));
    if (!source) return false;
    const sourceRow = this._cloneDeep(source.item);
    const copy = kind === 'entity' && typeof sourceRow === 'string'
      ? { entity: sourceRow }
      : this._cloneDeep(sourceRow);
    if (this._isObject(copy) && typeof copy.name === 'string' && copy.name.trim()) {
      copy.name = `${copy.name.trim()} copy`;
    }
    const counter = { next: this._barSession.next };
    const session = this._barSession.createKey(kind, copy, counter);
    entries.splice(entries.indexOf(source) + 1, 0, { kind, index: -1, item: copy, session });
    return this._commitDesiredBars(entries, {
      nextCounter: counter.next,
      expandedBarKey: session.key,
      revealKey: session.key,
      revealControl: kind === 'entity'
        ? '[data-kind="entity-name"], [data-kind="entity-picker"]'
        : '[data-kind="stack-name"]',
    });
  }

  _removeBarRow(kind, index) {
    const entries = this._barEntries();
    const source = entries.find(entry => entry.kind === kind && entry.index === Number(index));
    if (!source || entries.length <= 1) return false;
    const removedKey = source.session?.key;
    entries.splice(entries.indexOf(source), 1);
    return this._commitDesiredBars(entries, {
      removedKeys: removedKey ? [removedKey] : [],
    });
  }

  _duplicateEntityRow(index) {
    return this._duplicateBarRow('entity', index);
  }

  _removeEntityRow(index) {
    return this._removeBarRow('entity', index);
  }

  _duplicateStackRow(index) {
    return this._duplicateBarRow('stack', index);
  }

  _removeStackRow(index) {
    return this._removeBarRow('stack', index);
  }

  _pruneBarState(key) {
    if (!key) return;
    if (this._expandedBarKey === key) this._expandedBarKey = null;
    this._entityIconCustomPending.delete(key);
    this._stackIconCustomPending.delete(key);
    clearPaintSectionState(this._paintSections.stack, { type: 'stack', key });
    for (const compSession of this._barSession.components.get(key) ?? []) {
      if (compSession?.key) {
        clearPaintSectionState(this._paintSections.component, { type: 'component', key, componentKey: compSession.key });
      }
    }
    this._barSession.pruneStackComponents(key);
    for (const [id, entry] of [...this._detachedNativeNumberBuffers.entries()]) {
      if (entry.itemKey === key) this._detachedNativeNumberBuffers.delete(id);
    }
    for (const k of [...this._stackCapacitySourceModes.keys()]) {
      if (String(k).startsWith(`${key}:`)) this._stackCapacitySourceModes.delete(k);
    }
    for (const k of [...this._stackComponentSourceModes.keys()]) {
      if (String(k).startsWith(`${key}:`)) this._stackComponentSourceModes.delete(k);
    }
    this._expandedStackComponents = new Set([...this._expandedStackComponents]
      .filter(k => !String(k).startsWith(`${key}:`)));
    this._visitedStackKeys.delete(key);
    this._visitedComponentKeys = new Set([...this._visitedComponentKeys]
      .filter(k => !String(k).startsWith(`${key}:`)));
    this._expandedEntityOverrides.delete(key);
    this._expandedOverrideGroups = new Set([...this._expandedOverrideGroups]
      .filter(groupKey => !String(groupKey).startsWith(`${key}:`)));
    this._numericDrafts.pruneMatching(draftKey => draftKey.startsWith(`${key}::`));
    for (const draftKey of [...this._cssColorDrafts.keys()]) {
      if (String(draftKey).startsWith(`${key}::`)) this._cssColorDrafts.delete(draftKey);
    }
  }

  _pruneComponentState(stackKey, componentKey) {
    if (!stackKey || !componentKey) return;
    const compoundKey = `${stackKey}:${componentKey}`;
    this._expandedStackComponents.delete(compoundKey);
    this._visitedComponentKeys.delete(compoundKey);
    this._stackComponentSourceModes.delete(compoundKey);
    clearPaintSectionState(this._paintSections.component, { type: 'component', key: stackKey, componentKey });
    const prefix = `stack-${stackKey}-comp-${componentKey}-`;
    for (const id of [...this._detachedNativeNumberBuffers.keys()]) {
      if (String(id).startsWith(prefix)) this._detachedNativeNumberBuffers.delete(id);
    }
    this._numericDrafts.pruneMatching(draftKey => String(draftKey).includes(prefix));
  }

  _ensureExpandedBar(sequence) {
    if (!this._expandedBarInitialized) {
      const first = sequence?.[0];
      if (first) {
        this._expandedBarInitialized = true;
        this._expandedBarKey = this._barSession.keyAt(first.kind, first.index) ?? null;
      }
      return;
    }
    if (this._expandedBarKey) {
      const stillExists = (sequence ?? []).some(({ kind, index }) => this._barSession.keyAt(kind, index) === this._expandedBarKey);
      if (!stillExists) this._expandedBarKey = null;
    }
  }

  _setExpandedBar(key) {
    this._expandedBarInitialized = true;
    this._expandedBarKey = key ?? null;
    const list = this._getBarsList();
    if (!list) return;
    for (const row of Array.from(list.children).filter(child => child.matches?.('.bar-shell[data-item-key]'))) {
      const expanded = row.dataset.itemKey === this._expandedBarKey;
      row.dataset.expanded = String(expanded);
      const toggle = row.querySelector('.entity-header [data-action="toggle-bar"]');
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(expanded));
        const chevron = toggle.querySelector('.bar-disclosure-chevron');
        if (chevron) chevron.textContent = expanded ? '▾' : '▸';
      }
      const body = Array.from(row.children).find(child => child.classList?.contains('bar-body'));
      if (body) {
        if (expanded && row.dataset.barKind === 'stack') {
          this._hydrateStackPaintPalette(row.dataset.itemKey);
        }
        body.style.display = expanded ? 'grid' : 'none';
      }
    }
  }

  _setAddBarMenuOpen(open) {
    this._addBarMenuOpen = !!open;
    const toggle = this.shadowRoot?.querySelector('[data-action="toggle-add-bar-menu"]');
    const menu = this.shadowRoot?.querySelector('.add-bar-menu');
    if (toggle) toggle.setAttribute('aria-expanded', String(this._addBarMenuOpen));
    if (menu) {
      menu.hidden = !this._addBarMenuOpen;
      if (this._addBarMenuOpen) {
        menu.querySelector('[role="menuitem"]')?.focus?.({ preventScroll: true });
      }
    }
    if (this._addBarMenuOpen) this._attachAddBarMenuDocumentListeners();
    else this._detachAddBarMenuDocumentListeners();
  }

  _attachAddBarMenuDocumentListeners() {
    const doc = this.ownerDocument;
    if (!doc || this._addBarMenuOutsideClickHandler) return;
    this._addBarMenuOutsideClickHandler = event => {
      if (!this._addBarMenuOpen) return;
      const wrap = this.shadowRoot?.querySelector('.add-bar-menu-wrap');
      const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
      if (wrap && (path.includes(wrap) || wrap.contains?.(event.target))) return;
      this._setAddBarMenuOpen(false);
    };
    this._addBarMenuOutsideKeyHandler = event => {
      if (!this._addBarMenuOpen || event.key !== 'Escape') return;
      this._setAddBarMenuOpen(false);
      this.shadowRoot?.querySelector('[data-action="toggle-add-bar-menu"]')?.focus?.({ preventScroll: true });
    };
    doc.addEventListener('click', this._addBarMenuOutsideClickHandler, true);
    doc.addEventListener('keydown', this._addBarMenuOutsideKeyHandler, true);
  }

  _detachAddBarMenuDocumentListeners() {
    const doc = this.ownerDocument;
    if (doc && this._addBarMenuOutsideClickHandler) {
      doc.removeEventListener('click', this._addBarMenuOutsideClickHandler, true);
    }
    if (doc && this._addBarMenuOutsideKeyHandler) {
      doc.removeEventListener('keydown', this._addBarMenuOutsideKeyHandler, true);
    }
    this._addBarMenuOutsideClickHandler = null;
    this._addBarMenuOutsideKeyHandler = null;
  }

  _confirmDelete(message) {
    const confirm = this.ownerDocument?.defaultView?.confirm;
    return typeof confirm === 'function' && confirm.call(this.ownerDocument.defaultView, message) === true;
  }

  _getActiveStackComponentsList() {
    if (this._expandedBarKey) {
      const list = this._barRowByKey(this._expandedBarKey)?.querySelector('.stack-component-list');
      if (list) return list;
    }
    return this.shadowRoot?.querySelector('.stack-component-list') ?? null;
  }

  _addStackBar() {
    const entries = this._barEntries();
    const item = { mode: 'actual', components: [] };
    const counter = { next: this._barSession.next };
    const session = this._barSession.createKey('stack', item, counter);
    entries.push({ kind: 'stack', index: -1, item, session });
    return this._commitDesiredBars(entries, {
      nextCounter: counter.next,
      expandedBarKey: session.key,
      closeAddBarMenu: true,
      revealKey: session.key,
      revealControl: '[data-kind="stack-name"]',
    });
  }

  _visibleStackComponentEntries(stackKey, stack) {
    const rawComponents = Array.isArray(stack?.components) ? stack.components : [];
    const sessions = this._barSession.components.get(stackKey) ?? [];
    const entries = [];
    rawComponents.forEach((item, rawIndex) => {
      if (!this._isObject(item)) return;
      entries.push({
        rawIndex,
        item: this._cloneDeep(item),
        session: sessions[rawIndex] ?? null,
      });
    });
    return entries;
  }

  _commitStackComponents(stackKey, desiredEntries, {
    nextCounter = null,
    expandComponentKey = null,
    removedComponentKeys = [],
    revealComponentKey = null,
    revealControl = null,
    focus = undefined,
  } = {}) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    if (stackIndex < 0) return false;
    const stacks = this._cloneDeep(this._rawStackList());
    if (!this._isObject(stacks[stackIndex])) return false;
    const written = writeComponentOrder(stacks[stackIndex].components, desiredEntries);
    stacks[stackIndex] = { ...stacks[stackIndex], components: written.components };
    const nextConfig = this._setPathValue(this._draftConfig, ['stacks'], stacks);
    const expectedKeys = buildBarSequence(this._rawEntityList(), stacks)
      .map(entry => `${entry.kind}:${entry.index}`);
    return this._commitConfigChange(nextConfig, {
      preserveRawConfig: true,
      structural: {
        kind: 'components',
        expectedKeys,
        componentCheck: { stackIndex, expectedIndices: written.expectedIndices },
        stackKey,
        sessions: written.sessions,
        nextComponents: written.components,
        nextCounter: nextCounter ?? this._barSession.next,
        expandComponentKey,
        removedComponentKeys,
        revealComponentKey,
        revealControl,
        focus,
      },
    });
  }

  _renderStackComponentRowMarkup(stack, stackIndex, stackKey, component, componentIndex, visibleIndex, totalComponents, diagnostics) {
    const componentKey = this._barSession.componentKeyAt(stackKey, componentIndex);
    if (!componentKey) return '';
    const compoundKey = `${stackKey}:${componentKey}`;
    const compExpanded = this._expandedStackComponents.has(compoundKey);
    if (compExpanded) this._visitedComponentKeys.add(compoundKey);
    return renderStackComponentRow({
      stack,
      stackKey,
      stackIndex,
      component,
      componentIndex,
      visibleIndex,
      componentKey,
      totalComponents,
      expanded: compExpanded,
      mountBody: true,
      modeOverride: this._stackComponentSourceModes.get(compoundKey),
      hass: this._hass,
      issues: diagnostics.components.get(componentIndex) ?? [],
      paintMarkup: this._renderComponentPaintEditor(stack, stackIndex, stackKey, componentIndex, componentKey),
    });
  }

  _refreshStackComponentRow(row, { stack, stackKey, stackIndex, component, componentIndex, visibleIndex, totalComponents, issues }) {
    const componentKey = row.dataset.componentKey;
    const expanded = this._expandedStackComponents.has(`${stackKey}:${componentKey}`);
    const isAvailable = component?.available === true;
    const side = component?.side === 'negative' ? 'negative' : 'positive';
    const title = getComponentSummary(component, componentIndex);
    const badge = getComponentBadge(component);
    row.dataset.componentIndex = String(componentIndex);
    row.querySelectorAll('[data-index]').forEach(el => { el.dataset.index = String(stackIndex); });

    const toggle = row.querySelector('[data-action="toggle-stack-component"]');
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(expanded));
      const chevron = toggle.querySelector('.bar-disclosure-chevron');
      if (chevron) chevron.textContent = expanded ? '▾' : '▸';
    }
    const badgeEl = row.querySelector('.component-kind-badge');
    if (badgeEl) {
      badgeEl.textContent = badge;
      badgeEl.classList.toggle('is-available', isAvailable);
    }
    const titleEl = row.querySelector('.stack-component-title');
    if (titleEl) titleEl.textContent = title;
    const body = row.querySelector('.stack-component-body');
    if (body) body.style.display = expanded ? 'grid' : 'none';

    const drag = row.querySelector('[data-action="drag-component"]');
    if (drag) drag.setAttribute('aria-label', `Reorder ${title}`);
    const up = row.querySelector('[data-action="move-stack-component-up"]');
    if (up) { up.disabled = visibleIndex === 0; up.setAttribute('aria-label', `Move ${title} up`); }
    const down = row.querySelector('[data-action="move-stack-component-down"]');
    if (down) { down.disabled = visibleIndex === totalComponents - 1; down.setAttribute('aria-label', `Move ${title} down`); }
    const dup = row.querySelector('[data-action="duplicate-stack-component"]');
    if (dup) dup.setAttribute('aria-label', `Duplicate ${title}`);
    const rem = row.querySelector('[data-action="remove-stack-component"]');
    if (rem) rem.setAttribute('aria-label', `Remove ${title}`);

    const availCheckbox = row.querySelector('[data-kind="stack-component-available"]');
    if (availCheckbox) {
      availCheckbox.checked = isAvailable;
      availCheckbox.disabled = !isAvailable && resolveAvailableConversionSide(stack, stack?.components, componentIndex) === null;
    }
    const sideSelect = row.querySelector('[data-kind="stack-component-side"]');
    if (sideSelect) {
      const occupied = getOccupiedAvailableSides(stack?.components, componentIndex);
      const posOpt = sideSelect.querySelector('option[value="positive"]');
      const negOpt = sideSelect.querySelector('option[value="negative"]');
      if (posOpt) {
        const disabled = occupied.has('positive') && side !== 'positive';
        posOpt.disabled = disabled;
        posOpt.textContent = disabled ? 'Positive (in use)' : 'Positive';
      }
      if (negOpt) {
        const disabled = occupied.has('negative') && side !== 'negative';
        negOpt.disabled = disabled;
        negOpt.textContent = disabled ? 'Negative (in use)' : 'Negative';
      }
      sideSelect.value = side;
    }
    const diagEl = row.querySelector('.stack-component-diagnostics');
    if (diagEl) {
      const html = renderDiagnosticNotes(issues);
      if (diagEl.innerHTML !== html) diagEl.innerHTML = html;
    }
  }

  _reconcileStackComponentRows(stackKey, { focus = null, revealComponentKey = null, revealControl = null } = {}) {
    const stackRow = this._barRowByKey(stackKey);
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!stackRow || stackIndex < 0 || !this._isObject(stack)) {
      this._render();
      return;
    }
    const subtitle = stackRow.querySelector('.entity-subtitle');
    if (subtitle) subtitle.textContent = getStackSubtitle(stack);
    const list = stackRow.querySelector('.stack-component-list');
    if (!list?.insertBefore || !list?.children) {
      this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
      return;
    }

    const rawComponents = Array.isArray(stack.components) ? stack.components : [];
    const proportional = stack.mode === 'proportional';
    const occupied = getOccupiedAvailableSides(rawComponents);
    const canAddAvailable = !occupied.has('positive') || (!proportional && !occupied.has('negative'));
    const addAvailBtn = stackRow.querySelector('[data-action="add-stack-available-component"]');
    if (addAvailBtn) addAvailBtn.disabled = !canAddAvailable;

    const diagnostics = collectStackDiagnostics(this._getValidationDiagnostics(), stackIndex);
    const validComponents = rawComponents
      .map((component, componentIndex) => ({ component, componentIndex }))
      .filter(({ component }) => this._isObject(component));

    if (!validComponents.length) {
      for (const child of Array.from(list.children)) child.remove();
      const empty = this.ownerDocument.createElement('div');
      empty.className = 'section-note stack-component-empty';
      empty.textContent = 'No components yet. Add a component to populate this stack.';
      list.append(empty);
      this._syncStackDiagnostics(stackKey);
      this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
      this._restoreBarFocus(focus);
      return;
    }

    list.querySelector('.stack-component-empty')?.remove();
    const byKey = new Map(
      Array.from(list.children)
        .filter(child => child.matches?.('.stack-component-shell[data-component-key]'))
        .map(row => [row.dataset.componentKey, row]),
    );
    const insertedRows = [];
    const insertedScopes = [];
    const rows = validComponents.map(({ component, componentIndex }, visibleIndex) => {
      const componentKey = this._barSession.componentKeyAt(stackKey, componentIndex);
      let row = byKey.get(componentKey);
      if (!row) {
        const html = this._renderStackComponentRowMarkup(
          stack, stackIndex, stackKey, component, componentIndex, visibleIndex, validComponents.length, diagnostics,
        );
        const template = this.ownerDocument.createElement('template');
        template.innerHTML = html;
        row = template.content.firstElementChild;
        if (row) {
          insertedRows.push(row);
          insertedScopes.push({ type: 'component', stackIndex, index: componentIndex, key: stackKey, componentKey });
        }
      }
      if (row) {
        this._refreshStackComponentRow(row, {
          stack,
          stackKey,
          stackIndex,
          component,
          componentIndex,
          visibleIndex,
          totalComponents: validComponents.length,
          issues: diagnostics.components.get(componentIndex) ?? [],
        });
      }
      return row;
    }).filter(Boolean);

    placeKeyedRows(list, rows, { keyAttribute: 'componentKey' });
    this._syncStackDiagnostics(stackKey);
    this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
    for (const insertedRow of insertedRows) {
      this._initializeMountedControls({ root: insertedRow, numericFocus: null, syncPaint: false });
    }
    for (const paintScope of insertedScopes) {
      this._syncPaintEditors({ paintScope });
    }
    this._restoreBarFocus(focus);
    if (revealComponentKey) {
      const compRow = keyedRow(list, revealComponentKey, { keyAttribute: 'componentKey' });
      compRow?.scrollIntoView?.({ block: 'nearest' });
      const control = revealControl ? compRow?.querySelector?.(revealControl) : null;
      control?.focus?.({ preventScroll: true });
    }
  }

  _addStackComponent(stackKey, { available = false } = {}) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!this._isObject(stack)) return false;
    const existingRaw = Array.isArray(stack.components) ? stack.components : [];
    const occupied = getOccupiedAvailableSides(existingRaw);
    let item;
    if (available) {
      const side = !occupied.has('positive')
        ? 'positive'
        : (stack.mode !== 'proportional' && !occupied.has('negative') ? 'negative' : null);
      if (!side) return false;
      item = { available: true, side };
    } else {
      item = { value: { entity: '' } };
    }
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const counter = { next: this._barSession.next };
    const session = this._barSession.createComponentKey(item, counter);
    visible.push({ rawIndex: -1, item, session });
    return this._commitStackComponents(stackKey, visible, {
      nextCounter: counter.next,
      expandComponentKey: session.key,
      revealComponentKey: session.key,
      revealControl: '[data-kind="stack-component-name"]',
    });
  }

  _duplicateStackComponent(stackKey, componentKey) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!this._isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const visibleIndex = visible.findIndex(entry => entry.session?.key === componentKey);
    if (visibleIndex < 0) return false;
    const copy = this._cloneDeep(visible[visibleIndex].item);
    if (typeof copy.name === 'string' && copy.name.trim()) copy.name = `${copy.name.trim()} copy`;
    // Duplicating an Available component cannot produce a duplicate Available on the same side.
    if (copy.available === true) {
      const occupied = getOccupiedAvailableSides(stack.components);
      const otherSide = copy.side === 'negative' ? 'positive' : 'negative';
      if (stack.mode !== 'proportional' && !occupied.has(otherSide)) {
        copy.side = otherSide;
      } else {
        delete copy.available;
        delete copy.side;
        copy.value = { entity: '' };
      }
    }
    const counter = { next: this._barSession.next };
    const session = this._barSession.createComponentKey(copy, counter);
    visible.splice(visibleIndex + 1, 0, { rawIndex: -1, item: copy, session });
    return this._commitStackComponents(stackKey, visible, {
      nextCounter: counter.next,
      expandComponentKey: session.key,
      revealComponentKey: session.key,
      revealControl: '[data-kind="stack-component-name"]',
    });
  }

  _removeStackComponent(stackKey, componentKey) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!this._isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const visibleIndex = visible.findIndex(entry => entry.session?.key === componentKey);
    if (visibleIndex < 0) return false;
    visible.splice(visibleIndex, 1);
    return this._commitStackComponents(stackKey, visible, {
      removedComponentKeys: [componentKey],
    });
  }

  _moveStackComponentStep(stackKey, componentKey, delta) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!this._isObject(stack)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const fromVisible = visible.findIndex(entry => entry.session?.key === componentKey);
    if (fromVisible < 0) return false;
    return this._moveStackComponentToIndex(componentKey, fromVisible + delta, stackKey);
  }

  _moveStackComponentToIndex(componentKey, targetVisibleIndex, explicitStackKey = null) {
    const stackKey = explicitStackKey ?? this._expandedBarKey;
    if (!stackKey) return false;
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!this._isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const fromVisible = visible.findIndex(entry => entry.session?.key === componentKey);
    if (fromVisible < 0) return false;
    const toVisible = Math.max(0, Math.min(visible.length - 1, targetVisibleIndex));
    if (toVisible === fromVisible) return false;
    const [moved] = visible.splice(fromVisible, 1);
    visible.splice(toVisible, 0, moved);
    return this._commitStackComponents(stackKey, visible);
  }

  _toggleStackComponentExpanded(stackKey, componentKey) {
    const fullKey = `${stackKey}:${componentKey}`;
    const opening = !this._expandedStackComponents.has(fullKey);
    if (opening) this._expandedStackComponents.add(fullKey);
    else this._expandedStackComponents.delete(fullKey);
    const row = this._barRowByKey(stackKey)?.querySelector(`.stack-component-shell[data-component-key="${componentKey}"]`);
    if (!row) return;
    if (opening) this._hydrateComponentPaintPalette(stackKey, componentKey);
    const btn = row.querySelector('[data-action="toggle-stack-component"]');
    if (btn) {
      btn.setAttribute('aria-expanded', String(opening));
      const chevron = btn.querySelector('.bar-disclosure-chevron');
      if (chevron) chevron.textContent = opening ? '▾' : '▸';
    }
    const body = row.querySelector('.stack-component-body');
    if (body) body.style.display = opening ? 'grid' : 'none';
  }

  _getStackIconMode(stack, key) {
    if (typeof stack?.icon === 'string' && stack.icon.trim()) return 'custom';
    if (key && this._stackIconCustomPending.has(key)) return 'custom';
    return 'off';
  }

  _resolveScopeIndex(scope) {
    if (scope?.type === 'component') {
      const stackKey = scope.key ?? this._barSession.keyAt('stack', Number(scope.stackIndex));
      return scope.componentKey ? this._barSession.componentIndexOf(stackKey, scope.componentKey) : Number(scope.index);
    }
    if (!scope?.key) return Number(scope?.index);
    return scope.type === 'stack'
      ? this._barSession.indexOf('stack', scope.key)
      : this._barSession.indexOf('entity', scope.key);
  }

  _getScopedValue(scope, keyPath) {
    const index = this._resolveScopeIndex(scope);
    if (scope?.type === 'component') {
      const stackIndex = scope.key ? this._barSession.indexOf('stack', scope.key) : Number(scope.stackIndex);
      const comp = this._rawStackList()[stackIndex]?.components?.[index] ?? {};
      return this._getPathValue(comp, this._normalizePath(keyPath));
    }
    if (scope?.type === 'entity') {
      const entry = this._getEntityRawEntry(index);
      return this._getPathValue(entry, this._normalizePath(keyPath));
    }
    if (scope?.type === 'stack') {
      return this._getPathValue(this._rawStackList()[index] ?? {}, this._normalizePath(keyPath));
    }
    return this._getPathValue(this._draftConfig, this._getScopedPath({ ...scope, index }, keyPath));
  }

  _removeScopedValue(scope, keyPath, options = {}) {
    if (scope?.type === 'entity') {
      const nextConfig = this._withEntityScopeConfig((entries) => {
        const entry = this._isObject(entries[scope.index]) ? { ...entries[scope.index] } : { entity: entries[scope.index]?.entity ?? '' };
        entries[scope.index] = this._deletePathValue(entry, this._normalizePath(keyPath));
        return entries;
      });
      return this._applyUserConfig(nextConfig, options);
    }
    return this._setValueAtPath(this._getScopedPath(scope, keyPath), undefined, options);
  }

  _applyScopedMutation(scope, mutator, options = {}) {
    const index = this._resolveScopeIndex(scope);
    const scopeKey = scope?.type === 'entity'
      ? this._barSession.keyAt('entity', Number(scope.index))
      : scope?.type === 'stack' ? this._barSession.keyAt('stack', index) : null;
    const applyOptions = {
      ...(options.paletteEdit ? { ...options, paletteScope: scope } : options),
      ...(scopeKey && !options.paletteEdit ? { rerenderItemKey: scopeKey } : {}),
    };
    if (scope?.type === 'entity') {
      if (options.preserveRawConfig && Array.isArray(this._draftConfig.entities)) {
        const entries = this._cloneDeep(this._draftConfig.entities);
        const rawEntry = entries[index];
        const entry = this._isObject(rawEntry)
          ? this._cloneDeep(rawEntry)
          : { entity: typeof rawEntry === 'string' ? rawEntry : rawEntry?.entity ?? '' };
        entries[index] = mutator(entry);
        const nextConfig = this._setPathValue(this._draftConfig, ['entities'], entries);
        return this._applyUserConfig(nextConfig, applyOptions);
      }
      const nextConfig = this._withEntityScopeConfig((entries) => {
        const rawEntry = entries[index];
        const entry = this._isObject(rawEntry) ? this._cloneDeep(rawEntry) : { entity: rawEntry?.entity ?? '' };
        entries[index] = mutator(entry);
        return entries;
      });
      return this._applyUserConfig(nextConfig, applyOptions);
    }
    if (scope?.type === 'component') {
      const stackIndex = scope.key ? this._barSession.indexOf('stack', scope.key) : Number(scope.stackIndex);
      const stackKey = scope.key ?? this._barSession.keyAt('stack', stackIndex);
      const compIndex = scope.componentKey ? this._barSession.componentIndexOf(stackKey, scope.componentKey) : Number(scope.index);
      const stacks = this._cloneDeep(this._rawStackList());
      if (!this._isObject(stacks[stackIndex]) || !Array.isArray(stacks[stackIndex].components) || !this._isObject(stacks[stackIndex].components[compIndex])) {
        return false;
      }
      stacks[stackIndex].components[compIndex] = mutator(this._cloneDeep(stacks[stackIndex].components[compIndex]));
      const nextConfig = this._setPathValue(this._draftConfig, ['stacks'], stacks);
      return this._applyUserConfig(nextConfig, {
        ...applyOptions,
        preserveRawConfig: true,
        ...(options.paletteEdit ? { paletteScope: scope } : { rerenderItemKey: stackKey }),
        paintScope: { type: 'component', stackIndex, index: compIndex, key: stackKey, componentKey: scope.componentKey },
      });
    }
    if (scope?.type === 'stack') {
      const stacks = this._cloneDeep(this._rawStackList());
      if (!this._isObject(stacks[index])) return false;
      stacks[index] = mutator(this._cloneDeep(stacks[index]));
      const nextConfig = this._setPathValue(this._draftConfig, ['stacks'], stacks);
      return this._applyUserConfig(nextConfig, {
        ...applyOptions, preserveRawConfig: true, paintScope: { type: 'stack', index, key: scopeKey },
      });
    }
    const nextConfig = mutator(this._cloneDeep(this._draftConfig));
    return this._applyUserConfig(nextConfig, applyOptions);
  }

  _setScopedValue(scope, keyPath, value, options = {}) {
    return this._applyScopedMutation(scope, (target) => (
      this._setPathValue(target, this._normalizePath(keyPath), value)
    ), options);
  }

  _removePathsFromTarget(target, keyPaths = []) {
    return removePathsFromTarget(target, keyPaths);
  }

  _pruneEmptyObjectsInTarget(target, keyPath) {
    return pruneEmptyObjectsInTarget(target, keyPath);
  }

  _setCanonicalScopedValue(scope, canonicalPath, value, options = {}) {
    const { deprecatedKeys = [], prunePaths = [] } = options;
    return this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._setPathValue(target, this._normalizePath(canonicalPath), value);
      nextTarget = this._removePathsFromTarget(nextTarget, deprecatedKeys);
      const pathsToPrune = [this._normalizePath(canonicalPath).slice(0, -1), ...prunePaths.map((path) => this._normalizePath(path))];
      pathsToPrune.forEach((path) => {
        if (path.length) {
          nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, path);
        }
      });
      return nextTarget;
    }, options);
  }

  _removeCanonicalScopedValue(scope, canonicalPath, options = {}) {
    const { deprecatedKeys = [], prunePaths = [] } = options;
    return this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._deletePathValue(target, this._normalizePath(canonicalPath));
      nextTarget = this._removePathsFromTarget(nextTarget, deprecatedKeys);
      const pathsToPrune = [this._normalizePath(canonicalPath).slice(0, -1), ...prunePaths.map((path) => this._normalizePath(path))];
      pathsToPrune.forEach((path) => {
        if (path.length) {
          nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, path);
        }
      });
      return nextTarget;
    }, options);
  }

  _setScopedNumericOverride(scope, keyPath, rawValue, options = {}) {
    const normalizedValue = this._normalizeNumberValue(rawValue);
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      return this._removeScopedValue(scope, keyPath, options);
    }
    if (normalizedValue === null) {
      return false;
    }
    return this._setScopedValue(scope, keyPath, normalizedValue, options);
  }

  _setScopedTextOverride(scope, keyPath, rawValue, options = {}) {
    const normalizedValue = this._normalizeTextValue(rawValue).trim();
    if (!normalizedValue) {
      return this._removeScopedValue(scope, keyPath, options);
    }
    return this._setScopedValue(scope, keyPath, normalizedValue, options);
  }

  _setCanonicalScopedNumericOverride(scope, canonicalPath, rawValue, options = {}) {
    const normalizedValue = this._normalizeNumberValue(rawValue);
    if (rawValue === '' || rawValue === null || rawValue === undefined || normalizedValue === null) {
      return this._removeCanonicalScopedValue(scope, canonicalPath, options);
    }
    return this._setCanonicalScopedValue(scope, canonicalPath, normalizedValue, options);
  }

  _setCanonicalScopedTextOverride(scope, canonicalPath, rawValue, options = {}) {
    const normalizedValue = this._normalizeTextValue(rawValue).trim();
    if (!normalizedValue) {
      return this._removeCanonicalScopedValue(scope, canonicalPath, options);
    }
    return this._setCanonicalScopedValue(scope, canonicalPath, normalizedValue, options);
  }

  _getResolvablePartsFromTarget(target, field, options = {}) {
    const canonicalBasePath = options.canonicalBasePath ?? ['scale', field];
    const legacyFixedPath = options.legacyFixedPath ?? [field];
    const legacyEntityPath = options.legacyEntityPath ?? [`${field}_entity`];
    const structuredValue = this._getPathValue(target, canonicalBasePath);
    const legacyFixedValue = this._getPathValue(target, legacyFixedPath);
    const legacyEntityValue = this._getPathValue(target, legacyEntityPath);
    if (structuredValue !== undefined) {
      // Scale keeps its established resolver display rules. Direct Value with
      // percentage fallbacks is shared by Target and Baseline only.
      if (canonicalBasePath[0] === 'scale') {
        const source = normalizeStructuredResolvableValue(structuredValue, options.inheritedSource ?? null, null, { allowPercent: false });
        return {
          fixed: source.fixed ?? '', entity: source.entity ?? '',
          ...(source.attribute ? { attribute: source.attribute } : {}),
        };
      }
      const source = readResolvableSourceParts(structuredValue);
      const inherited = options.inheritedSource ?? {};
      return {
        fixed: source.fixed ?? inherited.fixed ?? '', entity: source.entity ?? inherited.entity ?? '',
        ...((source.attribute ?? inherited.attribute) ? { attribute: source.attribute ?? inherited.attribute } : {}),
        ...(Number.isFinite(source.percent) ? { percent: source.percent } : Number.isFinite(inherited.percent) ? { percent: inherited.percent } : {}),
      };
    }
    return {
      fixed: (!this._isObject(legacyFixedValue) && legacyFixedValue !== undefined) ? legacyFixedValue : '',
      entity: legacyEntityValue ?? '',
    };
  }

  _getResolvableScopedValue(scope, field, options = {}) {
    const target = scope?.type === 'entity'
      ? this._getEntityRawEntry(scope.index)
      : this._draftConfig;
    return this._getResolvablePartsFromTarget(target ?? {}, field, options);
  }

  _getEffectiveResolvableScopedValue(scope, field, options = {}) {
    const localValue = this._getResolvableScopedValue(scope, field, options);
    if (scope?.type !== 'entity') {
      return localValue;
    }
    const inheritedValue = this._getResolvableScopedValue({ type: 'card' }, field, options);
    const target = this._getEntityRawEntry(scope.index);
    if (this._getPathValue(target, options.canonicalBasePath ?? ['scale', field]) !== undefined) {
      return this._getResolvablePartsFromTarget(target, field, { ...options,
        inheritedSource: { fixed: inheritedValue.fixed === '' ? null : inheritedValue.fixed, entity: inheritedValue.entity || null, ...(inheritedValue.attribute ? { attribute: inheritedValue.attribute } : {}), percent: inheritedValue.percent ?? null },
      });
    }
    return {
      fixed: this._hasExplicitOverrideValue(localValue.fixed) ? localValue.fixed : inheritedValue.fixed,
      entity: this._hasExplicitOverrideValue(localValue.entity) ? localValue.entity : inheritedValue.entity,
      ...((this._hasExplicitOverrideValue(localValue.attribute) ? localValue.attribute : inheritedValue.attribute)
        ? { attribute: this._hasExplicitOverrideValue(localValue.attribute) ? localValue.attribute : inheritedValue.attribute } : {}),
      ...(Number.isFinite(this._hasExplicitOverrideValue(localValue.percent) ? localValue.percent : inheritedValue.percent)
        ? { percent: this._hasExplicitOverrideValue(localValue.percent) ? localValue.percent : inheritedValue.percent } : {}),
    };
  }

  _persistResolvableSourcePart(scope, field, part, rawValue, options = {}) {
    const canonicalBasePath = options.canonicalBasePath ?? ['scale', field];
    const legacyFixedPath = options.legacyFixedPath ?? [field];
    const legacyEntityPath = options.legacyEntityPath ?? [`${field}_entity`];
    const prunePaths = options.prunePaths ?? [canonicalBasePath, canonicalBasePath.slice(0, -1)];
    return this._applyScopedMutation(scope, (target) => {
      const localFixed = this._getPathValue(target, legacyFixedPath);
      const hasLocalSource = this._getPathValue(target, canonicalBasePath) !== undefined
        || this._getPathValue(target, legacyEntityPath) !== undefined
        || (localFixed !== undefined && localFixed !== null && !this._isObject(localFixed));
      const currentParts = scope?.type === 'entity' && !hasLocalSource
        ? this._getResolvableScopedValue({ type: 'card' }, field, { canonicalBasePath, legacyFixedPath, legacyEntityPath })
        : this._getResolvablePartsFromTarget(target ?? {}, field, {
        canonicalBasePath,
        legacyFixedPath,
        legacyEntityPath,
        });
      const existingSource = this._getPathValue(target, canonicalBasePath);
      const nextParts = { ...currentParts,
        unknown: readResolvableSourceParts(existingSource).unknown,
      };
      const fixedDraft = part === 'fixed' && this._normalizeNumberValue(rawValue) === null && rawValue !== '' && rawValue !== null && rawValue !== undefined
        ? '' : rawValue;
      const update = updateResolvableSourceParts(nextParts, part, fixedDraft);
      if (!update.valid) return target;

      let nextTarget = this._cloneDeep(target);
      nextTarget = this._deletePathValue(nextTarget, legacyEntityPath);
      const legacyFixedValue = this._getPathValue(nextTarget, legacyFixedPath);
      if (!this._isObject(legacyFixedValue)) {
        nextTarget = this._deletePathValue(nextTarget, legacyFixedPath);
      }
      nextTarget = this._deletePathValue(nextTarget, canonicalBasePath);

      const nextValue = writeResolvableSourceParts(update.parts);
      if (Object.keys(nextValue).length) {
        nextTarget = this._setPathValue(nextTarget, canonicalBasePath, nextValue);
      }

      prunePaths.forEach((path) => {
        if (path.length) {
          nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, path);
        }
      });
      return nextTarget;
    }, options);
  }

  _setCanonicalResolvablePart(scope, field, part, rawValue, options = {}) {
    return this._persistResolvableSourcePart(scope, field, part, rawValue, options);
  }

  _clearCanonicalResolvableValue(scope, field, options = {}) {
    const canonicalBasePath = options.canonicalBasePath ?? ['scale', field];
    const legacyFixedPath = options.legacyFixedPath ?? [field];
    const legacyEntityPath = options.legacyEntityPath ?? [`${field}_entity`];
    const prunePaths = options.prunePaths ?? [canonicalBasePath, canonicalBasePath.slice(0, -1)];
    return this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._deletePathValue(target, canonicalBasePath);
      nextTarget = this._deletePathValue(nextTarget, legacyEntityPath);
      const legacyFixedValue = this._getPathValue(nextTarget, legacyFixedPath);
      if (!this._isObject(legacyFixedValue)) {
        nextTarget = this._deletePathValue(nextTarget, legacyFixedPath);
      }
      prunePaths.forEach((path) => {
        if (path.length) {
          nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, path);
        }
      });
      return nextTarget;
    }, options);
  }

  _getScopedDisplayValue(scope, canonicalPath, fallbackPaths = []) {
    const valuesToTry = [canonicalPath, ...fallbackPaths];
    for (const path of valuesToTry) {
      const value = this._getScopedValue(scope, path);
      if (value !== undefined && value !== null && value !== '') {
        return value;
      }
    }
    return '';
  }

  _getEffectiveScopedDisplayValue(...args) {
    return getEffectiveDisplayValue(this._createSectionContext(), ...args);
  }

  _paintPaletteValues(scope) {
    return readPaintPalette(this._paintSections.bar, scope);
  }

  _targetRenderOptions(scope) {
    return { root: this.shadowRoot, registry: this._paintPresetRegistry,
      paletteValues: readDirectionalPaintPalettes(this._paintSections, 'target', scope),
      paintChildren: directionalPaintChildren(this._paintSections, 'target', opts => this._renderCardGroup(opts)) };
  }

  _syncTargetControls(scope, options = {}) {
    const forceTargetSync = options.forceTargetSyncScope?.type === scope.type
      && (scope.type !== 'entity' || Number(options.forceTargetSyncScope.index) === scope.index);
    this._targetSection.syncControls(this.shadowRoot, scope, { ...this._targetRenderOptions(scope),
      numericDrafts: this._numericDrafts, cssColorDrafts: this._cssColorDrafts,
      replaced: this._targetConfigReplaced || forceTargetSync });
    syncDirectionalPaintRows(this._paintSections, 'target', scope, { deferActivePointerSync: options.deferActivePointerSync });
  }

  _syncTargetEditors() {
    for (const scope of [{ type: 'card' }, ...this._getEntitiesValue().map((_, index) => ({ type: 'entity', index }))]) this._syncTargetControls(scope);
  }

  _baselinePaintPaletteValues(scope, direction) {
    return readPaintPalette(this._paintSections[`baseline-${direction}`], scope);
  }

  _paletteUi() {
    return {
      root: () => this.shadowRoot,
      isRendering: () => this._isRendering,
      lifecycleVersion: () => this._lifecycleVersion,
      owner: () => this,
      render: () => this._render(),
      focus: (control, _scope, options) => this._focusPaletteControl(control, options),
    };
  }

  _applySectionMutation(scope, mutation, options) {
    if (options?.needleEdit?.field !== 'mode' || options.needleEdit.value === 'disabled'
      || scope?.type === 'entity' && options.needleEdit.value === 'inherit') {
      return this._applyScopedMutation(scope, mutation, options);
    }
    // Historical standalone editing policy; it is deliberately absent from the
    // shared Needle section and the Feature's mutation adapter.
    return this._applyScopedMutation(scope, target => {
      let nextTarget = mutation(target);
      const baselineEnabled = this._getPathValue(nextTarget, ['baseline', 'enabled']);
      const baselineParts = this._getResolvablePartsFromTarget(nextTarget ?? {}, 'baseline', {
        canonicalBasePath: ['baseline', 'at'],
        legacyFixedPath: ['baseline'],
        legacyEntityPath: ['baseline', 'at', 'entity'],
      });
      const baselineActive = baselineEnabled === true || (baselineEnabled !== false && this._hasResolvableOverride(baselineParts));
      if (baselineActive) {
        nextTarget = this._deletePathValue(nextTarget, ['baseline']);
      }
      return nextTarget;
    }, options);
  }

  _createSectionContext() {
    const editor = this;
    const context = {
      read: (scope, path) => this._getScopedValue(scope, path),
      mutate: (scope, mutation, options) => this._applySectionMutation(scope, mutation, options),
      scopeKey: (scope) => {
        if (scope?.type === 'entity') {
          const key = this._barSession.keyAt('entity', Number(scope.index));
          return key ? `entity:${key}` : `entity:${scope.index}`;
        }
        if (scope?.type === 'stack') {
          const key = scope.key ?? this._barSession.keyAt('stack', Number(scope.index));
          return key ? `stack:${key}` : `stack:${scope.index}`;
        }
        if (scope?.type === 'component') {
          const stackKey = scope.key ?? this._barSession.keyAt('stack', Number(scope.stackIndex));
          const compKey = scope.componentKey ?? this._barSession.componentKeyAt(stackKey, Number(scope.index));
          return `component:${stackKey}:${compKey}`;
        }
        return 'card';
      },
      source: (scope, key, effective = false) => {
        if (key?.type === 'reference-marker') return getReferenceMarkerSource(key.marker);
        if (key?.type === 'reference-marker-label') return getMarkerLabelSource(this._getGenericMarkers(scope)[key.index]?.label);
        const options = ['baseline', 'target'].includes(key) ? { canonicalBasePath: [key, 'at'], legacyFixedPath: [key], legacyEntityPath: key === 'target' ? ['target_entity'] : ['baseline', 'at', 'entity'] } : {};
        return effective ? this._getEffectiveResolvableScopedValue(scope, key, options) : this._getResolvableScopedValue(scope, key, options);
      },
      setSource: (scope, key, part, value) => key?.type === 'reference-marker'
        ? this._referenceMarkersSection._setGenericMarkerSourcePart(scope, key.index, part, value)
        : key?.type === 'reference-marker-label'
          ? this._referenceMarkersSection._setGenericMarkerLabelSourcePart(scope, key.index, part, value) : key === 'baseline'
        ? this._persistBaselineSourcePart(scope, part, value)
        : this._setCanonicalResolvablePart(scope, key, part, value, key === 'target' ? { canonicalBasePath: ['target', 'at'], legacyFixedPath: ['target'], legacyEntityPath: ['target_entity'], prunePaths: [['target', 'at'], ['target']] } : {}),
      destinationState: (scope, destination) => destination === STACK_PAINT || destination === COMPONENT_PAINT
        ? editor._getStackPaintEditorState(scope, destination)
        : getDestinationEditorState(context, scope, destination),
      resolveControlScope: (target) => editor._resolveControlScope(target),
      get hass() { return editor._hass; },
      get paintPresetRegistry() { return editor._paintPresetRegistry; },
    };
    Object.defineProperty(context, 'clearPaintPaletteState', {
      configurable: true,
      value: (scope, destination = BAR_PAINT, property) => clearPaintSectionState(this._paintSections[destination.id], scope, property),
      writable: true,
    });
    Object.defineProperty(context, 'invalidatePresetPaletteDrafts', {
      value: (scope, destination) => invalidatePresetPaletteDrafts(this._paintSections[destination.id], scope),
    });
    return context;
  }

  _renderScaleSection(scope) {
    return renderScaleSection(this._createSectionContext(), scope);
  }

  _renderFormattingSection(scope, options) {
    return renderFormattingSection(this._createSectionContext(), scope, options);
  }

  _getScopedFormattingValue(scope, key) {
    return getFormattingValue(this._createSectionContext(), scope, key);
  }

  _getEffectiveScopedFormattingValue(scope, key) {
    return getEffectiveFormattingValue(this._createSectionContext(), scope, key);
  }

  _setScopedFormattingUnit(scope, rawValue) {
    return setFormattingUnit(this._createSectionContext(), scope, rawValue);
  }

  _setScopedFormattingDecimal(scope, rawValue) {
    return setFormattingDecimal(this._createSectionContext(), scope, rawValue);
  }

  _clearFormattingOverride(scope) {
    return clearFormattingOverride(this._createSectionContext(), scope);
  }

  _hasFormattingOverride(scope) {
    return hasFormattingOverride(this._createSectionContext(), scope);
  }

  _getScopedLayoutValue(scope, key) {
    if (key === 'height') {
      return this._getScopedValue(scope, ['layout', 'height'])
        ?? this._getScopedValue(scope, ['height'])
        ?? '';
    }
    if (key === 'position') {
      return this._getScopedValue(scope, ['layout', 'label', 'position'])
        ?? this._getScopedValue(scope, ['label_position'])
        ?? '';
    }
    if (key === 'width') {
      return this._getScopedValue(scope, ['layout', 'label', 'width'])
        ?? this._getScopedValue(scope, ['label_width'])
        ?? '';
    }
    if (key === 'hero_size') {
      return this._getScopedValue(scope, ['layout', 'hero', 'size'])
        ?? this._getScopedValue(scope, ['layout', 'label', 'hero_size'])
        ?? '';
    }
    if (key === 'value_size') {
      return this._getScopedValue(scope, ['layout', 'hero', 'value_size'])
        ?? '';
    }
    return '';
  }

  _getEffectiveScopedLayoutValue(scope, key) {
    if (key === 'height') {
      return this._getEffectiveScopedDisplayValue(scope, ['layout', 'height'], [['height']]);
    }
    if (key === 'position') {
      const resolved = this._getEffectiveScopedDisplayValue(scope, ['layout', 'label', 'position'], [['label_position']]);
      if (resolved !== '' && resolved !== undefined && resolved !== null) return resolved;
      return scope?.type === 'stack' ? 'above' : '';
    }
    if (key === 'width') {
      return this._getEffectiveScopedDisplayValue(scope, ['layout', 'label', 'width'], [['label_width']]);
    }
    if (key === 'hero_size') {
      return this._getEffectiveScopedDisplayValue(scope, ['layout', 'hero', 'size'], [['layout', 'label', 'hero_size']]);
    }
    if (key === 'value_size') {
      return this._getEffectiveScopedDisplayValue(scope, ['layout', 'hero', 'value_size']);
    }
    return '';
  }

  _setScopedLayoutLabelPosition(scope, value) {
    if (!value) {
      return this._removeCanonicalScopedValue(scope, ['layout', 'label', 'position'], {
        deprecatedKeys: [['label_position']],
        prunePaths: [['layout', 'label'], ['layout']],
        rerender: true,
      });
    }
    const didSet = this._setCanonicalScopedValue(scope, ['layout', 'label', 'position'], value, {
      deprecatedKeys: [['label_position']],
      prunePaths: [['layout', 'label'], ['layout']],
      rerender: true,
    });
    if (!didSet || value === 'hero') return didSet;
    this._removeCanonicalScopedValue(scope, ['layout', 'label', 'hero_size'], {
      prunePaths: [['layout', 'label'], ['layout']],
      rerender: true,
    });
    this._removeCanonicalScopedValue(scope, ['layout', 'hero'], {
      prunePaths: [['layout']],
      rerender: true,
    });
    return true;
  }

  _setLayoutLabelPosition(value) {
    return this._setScopedLayoutLabelPosition({ type: 'card' }, value);
  }

  _setScopedLayoutHeroSize(scope, value) {
    if (!value) {
      return this._removeCanonicalScopedValue(scope, ['layout', 'hero', 'size'], {
        deprecatedKeys: [['layout', 'label', 'hero_size']],
        prunePaths: [['layout', 'hero'], ['layout']],
      });
    }
    return this._setCanonicalScopedValue(scope, ['layout', 'hero', 'size'], value, {
      deprecatedKeys: [['layout', 'label', 'hero_size']],
      prunePaths: [['layout', 'hero'], ['layout']],
    });
  }

  _setLayoutHeroSize(value) {
    return this._setScopedLayoutHeroSize({ type: 'card' }, value);
  }

  _normalizeHeroValueSizeValue(value) {
    const numericValue = this._normalizeNumberValue(value);
    if (numericValue === null) return null;
    return Math.min(112, Math.max(12, numericValue));
  }

  _setScopedLayoutHeroValueSize(scope, value) {
    if (value === '' || value === null || value === undefined) {
      return this._removeCanonicalScopedValue(scope, ['layout', 'hero', 'value_size'], {
        prunePaths: [['layout', 'hero'], ['layout']],
      });
    }
    const valueSize = this._normalizeHeroValueSizeValue(value);
    if (valueSize === null) return false;
    return this._setCanonicalScopedValue(scope, ['layout', 'hero', 'value_size'], valueSize, {
      prunePaths: [['layout', 'hero'], ['layout']],
    });
  }

  _setLayoutHeroValueSize(value) {
    return this._setScopedLayoutHeroValueSize({ type: 'card' }, value);
  }

  _setScopedLayoutHeight(scope, value) {
    const numericValue = this._normalizeNumberValue(value);
    if (value === '' || value === null || value === undefined) {
      return this._removeCanonicalScopedValue(scope, ['layout', 'height'], {
        deprecatedKeys: [['height']],
        prunePaths: [['layout']],
      });
    }
    if (numericValue === null || numericValue < 24) {
      return false;
    }
    return this._setCanonicalScopedValue(scope, ['layout', 'height'], numericValue, {
      deprecatedKeys: [['height']],
      prunePaths: [['layout']],
    });
  }

  _setLayoutHeight(value) {
    return this._setScopedLayoutHeight({ type: 'card' }, value);
  }

  _setScopedLayoutLabelWidth(scope, value) {
    const numericValue = this._normalizeNumberValue(value);
    if (value === '' || value === null || value === undefined) {
      return this._removeCanonicalScopedValue(scope, ['layout', 'label', 'width'], {
        deprecatedKeys: [['label_width']],
        prunePaths: [['layout', 'label'], ['layout']],
      });
    }
    if (numericValue === null) {
      return false;
    }
    return this._setCanonicalScopedValue(scope, ['layout', 'label', 'width'], numericValue, {
      deprecatedKeys: [['label_width']],
      prunePaths: [['layout', 'label'], ['layout']],
    });
  }

  _clearLayoutOverride(scope) {
    return this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._deletePathValue(target, ['layout', 'height']);
      nextTarget = this._deletePathValue(nextTarget, ['layout', 'label', 'position']);
      nextTarget = this._deletePathValue(nextTarget, ['layout', 'label', 'hero_size']);
      nextTarget = this._deletePathValue(nextTarget, ['layout', 'label', 'width']);
      nextTarget = this._deletePathValue(nextTarget, ['layout', 'hero']);
      nextTarget = this._deletePathValue(nextTarget, ['height']);
      nextTarget = this._deletePathValue(nextTarget, ['label_position']);
      nextTarget = this._deletePathValue(nextTarget, ['label_width']);
      nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, ['layout', 'label']);
      nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, ['layout']);
      return nextTarget;
    }, { rerender: true });
  }

  _hasLayoutOverride(scope) {
    const layoutValue = this._getScopedValue(scope, ['layout']) ?? {};
    const labelValue = this._isObject(layoutValue) ? (layoutValue.label ?? {}) : {};
    if (this._isObject(layoutValue) && (
      Object.prototype.hasOwnProperty.call(layoutValue, 'height')
      || (this._isObject(labelValue) && (
        Object.prototype.hasOwnProperty.call(labelValue, 'position')
        || Object.prototype.hasOwnProperty.call(labelValue, 'hero_size')
        || Object.prototype.hasOwnProperty.call(labelValue, 'width')
      ))
    )) {
      return true;
    }
    if (this._isObject(layoutValue) && this._isObject(layoutValue.hero) && Object.keys(layoutValue.hero).length) {
      return true;
    }
    return this._getScopedValue(scope, ['height']) !== undefined
      || this._getScopedValue(scope, ['label_position']) !== undefined
      || this._getScopedValue(scope, ['label_width']) !== undefined;
  }

  _setScaleBound(key, value) {
    return setScalePart(this._createSectionContext(), { type: 'card' }, key, 'fixed', value);
  }

  _clearScaleOverride(scope) {
    return clearScaleOverride(this._createSectionContext(), scope);
  }

  _setBarFillStyle(value) {
    return this._setScopedBarFillStyle({ type: 'card' }, value);
  }

  _setBarColor(value) {
    return this._setScopedBarColor({ type: 'card' }, value);
  }

  _setGradientStops(...args) {
    return this._gradientStopsSection._setGradientStops(...args);
  }

  _setSegments(...args) {
    return this._segmentsSection._setSegments(...args);
  }

  _getDefaultGradientStops(...args) {
    return this._gradientStopsSection._getDefaultGradientStops(...args);
  }

  _normalizeGradientStopPosValue(...args) {
    return this._gradientStopsSection._normalizeGradientStopPosValue(...args);
  }

  _sanitizeGradientStopsForEmit(...args) {
    return this._gradientStopsSection._sanitizeGradientStopsForEmit(...args);
  }

  _getGradientStopDraftColorDefault(...args) {
    return this._gradientStopsSection._getGradientStopDraftColorDefault(...args);
  }

  _getNextSuggestedGradientStopPos(...args) {
    return this._gradientStopsSection._getNextSuggestedGradientStopPos(...args);
  }

  _getGradientStopsDraftKey(...args) {
    return this._gradientStopsSection._getGradientStopsDraftKey(...args);
  }

  _getGradientStopPosTextKey(...args) {
    return this._gradientStopsSection._getGradientStopPosTextKey(...args);
  }

  _getGradientStopPosText(...args) {
    return this._gradientStopsSection._getGradientStopPosText(...args);
  }

  _setGradientStopPosText(...args) {
    return this._gradientStopsSection._setGradientStopPosText(...args);
  }

  _clearGradientStopPosText(...args) {
    return this._gradientStopsSection._clearGradientStopPosText(...args);
  }

  _clearGradientStopScopeTextState(...args) {
    return this._gradientStopsSection._clearGradientStopScopeTextState(...args);
  }

  _getGradientStopsUiRows(...args) {
    return this._gradientStopsSection._getGradientStopsUiRows(...args);
  }

  _setGradientStopsUiRows(...args) {
    return this._gradientStopsSection._setGradientStopsUiRows(...args);
  }

  _getStoredScopedGradientStops(...args) {
    return this._gradientStopsSection._getStoredScopedGradientStops(...args);
  }

  _getFallbackGradientStops(...args) {
    return this._gradientStopsSection._getFallbackGradientStops(...args);
  }

  _createGradientStopDraftState(...args) {
    return this._gradientStopsSection._createGradientStopDraftState(...args);
  }

  _getGradientStopsDraftState(...args) {
    return this._gradientStopsSection._getGradientStopsDraftState(...args);
  }

  _setGradientStopsDraftState(...args) {
    return this._gradientStopsSection._setGradientStopsDraftState(...args);
  }

  _setGradientStopsDraftField(...args) {
    return this._gradientStopsSection._setGradientStopsDraftField(...args);
  }

  _getValidGradientDraftStop(...args) {
    return this._gradientStopsSection._getValidGradientDraftStop(...args);
  }

  _hasGradientStopDuplicate(...args) {
    return this._gradientStopsSection._hasGradientStopDuplicate(...args);
  }

  _canAddGradientStop(...args) {
    return this._gradientStopsSection._canAddGradientStop(...args);
  }

  _getGradientDraftValidationMessage(...args) {
    return this._gradientStopsSection._getGradientDraftValidationMessage(...args);
  }

  _isDefaultGradientStops(...args) {
    return this._gradientStopsSection._isDefaultGradientStops(...args);
  }

  _setScopedGradientStops(scope, stops, options = {}) {
    const sanitizedStops = this._sanitizeGradientStopsForEmit(stops);
    const grouped = usesGroupedBarPaint(this._createSectionContext(), scope);
    const shouldRemove = !grouped && sanitizedStops.length > 0 && (sanitizedStops.length < 2 || this._isDefaultGradientStops(sanitizedStops));
    const previousUiRowsJson = this._serializeConfig(this._getGradientStopsUiRows(scope) ?? []);
    this._clearGradientStopScopeTextState(scope);
    this._setGradientStopsUiRows(scope, sanitizedStops);
    const applied = grouped ? createBarPaintBindings(this._createSectionContext(), scope).set('gradient_stops', sanitizedStops, options) : this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._deletePathValue(target, ['gradient_stops']);
      nextTarget = this._deletePathValue(nextTarget, ['bar', 'gradient_stops']);
      if (!shouldRemove) {
        nextTarget = this._setPathValue(nextTarget, ['bar', 'gradient_stops'], sanitizedStops);
      }
      nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, ['bar']);
      return nextTarget;
    }, options);
    if (applied === false && options?.rerender && this._serializeConfig(sanitizedStops) !== previousUiRowsJson) {
      this._render();
    }
    return applied;
  }

  _clearGradientStopsOverride(...args) {
    return this._gradientStopsSection._clearGradientStopsOverride(...args);
  }

  _setScopedSegments(scope, segments, options = {}) {
    const grouped = usesGroupedBarPaint(this._createSectionContext(), scope);
    const prepared = grouped ? prepareBarPaintSegments(this._createSectionContext(), scope, segments) : segments;
    const nextSegments = options?.sort === false ? this._cloneDeep(prepared) : this._sortSegmentsForEditor(prepared);
    const fallbackSegments = this._getFallbackSegments(scope);
    const shouldRemove = !Array.isArray(nextSegments)
      || (!grouped && nextSegments.length > 0 && fallbackSegments.length > 0 && this._segmentsEqualForEditor(nextSegments, fallbackSegments));
    this._setSegmentsUiRows(scope, nextSegments);
    const applied = grouped ? createBarPaintBindings(this._createSectionContext(), scope).set('segments', nextSegments, options) : this._applyScopedMutation(scope, (target) => {
      let nextTarget = this._deletePathValue(target, ['bar', 'segments']);
      nextTarget = this._deletePathValue(nextTarget, ['segments']);
      nextTarget = this._deletePathValue(nextTarget, ['severity']);
      if (!shouldRemove) {
        nextTarget = this._setPathValue(nextTarget, ['bar', 'segments'], nextSegments);
      }
      nextTarget = this._pruneEmptyObjectsInTarget(nextTarget, ['bar']);
      return nextTarget;
    }, options);
    return applied;
  }

  _clearSegmentsOverride(...args) {
    return this._segmentsSection._clearSegmentsOverride(...args);
  }

  _setNeedle(...args) {
    return this._needleSection._setNeedle(...args);
  }

  _getScopedPeakConfig(...args) {
    return this._extremaSection._getScopedPeakConfig(...args);
  }

  _getEffectiveScopedPeakConfig(...args) {
    return this._extremaSection._getEffectiveScopedPeakConfig(...args);
  }

  _hasPeakOverride(...args) {
    return this._extremaSection._hasPeakOverride(...args);
  }

  _getPeakSummary(...args) {
    return this._extremaSection._getPeakSummary(...args);
  }

  _clearPeakOverride(...args) {
    return this._extremaSection._clearPeakOverride(...args);
  }

  _setScopedPeakEnabled(...args) {
    return this._extremaSection._setScopedPeakEnabled(...args);
  }

  _setScopedPeakColor(...args) {
    return this._extremaSection._setScopedPeakColor(...args);
  }

  _getScopedMarkerExtras(...args) {
    return this._extremaSection._getScopedMarkerExtras(...args);
  }

  _hasExtremumOverride(...args) {
    return this._extremaSection._hasExtremumOverride(...args);
  }

  _getEffectiveMarkerExtras(...args) {
    return this._extremaSection._getEffectiveMarkerExtras(...args);
  }

  _getScopedFloorConfig(...args) {
    return this._extremaSection._getScopedFloorConfig(...args);
  }

  _getEffectiveScopedFloorConfig(...args) {
    return this._extremaSection._getEffectiveScopedFloorConfig(...args);
  }

  _getFloorSummary(...args) {
    return this._extremaSection._getFloorSummary(...args);
  }

  _getMarkerResetSummary(...args) {
    return this._extremaSection._getMarkerResetSummary(...args);
  }

  _getCardTargetMarkerSummary(...args) {
    return this._targetSection._getCardTargetMarkerSummary(...args);
  }

  _setScopedExtremumEnabled(...args) {
    return this._extremaSection._setScopedExtremumEnabled(...args);
  }

  _setScopedExtremumColor(...args) {
    return this._extremaSection._setScopedExtremumColor(...args);
  }

  _setScopedExtremumWindow(...args) {
    return this._extremaSection._setScopedExtremumWindow(...args);
  }

  _setScopedExtremumLabelShow(...args) {
    return this._extremaSection._setScopedExtremumLabelShow(...args);
  }

  _setScopedExtremumLabelDecimal(...args) {
    return this._extremaSection._setScopedExtremumLabelDecimal(...args);
  }

  _getBuiltinMarkerLabelOptions(scope, key) {
    const show = key === 'target' ? this._getEffectiveTargetLabelShowValue(scope) : this._getEffectiveMarkerExtras(scope, key).labelShow;
    return getBuiltinMarkerLabelOptions(this._createSectionContext(), scope, key, show);
  }

  _renderBuiltinMarkerLabelControls(scope, key, title) {
    return renderBuiltinMarkerLabelControls(scope, key, title, this._getBuiltinMarkerLabelOptions(scope, key));
  }

  _setBuiltinMarkerLabelField(...args) {
    return setBuiltinMarkerLabelField(this._createSectionContext(), ...args);
  }

  _clearFloorOverride(...args) {
    return this._extremaSection._clearFloorOverride(...args);
  }

  _setFixedMarkerValue(rootKey, enabled, value) {
    const numericValue = this._normalizeNumberValue(value);
    if (!enabled || numericValue === null) {
      return this._removeCanonicalScopedValue({ type: 'card' }, [rootKey, 'at', 'fixed'], {
        deprecatedKeys: rootKey === 'target' ? [['target_entity']] : [],
        prunePaths: [[rootKey, 'at'], [rootKey]],
      });
    }

    return this._setCanonicalScopedValue({ type: 'card' }, [rootKey, 'at', 'fixed'], numericValue, {
      deprecatedKeys: rootKey === 'target' ? [['target_entity']] : [],
      prunePaths: [[rootKey, 'at'], [rootKey]],
    });
  }

  _setPeakShow(...args) {
    return this._extremaSection._setPeakShow(...args);
  }

  _readFixedMarker(rootKey) {
    const rawValue = this._draftConfig[rootKey];
    if (this._isObject(rawValue)) {
      const fixed = this._isObject(rawValue?.at) ? rawValue.at.fixed : rawValue?.at;
      return {
        enabled: fixed !== undefined && fixed !== null && fixed !== '',
        value: fixed ?? '',
      };
    }
    return {
      enabled: rawValue !== undefined && rawValue !== null && rawValue !== '',
      value: rawValue ?? '',
    };
  }

  _getGradientStopsValue(...args) {
    return this._gradientStopsSection._getGradientStopsValue(...args);
  }

  _getSegmentsValue(...args) {
    return this._segmentsSection._getSegmentsValue(...args);
  }

  _getSegmentsScopeKey(...args) {
    return this._segmentsSection._getSegmentsScopeKey(...args);
  }

  _getSegmentBoundaryTextKey(...args) {
    return this._segmentsSection._getSegmentBoundaryTextKey(...args);
  }

  _getSegmentBoundaryText(...args) {
    return this._segmentsSection._getSegmentBoundaryText(...args);
  }

  _setSegmentBoundaryText(...args) {
    return this._segmentsSection._setSegmentBoundaryText(...args);
  }

  _clearSegmentBoundaryText(...args) {
    return this._segmentsSection._clearSegmentBoundaryText(...args);
  }

  _clearSegmentScopeTextState(...args) {
    return this._segmentsSection._clearSegmentScopeTextState(...args);
  }

  _getSegmentsUiRows(...args) {
    return this._segmentsSection._getSegmentsUiRows(...args);
  }

  _setSegmentsUiRows(...args) {
    return this._segmentsSection._setSegmentsUiRows(...args);
  }

  _getSegmentDraftState(...args) {
    return this._segmentsSection._getSegmentDraftState(...args);
  }

  _setSegmentDraftState(...args) {
    return this._segmentsSection._setSegmentDraftState(...args);
  }

  _setSegmentDraftField(...args) {
    return this._segmentsSection._setSegmentDraftField(...args);
  }

  _isSegmentFillStyle(...args) {
    return this._segmentsSection._isSegmentFillStyle(...args);
  }

  _getDefaultSegments(...args) {
    return this._segmentsSection._getDefaultSegments(...args);
  }

  _getStoredScopedSegments(...args) {
    return this._segmentsSection._getStoredScopedSegments(...args);
  }

  _parseSegmentBoundaryInput(...args) {
    return this._segmentsSection._parseSegmentBoundaryInput(...args);
  }

  _formatSegmentBoundaryValue(...args) {
    return this._segmentsSection._formatSegmentBoundaryValue(...args);
  }

  _getSegmentDraftColorDefault(...args) {
    return this._segmentsSection._getSegmentDraftColorDefault(...args);
  }

  _getNewSegmentDefaults(...args) {
    return this._segmentsSection._getNewSegmentDefaults(...args);
  }

  _createSegmentDraftState(...args) {
    return this._segmentsSection._createSegmentDraftState(...args);
  }

  _normalizeSegmentForEditorComparison(...args) {
    return this._segmentsSection._normalizeSegmentForEditorComparison(...args);
  }

  _segmentsEqualForEditor(...args) {
    return this._segmentsSection._segmentsEqualForEditor(...args);
  }

  _getFallbackSegments(...args) {
    return this._segmentsSection._getFallbackSegments(...args);
  }

  _parseSegmentBoundaryText(...args) {
    return this._segmentsSection._parseSegmentBoundaryText(...args);
  }

  _compareSegmentBoundaries(...args) {
    return this._segmentsSection._compareSegmentBoundaries(...args);
  }

  _buildSegmentValidationRows(...args) {
    return this._segmentsSection._buildSegmentValidationRows(...args);
  }

  _getSegmentRowValidationMessage(...args) {
    return this._segmentsSection._getSegmentRowValidationMessage(...args);
  }

  _getValidSegmentDraft(...args) {
    return this._segmentsSection._getValidSegmentDraft(...args);
  }

  _canAddSegment(...args) {
    return this._segmentsSection._canAddSegment(...args);
  }

  _getSegmentDraftValidationMessage(...args) {
    return this._segmentsSection._getSegmentDraftValidationMessage(...args);
  }

  _getSegmentPreviewBoundaryValue(...args) {
    return this._segmentsSection._getSegmentPreviewBoundaryValue(...args);
  }

  _sortSegmentsForEditor(...args) {
    return this._segmentsSection._sortSegmentsForEditor(...args);
  }

  _getSegmentPreviewRows(...args) {
    return this._segmentsSection._getSegmentPreviewRows(...args);
  }

  _renderSegmentPreviewIntervals(...args) {
    return this._segmentsSection._renderSegmentPreviewIntervals(...args);
  }

  _renderSegmentListRows(...args) {
    return this._segmentsSection._renderSegmentListRows(...args);
  }

  _buildEditorSegmentPreviewStyle(...args) {
    return this._segmentsSection._buildEditorSegmentPreviewStyle(...args);
  }

  _getSegmentPreviewDomIds(...args) {
    return this._segmentsSection._getSegmentPreviewDomIds(...args);
  }

  _renderSegmentPreview(...args) {
    return this._segmentsSection._renderSegmentPreview(...args);
  }

  _refreshSegmentPreview(...args) {
    return this._segmentsSection._refreshSegmentPreview(...args);
  }

  _getSegmentDomIds(...args) {
    return this._segmentsSection._getSegmentDomIds(...args);
  }

  _refreshSegmentUi(...args) {
    return this._segmentsSection._refreshSegmentUi(...args);
  }

  _commitSegmentDraft(...args) {
    return this._segmentsSection._commitSegmentDraft(...args);
  }

  _commitSegmentBoundaryEdit(...args) {
    return this._segmentsSection._commitSegmentBoundaryEdit(...args);
  }

  _commitGradientStopDraft(...args) {
    return this._gradientStopsSection._commitGradientStopDraft(...args);
  }

  _getGradientPreviewDomIds(...args) {
    return this._gradientStopsSection._getGradientPreviewDomIds(...args);
  }

  _refreshGradientDraftUi(...args) {
    return this._gradientStopsSection._refreshGradientDraftUi(...args);
  }

  _commitGradientStopPosEdit(...args) {
    return this._gradientStopsSection._commitGradientStopPosEdit(...args);
  }

  _getFillStyleValue() {
    return getEffectiveFillStyleValue(this._createSectionContext(), { type: 'card' });
  }

  _getFillStyleFromColorMode(colorMode) {
    return getFillStyleFromColorMode(colorMode);
  }

  _getScopedFillStyleValue(scope) {
    return getFillStyleValue(this._createSectionContext(), scope);
  }

  _getEffectiveScopedFillStyleValue(scope) {
    return getEffectiveFillStyleValue(this._createSectionContext(), scope);
  }

  _setScopedBarFillStyle(scope, rawValue) {
    return setBarFillStyle(this._createSectionContext(), scope, rawValue);
  }

  _getScopedBarColorValue(scope) {
    return getBarColorValue(this._createSectionContext(), scope);
  }

  _getEffectiveScopedBarColorValue(scope) {
    return getEffectiveBarColorValue(this._createSectionContext(), scope);
  }

  _setScopedBarColor(scope, rawValue) {
    return setBarColor(this._createSectionContext(), scope, rawValue);
  }

  _getScopedBarSolidFillValue(scope) {
    return getBarSolidFillValue(this._createSectionContext(), scope);
  }

  _getEffectiveScopedBarSolidFillValue(scope) {
    return getEffectiveBarSolidFillValue(this._createSectionContext(), scope);
  }

  _setScopedBarSolidFill(scope, value) {
    return setBarSolidFill(this._createSectionContext(), scope, value);
  }

  _clearEntityBarAppearance(scope) {
    return clearBarAppearanceOverride(this._createSectionContext(), scope);
  }

  _hasEntityBarAppearanceOverride(scope) {
    return hasBarAppearanceOverride(this._createSectionContext(), scope);
  }

  _getScopedNeedleConfig(...args) {
    return this._needleSection._getScopedNeedleConfig(...args);
  }

  _hasNeedleOverride(...args) {
    return this._needleSection._hasNeedleOverride(...args);
  }

  _getEffectiveScopedNeedleConfig(...args) {
    return this._needleSection._getEffectiveScopedNeedleConfig(...args);
  }

  _setScopedNeedleMode(...args) {
    return this._needleSection._setScopedNeedleMode(...args);
  }

  _setScopedNeedleColor(...args) {
    return this._needleSection._setScopedNeedleColor(...args);
  }

  _getNeedleValue(...args) {
    return this._needleSection._getNeedleValue(...args);
  }

  _getPeakShowValue(...args) {
    return this._extremaSection._getPeakShowValue(...args);
  }

  _getScaleFixedValue(key, fallbackKey) {
    return getScaleFixedValue(this._createSectionContext(), key);
  }

  _getScaleEntityValue(key) {
    return getScaleEntityValue(this._createSectionContext(), key);
  }

  _getTargetResolvableValue(...args) {
    return this._targetSection._getTargetResolvableValue(...args);
  }

  _getEffectiveTargetResolvableValue(...args) {
    return this._targetSection._getEffectiveTargetResolvableValue(...args);
  }

  _getTargetMode(...args) {
    return this._targetSection._getTargetMode(...args);
  }

  _getTargetShapeValue(...args) {
    return this._targetSection._getTargetShapeValue(...args);
  }

  _getEffectiveMarkerDirection(...args) {
    return getEffectiveMarkerDirection(this._createSectionContext(), ...args);
  }

  _setMarkerDirection(...args) {
    return setMarkerDirection(this._createSectionContext(), ...args);
  }

  _hasTargetShape(...args) {
    return this._targetSection._hasTargetShape(...args);
  }

  _getEffectiveTargetShapeValue(...args) {
    return this._targetSection._getEffectiveTargetShapeValue(...args);
  }

  _setTargetShape(...args) {
    return this._targetSection._setTargetShape(...args);
  }

  _getEffectiveTargetMode(...args) {
    return this._targetSection._getEffectiveTargetMode(...args);
  }

  _setTargetMode(...args) {
    return this._targetSection._setTargetMode(...args);
  }

  _setTargetResolvablePart(...args) {
    return this._targetSection._setTargetResolvablePart(...args);
  }

  _clearTargetOverride(...args) {
    return this._targetSection._clearTargetOverride(...args);
  }

  _getTargetColorValue(...args) {
    return this._targetSection._getTargetColorValue(...args);
  }

  _getEffectiveTargetColorValue(...args) {
    return this._targetSection._getEffectiveTargetColorValue(...args);
  }

  _hasCustomTargetColor(...args) {
    return this._targetSection._hasCustomTargetColor(...args);
  }

  _setTargetColor(...args) {
    return this._targetSection._setTargetColor(...args);
  }

  _getTargetLabelShowValue(...args) {
    return this._targetSection._getTargetLabelShowValue(...args);
  }

  _getEffectiveTargetLabelShowValue(...args) {
    return this._targetSection._getEffectiveTargetLabelShowValue(...args);
  }

  _setTargetLabelShow(...args) {
    return this._targetSection._setTargetLabelShow(...args);
  }

  _getTargetLabelDecimalValue(...args) {
    return this._targetSection._getTargetLabelDecimalValue(...args);
  }

  _getEffectiveTargetLabelDecimalValue(...args) {
    return this._targetSection._getEffectiveTargetLabelDecimalValue(...args);
  }

  _setTargetLabelDecimal(...args) {
    return this._targetSection._setTargetLabelDecimal(...args);
  }

  _hasTargetOverride(...args) {
    return this._targetSection._hasTargetOverride(...args);
  }

  _getBaselineResolvableValue(...args) {
    return this._baselineSection._getBaselineResolvableValue(...args);
  }

  _getEffectiveBaselineResolvableValue(...args) {
    return this._baselineSection._getEffectiveBaselineResolvableValue(...args);
  }

  _getBaselineMode(...args) {
    return this._baselineSection._getBaselineMode(...args);
  }

  _getEffectiveBaselineMode(...args) {
    return this._baselineSection._getEffectiveBaselineMode(...args);
  }

  _setBaselineMode(...args) {
    return this._baselineSection._setBaselineMode(...args);
  }

  _persistBaselineSourcePart(scope, part, rawValue) {
    return this._persistResolvableSourcePart(scope, 'baseline', part, rawValue, {
      canonicalBasePath: ['baseline', 'at'],
      legacyFixedPath: ['baseline'],
      legacyEntityPath: ['baseline', 'at', 'entity'],
      prunePaths: [['baseline', 'at'], ['baseline']],
    });
  }

  _setBaselineResolvablePart(...args) {
    return this._baselineSection._setBaselineResolvablePart(...args);
  }

  _removeScopedNeedle(...args) {
    return this._needleSection._removeScopedNeedle(...args);
  }

  _clearBaselineOverride(...args) {
    return this._baselineSection._clearBaselineOverride(...args);
  }

  _removeBaseline(...args) {
    return this._baselineSection._removeBaseline(...args);
  }

  _hasBaselineOverride(...args) {
    return this._baselineSection._hasBaselineOverride(...args);
  }

  _entityItemKey(index) {
    return this._barSession.keyAt('entity', Number(index)) ?? `entity-index-${index}`;
  }

  _isEntityOverrideExpanded(index) {
    return this._expandedEntityOverrides.has(this._entityItemKey(index));
  }

  _toggleEntityOverrideExpanded(index) {
    const key = this._entityItemKey(index);
    if (this._expandedEntityOverrides.has(key)) {
      this._expandedEntityOverrides.delete(key);
    } else {
      this._expandedEntityOverrides.add(key);
    }
    const expanded = this._expandedEntityOverrides.has(key);
    const button = this.shadowRoot.querySelector(`.override-toggle[data-index="${index}"]`);
    button?.setAttribute('aria-expanded', String(expanded));
    if (button) button.textContent = `${expanded ? '▾' : '▸'} Overrides`;
    const panel = button?.nextElementSibling;
    if (panel?.classList.contains('override-panel')) panel.style.display = expanded ? 'grid' : 'none';
  }

  _syncExpandedEntityOverrides() {
    const entityKeys = new Set(this._barSession.entities.map(entry => entry.key));
    this._expandedEntityOverrides = new Set(
      [...this._expandedEntityOverrides].filter(key => entityKeys.has(key)),
    );
    const nextGroups = new Set();
    this._expandedOverrideGroups.forEach((key) => {
      const [itemKey, group] = String(key).split(':');
      if (entityKeys.has(itemKey) && group) nextGroups.add(`${itemKey}:${group}`);
    });
    this._expandedOverrideGroups = nextGroups;
  }

  _isCardGroupExpanded(group) {
    return this._expandedCardGroups.has(group);
  }

  _toggleCardGroupExpanded(group) {
    const opening = !this._expandedCardGroups.has(group);
    setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, group, opening);
    if (opening) this._applyParentContextualExpansion({ type: 'card' }, group);
    const expanded = this._isCardGroupExpanded(group);
    const button = this.shadowRoot.querySelector(`#card-group-${group}`);
    const wrapper = button?.closest('.override-group');
    button?.setAttribute('aria-expanded', String(expanded));
    wrapper?.setAttribute('data-expanded', String(expanded));
    const title = button?.querySelector('.override-group-title');
    if (title?.textContent) title.textContent = `${expanded ? '▾' : '▸'} ${title.textContent.slice(2)}`;
    const body = wrapper?.querySelector('.override-group-body');
    if (body) body.style.display = expanded ? 'grid' : 'none';
  }

  _applyParentContextualExpansion(scope, group) {
    const setPaletteExpanded = (childGroup, expanded) =>
      setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, childGroup, expanded);
    if (group === 'baseline' || group === 'entity-baseline') {
      const prefix = scope.type === 'entity' ? `entity-${scope.index}-` : '';
      applyEnabledPaintDisclosureDefaults(['above', 'below'].map(direction =>
        this.shadowRoot.querySelector(`#${prefix}baseline-${direction}-paint-editor`)), setPaletteExpanded);
    } else if (group === 'marker-target' || group === 'target') {
      this._targetSection.applyContextualExpansion(scope, this.shadowRoot, setPaletteExpanded);
    }
  }

  _toggleGenericMarkerExpanded(...args) {
    return this._referenceMarkersSection._toggleGenericMarkerExpanded(...args);
  }

  _getOverrideGroupKey(index, group, scopeKey = null) {
    return `${scopeKey ?? this._entityItemKey(index)}:${group}`;
  }

  _isOverrideGroupExpanded(index, group, scopeKey = null) {
    return this._expandedOverrideGroups.has(this._getOverrideGroupKey(index, group, scopeKey));
  }

  _toggleOverrideGroupExpanded(index, group, scopeKey = null) {
    const key = this._getOverrideGroupKey(index, group, scopeKey);
    const opening = !this._expandedOverrideGroups.has(key);
    const button = scopeKey
      ? this.shadowRoot.querySelector(`#stack-${scopeKey}-group-${group}`)
      : this.shadowRoot.querySelector(`#entity-${index}-group-${group}`);
    setDisclosureExpanded(this.shadowRoot, this._expandedOverrideGroups, key, opening, button);
    if (opening && ['baseline', 'target'].includes(group)) {
      const scope = scopeKey
        ? { type: 'stack', index: this._barSession.indexOf('stack', scopeKey), key: scopeKey }
        : { type: 'entity', index };
      this._applyParentContextualExpansion(scope, group);
    }
    const expanded = this._isOverrideGroupExpanded(index, group, scopeKey);
    const wrapper = button?.closest('.override-group');
    button?.setAttribute('aria-expanded', String(expanded));
    wrapper?.setAttribute('data-expanded', String(expanded));
    const title = button?.querySelector('.override-group-title');
    if (title?.textContent) title.textContent = `${expanded ? '▾' : '▸'} ${title.textContent.slice(2)}`;
    const body = wrapper?.querySelector('.override-group-body');
    if (body) body.style.display = expanded ? 'grid' : 'none';
  }

  _hasExplicitOverrideValue(...args) {
    return hasExplicitOverrideValue(...args);
  }

  _hasResolvableOverride(...args) {
    return hasResolvableOverride(...args);
  }

  _getScaleOverrideSummary(scope) {
    return getScaleOverrideSummary(this._createSectionContext(), scope);
  }

  _getLayoutSummary(scope) {
    const parts = [];
    const height = this._getScopedLayoutValue(scope, 'height');
    const position = this._getScopedLayoutValue(scope, 'position');
    const width = this._getScopedLayoutValue(scope, 'width');
    if (height !== '') parts.push(`Height ${height}`);
    if (position !== '') parts.push(`${position}`);
    if (width !== '') parts.push(`Width ${width}`);
    return parts.length ? parts.join(' • ') : 'Inherited';
  }

  _getTargetOverrideSummary(...args) {
    return this._targetSection._getTargetOverrideSummary(...args);
  }

  _getBaselineOverrideSummary(...args) {
    return this._baselineSection._getBaselineOverrideSummary(...args);
  }

  _getCardBaselineSummary(...args) {
    return this._baselineSection._getCardBaselineSummary(...args);
  }

  _getBarAppearanceSummary(scope) {
    return getBarAppearanceSummary(this._createSectionContext(), scope);
  }

  _getScopedSegmentsValue(...args) {
    return this._segmentsSection._getScopedSegmentsValue(...args);
  }

  _hasSegmentsOverride(...args) {
    return this._segmentsSection._hasSegmentsOverride(...args);
  }

  _getSegmentsSummary(...args) {
    return this._segmentsSection._getSegmentsSummary(...args);
  }

  _getEffectiveFillStyleValue(scope) {
    return getEffectiveFillStyleValue(this._createSectionContext(), scope);
  }

  _getScopedGradientStopsValue(...args) {
    return this._gradientStopsSection._getScopedGradientStopsValue(...args);
  }

  _hasGradientStopsOverride(...args) {
    return this._gradientStopsSection._hasGradientStopsOverride(...args);
  }

  _getGradientStopsSummary(...args) {
    return this._gradientStopsSection._getGradientStopsSummary(...args);
  }

  _buildGradientPreviewEffectiveStops(...args) {
    return this._gradientStopsSection._buildGradientPreviewEffectiveStops(...args);
  }

  _buildEditorGradientPreviewStyle(...args) {
    return this._gradientStopsSection._buildEditorGradientPreviewStyle(...args);
  }

  _getGradientPreviewStyle(...args) {
    return this._gradientStopsSection._getGradientPreviewStyle(...args);
  }

  _renderGradientPreview(...args) {
    return this._gradientStopsSection._renderGradientPreview(...args);
  }

  _getNeedleSummary(...args) {
    return this._needleSection._getNeedleSummary(...args);
  }

  _getFormattingSummary(scope) {
    return getFormattingSummary(this._createSectionContext(), scope);
  }

  _renderOverrideGroup({ index, group, title, summary, content, scopeKey = null }) {
    const expanded = this._isOverrideGroupExpanded(index, group, scopeKey);
    const idPrefix = scopeKey ? `stack-${scopeKey}` : `entity-${index}`;
    const scopeAttr = scopeKey ? ` data-scope-key="${scopeKey}"` : '';
    return `
      <div class="override-group" data-group="${group}" data-expanded="${expanded ? 'true' : 'false'}">
        <button
          type="button"
          id="${idPrefix}-group-${group}"
          class="override-group-toggle"
          data-action="toggle-override-group"
          data-index="${index}"${scopeAttr}
          data-group="${group}"
          aria-expanded="${expanded ? 'true' : 'false'}"
        >
          <span
            id="${idPrefix}-group-${group}-title"
            class="override-group-title"
            data-action="toggle-override-group"
            data-index="${index}"${scopeAttr}
            data-group="${group}"
          >${expanded ? '▾' : '▸'} ${title}</span>
          <span
            id="${idPrefix}-group-${group}-summary"
            class="override-group-summary"
            data-action="toggle-override-group"
            data-index="${index}"${scopeAttr}
            data-group="${group}"
          >${this._escapeAttribute(summary)}</span>
        </button>
        <div class="override-group-body" style="display:${expanded ? 'grid' : 'none'};">
          ${content}
        </div>
      </div>
    `;
  }

  _renderCardGroup(options) {
    return renderCardGroup(options, this._isCardGroupExpanded(options.group));
  }

  _renderEntityInput(entry, index) {
    return renderEntityInput(entry, index);
  }

  _renderEntitySourceInput(kind, index, value, placeholder = 'sensor.example', extraDataset = {}) {
    return renderEntitySourceInput(kind, index, value, placeholder, extraDataset);
  }

  _hasMarkersOverride(...args) {
    return this._referenceMarkersSection._hasMarkersOverride(...args);
  }

  _getGenericMarkers(...args) {
    return this._referenceMarkersSection._getGenericMarkers(...args);
  }

  _getGenericMarkersSummary(...args) {
    return this._referenceMarkersSection._getGenericMarkersSummary(...args);
  }

  _getGenericMarkerScopeKey(...args) {
    return this._referenceMarkersSection._getGenericMarkerScopeKey(...args);
  }

  _getGenericMarkerUiIds(...args) {
    return this._referenceMarkersSection._getGenericMarkerUiIds(...args);
  }

  _resetGenericMarkerUiScope(...args) {
    return this._referenceMarkersSection._resetGenericMarkerUiScope(...args);
  }

  _getGenericMarkerSummary(...args) {
    return this._referenceMarkersSection._getGenericMarkerSummary(...args);
  }

  _refreshGenericMarkerSummary(...args) {
    return this._referenceMarkersSection._refreshGenericMarkerSummary(...args);
  }

  _getGenericMarkerSource(...args) {
    return this._referenceMarkersSection._getGenericMarkerSource(...args);
  }

  _renderGenericMarkersEditor(...args) {
    return this._referenceMarkersSection._renderGenericMarkersEditor(...args);
  }

  _getGenericMarkerScope(...args) {
    return this._referenceMarkersSection._getGenericMarkerScope(...args);
  }

  _setGenericMarkerList(...args) {
    return this._referenceMarkersSection._setGenericMarkerList(...args);
  }

  _updateGenericMarker(...args) {
    return this._referenceMarkersSection._updateGenericMarker(...args);
  }

  _setGenericMarkerSourceMode(...args) {
    return this._referenceMarkersSection._setGenericMarkerSourceMode(...args);
  }

  _setGenericMarkerField(...args) {
    return this._referenceMarkersSection._setGenericMarkerField(...args);
  }

  _cleanupGenericMarkersForEmit(target) {
    if (!this._isObject(target) || !Array.isArray(target.markers)) return target;
    const nextTarget = this._cloneDeep(target);
    nextTarget.markers = nextTarget.markers.map((rawMarker) => {
      if (!this._isObject(rawMarker)) return rawMarker;
      const marker = this._cloneDeep(rawMarker);
      if (marker.show_marker === true) delete marker.show_marker;
      if (this._isObject(marker.at)) {
        const at = this._cloneDeep(marker.at);
        const fixed = this._normalizeNumberValue(at.fixed);
        const entity = this._isObject(at.entity)
          ? { ...at.entity, id: this._normalizeTextValue(at.entity.id).trim() }
          : this._normalizeTextValue(at.entity).trim();
        if (this._isObject(entity)) {
          const attribute = this._normalizeTextValue(entity.attribute).trim();
          if (attribute) entity.attribute = attribute;
          else delete entity.attribute;
          if (!entity.id) delete at.entity;
          else at.entity = attribute ? entity : entity.id;
        }
        if (fixed !== null) at.fixed = fixed;
        else delete at.fixed;
        if (!this._isObject(entity) && entity) at.entity = entity;
        else if (!this._isObject(entity)) delete at.entity;
        if (Object.keys(at).length) marker.at = at;
        else delete marker.at;
      }
      if (marker.lane === 'below') delete marker.lane;
      if (marker.shape === 'circle') delete marker.shape;
      if (marker.direction === 'inward') delete marker.direction;
      if (this._normalizeColorComparisonValue(marker.color) === this._normalizeColorComparisonValue('#888888')) delete marker.color;
      if (this._isObject(marker.label)) {
        const label = this._cloneDeep(marker.label);
        if (label.show === false) delete label.show;
        if (label.show_value === true) delete label.show_value;
        if (label.show_unit === true) delete label.show_unit;
        if (typeof label.text === 'string') {
          label.text = label.text.replace(/\s+/g, ' ').trim();
          if (!label.text) delete label.text;
        }
        const precision = this._normalizeDecimalValue(label.precision ?? label.decimal);
        delete label.decimal;
        if (precision === null) delete label.precision;
        else label.precision = precision;
        delete label.unit;
        if (Object.keys(label).length) marker.label = label;
        else delete marker.label;
      }
      return marker;
    });
    return nextTarget;
  }

  _renderWindowOptions(value) {
    return renderWindowOptions(value);
  }

  _escapeAttribute(value) {
    return escapeAttribute(value);
  }

  _isHexColorValue(value) {
    return isHexColorValue(value);
  }

  _expandHexColor(value) {
    return expandHexColor(value);
  }

  _normalizeColorComparisonValue(value) {
    return normalizeColorComparisonValue(value);
  }

  _renderColorInput(options) {
    return renderColorInput(options);
  }

  _renderListRows(items, renderItem) {
    return items.map((item, index) => renderItem(item, index)).join('');
  }


  _getBarsList() {
    return this.shadowRoot?.getElementById?.('bars-rows')
      ?? this.shadowRoot?.querySelector?.('#bars-rows') ?? null;
  }

  _renderBarRows() {
    this._syncBarSession();
    const entities = this._rawEntityList();
    const stacks = this._rawStackList();
    const entries = this._getEntitiesValue();
    const sequence = buildBarSequence(entities, stacks);
    this._ensureExpandedBar(sequence);
    const totalBars = sequence.length;
    return sequence.map(({ kind, index }, barPosition) => {
      if (kind === 'entity') {
        return this._renderEntityBarRow(entries[index] ?? { entity: '' }, index,
          this._barSession.keyAt('entity', index), totalBars, barPosition);
      }
      return this._renderStackBarRow(stacks[index], index,
        this._barSession.keyAt('stack', index), totalBars, barPosition);
    }).join('');
  }

  _renderStackBodyMarkup(stack, index, key) {
    const scope = { type: 'stack', index, key };
    const diagnostics = collectStackDiagnostics(this._getValidationDiagnostics(), index);
    const inapplicableNotes = collectInapplicableCardNotes(this._draftConfig, stack);
    const iconMode = this._getStackIconMode(stack, key);
    const proportional = stack?.mode === 'proportional';

    const rawComponents = Array.isArray(stack?.components) ? stack.components : [];
    const occupied = getOccupiedAvailableSides(rawComponents);
    const canAddAvailable = !occupied.has('positive') || (!proportional && !occupied.has('negative'));
    const validComponents = rawComponents
      .map((component, componentIndex) => ({ component, componentIndex }))
      .filter(({ component }) => this._isObject(component));

    const componentsMarkup = validComponents.map(({ component, componentIndex }, visibleIndex) => (
      this._renderStackComponentRowMarkup(
        stack, index, key, component, componentIndex, visibleIndex, validComponents.length, diagnostics,
      )
    )).join('');

    const layoutInherited = !this._hasLayoutOverride(scope);
    const effectivePosition = this._getEffectiveScopedLayoutValue(scope, 'position') || 'above';
    const layoutGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'layout',
      title: 'Layout',
      summary: this._getLayoutSummary(scope),
      content: `
        <div class="field-row">
          <div class="toggle">
            <input id="stack-${key}-layout-inherit" type="checkbox" data-kind="entity-layout-inherit" data-index="${index}"${layoutInherited ? ' checked' : ''}>
            <label for="stack-${key}-layout-inherit">Inherit card settings</label>
          </div>
        </div>
        <div class="field-row">
          <label for="stack-${key}-height">Row height</label>
          <input id="stack-${key}-height" type="number" min="24" step="1" data-kind="entity-override-height" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'height'))}" placeholder="inherit card default">
        </div>
        <div class="field-row">
          <label for="stack-${key}-label-position">Label position</label>
          <select id="stack-${key}-label-position" data-kind="entity-layout-label-position" data-index="${index}" value="${this._escapeAttribute(this._getScopedLayoutValue(scope, 'position'))}">
            <option value=""${this._getScopedLayoutValue(scope, 'position') === '' ? ' selected' : ''}>inherit (${this._escapeAttribute(effectivePosition)})</option>
            <option value="above"${this._getScopedLayoutValue(scope, 'position') === 'above' ? ' selected' : ''}>above</option>
            <option value="left"${this._getScopedLayoutValue(scope, 'position') === 'left' ? ' selected' : ''}>left</option>
            <option value="inside"${this._getScopedLayoutValue(scope, 'position') === 'inside' ? ' selected' : ''}>inside</option>
            <option value="hero"${this._getScopedLayoutValue(scope, 'position') === 'hero' ? ' selected' : ''}>hero</option>
            <option value="off"${this._getScopedLayoutValue(scope, 'position') === 'off' ? ' selected' : ''}>off</option>
          </select>
        </div>
        ${effectivePosition === 'hero' ? `
        <div class="field-row">
          <label for="stack-${key}-label-hero-size">Hero size</label>
          <select id="stack-${key}-label-hero-size" data-kind="entity-layout-label-hero-size" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium')}">
            <option value="small"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'small' ? ' selected' : ''}>small</option>
            <option value="medium"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'medium' ? ' selected' : ''}>medium</option>
            <option value="large"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'large' ? ' selected' : ''}>large</option>
          </select>
        </div>
        <div class="field-row">
          <label for="stack-${key}-hero-value-size">Maximum font size</label>
          <input id="stack-${key}-hero-value-size" type="number" min="12" max="112" step="1" data-kind="entity-layout-hero-value-size" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'value_size'))}" placeholder="use Hero size preset">
          <div class="section-note">The hero value may render smaller when needed to fit. A custom value overrides the Hero size preset.</div>
        </div>
        ` : ''}
        <div class="field-row">
          <label for="stack-${key}-label-width">Label width</label>
          <input id="stack-${key}-label-width" type="number" step="1" data-kind="entity-layout-label-width" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'width'))}" placeholder="inherit card default">
        </div>
      `,
    });
    const scaleGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'scale',
      title: 'Scale',
      summary: this._getScaleOverrideSummary(scope),
      content: this._renderScaleSection(scope),
    });
    const formattingGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'formatting',
      title: 'Formatting',
      summary: this._getFormattingSummary(scope),
      content: renderFormattingSection(this._createSectionContext(), scope, { includeUnit: true }),
    });
    const targetGroup = !proportional ? this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'target',
      title: 'Target',
      summary: this._getTargetOverrideSummary(scope),
      content: this._targetSection.render(scope, { ...this._targetRenderOptions(scope), includePaint: false }),
    }) : '';
    const markersGroup = !proportional ? this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'markers',
      title: 'Reference markers',
      summary: this._getGenericMarkersSummary(scope),
      content: this._renderGenericMarkersEditor(scope),
    }) : '';
    const actionsGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'actions',
      title: 'Actions',
      summary: stack && ['tap_action', 'hold_action', 'double_tap_action'].some(slot => Object.prototype.hasOwnProperty.call(stack, slot))
        ? 'Custom row actions' : 'Inherited',
      content: ['tap_action', 'hold_action', 'double_tap_action'].map(slot => this._renderActionSelector(slot, scope)).join(''),
    });

    return renderStackBody({
      stack,
      stackIndex: index,
      stackKey: key,
      hass: this._hass,
      cardConfig: this._draftConfig,
      diagnostics,
      inapplicableNotes,
      iconMode,
      capacityModes: {
        positive: this._stackCapacitySourceModes.get(`${key}:positive`),
        negative: this._stackCapacitySourceModes.get(`${key}:negative`),
      },
      componentsMarkup,
      canAddAvailable,
      stackPaintMarkup: this._renderStackPaintEditor(stack, index, key),
      overrideGroupsMarkup: `${layoutGroup}${scaleGroup}${formattingGroup}${targetGroup}${markersGroup}${actionsGroup}`,
    });
  }

  _renderStackBarRow(stack, index, key, totalBars, barPosition = index) {
    const expanded = key === this._expandedBarKey;
    if (expanded) this._visitedStackKeys.add(key);
    const name = typeof stack?.name === 'string' && stack.name.trim() ? stack.name.trim() : `Stack ${index + 1}`;
    const subtitle = getStackSubtitle(stack);
    const bodyMarkup = this._renderStackBodyMarkup(stack, index, key);

    return `
      <div class="bar-shell stack-shell" data-item-key="${key}" data-bar-kind="stack" data-stack-index="${index}" data-expanded="${expanded ? 'true' : 'false'}">
        <div class="entity-main">
          <div class="entity-header">
            <button type="button" class="bar-disclosure-btn" data-action="toggle-bar" data-bar-key="${key}" aria-expanded="${expanded ? 'true' : 'false'}">
              <span class="bar-disclosure-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
              <span class="bar-kind-badge is-stack">Stack</span>
              <div class="entity-header-main">
                <div class="entity-title" data-bar-label>${this._escapeAttribute(name)}</div>
                <div class="entity-subtitle">${this._escapeAttribute(subtitle)}</div>
              </div>
            </button>
            <div class="entity-actions">
              <button type="button" class="drag-handle" data-action="drag-bar" data-bar-key="${key}" aria-label="Reorder ${this._escapeAttribute(name)}" title="Drag to reorder">⋮⋮</button>
              <button type="button" data-action="move-bar-up" data-bar-key="${key}"${barPosition === 0 ? ' disabled' : ''} aria-label="Move ${this._escapeAttribute(name)} up">↑</button>
              <button type="button" data-action="move-bar-down" data-bar-key="${key}"${barPosition === totalBars - 1 ? ' disabled' : ''} aria-label="Move ${this._escapeAttribute(name)} down">↓</button>
              <button type="button" data-action="duplicate-stack" data-stack-index="${index}">Duplicate</button>
              <button type="button" data-action="remove-stack" data-stack-index="${index}"${totalBars <= 1 ? ' disabled' : ''} aria-label="Remove" title="Remove">🗑</button>
            </div>
          </div>
        </div>
        <div class="bar-body" style="display:${expanded ? 'grid' : 'none'};">
          ${bodyMarkup}
        </div>
      </div>`;
  }

  _renderEntityBarRow(entry, index, key, totalBars, barPosition = index) {
    const expanded = key === this._expandedBarKey;
    const title = entry.name?.trim() || `Entity ${index + 1}`;
    return `
	                  <div class="bar-shell entity-shell" data-item-key="${key}" data-bar-kind="entity" data-entity-shell-index="${index}" data-expanded="${expanded ? 'true' : 'false'}">
	                    <div class="entity-main">
	                      <div class="entity-header">
	                        <button type="button" class="bar-disclosure-btn" data-action="toggle-bar" data-bar-key="${key}" aria-expanded="${expanded ? 'true' : 'false'}">
	                          <span class="bar-disclosure-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
	                          <span class="bar-kind-badge is-entity">Entity</span>
	                          <div class="entity-header-main">
	                            <div class="entity-title" data-bar-label>${this._escapeAttribute(title)}</div>
	                            <div class="entity-subtitle">${this._escapeAttribute(entry.entity || 'Configure entity')}</div>
	                          </div>
	                        </button>
	                        <div class="entity-actions">
	                          <button type="button" class="drag-handle" data-action="drag-bar" data-bar-key="${key}" aria-label="Reorder ${this._escapeAttribute(entry.name || entry.entity || 'entity bar')}" title="Drag to reorder">⋮⋮</button>
	                          <button type="button" data-action="move-entity-up" data-index="${index}"${barPosition === 0 ? ' disabled' : ''} aria-label="Move entity ${index + 1} up">↑</button>
	                          <button type="button" data-action="move-entity-down" data-index="${index}"${barPosition === totalBars - 1 ? ' disabled' : ''} aria-label="Move entity ${index + 1} down">↓</button>
	                          <button type="button" data-action="duplicate-entity" data-index="${index}">Duplicate</button>
	                          <button type="button" data-action="remove-entity" data-index="${index}"${totalBars <= 1 ? ' disabled' : ''} aria-label="Remove" title="Remove">🗑</button>
	                        </div>
	                      </div>
	                    </div>
	                    <div class="bar-body" style="display:${expanded ? 'grid' : 'none'};">
	                      <div class="entity-fields">
	                        ${this._renderEntityInput(entry, index)}
	                        <input type="text" data-kind="entity-name" data-index="${index}" value="${this._escapeAttribute(entry.name ?? '')}" placeholder="Name">
                        <div class="field-row">
                          <label>Attribute</label>
                          ${renderEntityAttributeInput('entity-attribute', index, entry.attribute, entry.entity, this._hass)}
                        </div>
                        ${(() => {
                          const iconMode = this._getEntityIconMode(entry, index);
                          const iconPicker = customElements.get?.('ha-icon-picker')
                            ? `<ha-icon-picker data-kind="entity-icon-picker" data-index="${index}" data-entity="${this._escapeAttribute(entry.entity)}" label="Select an icon" placeholder="Search icons"${iconMode !== 'custom' ? ' disabled' : ''}></ha-icon-picker>`
                            : `<input type="text" data-kind="entity-icon-value" data-index="${index}" value="${this._escapeAttribute(typeof entry.icon === 'string' ? entry.icon : '')}" placeholder="Select an icon"${iconMode !== 'custom' ? ' disabled' : ''} autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false">`;
                          return `<div class="entity-icon-field">
                            <label>Icon</label>
                            <div class="entity-icon-modes" role="radiogroup" aria-label="Entity ${index + 1} icon mode">
                              ${[['default', 'Default'], ['custom', 'Custom'], ['off', 'Off']].map(([mode, label]) => `
                                <label class="entity-icon-mode-option"><input type="radio" data-kind="entity-icon-mode" data-index="${index}" name="entity-icon-mode-${index}" value="${mode}"${iconMode === mode ? ' checked' : ''}>${label}</label>
                              `).join('')}
                            </div>
                            ${iconPicker}
                          </div>`;
                        })()}
	                      </div>
	                    <button type="button" class="override-toggle" data-action="toggle-entity-overrides" data-index="${index}" aria-expanded="${this._isEntityOverrideExpanded(index) ? 'true' : 'false'}">
	                      ${this._isEntityOverrideExpanded(index) ? '▾' : '▸'} Overrides
	                    </button>
                    <div class="override-panel" style="display:${this._isEntityOverrideExpanded(index) ? 'grid' : 'none'};">
                      <div class="section-note">Overrides replace card defaults only for this entity.</div>
                      ${(() => {
                        const scope = { type: 'entity', index };
	                        const targetInherited = !this._hasTargetOverride(scope);
	                        const layoutInherited = !this._hasLayoutOverride(scope);
	                        const peakInherited = !this._hasPeakOverride(scope);
                        const floorInherited = !this._hasExtremumOverride(scope, 'floor');
	                        const scaleGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'scale',
	                          title: 'Scale',
	                          summary: this._getScaleOverrideSummary(scope),
	                          content: this._renderScaleSection(scope),
	                        });
	                        const layoutGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'layout',
	                          title: 'Layout',
	                          summary: this._getLayoutSummary(scope),
	                          content: `
	                      <div class="field-row">
	                        <div class="toggle">
	                          <input id="entity-${index}-layout-inherit" type="checkbox" data-kind="entity-layout-inherit" data-index="${index}"${layoutInherited ? ' checked' : ''}>
                          <label for="entity-${index}-layout-inherit">Inherit card settings</label>
                        </div>
                      </div>
	                      <div class="field-row">
	                        <label for="entity-${index}-height">Row height</label>
	                        <input id="entity-${index}-height" type="number" min="24" step="1" data-kind="entity-override-height" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'height'))}" placeholder="inherit card default">
	                      </div>
	                      <div class="field-row">
	                        <label for="entity-${index}-label-position">Label position</label>
	                        <select id="entity-${index}-label-position" data-kind="entity-layout-label-position" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'position'))}">
                          <option value=""${this._getEffectiveScopedLayoutValue(scope, 'position') === '' ? ' selected' : ''}>inherit card default</option>
                          <option value="left"${this._getEffectiveScopedLayoutValue(scope, 'position') === 'left' ? ' selected' : ''}>left</option>
                          <option value="above"${this._getEffectiveScopedLayoutValue(scope, 'position') === 'above' ? ' selected' : ''}>above</option>
                          <option value="inside"${this._getEffectiveScopedLayoutValue(scope, 'position') === 'inside' ? ' selected' : ''}>inside</option>
                          <option value="hero"${this._getEffectiveScopedLayoutValue(scope, 'position') === 'hero' ? ' selected' : ''}>hero</option>
                          <option value="off"${this._getEffectiveScopedLayoutValue(scope, 'position') === 'off' ? ' selected' : ''}>off</option>
                        </select>
                      </div>
                      ${(this._getEffectiveScopedLayoutValue(scope, 'position') || '') === 'hero' ? `
                      <div class="field-row">
                        <label for="entity-${index}-label-hero-size">Hero size</label>
                        <select id="entity-${index}-label-hero-size" data-kind="entity-layout-label-hero-size" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium')}">
                          <option value="small"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'small' ? ' selected' : ''}>small</option>
                          <option value="medium"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'medium' ? ' selected' : ''}>medium</option>
                          <option value="large"${(this._getEffectiveScopedLayoutValue(scope, 'hero_size') || 'medium') === 'large' ? ' selected' : ''}>large</option>
                        </select>
                      </div>
                      <div class="field-row">
                        <label for="entity-${index}-hero-value-size">Maximum font size</label>
                        <input id="entity-${index}-hero-value-size" type="number" min="12" max="112" step="1" data-kind="entity-layout-hero-value-size" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'value_size'))}" placeholder="use Hero size preset">
                        <div class="section-note">The hero value may render smaller when needed to fit. A custom value overrides the Hero size preset.</div>
                      </div>
                      ` : ''}
	                      <div class="field-row">
	                        <label for="entity-${index}-label-width">Label width</label>
	                        <input id="entity-${index}-label-width" type="number" step="1" data-kind="entity-layout-label-width" data-index="${index}" value="${this._escapeAttribute(this._getEffectiveScopedLayoutValue(scope, 'width'))}" placeholder="inherit card default">
	                      </div>
	                          `,
	                        });
	                        const needleGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'needle',
	                          title: 'Needle',
	                          summary: this._getNeedleSummary(scope),
	                          content: this._needleSection.render(scope),
	                        });
	                        const formattingGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'formatting',
	                          title: 'Formatting',
	                          summary: this._getFormattingSummary(scope),
                          content: renderFormattingSection(this._createSectionContext(), scope, { includeUnit: true }),
	                        });
                        const peakGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'peak',
	                          title: 'Peak',
	                          summary: this._getPeakSummary(scope),
	                          content: this._extremaSection.render(scope, 'peak'),
                        });
                        const floorGroup = this._renderOverrideGroup({
                          index,
                          group: 'floor',
                          title: 'Floor',
                          summary: this._getFloorSummary(scope),
                          content: this._extremaSection.render(scope, 'floor'),
                        });
	                        const markersGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'markers',
	                          title: 'Reference markers',
	                          summary: this._getGenericMarkersSummary(scope),
	                          content: this._renderGenericMarkersEditor(scope),
	                        });
	                        const segmentsGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'segments',
	                          title: 'Segments',
	                          summary: this._getSegmentsSummary(scope),
	                          content: this._segmentsSection.render(scope),
	                        });
	                        const gradientStopsGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'gradient-stops',
	                          title: 'Gradient Stops',
	                          summary: this._getGradientStopsSummary(scope),
	                          content: this._gradientStopsSection.render(scope),
	                        });
	                        const baselineGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'baseline',
	                          title: 'Baseline',
	                          summary: this._getBaselineOverrideSummary(scope),
                          content: this._baselineSection.render(scope, undefined, { root: this.shadowRoot,
                            registry: this._paintPresetRegistry,
                            paletteValues: (paintScope, direction) => this._baselinePaintPaletteValues(paintScope, direction),
                            paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)),
                          }),
	                        });
	                        const targetGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'target',
	                          title: 'Target',
	                          summary: this._getTargetOverrideSummary(scope),
	                          content: this._targetSection.render(scope, this._targetRenderOptions(scope)),
	                        });
                        const actionsGroup = this._renderOverrideGroup({
                          index,
                          group: 'actions',
                          title: 'Actions',
                          summary: (() => {
                            const entry = this._getEntityRawEntry(index);
                            return entry && ['tap_action', 'hold_action', 'double_tap_action'].some(slot => Object.prototype.hasOwnProperty.call(entry, slot)) ? 'Custom row actions' : 'Inherited';
                          })(),
                          content: ['tap_action', 'hold_action', 'double_tap_action'].map(slot => this._renderActionSelector(slot, scope)).join(''),
                        });
	                        const barAppearance = `<div id="entity-${index}-bar-appearance" class="entity-fields" role="group" aria-label="Bar Appearance">
                          ${renderBarAppearanceSection(this._createSectionContext(), scope, () => '', { root: this.shadowRoot, animation: true,
                            paletteValues: this._paintPaletteValues(scope), paintPresetRegistry: this._paintPresetRegistry,
                            paintChildren: () => ({ segments: segmentsGroup, gradient_stops: gradientStopsGroup }),
                          })}
                        </div>`;
	                        const barGroup = this._renderOverrideGroup({
	                          index, group: 'bar', title: 'Bar', summary: this._getBarAppearanceSummary(scope),
	                          content: `${barAppearance}${baselineGroup}${needleGroup}`,
	                        });
	                        return `
                          ${layoutGroup}
                          ${scaleGroup}
                          ${barGroup}
	                          ${targetGroup}
	                          ${peakGroup}
	                          ${floorGroup}
	                          ${markersGroup}
	                          ${formattingGroup}
	                          ${actionsGroup}
	                        `;
	                      })()}
	                    </div>
	                    </div>
                  </div>`;
  }


  _render() {
    if (!this.shadowRoot || this._isRendering || !this._canPerformDomWork()) return;
    const numericFocus = this._numericDrafts.captureFocus(this.shadowRoot);
    this._isRendering = true;
    try {
      const entities = this._getEntitiesValue();
      const layoutLabelPosition = this._getScopedLayoutValue({ type: 'card' }, 'position') || 'left';
      const layoutHeroSize = this._getScopedLayoutValue({ type: 'card' }, 'hero_size') || 'medium';
      const layoutHeroValueSize = this._getScopedLayoutValue({ type: 'card' }, 'value_size');
      const layoutHeight = this._getScopedLayoutValue({ type: 'card' }, 'height');
      const layoutLabelWidth = this._getScopedLayoutValue({ type: 'card' }, 'width');
      this._syncBarSession();
      this._syncExpandedEntityOverrides();
      this._stashNativeNumberBuffers(this.shadowRoot);

      this.shadowRoot.innerHTML = `
	      <style>${editorStyles}</style>
	      <div class="editor">
${this._renderPresetMasterControls()}
${this._renderDecorativeEffectsSection()}
	        <div class="section">
	          <div class="section-head">
	            <h3>Basics</h3>
	          </div>
	          <div class="inline-row editor-grid">
            <div class="field-row">
              <label for="title">Title</label>
              <input id="title" type="text" data-field="title" value="${this._escapeAttribute(this._draftConfig.title ?? '')}">
            </div>
	          </div>
	        </div>

	        <div class="section">
	          <div class="section-head">
	            <h3>Bars</h3>
	            <div class="section-note">Add and arrange Entity and Stacked bars. Bar overrides replace card defaults only for that bar.</div>
	          </div>
	          <div class="field-grid">
              <div id="bars-list" class="list">
                <div id="bars-rows" class="bar-row-list">
	                  ${this._renderBarRows()}
                </div>
                <div class="add-bar-menu-wrap">
                  <button type="button" data-action="toggle-add-bar-menu" aria-haspopup="menu" aria-expanded="${this._addBarMenuOpen ? 'true' : 'false'}">Add bar ▾</button>
                  <div class="add-bar-menu" role="menu"${this._addBarMenuOpen ? '' : ' hidden'}>
                    <button type="button" role="menuitem" data-action="add-entity">Entity bar</button>
                    <button type="button" role="menuitem" data-action="add-stack">Stacked bar</button>
                  </div>
                </div>
              </div>
          </div>
	        </div>


        <div class="section">
          <div class="section-head"><h3>Layout</h3></div>
          <div class="inline-row editor-grid">
            <div class="field-row">
              <label for="layout-height">Row height</label>
              <input id="layout-height" type="number" min="24" step="1" data-field="layout-height" value="${this._escapeAttribute(layoutHeight)}">
            </div>
            <div class="field-row">
              <label for="layout-label-position">Label position</label>
              <select id="layout-label-position" data-field="layout-label-position" value="${this._escapeAttribute(layoutLabelPosition)}">
                <option value="left"${layoutLabelPosition === 'left' ? ' selected' : ''}>left</option>
                <option value="above"${layoutLabelPosition === 'above' ? ' selected' : ''}>above</option>
                <option value="inside"${layoutLabelPosition === 'inside' ? ' selected' : ''}>inside</option>
                <option value="hero"${layoutLabelPosition === 'hero' ? ' selected' : ''}>hero</option>
                <option value="off"${layoutLabelPosition === 'off' ? ' selected' : ''}>off</option>
              </select>
            </div>
            ${layoutLabelPosition === 'hero' ? `
            <div class="field-row">
              <label for="layout-label-hero-size">Hero size</label>
              <select id="layout-label-hero-size" data-field="layout-label-hero-size" value="${this._escapeAttribute(layoutHeroSize)}">
                <option value="small"${layoutHeroSize === 'small' ? ' selected' : ''}>small</option>
                <option value="medium"${layoutHeroSize === 'medium' ? ' selected' : ''}>medium</option>
                <option value="large"${layoutHeroSize === 'large' ? ' selected' : ''}>large</option>
              </select>
            </div>
            <div class="field-row">
              <label for="layout-hero-value-size">Maximum font size</label>
              <input id="layout-hero-value-size" type="number" min="12" max="112" step="1" data-field="layout-hero-value-size" value="${this._escapeAttribute(layoutHeroValueSize)}" placeholder="use Hero size preset">
              <div class="section-note">The hero value may render smaller when needed to fit. A custom value overrides the Hero size preset.</div>
            </div>
            ` : ''}
            <div class="field-row">
              <label for="layout-label-width">Label width</label>
              <input id="layout-label-width" type="number" step="1" data-field="layout-label-width" value="${this._escapeAttribute(layoutLabelWidth)}">
            </div>
          </div>
        </div>
${this._renderScaleSection({ type: 'card' })}

${renderBarAppearanceSection(this._createSectionContext(), { type: 'card' }, () => `${this._baselineSection.render({ type: 'card' }, options => this._renderCardGroup(options), { root: this.shadowRoot,
  registry: this._paintPresetRegistry, paletteValues: (paintScope, direction) => this._baselinePaintPaletteValues(paintScope, direction),
  paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)) })}${this._renderCardGroup({ group: 'needle', title: 'Needle', summary: this._getNeedleSummary({ type: 'card' }), content: this._needleSection.render({ type: 'card' }) })}`, { heading: 'Bar', root: this.shadowRoot, animation: true, paintPresetRegistry: this._paintPresetRegistry, paletteValues: this._paintPaletteValues({ type: 'card' }), paintChildren: () => renderPaintPalette(this._paintSections.bar, { type: 'card' }, opts => this._renderCardGroup(opts)) })}

${renderMarkersSection({
  renderGroup: options => this._renderCardGroup(options),
  target: { summary: this._getCardTargetMarkerSummary(), content: this._targetSection.render({ type: 'card' }, this._targetRenderOptions({ type: 'card' })) },
  peak: { summary: this._getMarkerResetSummary('peak'), content: this._extremaSection.render({ type: 'card' }, 'peak') },
  floor: { summary: this._getMarkerResetSummary('floor'), content: this._extremaSection.render({ type: 'card' }, 'floor') },
  references: { summary: this._getGenericMarkersSummary({ type: 'card' }), content: this._renderGenericMarkersEditor({ type: 'card' }) },
})}

${this._renderFormattingSection({ type: 'card' })}

        <div class="section">
          <div class="section-head">
            <h3>Actions</h3>
            <div class="section-note">Configure the default action for entity rows. Entity overrides inherit these settings.</div>
          </div>
          <div class="field-grid">
            ${['tap_action', 'hold_action', 'double_tap_action'].map(slot => this._renderActionSelector(slot)).join('')}
          </div>
        </div>
      </div>
    `;

      this._restoreNativeNumberBuffers(this.shadowRoot);
      this._syncPresetMasterControls();
      this._bindShadowListeners();
      this._initializeMountedControls({ root: this.shadowRoot, numericFocus, syncPaint: true });
      this._syncDecorativeEffectsContext(true);
      this._lastRenderedConfigJson = this._serializeConfig(this._draftConfig);
      this._mountedDraftConfig = this._draftConfig;
      this._applyPendingFocus();
    } finally {
      this._isRendering = false;
    }
  }

  _renderDecorativeEffectsSection() {
    return renderDecorativeEffectsSection(this._createSectionContext(), {
      renderGroup: options => this._renderCardGroup(options),
      now: new Date(),
    });
  }

  _renderPresetMasterControls() {
    const isMaster = Object.hasOwn(this._draftConfig, 'preset_library');
    const paintPresetsOpen = this.shadowRoot?.querySelector('#paint-presets')?.open === true;
    return `<div class="section preset-master-section">
      <div class="toggle">
        <input id="preset-master" type="checkbox" data-kind="preset-master"${isMaster ? ' checked' : ''}>
        <label for="preset-master">Share Paint Presets</label>
      </div>
      ${isMaster ? '<div class="preset-master-title" role="status">This Card shares its Paint Presets with this dashboard.</div>' : ''}
      <div class="paint-preset-authoring-warnings" role="status" aria-live="polite" hidden></div>
      ${isMaster ? `<details id="paint-presets" class="paint-presets-disclosure"${paintPresetsOpen ? ' open' : ''}>
        <summary>Paint Presets</summary>
        ${this._renderPaintPresetLibrary()}
      </details>` : ''}
    </div>`;
  }

  _getPaintPresetLibrary() {
    const library = this._draftConfig?.preset_library;
    return this._isObject(library) ? library : {};
  }

  _getPaintPresetEntries() {
    const presets = this._getPaintPresetLibrary().paint;
    return this._isObject(presets) ? Object.entries(presets) : [];
  }

  _getSelectedPaintPresetName() {
    const entries = this._getPaintPresetEntries();
    if (entries.some(([name]) => name === this._selectedPaintPresetName)) return this._selectedPaintPresetName;
    return entries[0]?.[0] ?? null;
  }

  _renderPaintPresetLibrary() {
    const entries = this._getPaintPresetEntries();
    const selectedName = this._getSelectedPaintPresetName();
    const scale = { minValue: 0, maxValue: 100, scaleDirection: 'normal' };
    const rows = entries.map(([name, rawPaint]) => {
      const paint = this._isObject(rawPaint) ? rawPaint : {};
      const normalized = resolvePaintEditorPaint(normalizeBarConfig({ bar: { paint } }, null, { isCardScope: true }).paint);
      return `<button type="button" class="paint-preset-choice${name === selectedName ? ' is-selected' : ''}"
        data-action="select-paint-preset" data-preset-name="${this._escapeAttribute(name)}" role="option" aria-selected="${name === selectedName}">
        ${renderPaintSwatch('paint-preset-swatch', normalized, scale)}
        <span class="paint-preset-choice-copy"><span class="paint-preset-choice-name">${this._escapeAttribute(name)}</span>
          <span class="paint-preset-choice-description">${this._escapeAttribute(describePaint(normalized))}</span></span>
      </button>`;
    }).join('');
    let paintEditor = '';
    if (selectedName !== null) {
      const context = this._createPresetPaintContext();
      const scope = { type: 'card' };
      const sections = this._ensurePresetPaintSections();
      const paletteFields = renderPaintPalette(sections, scope, ({ content }) => content);
      const paletteValues = readPaintPalette(sections, scope);
      const state = getBarPaintEditorState(context, scope, paletteValues, { status: 'empty', presets: {} });
      const fields = Object.fromEntries(['fill_style', 'solid_fill', 'color', 'opacity'].map(property => [property, {
        id: `preset-paint-${property}`, field: `preset-paint-${property}`,
      }]));
      paintEditor = `<div class="paint-preset-editor-heading">Editing <strong>${this._escapeAttribute(selectedName)}</strong></div>${renderPaintEditor({
        ...state, mode: 'manual', id: 'preset-paint-editor', root: this.shadowRoot, fields,
        paletteFields, showPropertyMeta: false, showPresetSelector: false, registryStatus: 'ready', diagnostics: [],
        bodyId: 'preset-paint-editor-body',
      })}`;
    }
    return `<div class="paint-preset-manager">
      <div class="section-note">Renaming or deleting a preset may affect Cards that reference it. References are not changed automatically.</div>
      <div class="paint-preset-create">
        <label class="visually-hidden" for="paint-preset-name">New paint preset name</label>
        <input id="paint-preset-name" type="text" value="" placeholder="New preset name" aria-label="New paint preset name">
        <button type="button" data-action="add-paint-preset">Add preset</button>
      </div>
      <div class="paint-preset-library-message" role="status" aria-live="polite"${this._paintPresetLibraryMessage ? '' : ' hidden'}>${this._escapeAttribute(this._paintPresetLibraryMessage)}</div>
      ${entries.length ? `<div class="paint-preset-list" role="listbox" aria-label="Paint presets">${rows}</div>`
        : '<div class="section-note">No paint presets yet.</div>'}
      ${selectedName !== null ? `<div class="paint-preset-actions">
        <button type="button" data-action="rename-paint-preset">Rename</button>
        <button type="button" data-action="delete-paint-preset">Delete</button>
      </div>${paintEditor}` : ''}
    </div>`;
  }

  _createPresetPaintContext() {
    const editor = this;
    const readConfig = () => ({ bar: { paint: editor._cloneDeep(
      editor._getPaintPresetEntries().find(([name]) => name === editor._getSelectedPaintPresetName())?.[1] ?? {},
    ) } });
    return {
      read: (_scope, path = []) => editor._getPathValue(readConfig(), path),
      mutate: (_scope, mutation, options = {}) => {
        const selectedName = editor._getSelectedPaintPresetName();
        if (selectedName === null) return false;
        const nextVirtual = mutation(readConfig());
        const definition = editor._getPathValue(nextVirtual, ['bar', 'paint']) ?? {};
        const library = editor._cloneDeep(editor._getPaintPresetLibrary());
        library.paint = { ...(editor._isObject(library.paint) ? library.paint : {}), [selectedName]: definition };
        const nextConfig = editor._setPathValue(editor._draftConfig, ['preset_library'], library);
        return editor._applyUserConfig(nextConfig, options);
      },
      get hass() { return editor._hass; },
      get paintPresetRegistry() { return { status: 'empty', presets: {} }; },
    };
  }

  _ensurePresetPaintSections() {
    if (this._presetPaintSections) return this._presetPaintSections;
    const context = this._createPresetPaintContext();
    const ui = scopePaintSectionUi(this.shadowRoot, this._paletteUi(), () => '#preset-paint-editor');
    this._presetPaintSections = createPaintSectionPair(context, ui, property => ({
      write: (scope, rows, options) => createBarPaintBindings(context, scope).set(property, rows, options),
    }));
    return this._presetPaintSections;
  }

  _syncPresetPaintEditor({ replaced } = {}) {
    const name = this._getSelectedPaintPresetName();
    if (name === null || !this.shadowRoot?.querySelector('#preset-paint-editor')) return;
    const context = this._createPresetPaintContext();
    const sections = this._ensurePresetPaintSections();
    const scope = { type: 'card' };
    const state = getBarPaintEditorState(context, scope, readPaintPalette(sections, scope), { status: 'empty', presets: {} });
    syncPaintEditor(this.shadowRoot, 'preset-paint-editor', { ...state, mode: 'manual', registryStatus: 'ready', diagnostics: [] },
      { numericDrafts: this._numericDrafts, cssColorDrafts: this._cssColorDrafts, replaced, showPresetSelector: false });
    syncPaintSectionRows(sections, scope);
    const choice = [...this.shadowRoot.querySelectorAll('.paint-preset-choice')]
      .find(element => element.dataset.presetName === name);
    if (choice) {
      const paint = this._getPaintPresetEntries().find(([presetName]) => presetName === name)?.[1] ?? {};
      const safePaint = this._isObject(paint) ? paint : {};
      const normalized = resolvePaintEditorPaint(normalizeBarConfig({ bar: { paint: safePaint } }, null, { isCardScope: true }).paint);
      const swatch = choice.querySelector('.paint-preset-swatch');
      syncPaintSwatch(swatch, normalized, { minValue: 0, maxValue: 100, scaleDirection: 'normal' });
      const description = choice.querySelector('.paint-preset-choice-description');
      if (description) description.textContent = describePaint(normalized);
    }
  }

  _resetPresetPaintSections() {
    clearPaintSectionState(this._presetPaintSections, { type: 'card' });
  }

  _setPaintPresetMessage(message) {
    this._paintPresetLibraryMessage = message;
    const element = this.shadowRoot?.querySelector('.paint-preset-library-message');
    if (element) {
      element.textContent = message;
      element.hidden = !message;
    }
  }

  _applyPaintPresetLibrary(library, options = {}) {
    const nextConfig = this._setPathValue(this._draftConfig, ['preset_library'], library);
    return this._applyUserConfig(nextConfig, options);
  }

  _handlePaintPresetAction(action, target) {
    const entries = this._getPaintPresetEntries();
    const selectedName = this._getSelectedPaintPresetName();
    if (action === 'select-paint-preset') {
      const nextName = target.dataset.presetName;
      if (entries.some(([name]) => name === nextName) && nextName !== selectedName) {
        this._selectedPaintPresetName = nextName;
        this._paintPresetLibraryMessage = '';
        this._resetPresetPaintSections();
        this._render();
      }
      return;
    }
    if (action === 'add-paint-preset') {
      const input = this.shadowRoot.querySelector('#paint-preset-name');
      const name = input?.value?.trim() ?? '';
      const paint = this._getPaintPresetLibrary().paint;
      if (!name) return void this._setPaintPresetMessage('Enter a name for the new preset.');
      if (this._isObject(paint) && Object.hasOwn(paint, name)) return void this._setPaintPresetMessage('A preset with this name already exists.');
      this._paintPresetLibraryMessage = '';
      this._selectedPaintPresetName = name;
      this._resetPresetPaintSections();
      const library = this._cloneDeep(this._getPaintPresetLibrary());
      library.paint = { ...(this._isObject(library.paint) ? library.paint : {}), [name]: {} };
      this._queuePostRenderFocus('#paint-preset-name');
      this._applyPaintPresetLibrary(library, { rerender: true });
      return;
    }
    if (action === 'rename-paint-preset' && selectedName !== null) {
      const prompt = this.ownerDocument?.defaultView?.prompt;
      if (typeof prompt !== 'function') return;
      const requestedName = prompt.call(this.ownerDocument.defaultView,
        `Rename “${selectedName}”. Cards that reference this preset may be affected; references will not be changed automatically.`, selectedName);
      if (requestedName === null) return;
      const nextName = requestedName.trim();
      if (!nextName) return void this._setPaintPresetMessage('Enter a non-empty preset name.');
      const paint = this._getPaintPresetLibrary().paint ?? {};
      if (nextName !== selectedName && Object.hasOwn(paint, nextName)) return void this._setPaintPresetMessage('A preset with this name already exists.');
      if (nextName === selectedName) return;
      const nextPaint = Object.fromEntries(Object.entries(paint).map(([name, definition]) => [name === selectedName ? nextName : name, definition]));
      const library = this._cloneDeep(this._getPaintPresetLibrary());
      library.paint = nextPaint;
      this._selectedPaintPresetName = nextName;
      this._paintPresetLibraryMessage = '';
      this._resetPresetPaintSections();
      this._applyPaintPresetLibrary(library, { rerender: true });
      return;
    }
    if (action === 'delete-paint-preset' && selectedName !== null) {
      const confirm = this.ownerDocument?.defaultView?.confirm;
      if (typeof confirm !== 'function' || !confirm.call(this.ownerDocument.defaultView,
        `Delete “${selectedName}”? Cards that reference this preset may be affected; references will not be changed automatically. Continue?`)) return;
      const library = this._cloneDeep(this._getPaintPresetLibrary());
      const nextPaint = { ...(this._isObject(library.paint) ? library.paint : {}) };
      delete nextPaint[selectedName];
      library.paint = nextPaint;
      this._selectedPaintPresetName = Object.keys(nextPaint)[0] ?? null;
      this._paintPresetLibraryMessage = '';
      this._resetPresetPaintSections();
      this._applyPaintPresetLibrary(library, { rerender: true });
    }
  }

  _bindShadowListeners() {
    if (!this.shadowRoot || this._shadowListenersAttached) return;
    trackPalettePointerSync(this.shadowRoot);
    this.shadowRoot.addEventListener('click', this._boundHandleClick);
    this.shadowRoot.addEventListener('change', this._boundHandleChange);
    this.shadowRoot.addEventListener('input', this._boundHandleInput);
    this.shadowRoot.addEventListener('value-changed', this._boundHandleValueChanged);
    this.shadowRoot.addEventListener('keydown', this._boundHandleKeydown);
    this.shadowRoot.addEventListener('toggle', event => {
      const target = event.target;
      if (!target?.open || !target.matches?.('details.paint-editor')) return;
      if (target.dataset.scopeKind === 'stack' && target.dataset.scopeKey) {
        this._hydrateStackPaintPalette(target.dataset.scopeKey);
      } else if (target.dataset.scopeKind === 'component') {
        const comp = this._resolveOwnedComponent(target);
        if (comp) this._hydrateComponentPaintPalette(comp.key, comp.componentKey);
      }
    }, true);
    this.shadowRoot.addEventListener('focusout', event => {
      if (event.target?.type === 'color' || event.target?.dataset?.cssColor === 'true'
        || /^(?:entity-)?(?:segment|gradient)-/.test(event.target?.dataset?.kind ?? '')) {
        const scope = this._resolveControlScope(event.target);
        const options = scope?.type === 'stack' || scope?.type === 'component' ? { paintScope: scope } : { skipStackPaintSync: true };
        const synchronize = () => this._syncPaintEditors(options);
        if (!deferPaletteSyncUntilClick(event, synchronize, this.shadowRoot, this)) queueMicrotask(() => {
          if (this._canPerformDomWork()) synchronize();
        });
      }
    });
    this._shadowListenersAttached = true;
  }

  _syncEntityPickers(root = this.shadowRoot) {
    if (!root) return;
    const entities = this._getEntitiesValue();
    const syncPicker = (picker) => {
      const kind = picker.dataset.kind;
      if (!picker._sbcpEntityChangeHandler && typeof picker.addEventListener === 'function') {
        picker._sbcpEntityChangeHandler = (event) => {
          event._sbcpEntityPickerHandled = true;
          this._handleFieldEvent(event);
        };
        picker.addEventListener('value-changed', picker._sbcpEntityChangeHandler);
      }
      const owned = this._resolveOwnedBar(picker);
      const index = owned?.kind === 'entity' ? owned.index : Number(picker.dataset.index);
      picker.hass = this._hass;
      picker.allowCustomEntity = true;

      if (kind === 'entity-picker') {
        const entry = entities[index];
        picker.value = entry?.entity ?? '';
        picker.label = `Entity ${index + 1}`;
        return;
      }

      if (kind === 'scale-min-entity-source') {
        picker.value = this._getScaleEntityValue('min');
        picker.label = 'Min entity';
        return;
      }

      if (kind === 'scale-max-entity-source') {
        picker.value = this._getScaleEntityValue('max');
        picker.label = 'Max entity';
        return;
      }

      if (kind === 'baseline-entity-source') {
        picker.value = this._getBaselineResolvableValue({ type: 'card' }).entity;
        picker.label = 'Baseline entity';
        return;
      }


      if (kind === 'entity-override-min-entity-source') {
        picker.value = this._getEffectiveResolvableScopedValue({ type: 'entity', index }, 'min').entity;
        picker.label = `Entity ${index + 1} min entity`;
        return;
      }

      if (kind === 'entity-override-max-entity-source') {
        picker.value = this._getEffectiveResolvableScopedValue({ type: 'entity', index }, 'max').entity;
        picker.label = `Entity ${index + 1} max entity`;
        return;
      }

      if (kind === 'entity-baseline-entity-source') {
        picker.value = this._getEffectiveBaselineResolvableValue({ type: 'entity', index }).entity;
        picker.label = `Entity ${index + 1} baseline entity`;
        return;
      }


      if (kind === 'stack-capacity-entity') {
        const stack = this._rawStackList()[owned?.kind === 'stack' ? owned.index : Number(picker.dataset.index)];
        const side = picker.dataset.capacitySide === 'negative' ? 'negative' : 'positive';
        picker.value = readStackSourceParts(stack?.capacity?.[side]).entity;
        picker.label = `${side === 'negative' ? 'Negative' : 'Positive'} capacity entity`;
        return;
      }

      if (kind === 'stack-component-entity') {
        const comp = this._resolveOwnedComponent(picker);
        const stack = comp ? this._rawStackList()[comp.stackIndex] : null;
        picker.value = readStackSourceParts(stack?.components?.[comp?.index]?.value).entity;
        picker.label = 'Component entity';
        return;
      }

      if (kind === 'generic-marker-entity') {
        const scope = this._getGenericMarkerScope(picker);
        const marker = this._getGenericMarkers(scope)[Number(picker.dataset.markerIndex)];
        picker.value = this._getGenericMarkerSource(marker, scope, Number(picker.dataset.markerIndex)).entity ?? '';
        picker.label = 'Reference marker entity';
      }
      if (kind === 'generic-marker-label-entity') {
        const scope = this._getGenericMarkerScope(picker);
        const marker = this._getGenericMarkers(scope)[Number(picker.dataset.markerIndex)];
        picker.value = getMarkerLabelSource(marker?.label).entity;
        picker.label = 'Label content entity';
      }
    };

    [
      'ha-entity-picker[data-kind="entity-picker"]',
      'ha-entity-picker[data-kind="scale-min-entity-source"]',
      'ha-entity-picker[data-kind="scale-max-entity-source"]',
      'ha-entity-picker[data-kind="baseline-entity-source"]',
      'ha-entity-picker[data-kind="target-entity-source"]',
      'ha-entity-picker[data-kind="entity-target-entity-source"]',
      'ha-entity-picker[data-kind="entity-override-min-entity-source"]',
      'ha-entity-picker[data-kind="entity-override-max-entity-source"]',
      'ha-entity-picker[data-kind="entity-baseline-entity-source"]',
      'ha-entity-picker[data-kind="generic-marker-entity"]',
      'ha-entity-picker[data-kind="generic-marker-label-entity"]',
      'ha-entity-picker[data-kind="stack-capacity-entity"]',
      'ha-entity-picker[data-kind="stack-component-entity"]',
    ].forEach((selector) => {
      root.querySelectorAll(selector).forEach(syncPicker);
    });
    if (customElements.whenDefined) {
      customElements.whenDefined('ha-entity-picker').then(() => {
        [
          'ha-entity-picker[data-kind="entity-picker"]',
          'ha-entity-picker[data-kind="scale-min-entity-source"]',
          'ha-entity-picker[data-kind="scale-max-entity-source"]',
          'ha-entity-picker[data-kind="baseline-entity-source"]',
          'ha-entity-picker[data-kind="target-entity-source"]',
          'ha-entity-picker[data-kind="entity-target-entity-source"]',
          'ha-entity-picker[data-kind="entity-override-min-entity-source"]',
          'ha-entity-picker[data-kind="entity-override-max-entity-source"]',
          'ha-entity-picker[data-kind="entity-baseline-entity-source"]',
          'ha-entity-picker[data-kind="generic-marker-entity"]',
          'ha-entity-picker[data-kind="generic-marker-label-entity"]',
          'ha-entity-picker[data-kind="stack-capacity-entity"]',
          'ha-entity-picker[data-kind="stack-component-entity"]',
        ].forEach((selector) => {
          (root.isConnected === false ? this.shadowRoot : root)?.querySelectorAll(selector).forEach(syncPicker);
        });
      }).catch(() => {});
    }
  }

  _syncWindowHelperOptions() {
    if (!this.shadowRoot) return;
    const helpers = Object.entries(this._hass?.states ?? {})
      .filter(([entity]) => /^input_select\.[a-z0-9_]+$/i.test(entity))
      .map(([entity, state]) => [entity, state?.attributes?.friendly_name || entity])
      .sort(([left], [right]) => left.localeCompare(right));
    const signature = JSON.stringify(helpers);
    if (signature !== this._windowHelperInventorySignature) {
      this._windowHelperInventorySignature = signature;
      this._windowHelperOptionsCache.clear();
    }
    const getOptions = selected => {
      if (!this._windowHelperOptionsCache.has(selected)) {
        if (this._windowHelperOptionsCache.size >= 64) this._windowHelperOptionsCache.clear();
        this._windowHelperOptionsCache.set(selected, renderWindowHelperOptions(this._hass, selected));
      }
      return this._windowHelperOptionsCache.get(selected);
    };
    const active = this.shadowRoot.activeElement;
    for (const key of ['peak', 'floor']) {
      const cardScope = { type: 'card' };
      const card = this.shadowRoot.querySelector(`#${key}-window-entity`);
      const cardHelper = this._extremaSection._getEffectiveMarkerExtras(cardScope, key).windowEntity ?? '';
      if (card) {
        const selected = card === active ? card.value : cardHelper;
        const cacheKey = `${signature}\u0000${cardHelper}`;
        if (card.dataset.windowHelperOptionKey !== cacheKey) {
          card.innerHTML = getOptions(cardHelper);
          card.dataset.windowHelperOptionKey = cacheKey;
          if (card === active) card.focus({ preventScroll: true });
        }
        card.value = selected;
      }
      this._getEntitiesValue().forEach((_, index) => {
        const control = this.shadowRoot.querySelector(`#entity-${index}-${key}-window-entity`);
        const helper = this._extremaSection._getEffectiveMarkerExtras({ type: 'entity', index }, key).windowEntity ?? '';
        if (!control) return;
        const selected = control === active ? control.value : helper;
        const cacheKey = `${signature}\u0000${helper}`;
        if (control.dataset.windowHelperOptionKey !== cacheKey) {
          control.innerHTML = getOptions(helper);
          control.dataset.windowHelperOptionKey = cacheKey;
          if (control === active) control.focus({ preventScroll: true });
        }
        control.value = selected;
      });
    }
  }

  _upgradeAttributePickers() {
    const root = this.shadowRoot;
    if (!root || !customElements.get?.('ha-entity-attribute-picker')) return;
    const inputs = Array.from(root.querySelectorAll('input[data-kind$="-attribute"]') ?? []);
    if (!inputs.length || typeof inputs[0].replaceWith !== 'function') return;
    const active = root.activeElement;
    const focusRow = active?.closest?.('[data-item-key]');
    const focus = focusRow ? {
      key: focusRow.dataset.itemKey,
      kind: active.dataset?.kind ?? null,
      field: active.dataset?.field ?? null,
      action: active.dataset?.action ?? null,
    } : this._captureControlFocus();
    for (const input of inputs) {
      const picker = this.ownerDocument.createElement('ha-entity-attribute-picker');
      for (const [name, value] of Object.entries(input.dataset ?? {})) {
        picker.dataset[name] = value;
      }
      if (input.id) picker.id = input.id;
      picker.value = input.value;
      picker.allowCustomValue = true;
      input.replaceWith(picker);
    }
    this._syncEntityAttributePickers();
    if (focusRow) this._restoreBarFocus(focus);
    else restoreFocusState(root, focus);
  }

  _syncEntityAttributePickers(root = this.shadowRoot) {
    if (!root) return;
    const entities = this._getEntitiesValue();
    const cardSource = (key) => this._createSectionContext().source({ type: 'card' }, key);
    const scopedSource = (index, key) => this._createSectionContext().source({ type: 'entity', index }, key, true);
    const resolve = (control) => {
      const { kind } = control.dataset;
      const owned = this._resolveOwnedBar(control);
      const index = owned?.kind === 'entity' ? owned.index : Number(control.dataset.index);
      if (kind === 'entity-attribute') {
        return { entity: entities[index]?.entity, attribute: entities[index]?.attribute, label: `Entity ${index + 1} attribute` };
      }
      const sourceKey = kind.includes('min-attribute') ? 'min' : kind.includes('max-attribute') ? 'max' : null;
      if (sourceKey && kind.startsWith('entity-override-')) {
        const barScope = owned?.kind === 'stack'
          ? { type: 'stack', index: owned.index, key: owned.key }
          : { type: 'entity', index };
        const source = this._createSectionContext().source(barScope, sourceKey, true);
        return { entity: source.entity, attribute: source.attribute, label: `${barScope.type === 'stack' ? 'Stack' : 'Entity'} ${barScope.index + 1} ${sourceKey} attribute` };
      }
      if (sourceKey && kind.startsWith('scale-')) {
        const source = cardSource(sourceKey);
        return { entity: source.entity, attribute: source.attribute, label: `${sourceKey} attribute` };
      }
      if (kind === 'baseline-attribute' || kind === 'entity-baseline-attribute') {
        const source = kind.startsWith('entity-') ? scopedSource(index, 'baseline') : cardSource('baseline');
        return { entity: source.entity, attribute: source.attribute, label: 'Baseline attribute' };
      }
      if (kind === 'stack-capacity-attribute') {
        const stackIndex = owned?.kind === 'stack' ? owned.index : Number(control.dataset.index);
        const side = control.dataset.capacitySide === 'negative' ? 'negative' : 'positive';
        const parts = readStackSourceParts(this._rawStackList()[stackIndex]?.capacity?.[side]);
        return { entity: parts.entity, attribute: parts.attribute, label: `${side === 'negative' ? 'Negative' : 'Positive'} capacity attribute` };
      }
      if (kind === 'stack-component-attribute') {
        const comp = this._resolveOwnedComponent(control);
        const parts = comp ? readStackSourceParts(this._rawStackList()[comp.stackIndex]?.components?.[comp.index]?.value) : { entity: '', attribute: '' };
        return { entity: parts.entity, attribute: parts.attribute, label: 'Component attribute' };
      }
      if (kind === 'generic-marker-attribute' || kind === 'generic-marker-label-attribute') {
        const scope = control.dataset.scopeType === 'stack'
          ? (owned?.kind === 'stack' ? { type: 'stack', index: owned.index, key: owned.key } : { type: 'stack', index: Number(control.dataset.index) })
          : control.dataset.scopeType === 'entity' ? { type: 'entity', index } : { type: 'card' };
        const marker = this._getGenericMarkers(scope)[Number(control.dataset.markerIndex)];
        const source = this._getGenericMarkerSource(marker, scope, Number(control.dataset.markerIndex));
        const isLabel = kind === 'generic-marker-label-attribute';
        return {
          entity: isLabel ? getMarkerLabelSource(marker?.label).entity : source.entity,
          attribute: isLabel ? getMarkerLabelSource(marker?.label).attribute : source.attribute,
          label: isLabel ? 'Label content attribute' : 'Reference marker attribute',
        };
      }
      return null;
    };
    root.querySelectorAll('[data-kind$="-attribute"]').forEach((control) => {
      const source = resolve(control);
      if (!source) return;
      const attribute = source.attribute ?? '';
      const suggestions = getEntityAttributeSuggestions(this._hass, source.entity);
      if (control.tagName === 'HA-ENTITY-ATTRIBUTE-PICKER') {
        control.hass = this._hass;
        control.entityId = source.entity || undefined;
        control.value = attribute;
        control.label = source.label;
        control.allowCustomValue = true;
        const attributes = this._hass?.states?.[source.entity]?.attributes ?? {};
        control.hideAttributes = Object.entries(attributes)
          .filter(([, value]) => !['string', 'number', 'boolean'].includes(typeof value))
          .map(([key]) => key);
      } else if (control.tagName === 'INPUT') {
        if (control !== this.shadowRoot?.activeElement) control.value = attribute;
        const list = control.list;
        if (list) list.innerHTML = suggestions.map(key => `<option value="${this._escapeAttribute(key)}"></option>`).join('');
      }
    });
  }

  _syncEntityAttributeSource(control) {
    const kind = control?.dataset?.kind;
    const owned = this._resolveOwnedBar(control);
    const scope = kind?.startsWith('entity-')
      ? { type: 'entity', index: owned?.kind === 'entity' ? owned.index : Number(control.dataset.index) }
      : { type: 'card' };
    const key = kind?.includes('min') ? 'min'
      : kind?.includes('max') ? 'max'
        : kind?.includes('baseline') ? 'baseline' : 'target';
    const source = this._createSectionContext().source(scope, key, scope.type === 'entity');
    const attributeKind = kind.replace(/-entity-source$/, '-attribute');
    const attributeIndex = control.dataset.index;
    const sourceRow = control.closest?.('.field-row');
    if (!sourceRow) {
      this._syncEntityAttributePickers();
      return;
    }
    const existing = Array.from(this.shadowRoot.querySelectorAll(`[data-kind="${attributeKind}"]`))
      .find(element => element.dataset.index === attributeIndex)?.closest('.field-row');
    if (!source.entity) {
      existing?.remove();
    } else if (!existing) {
      const label = key === 'min' ? 'Min attribute' : key === 'max' ? 'Max attribute'
        : `${key === 'baseline' ? 'Baseline' : 'Target'} attribute`;
      const template = this.ownerDocument.createElement('template');
      template.innerHTML = `<div class="field-row"><label>${label}</label>${renderEntityAttributeInput(attributeKind, attributeIndex, source.attribute, source.entity, this._hass)}</div>`;
      sourceRow.after(template.content.firstElementChild);
    }
    this._syncEntityAttributePickers();
  }

  _syncEntityIconPickers(root = this.shadowRoot) {
    if (!root) return;
    const entities = this._getEntitiesValue();
    root.querySelectorAll('ha-icon-picker[data-kind="entity-icon-picker"]').forEach((picker) => {
      const owned = this._resolveOwnedBar(picker);
      const index = owned?.kind === 'entity' ? owned.index : Number(picker.dataset.index);
      const entry = entities[index];
      const mode = this._getEntityIconMode(entry, index);
      picker.value = mode === 'custom' && typeof entry?.icon === 'string' ? entry.icon : '';
      picker.disabled = mode !== 'custom';
      if (!picker._sbcpIconChangeHandler && typeof picker.addEventListener === 'function') {
        picker._sbcpIconChangeHandler = (event) => {
          if (!picker.isConnected || picker.getRootNode() !== this.shadowRoot) return;
          const currentOwned = this._resolveOwnedBar(picker);
          const currentKey = currentOwned?.key ?? null;
          const currentIndex = currentOwned?.kind === 'entity' ? currentOwned.index : Number(picker.dataset.index);
          const current = currentKey
            ? this._barRowByKey(currentKey)?.querySelector('ha-icon-picker[data-kind="entity-icon-picker"]')
            : this.shadowRoot.querySelector(`ha-icon-picker[data-kind="entity-icon-picker"][data-index="${currentIndex}"]`);
          if (current !== picker || currentIndex < 0
            || picker.dataset.entity !== this._getEntitiesValue()[currentIndex]?.entity) return;
          const selectedIcon = event.detail?.value;
          const entityKey = currentKey ?? this._barSession.keyAt('entity', currentIndex);
          if (entityKey) this._entityIconCustomPending.delete(entityKey);
          this._setEntityIcon(currentIndex, typeof selectedIcon === 'string' && selectedIcon.trim() ? selectedIcon.trim() : undefined);
        };
        picker.addEventListener('value-changed', picker._sbcpIconChangeHandler);
      }
    });
    const stacks = this._rawStackList();
    root.querySelectorAll('ha-icon-picker[data-kind="stack-icon-picker"]').forEach((picker) => {
      const owned = this._resolveOwnedBar(picker);
      const index = owned?.kind === 'stack' ? owned.index : Number(picker.dataset.index);
      const key = owned?.key ?? this._barSession.keyAt('stack', index);
      const stack = stacks[index];
      const mode = this._getStackIconMode(stack, key);
      picker.value = mode === 'custom' && typeof stack?.icon === 'string' ? stack.icon : '';
      picker.disabled = mode !== 'custom';
      if (!picker._sbcpIconChangeHandler && typeof picker.addEventListener === 'function') {
        picker._sbcpIconChangeHandler = (event) => {
          if (!picker.isConnected || picker.getRootNode() !== this.shadowRoot) return;
          const currentOwned = this._resolveOwnedBar(picker);
          if (!currentOwned || currentOwned.kind !== 'stack') return;
          const selectedIcon = typeof event.detail?.value === 'string' ? event.detail.value.trim() : '';
          this._stackIconCustomPending.delete(currentOwned.key);
          this._applyScopedMutation(
            { type: 'stack', index: currentOwned.index, key: currentOwned.key },
            target => mutateStackField(target, { kind: 'stack-icon-picker', value: selectedIcon }) ?? target,
          );
        };
        picker.addEventListener('value-changed', picker._sbcpIconChangeHandler);
      }
    });
  }

  _handleClick(event) {
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      if (handlePaintPaletteEvent(this._presetPaintSections, event, 'click')) return;
    } else if (handlePaintSectionEvent(this._paintSections, event, 'click')) return;
    const target = event.target?.closest?.('[data-action]') ?? event.target;
    const action = target?.dataset?.action;
    if (this._addBarMenuOpen && !event.target?.closest?.('.add-bar-menu-wrap')) {
      this._setAddBarMenuOpen(false);
    }
    if (!action) return;
    if (target?.disabled) return;
    if (presetManager && ['select-paint-preset', 'add-paint-preset', 'rename-paint-preset', 'delete-paint-preset'].includes(action)) {
      this._handlePaintPresetAction(action, target);
      return;
    }
    if (presetManager && action === 'clear-paint-property') {
      clearBarPaintPropertyOverride(this._createPresetPaintContext(), { type: 'card' }, target.dataset.property);
      return;
    }
    if (handlePaintAction(this._createSectionContext(), target)) return;

    const owned = this._resolveOwnedBar(target);

    if (action === 'toggle-add-bar-menu') {
      this._setAddBarMenuOpen(!this._addBarMenuOpen);
      return;
    }

    if (action === 'toggle-bar') {
      const key = owned?.key ?? target.dataset.barKey;
      if (key) this._setExpandedBar(this._expandedBarKey === key ? null : key);
      return;
    }

    if (action === 'add-entity') {
      const entries = this._barEntries();
      const item = { entity: '' };
      const counter = { next: this._barSession.next };
      const session = this._barSession.createKey('entity', item, counter);
      entries.push({ kind: 'entity', index: -1, item, session });
      this._commitDesiredBars(entries, {
        nextCounter: counter.next,
        expandedBarKey: session.key,
        closeAddBarMenu: true,
        revealKey: session.key,
        revealControl: '[data-kind="entity-picker"], [data-kind="entity-input"]',
      });
      return;
    }

    if (action === 'add-stack') {
      this._addStackBar();
      return;
    }

    if (action === 'add-stack-component' || action === 'add-stack-available-component') {
      const stackKey = owned?.kind === 'stack' ? owned.key : target.dataset.stackKey;
      if (stackKey) this._addStackComponent(stackKey, { available: action === 'add-stack-available-component' });
      return;
    }

    if (action === 'toggle-stack-component') {
      const comp = this._resolveOwnedComponent(target);
      const stackKey = comp?.key ?? target.dataset.stackKey;
      const compKey = comp?.componentKey ?? target.dataset.componentKey;
      if (stackKey && compKey) this._toggleStackComponentExpanded(stackKey, compKey);
      return;
    }

    if (action === 'move-stack-component-up' || action === 'move-stack-component-down') {
      const comp = this._resolveOwnedComponent(target);
      const stackKey = comp?.key ?? target.dataset.stackKey;
      const compKey = comp?.componentKey ?? target.dataset.componentKey;
      if (stackKey && compKey) this._moveStackComponentStep(stackKey, compKey, action === 'move-stack-component-up' ? -1 : 1);
      return;
    }

    if (action === 'duplicate-stack-component') {
      const comp = this._resolveOwnedComponent(target);
      const stackKey = comp?.key ?? target.dataset.stackKey;
      const compKey = comp?.componentKey ?? target.dataset.componentKey;
      if (stackKey && compKey) this._duplicateStackComponent(stackKey, compKey);
      return;
    }

    if (action === 'remove-stack-component') {
      const comp = this._resolveOwnedComponent(target);
      const stackKey = comp?.key ?? target.dataset.stackKey;
      const compKey = comp?.componentKey ?? target.dataset.componentKey;
      if (stackKey && compKey) {
        const compLabel = comp?.row?.querySelector?.('.stack-component-title')?.textContent?.trim() || 'this component';
        if (this._confirmDelete(`Delete component “${compLabel}”?`)) {
          this._removeStackComponent(stackKey, compKey);
        }
      }
      return;
    }

    if (action === 'remove-dashboard-decorative-effects') {
      removeDashboardDecorativeEffects(this._createSectionContext());
      return;
    }

    if (action === 'move-entity-up' || action === 'move-bar-up') {
      const key = owned?.key ?? target.dataset.barKey
        ?? this._barSession.keyAt('entity', Number(target.dataset.index));
      if (key) this._moveBarStep(key, -1);
      return;
    }

    if (action === 'move-entity-down' || action === 'move-bar-down') {
      const key = owned?.key ?? target.dataset.barKey
        ?? this._barSession.keyAt('entity', Number(target.dataset.index));
      if (key) this._moveBarStep(key, 1);
      return;
    }

    if (action === 'duplicate-entity') {
      this._duplicateEntityRow(owned?.kind === 'entity' ? owned.index : Number(target.dataset.index));
      return;
    }

    if (action === 'duplicate-stack') {
      this._duplicateStackRow(owned?.kind === 'stack' ? owned.index : Number(target.dataset.stackIndex));
      return;
    }

    if (action === 'toggle-entity-overrides') {
      this._toggleEntityOverrideExpanded(owned?.kind === 'entity' ? owned.index : Number(target.dataset.index));
      return;
    }

    if (action === 'toggle-override-group') {
      const scopeKey = owned?.kind === 'stack' ? owned.key : (target.dataset.scopeKey || null);
      const idx = owned ? owned.index : Number(target.dataset.index);
      this._toggleOverrideGroupExpanded(idx, target.dataset.group, scopeKey);
      return;
    }

    if (action === 'toggle-card-group') {
      this._toggleCardGroupExpanded(target.dataset.group);
      return;
    }

    if (action === 'remove-entity') {
      const idx = owned?.kind === 'entity' ? owned.index : Number(target.dataset.index);
      const entry = this._getEntitiesValue()[idx];
      const label = entry?.name?.trim() || entry?.entity || `Entity ${idx + 1}`;
      if (this._confirmDelete(`Delete “${label}”?`)) {
        this._removeEntityRow(idx);
      }
      return;
    }

    if (action === 'remove-stack') {
      const idx = owned?.kind === 'stack' ? owned.index : Number(target.dataset.stackIndex);
      const stack = this._rawStackList()[idx];
      const label = stack?.name?.trim() || `Stack ${idx + 1}`;
      if (this._confirmDelete(`Delete “${label}”?`)) {
        this._removeStackRow(idx);
      }
      return;
    }

    if (this._targetSection.handleClick(target) || this._baselineSection.handleClick(target)) return;

    this._referenceMarkersSection.handleClick(target);
  }

  _handleChange(event) {
    if (['HA-ENTITY-PICKER', 'HA-ENTITY-ATTRIBUTE-PICKER'].includes(event.target?.tagName)) return;
    if (this._numericDrafts.handle(event, this._isRendering)) return;
    if (!this._handleCssColorEvent(event)) return;
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      if (handlePaintPaletteEvent(this._presetPaintSections, event, 'change')) return;
    } else if (handlePaintSectionEvent(this._paintSections, event, 'change')) return;
    const kind = event.target?.dataset?.kind;
    this._handleFieldEvent(event);
  }

  _handleInput(event) {
    if (this._numericDrafts.handle(event, this._isRendering)) return;
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (!this._handleCssColorEvent(event)) return;
    if (presetManager) {
      if (handlePaintPaletteEvent(this._presetPaintSections, event, 'input')) return;
    } else if (handlePaintSectionEvent(this._paintSections, event, 'input')) return;
    const target = event.target;
    if (!target) return;
    if (target.tagName === 'HA-ENTITY-PICKER' || target.tagName === 'HA-ENTITY-ATTRIBUTE-PICKER') return;
    if (target.tagName === 'INPUT' && ['checkbox', 'radio'].includes(target.type)) return;
    const kind = target.dataset?.kind;
    this._handleFieldEvent(event);
  }

  _handleValueChanged(event) {
    if (event._sbcpEntityPickerHandled) return;
    if (['HA-ENTITY-PICKER', 'HA-ENTITY-ATTRIBUTE-PICKER', 'HA-SELECTOR'].includes(event.target?.tagName)) {
      this._handleFieldEvent(event);
    }
  }

  _handleCssColorEvent(event) {
    const target = event.target;
    // Removing a focused text field can dispatch its change during render.
    if ((this._isRendering || target?.isConnected === false)
      && (target?.type === 'color' || target?.dataset?.cssColor === 'true')) return false;
    const draftKey = cssColorDraftKeyFor(target)
      || `${target?.dataset?.field ?? target?.dataset?.kind}-text-fallback`;
    return handleCssColorInput(target, this._cssColorDrafts, String(target?.value ?? ''), draftKey);
  }

  _handleKeydown(event) {
    if (event.key === 'Escape' && this._addBarMenuOpen) {
      this._setAddBarMenuOpen(false);
      this.shadowRoot?.querySelector('[data-action="toggle-add-bar-menu"]')?.focus?.({ preventScroll: true });
      return;
    }
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      handlePaintPaletteEvent(this._presetPaintSections, event, 'keydown');
      return;
    }
    handlePaintSectionEvent(this._paintSections, event, 'keydown');
  }

  _handleFieldEvent(event) {
    if (handlePaintSectionEvent(this._paintSections, event, 'field')) return;
    const target = event.target;
    const rawField = target?.dataset?.field;
    const rawKind = target?.dataset?.kind;
    const field = rawField?.endsWith('-text-fallback') ? rawField.slice(0, -14) : rawField;
    const kind = rawKind?.endsWith('-text-fallback') ? rawKind.slice(0, -14) : rawKind;
    const detailValue = event.detail?.value;
    const value = detailValue ?? (target?.type === 'checkbox' ? target.checked : target?.value);
    if (handleDecorativeEffectsField(this._createSectionContext(), { field, kind, value })) return;
    if (field?.startsWith('preset-paint-')) {
      const property = field.slice('preset-paint-'.length);
      const paintField = ({ fill_style: 'bar-fill-style', solid_fill: 'bar-solid-fill', color: 'bar-color', opacity: 'bar-opacity' })[property];
      if (paintField) handleBarAppearanceField(this._createPresetPaintContext(), { field: paintField, value });
      return;
    }
    if (kind === 'preset-master') {
      const isMaster = Object.hasOwn(this._draftConfig, 'preset_library');
      if (value && !isMaster) {
        return void this._applyUserConfig(this._setPathValue(this._draftConfig, ['preset_library'], {}), { rerender: true });
      }
      if (!value && isMaster) {
        const library = this._draftConfig.preset_library;
        const hasContents = this._isObject(library)
          ? Object.values(library).some(category => Array.isArray(category)
            ? category.length > 0 : this._isObject(category) ? Object.keys(category).length > 0 : category != null)
          : library != null;
        if (hasContents) {
          const confirm = this.ownerDocument?.defaultView?.confirm;
          if (typeof confirm !== 'function' || !confirm.call(this.ownerDocument.defaultView,
            "Turning off Share Paint Presets will remove this Card's preset library. Continue?")) {
            target.checked = true;
            return;
          }
        }
        return void this._applyUserConfig(this._deletePathValue(this._draftConfig, ['preset_library']), { rerender: true });
      }
      return;
    }
    const owned = this._resolveOwnedBar(target);
    const ownedComponent = this._resolveOwnedComponent(target);
    const barScope = owned
      ? { type: owned.kind, index: owned.index, key: owned.key }
      : (kind?.startsWith('entity-') ? { type: 'entity', index: Number(target?.dataset?.index) } : null);
    const entityIndex = owned?.kind === 'entity' ? owned.index : Number(target?.dataset?.index);
    const controlIndex = owned ? owned.index : target?.dataset?.index;

    if (kind === 'card-action') {
      const actionValue = event.detail && Object.prototype.hasOwnProperty.call(event.detail, 'value') ? detailValue : target?.value;
      const normalizedAction = actionValue === null || actionValue === '' ? undefined : actionValue;
      return void this._setValueAtPath([target.dataset.slot], normalizedAction);
    }
    if (kind === 'entity-action') {
      const actionValue = event.detail && Object.prototype.hasOwnProperty.call(event.detail, 'value') ? detailValue : target?.value;
      const normalizedAction = actionValue === null || actionValue === '' ? undefined : actionValue;
      if (owned?.kind === 'stack') {
        const slot = target.dataset.slot;
        return void this._applyScopedMutation(
          { type: 'stack', index: owned.index, key: owned.key },
          stack => {
            const next = this._cloneDeep(stack);
            if (normalizedAction === undefined) delete next[slot];
            else next[slot] = this._cloneDeep(normalizedAction);
            return next;
          },
        );
      }
      return void this._setEntityAction(entityIndex, target.dataset.slot, normalizedAction);
    }

    if (owned?.kind === 'stack' && kind?.startsWith('stack-') && !kind.startsWith('stack-paint-')) {
      const stackScope = { type: 'stack', index: owned.index, key: owned.key };
      if (kind === 'stack-icon-mode') {
        if (value === 'off') {
          this._stackIconCustomPending.delete(owned.key);
          this._applyScopedMutation(stackScope, stack => mutateStackField(stack, { kind: 'stack-icon-value', value: '' }) ?? stack);
        } else if (value === 'custom') {
          const stack = this._rawStackList()[owned.index];
          if (!(typeof stack?.icon === 'string' && stack.icon.trim())) {
            this._stackIconCustomPending.add(owned.key);
          }
          this._rerenderBarItem(owned.key);
        }
        return;
      }
      if (kind === 'stack-capacity-source-mode') {
        const side = target.dataset.capacitySide === 'negative' ? 'negative' : 'positive';
        if (value === 'default') {
          this._stackCapacitySourceModes.delete(`${owned.key}:${side}`);
          this._applyScopedMutation(stackScope, stack => mutateStackField(stack, { kind, value, side }) ?? stack, { rerender: true });
        } else {
          this._stackCapacitySourceModes.set(`${owned.key}:${side}`, value);
          this._rerenderBarItem(owned.key);
        }
        return;
      }
      if (kind === 'stack-component-source-mode' && ownedComponent) {
        this._stackComponentSourceModes.set(`${owned.key}:${ownedComponent.componentKey}`, value);
        this._rerenderBarItem(owned.key);
        return;
      }
      if (kind.startsWith('stack-component-') && ownedComponent) {
        const currentStack = this._rawStackList()[owned.index];
        const proposed = mutateStackComponentField(currentStack, ownedComponent.index, { kind, value });
        if (!proposed) {
          const currentComp = currentStack?.components?.[ownedComponent.index];
          if (kind === 'stack-component-available') target.checked = currentComp?.available === true;
          else if (kind === 'stack-component-side') target.value = currentComp?.side === 'negative' ? 'negative' : 'positive';
          return;
        }
        const rerender = kind === 'stack-component-available' || kind === 'stack-component-side' || kind === 'stack-component-entity';
        if (kind !== 'stack-component-source-mode') {
          this._stackComponentSourceModes.delete(`${owned.key}:${ownedComponent.componentKey}`);
        }
        this._applyScopedMutation(stackScope, () => proposed, rerender ? { rerender: true } : {});
        if (!rerender) {
          const stack = this._rawStackList()[owned.index];
          const comp = stack?.components?.[ownedComponent.index];
          const titleEl = ownedComponent.row?.querySelector('.stack-component-title');
          if (titleEl && comp) titleEl.textContent = getComponentSummary(comp, ownedComponent.index);
          const badgeEl = ownedComponent.row?.querySelector('.component-kind-badge');
          if (badgeEl && comp) badgeEl.textContent = getComponentBadge(comp);
          this._syncStackDiagnostics(owned.key);
        }
        return;
      }
      const side = target.dataset.capacitySide === 'negative' ? 'negative' : 'positive';
      if (kind.startsWith('stack-capacity-')) {
        this._stackCapacitySourceModes.delete(`${owned.key}:${side}`);
      }
      if (kind === 'stack-icon-value') {
        this._stackIconCustomPending.delete(owned.key);
      }
      const rerender = kind === 'stack-mode' || kind === 'stack-capacity-entity';
      this._applyScopedMutation(stackScope, stack => mutateStackField(stack, { kind, value, side }) ?? stack,
        rerender ? { rerender: true } : {});
      if (kind === 'stack-name') {
        const stack = this._rawStackList()[owned.index];
        const titleEl = owned.row?.querySelector('.entity-title');
        if (titleEl) titleEl.textContent = (typeof stack?.name === 'string' && stack.name.trim()) ? stack.name.trim() : `Stack ${owned.index + 1}`;
      }
      if (!rerender) this._syncStackDiagnostics(owned.key);
      return;
    }
    if (this._referenceMarkersSection.handleField({ target, kind, value })) {
      if (['generic-marker-entity', 'generic-marker-label-entity'].includes(kind)) {
        this._referenceMarkersSection.ui.render(this._referenceMarkersSection._getGenericMarkerScope(target));
      }
      return;
    }

    if (field === 'title') return void this._setTitle(value);
    if (handleFormattingField(this._createSectionContext(), { field, value })) return;
    if (field === 'layout-label-position') return void this._setLayoutLabelPosition(value);
    if (field === 'layout-label-hero-size') return void this._setLayoutHeroSize(value);
    if (field === 'layout-hero-value-size') return void this._setLayoutHeroValueSize(value);
    if (field === 'layout-height') return void this._setLayoutHeight(value);
    if (field === 'layout-label-width') return void this._setScopedLayoutLabelWidth({ type: 'card' }, value);
    if (handleScaleField(this._createSectionContext(), { field, value })) return;
    if (handlePaintPresetControl(this._createSectionContext(), target, value, { eventType: event.type })) return;
    if (handlePaintPropertyControl(this._createSectionContext(), target, value)) return;
    if (handleBarAppearanceField(this._createSectionContext(), { field, value }, { animation: true })) return;
    if (this._needleSection.handleField({ field, kind, index: controlIndex, value })) return;
    if (this._baselineSection.handleField({ field, kind, index: controlIndex, value })) {
      if (kind?.endsWith('-entity-source')) this._syncEntityAttributeSource(target);
      return;
    }
    if (this._targetSection.handleField({ field, kind, index: controlIndex, value, scope: barScope })) return;
    if (this._extremaSection.handleField({ field, kind, index: controlIndex, value })) return;
    if (kind === 'entity-picker' || kind === 'entity-input') {
      const nextEntities = this._getEntitiesValue().map((entry, entryIndex) => (
        entryIndex === entityIndex ? { ...entry, entity: this._normalizeTextValue(value) } : entry
      ));
      const nextEntries = this._buildEntityConfigEntries(nextEntities);
      if (Array.isArray(this._draftConfig.entities) || nextEntries.length > 1 || !this._draftConfig.entity) {
        this._setValueAtPath(['entities'], nextEntries, { entitySelection: true });
      } else {
        this._setValueAtPath(['entity'], nextEntities[0]?.entity ?? '', { entitySelection: true });
      }
      const entity = this._getEntitiesValue()[entityIndex]?.entity ?? '';
      const row = owned?.row ?? this.shadowRoot.querySelector(`.entity-shell[data-entity-shell-index="${entityIndex}"]`);
      const subtitle = row?.querySelector('.entity-subtitle');
      if (subtitle) subtitle.textContent = entity || 'Configure entity';
      const iconPicker = row?.querySelector('ha-icon-picker[data-kind="entity-icon-picker"]');
      if (iconPicker) iconPicker.dataset.entity = entity;
      this._syncEntityAttributePickers(row ?? this.shadowRoot);
      return;
    }

    if (kind === 'entity-name') {
      const changed = this._setEntityField(entityIndex, 'name', value);
      const row = owned?.row ?? this.shadowRoot.querySelector(`.entity-shell[data-entity-shell-index="${entityIndex}"]`);
      const title = row?.querySelector('.entity-title');
      if (title) {
        const trimmed = String(value ?? '').trim();
        title.textContent = trimmed || `Entity ${entityIndex + 1}`;
      }
      return void changed;
    }

    if (kind === 'entity-icon-mode') {
      const key = owned?.key ?? this._barSession.keyAt('entity', entityIndex);
      if (value === 'default') {
        if (key) this._entityIconCustomPending.delete(key);
        this._setEntityIcon(entityIndex, undefined);
      } else if (value === 'off') {
        if (key) this._entityIconCustomPending.delete(key);
        this._setEntityIcon(entityIndex, false);
      } else if (value === 'custom') {
        const entry = this._getEntitiesValue()[entityIndex];
        if (typeof entry?.icon === 'string' && entry.icon.trim()) {
          if (key) this._entityIconCustomPending.delete(key);
          this._syncEntityIconControls(entityIndex);
        } else {
          if (key) this._entityIconCustomPending.add(key);
          const rawEntry = this._getEntityRawEntry(entityIndex);
          if (rawEntry && Object.prototype.hasOwnProperty.call(rawEntry, 'icon')) {
            this._setEntityIcon(entityIndex, undefined);
          } else {
            this._syncEntityIconControls(entityIndex);
          }
        }
      }
      return;
    }

    if (kind === 'entity-icon-value') {
      const selectedIcon = typeof value === 'string' ? value.trim() : '';
      const key = owned?.key ?? this._barSession.keyAt('entity', entityIndex);
      if (key) this._entityIconCustomPending.delete(key);
      return void this._setEntityIcon(entityIndex, selectedIcon || undefined);
    }

    if (kind === 'entity-attribute') return void this._setEntityField(entityIndex, 'attribute', value);

    if (handleScaleField(this._createSectionContext(), { kind: kind?.startsWith('scale-') ? kind : undefined, value })) {
      if (kind?.endsWith('-entity-source')) this._syncEntityAttributeSource(target);
      return;
    }

    if (handleScaleField(this._createSectionContext(), { kind, index: controlIndex, value, scope: barScope })) {
      if (kind?.endsWith('-entity-source')) this._syncEntityAttributeSource(target);
      return;
    }

    const layoutScope = barScope ?? { type: 'entity', index: entityIndex };
    if (kind === 'entity-override-height') {
      return void this._setScopedLayoutHeight(layoutScope, value);
    }

    if (kind === 'entity-layout-inherit') {
      if (value) {
        return void this._clearLayoutOverride(layoutScope);
      }
      return;
    }

    if (kind === 'entity-layout-label-position') {
      return void this._setScopedLayoutLabelPosition(layoutScope, value);
    }

    if (kind === 'entity-layout-label-hero-size') {
      return void this._setScopedLayoutHeroSize(layoutScope, value);
    }

    if (kind === 'entity-layout-hero-value-size') {
      return void this._setScopedLayoutHeroValueSize(layoutScope, value);
    }

    if (kind === 'entity-layout-label-width') {
      return void this._setScopedLayoutLabelWidth(layoutScope, value);
    }

    if (handleFormattingField(this._createSectionContext(), { kind, index: controlIndex, value, scope: barScope })) return;

    if (kind === 'entity-bar-inherit' && handleBarAppearanceField(this._createSectionContext(), { kind, index: controlIndex, value }, { animation: true })) return;

    if (handleBarAppearanceField(this._createSectionContext(), { kind, index: controlIndex, value }, { animation: true })) return;

  }
}

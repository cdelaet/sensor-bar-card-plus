import { onPickerDefinition, syncAttributePicker, syncMountedPickerHass, syncPickerValue, upgradePickerFallbacks } from './shared/resolvable-source-controls.js';
import { normalizeBarConfig, normalizeHeroFontSize, normalizeHeroSize, normalizeLabelPosition, normalizeScaleConfig, normalizeRepeatedPaint, normalizeStructuredResolvableValue } from '../config/normalize.js';
import { normalizeStackComponentList, normalizeStackSource } from '../config/stack.js';
import { resolveRowAction, ROW_ACTION_SLOTS } from '../actions/row-actions.js';
import {
  normalizeCardConfig, createPaintInventory, preparePaintState, buildBarDescriptors,
  validateEditorConfig, releaseEditorPaintPresetConsumer, syncEditorPaintPresetConsumer, componentPositionIssues,
} from './runtime-handoff.js';
import { getResolvedScale } from '../config/resolve.js';
import { isPaintPresetCompatible, resolvePaintScope } from '../view-model/paint-preset-resolver.js';
import {
  cloneDeep, serializeConfig, isObject, hasResolvableOverride,
  setPathValue, deletePathValue, getPathValue,
  normalizeTextValue, normalizeNumberValue,
  getScopedPath, normalizePath, removePathsFromTarget, pruneEmptyObjectsInTarget,
} from './shared/editor-config.js';
import {
  renderEntityAttributeInput, renderEntitySourceInput,
  renderWindowHelperOptions, escapeAttribute,
  handleCssColorInput, syncColorInput, syncCssColorDrafts, cssColorDraftKeyFor,
  authoredInput, canAuthorControl, syncInheritedChoice,
} from './shared/editor-controls.js';
import { editorStyles } from './shared/editor-styles.js';
import { applyEnabledPaintDisclosureDefaults, handlePaintDisclosureClick, renderCardGroup, renderMarkersSection, setDisclosureExpanded } from './shared/editor-disclosures.js';
import { syncDirectionControl } from './shared/direction-control.js';
import { NumericInputDrafts, draftKeyFor } from './shared/editor-numeric-drafts.js';
import { indexedControlSuffix, captureViewport, restoreViewport, captureFocusState, restoreFocusState } from './shared/interaction-state.js';
import { EditorBarSession } from './shared/editor-session.js';
import { buildBarSequence, isWritableEntity, writeBarOrder, writeComponentOrder } from './shared/editor-bar-order.js';
import { placeKeyedRows, keyedRow } from './shared/keyed-rows.js';
import { createEditorReorderController } from './shared/editor-reorder.js';
import { cancelDeferredPaletteSyncs, deferPaletteSyncUntilClick, trackPalettePointerSync } from './shared/palette-section.js';

import {
  getScaleOverrideSummary, hasScaleOverride, renderScaleSection, syncScaleControls, handleScaleField,
} from './sections/scale.js';
import {
  syncFormattingControls,
  hasFormattingOverride, getFormattingSummary,
  renderFormattingSection, handleFormattingField,
} from './sections/formatting.js';

import {
  hasBarAppearanceOverride, getBarAppearanceSummary, getBarAnimatedValue,
  renderBarAppearanceSection, handleBarAppearanceField, getBarPaintEditorState,
  syncBarPaintEditor, clearBarPaintPropertyOverride,
} from './sections/bar-appearance.js';

import { renderPaintEditor, renderPaletteFields, syncPaintEditor, describePaint } from './shared/paint-editor.js';
import { renderPaintSwatch, syncPaintSwatch, getPaintPreviewScale } from './shared/paint-swatch.js';
import { dynamicScaleStateSignature, syncDynamicPaintSwatches } from './shared/dynamic-paint-swatch.js';
import { resolvePaintEditorPaint } from './shared/paint-editor-paint.js';
import { BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT, BAR_PAINT, STACK_PAINT, COMPONENT_PAINT, RANGE_PAINT, PAINT_DESTINATIONS } from '../view-model/paint-destinations.js';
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
  syncQuantityCaption,
  renderStackComponentRow,
  resolveAvailableConversionSide,
} from './sections/stack.js';
import { editStackPresentation, legendControlValue, renderLegendMode, renderSegmentLabelFields, syncLegendCaptions, syncInheritedSegmentLabelOptions } from './sections/stack-presentation.js';
import { editSorting, renderCardSorting, renderPosition, syncPosition, syncSortFields } from './sections/sorting.js';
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

function markerInputsChanged(previous, next) {
  const inputs = config => [config?.target, config?.target_entity, config?.markers, config?.peak, config?.floor, config?.show_peak];
  return serializeConfig(inputs(previous)) !== serializeConfig(inputs(next));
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

const HERO_PRESET_ALIASES = [['layout', 'label', 'hero_size'], ['layout', 'label', 'heroSize'], ['hero_size'], ['heroSize']];

function heroMaximumHint(parent) {
  return parent?.value_size == null ? 'use Hero size preset' : `${parent.value_size} px`;
}

function entityHeading(entry, index) {
  return {
    title: entry.name?.trim() || `Entity ${index + 1}`,
    reorder: `Reorder ${entry.name || entry.entity || 'entity bar'}`,
  };
}

function repeatedPaintPrefix({ type, key, componentKey }) {
  if (type === 'range') return key;
  return componentKey ? `stack-${key}-comp-${componentKey}` : `stack-${key}`;
}

function repeatedPaintDestination(scope) {
  if (scope.type === 'range') return RANGE_PAINT;
  return scope.type === 'component' ? COMPONENT_PAINT : STACK_PAINT;
}

import { editRangeField, rangeSummary, renderRangeActions, renderRangeRow, syncRangeFields } from './sections/ranges.js';
import { NeedleSection } from './sections/needle.js';
import { BaselineSection } from './sections/baseline.js';
import { TargetSection } from './sections/target.js';
import { ExtremaSection } from './sections/extrema.js';
import { ReferenceMarkersSection } from './sections/reference-markers.js';
import {
  getDecorativeEffectsContextKey,
  handleDecorativeEffectsField,
  removeDashboardDecorativeEffects,
  renderDecorativeEffectsSection,
  syncDecorativeEffectsContext,
  syncDecorativeEffectsControls,
} from './sections/decorative-effects.js';
import { subscribeCalendarBoundary } from '../seasonal/calendar.js';
import { setBuiltinMarkerLabelField, getEffectiveMarkerDirection, setMarkerDirection } from './shared/editor-marker-controls.js';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from './shared/resolvable-source.js';

export class SensorBarCardPlusEditor extends HTMLElement {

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
    const repeatedPaintUi = { ...ui, render: () => { this._syncStackPaintEditors(); this._syncRangeEditors(); this._applyPendingFocus(); } };
    this._paintSections = Object.fromEntries([...PAINT_DESTINATIONS, STACK_PAINT, COMPONENT_PAINT, RANGE_PAINT].map(destination => {
      const context = this._createSectionContext();
      const destinationUi = destination === TARGET_ABOVE_PAINT || destination === TARGET_BELOW_PAINT
        ? targetUi
        : (destination.repeated ? repeatedPaintUi : ui);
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
      render: (scope = { type: 'card' }, addedId) => {
        if (!this._canPerformDomWork()) return;
        let synced;
        this._isRendering = true;
        try { synced = this._referenceMarkersSection.syncStructure(scope); }
        finally { this._isRendering = false; }
        if (synced) {
          this._referenceMarkersSection.syncControls(scope, { numericDrafts: this._numericDrafts });
          this._numericDrafts.apply(this.shadowRoot);
        } else this._render();
        if (addedId) this._referenceMarkersSection.focusHeading(addedId);
      },
    });
    this._config = {};
    this._numericDrafts = new NumericInputDrafts();
    this._cssColorDrafts = new Map();
    this._expandedBarKey = null;
    this._expandedBarInitialized = false;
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
    this._onEntityPickerChange = event => this._handleValueChanged(event);
    this._boundHandleKeydown = (event) => this._handleKeydown(event);
    onPickerDefinition(this);
  }

  _upgradePickerFallbacks(tag) {
    if (this._mountedDraftConfig === this._draftConfig) upgradePickerFallbacks(this.shadowRoot, this._hass, tag);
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
    const nextConfig = cloneDeep(config ?? {});
    const nextConfigJson = serializeConfig(nextConfig);
    const currentConfigJson = serializeConfig(this._config);
    const currentDraftJson = serializeConfig(this._draftConfig);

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
      || nextConfigJson === this._lastEmittedConfigJson) {
      this._pendingEmissions.length = 0;
      this._config = nextConfig;
      return;
    }

    this._reorderController?.cancel();
    this._componentReorderController?.cancel();
    const previousPreset = this._presetPaintSections && this._getSelectedPaintPresetName();
    const mountedCurrentDraft = this._mountedDraftConfig === this._draftConfig;
    this._mountedDraftConfig = null;
    if (!this._canPerformDomWork()) {
      this._config = nextConfig;
      this._draftConfig = cloneDeep(nextConfig);
      this._lastEmittedConfigJson = null;
      this._lastRenderedConfigJson = null;
      if (this._presetPaintSections && previousPreset !== this._getSelectedPaintPresetName()) this._resetPresetPaintSections();
      for (const sections of Object.values(this._paintSections)) {
        sections.segments.reset();
        sections.gradientStops.reset();
      }
      this._referenceMarkersSection.reset();
      this._numericDrafts.reset();
      this._cssColorDrafts.clear();
      this._stackCapacitySourceModes.clear();
      this._stackComponentSourceModes.clear();
      this._stackIconCustomPending.clear();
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
    const targetOnlyReplacement = mountedCurrentDraft && serializeConfig(withoutTarget(nextConfig))
      === serializeConfig(withoutTarget(this._draftConfig));
    const repeatedSources = targetOnlyReplacement ? null : this._repeatedPaintSessionSources();
    const paletteOnlyReplacement = !sourceChanged && mountedCurrentDraft
      && serializeConfig(paletteComparableConfig(nextConfig))
        === serializeConfig(paletteComparableConfig(this._draftConfig));
    const previousConfig = this._draftConfig;
    const previousEntities = this._barSession.entities;
    const syncStackMarkerDiagnostics = targetOnlyReplacement && markerInputsChanged(previousConfig, nextConfig);
    this._lastEmittedConfigJson = null;
    this._pendingEmissions.length = 0;
    this._config = nextConfig;
    this._draftConfig = cloneDeep(nextConfig);
    if (paletteOnlyReplacement || targetOnlyReplacement) {
      this._barSession.ensure(this._rawEntityList(nextConfig), this._rawStackList(nextConfig));
    } else {
      this._syncBarSession();
    }
    this._reconcileRepeatedPaintSessions(repeatedSources);
    if (this._presetPaintSections && previousPreset !== this._getSelectedPaintPresetName()) this._resetPresetPaintSections();
    for (const destination of PAINT_DESTINATIONS) {
      const pair = this._paintSections[destination.id];
      const rootChanged = paintSourceSignature(previousConfig, destination) !== paintSourceSignature(nextConfig, destination);
      const syncScope = (scope, changed, previousTarget, previousParent) => {
        for (const section of [pair.segments, pair.gradientStops]) {
          if (changed || (rootChanged && !section.ownsPaintProperty(scope, section.property))) section.clearScopeState(scope);
          else section.prepareExternalSync(scope, previousTarget, previousParent);
        }
      };
      syncScope({ type: 'card' }, rootChanged, previousConfig);
      previousEntities.forEach(({ key }, oldIndex) => {
        const index = this._barSession.keyAt('entity', oldIndex) === key ? oldIndex : this._barSession.indexOf('entity', key);
        const changed = index < 0 || paintSourceSignature(previousConfig.entities?.[oldIndex], destination)
          !== paintSourceSignature(nextConfig.entities?.[index], destination);
        syncScope({ type: 'entity', index, key }, changed, previousConfig.entities?.[oldIndex], previousConfig);
      });
    }
    if (paletteOnlyReplacement || targetOnlyReplacement) {
      this._cssColorDrafts.clear();
      if (targetOnlyReplacement) this._numericDrafts.pruneMatching(
        key => /(?:^|::)target-/.test(key),
      );
      this._targetConfigReplaced = !!targetOnlyReplacement;
      reconcile(() => {
        this._syncPaintEditors({ replaced: true, skipStackPaintSync: targetOnlyReplacement });
        if (targetOnlyReplacement) this._syncAutomaticCaptions();
        if (syncStackMarkerDiagnostics) this._syncStackDiagnostics(this._expandedBarKey, null, { rootOnly: true });
      });
      this._targetConfigReplaced = false;
      this._lastRenderedConfigJson = nextConfigJson;
      this._mountedDraftConfig = this._draftConfig;
      return;
    }

    this._entityIconCustomPending.clear();
    this._stackIconCustomPending.clear();
    this._stackCapacitySourceModes.clear();
    this._stackComponentSourceModes.clear();
    this._referenceMarkersSection.reset();
    this._numericDrafts.reset();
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
    if (!this.shadowRoot?.firstElementChild) {
      this._render();
      return;
    }
    if (this._mountedDraftConfig !== this._draftConfig) return;
    syncMountedPickerHass(this.shadowRoot, hass);
    this._syncWindowHelperOptions();
    this._syncStateDependentEditorControls();
  }

  connectedCallback() {
    this._lifecycleManaged = true;
    this._editorConnected = true;
    this._ensureDecorativeEffectsCalendar();
    if (this._mountedDraftConfig !== this._draftConfig) {
      this._render();
    } else {
      this._syncDecorativeEffectsContext();
      upgradePickerFallbacks(this.shadowRoot, this._hass);
      this._syncPaintEditors({ deferActivePointerSync: true });
      this._numericDrafts.apply(this.shadowRoot);
      syncCssColorDrafts(this.shadowRoot, this._cssColorDrafts);
      syncMountedPickerHass(this.shadowRoot, this._hass);
      this._syncWindowHelperOptions();
      this._applyPendingFocus();
    }
    this._syncStateDependentEditorControls();
    this._syncPaintPresetRegistry();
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
    this._releaseDecorativeEffectsCalendar();
    cancelDeferredPaletteSyncs(this);
    releaseEditorPaintPresetConsumer(this);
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
      releaseEditorPaintPresetConsumer(this, this._hass?.connection
        ? { status: 'loading', presets: {} }
        : { status: 'empty', presets: {}, diagnostic: { code: 'connection_unavailable' } });
      return;
    }
    syncEditorPaintPresetConsumer(this, () => {
      this._syncPresetMasterControls();
      this._syncDecorativeEffectsControls();
      this._syncPaintEditors({ deferActivePointerSync: true });
    });
  }

  _syncDecorativeEffectsControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
    syncDecorativeEffectsControls(this.shadowRoot, this._createSectionContext());
  }

  _syncDecorativeEffectsContext(force = false) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
    const key = getDecorativeEffectsContextKey(new Date(), this._hass?.locale);
    if (!force && key === this._decorativeEffectsContextKey) return;
    this._decorativeEffectsContextKey = key;
    syncDecorativeEffectsContext(this.shadowRoot, this._createSectionContext());
  }

  _syncPaintEditors(options = {}) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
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
    const syncStackMarkers = scope => {
      this._syncTargetControls(scope, options);
      this._syncExtremaColors(scope, `stack-${scope.key}-`, colorOptions);
      this._referenceMarkersSection.syncControls(scope, { ...colorOptions, numericDrafts: this._numericDrafts });
    };
    if (targetScope?.type === 'range') {
      this._syncRepeatedPaintEditor(targetScope, colorOptions);
      this._syncRangeDiagnostics(targetScope.owner);
      return;
    }
    if (targetScope?.type !== 'component') this._syncRangeEditors(targetScope, colorOptions);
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
          syncStackMarkers({ type: 'stack', index: stackIndex, key: stackKey });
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
        if (!isObject(stack) || stack.mode !== 'actual') return;
        const key = this._barSession.keyAt('stack', index);
        if (key) syncStackMarkers({ type: 'stack', index, key });
      });
    }
    this._syncStandaloneColorControls(colorOptions, scopes);
  }

  _getEditorPaintConfig() {
    if (this._editorPaintCache?.config !== this._draftConfig) {
      this._editorPaintCache = { config: this._draftConfig, normalized: normalizeCardConfig(this._draftConfig) };
    }
    const cache = this._editorPaintCache;
    cache.inventory ??= createPaintInventory(cache.normalized, { editor: true });
    return cache;
  }

  _preparedEditorPaint() {
    const cache = this._getEditorPaintConfig();
    const registry = this._paintPresetRegistry;
    if (!cache.value || cache.registry !== registry) {
      cache.value = { normalized: cache.normalized, prepared: preparePaintState(cache.inventory, registry) };
      cache.registry = registry;
    }
    return cache.value;
  }

  _getValidationDiagnostics() {
    const cache = this._getEditorPaintConfig();
    if (!cache.issues) {
      const { errors, warnings } = validateEditorConfig(cache.normalized, cache.inventory);
      cache.issues = [...errors, ...warnings];
    }
    return cache.issues;
  }

  _syncStackDiagnostics(stackKey, diagnostics = null, { rootOnly = false } = {}) {
    if (!this._canPerformDomWork() || !stackKey) return;
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    if (stackIndex < 0) return;
    const row = this._barRowByKey(stackKey);
    if (!row) return;
    diagnostics ??= collectStackDiagnostics(this._getValidationDiagnostics(), stackIndex);
    const updateSlot = (el, issues) => {
      if (!el) return;
      const html = renderDiagnosticNotes(issues);
      if (el.innerHTML !== html) el.innerHTML = html;
    };
    updateSlot(row.querySelector('.stack-root-diagnostics'), diagnostics.stack);
    if (rootOnly) return;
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

  _rangeScopes(owner) {
    const key = owner.type === 'card' ? 'card' : owner.key ?? this._barSession.keyAt(owner.type, owner.index);
    const raw = owner.type === 'card' ? this._draftConfig : owner.type === 'stack'
      ? this._rawStackList()[owner.index] : this._draftConfig.entities?.[owner.index];
    if (!key || owner.type === 'stack' && raw?.mode !== 'actual') return [];
    const entries = this._barSession.syncRanges(key, raw?.ranges);
    const scope = owner.type === 'card' ? owner : { ...owner, key };
    return entries.map(entry => ({ type: 'range', key: entry.key, owner: scope }));
  }

  *_allRangeScopes(target = null) {
    if (target) {
      yield* this._rangeScopes(target);
      return;
    }
    yield* this._rangeScopes({ type: 'card' });
    for (const type of ['entity', 'stack']) {
      const list = type === 'entity' ? this._rawEntityList() : this._rawStackList();
      for (const [index, raw] of list.entries()) {
        if (Array.isArray(raw?.ranges)) yield* this._rangeScopes({ type, index });
      }
    }
  }

  _syncRangeEditors(target, colorOptions = {}) {
    for (const scope of this._allRangeScopes(target)) {
      const root = this.shadowRoot.querySelector(`[data-range-key="${scope.key}"]`);
      if (!root) continue;
      syncRangeFields(root, scope.key, this._getScopedValue(scope, []), this._hass, this._numericDrafts);
      this._syncRepeatedPaintEditor(scope, colorOptions);
    }
  }

  _editRangeField(scope, field, part, value) {
    if (scope?.type !== 'range') return;
    if (!this._applyScopedMutation(scope, row => editRangeField(row, field, part, value), { skipPaintSync: true })) return;
    const root = this.shadowRoot?.querySelector?.(`[data-range-key="${scope.key}"]`);
    if (!root) return;
    const row = this._getScopedValue(scope, []);
    syncRangeFields(root, scope.key, row, this._hass, this._numericDrafts);
    this._setElementText(`card-group-${scope.key}-summary`, rangeSummary(row));
    this._syncRangeDiagnostics(scope.owner);
  }

  _rangePanelId(owner) {
    return owner.type === 'card' ? 'card-ranges' : `ranges-for-${owner.key ?? this._barSession.keyAt(owner.type, owner.index)}-panel`;
  }

  _rangeListState(owner) {
    const raw = this._getScopedValue(owner, ['ranges']);
    const inherited = owner.type !== 'card' && raw === undefined;
    const effective = inherited ? this._draftConfig.ranges : raw;
    const list = Array.isArray(effective) ? effective : [];
    const count = list.length;
    const label = effective !== undefined && !Array.isArray(effective) ? 'Invalid list'
      : count ? `${count} Range${count === 1 ? '' : 's'}` : 'No Ranges';
    return { list, inherited, summary: inherited ? `Inherited · ${label}` : label };
  }

  _renderRangeRow(scope, index, count) {
    const row = this._getScopedValue(scope, []);
    return renderRangeRow(scope.key, index, count, row, this._hass, options => this._renderCardGroup(options),
      isObject(row) ? this._renderRepeatedPaintEditor(scope) : '');
  }

  _rangeDiagnostics(owner) {
    if (owner.type === 'stack' || this._getScopedValue(owner, ['ranges']) === undefined) return '';
    const path = owner.type === 'card' ? 'card' : `entities[${owner.index}]`;
    return renderDiagnosticNotes(this._getValidationDiagnostics().filter(issue =>
      issue.path === `${path}.ranges` || issue.path?.startsWith(`${path}.ranges[`)));
  }

  _syncRangeDiagnostics(owner) {
    if (owner.type === 'stack') return this._syncStackDiagnostics(owner.key, null, { rootOnly: true });
    const notes = this._getShadowElementById(this._rangePanelId(owner))?.querySelector('.range-diagnostics');
    if (notes) {
      const html = this._rangeDiagnostics(owner);
      if (notes.innerHTML !== html) notes.innerHTML = html;
    }
  }

  _renderRangeGroup(owner) {
    const state = this._rangeListState(owner);
    const scopes = this._rangeScopes(owner);
    const content = `<div id="${this._rangePanelId(owner)}" class="field-grid range-panel">
      <div class="range-actions">${renderRangeActions(owner, state)}</div>
      <div class="range-diagnostics" role="status">${this._rangeDiagnostics(owner)}</div>
      <div class="field-grid range-list">${scopes.map((scope, i) => this._renderRangeRow(scope, i, scopes.length)).join('')}</div>
    </div>`;
    const group = { group: 'ranges', title: 'Ranges', summary: state.summary, content };
    return owner.type === 'card' ? this._renderCardGroup(group)
      : this._renderOverrideGroup({ ...group, index: owner.index, scopeKey: owner.type === 'stack' ? owner.key : null });
  }

  _shouldEnableRangeNeedle(owner) {
    if (owner.type === 'stack') return false;
    const entity = owner.type === 'entity' ? owner : { type: 'entity', index: 0 };
    // A Card edit may seed its sole consumer, never unrelated bars or a
    // local list which replaces (or suppresses) these Card Ranges.
    if (owner.type === 'card' && (this._rawEntityList().length !== 1 || this._rawStackList().length
      || this._getScopedValue(entity, ['ranges']) !== undefined)) return false;
    return [{ type: 'card' }, entity].every(scope => {
      const bar = this._getScopedValue(scope, ['bar']);
      return bar === undefined || isObject(bar) && bar.needle === undefined;
    });
  }

  _editRangeList(owner, action, rangeKey) {
    if (owner.type !== 'card' && !owner.key) owner = { ...owner, key: this._barSession.keyAt(owner.type, owner.index) };
    if (owner.type === 'stack' && this._rawStackList()[owner.index]?.mode !== 'actual') return;
    const { list, inherited } = this._rangeListState(owner);
    const ranges = cloneDeep(list);
    const scopes = this._rangeScopes(owner);
    const entries = this._barSession.ranges.get(owner.key ?? 'card') ?? [];
    const index = scopes.findIndex(scope => scope.key === rangeKey);
    let focusKey = rangeKey;
    if (action === 'add') {
      ranges.push({ start: '25%', end: '75%', paint: { opacity: 0 } });
    } else if (action === 'up' || action === 'down') {
      const next = index + (action === 'up' ? -1 : 1);
      if (index < 0 || !entries[next]) return;
      [ranges[index], ranges[next]] = [ranges[next], ranges[index]];
      [entries[index], entries[next]] = [entries[next], entries[index]];
    } else if (action === 'remove') {
      if (index < 0) return;
      ranges.splice(index, 1);
      entries.splice(index, 1);
      focusKey = (entries[index] ?? entries[index - 1])?.key;
    } else if (action === 'clear') ranges.length = 0;
    else if (action !== (inherited ? 'override' : 'inherit')) return;

    const seed = action === 'add' && this._shouldEnableRangeNeedle(owner);
    this._applyScopedMutation(owner, target => {
      if (action === 'inherit') delete target.ranges;
      else target.ranges = ranges;
      if (seed) target.bar = { ...target.bar, needle: { show: true, fill_extent: 'value' } };
      return target;
    }, { skipPaintSync: !seed });

    this._placeRangeRows(owner, action, scopes, focusKey);
  }

  _placeRangeRows(owner, action, scopes, focusKey) {
    const next = this._rangeScopes(owner);
    for (const scope of scopes) {
      if (!next.some(item => item.key === scope.key)) this._pruneRangeState(scope.key);
    }
    if (!this._canPerformDomWork()) return;
    const panel = this._getShadowElementById(this._rangePanelId(owner));
    if (!panel) return;
    if (action === 'add') {
      focusKey = next.at(-1).key;
      this._expandedCardGroups.add(focusKey);
    }
    const container = panel.querySelector('.range-list');
    const rows = next.map((scope, i) => {
      const row = keyedRow(container, scope.key, { keyAttribute: 'rangeKey' });
      if (!row) {
        const template = this.ownerDocument.createElement('template');
        template.innerHTML = this._renderRangeRow(scope, i, next.length);
        return template.content.firstElementChild;
      }
      const title = row.querySelector('.override-group-title');
      title.textContent = `${title.textContent.slice(0, 2)}Range ${i + 1}`;
      row.querySelector('[data-action="range-up"]').disabled = i === 0;
      row.querySelector('[data-action="range-down"]').disabled = i === next.length - 1;
      return row;
    });
    placeKeyedRows(container, rows, { keyAttribute: 'rangeKey' });
    this._syncRangeEditors(owner, { cssColorDrafts: this._cssColorDrafts });
    this._syncRangeDiagnostics(owner);
    for (const element of owner.type === 'card' ? this.shadowRoot.querySelectorAll('.range-panel') : [panel]) {
      const scope = this._resolveControlScope(element) ?? { type: 'card' };
      const state = this._rangeListState(scope);
      element.closest('.override-group').querySelector('.override-group-summary').textContent = state.summary;
      if (element === panel) element.querySelector('.range-actions').innerHTML = renderRangeActions(owner, state);
    }
    const focus = focusKey ? this._getShadowElementById(`card-group-${focusKey}`) : panel.querySelector('[data-action="range-add"]');
    focus?.focus();
  }

  _pruneRangeState(key) {
    clearPaintSectionState(this._paintSections.range, { type: 'range', key });
    for (const group of this._expandedCardGroups) {
      if (group === key || group.startsWith(`${key}-paint-`)) this._expandedCardGroups.delete(group);
    }
    this._numericDrafts.pruneMatching(id => id.includes(`${key}-`));
    for (const id of this._cssColorDrafts.keys()) if (id.includes(`${key}-`)) this._cssColorDrafts.delete(id);
  }

  *_repeatedPaintScopes(stackKey = null, componentKey = null) {
    const stacks = this._rawStackList();
    const stackIndex = stackKey ? this._barSession.indexOf('stack', stackKey) : -1;
    const entries = stackKey ? [[stackIndex, stacks[stackIndex]]] : stacks.entries();
    for (const [index, stack] of entries) {
      const key = this._barSession.keyAt('stack', index);
      if (!key || !isObject(stack)) continue;
      if (!componentKey) yield { type: 'stack', index, key };
      if (!Array.isArray(stack.components)) continue;
      for (const [compIndex, component] of stack.components.entries()) {
        const compKey = this._barSession.componentKeyAt(key, compIndex);
        if (isObject(component) && compKey && (!componentKey || compKey === componentKey)) {
          yield { type: 'component', stackIndex: index, index: compIndex, key, componentKey: compKey };
        }
      }
    }
  }

  _getRepeatedPaintRecord(scope) {
    const { normalized, prepared } = this._preparedEditorPaint();
    if (scope.type === 'range') {
      const owner = this._getNormalizedScope(scope.owner);
      const target = owner?.range_definitions?.[this._resolveScopeIndex(scope)];
      return { owner, record: prepared.scopes.get(target)?.records.get('range') };
    }
    const isComponent = scope.type === 'component';
    const index = this._resolveScopeIndex(isComponent ? { type: 'stack', key: scope.key, index: scope.stackIndex } : scope);
    const stack = normalized.stacks?.find(item => item.stack_index === index);
    const compIndex = isComponent ? this._resolveScopeIndex(scope) : -1;
    const target = isComponent ? stack?.components.find(item => item.index === compIndex) : stack;
    const dest = repeatedPaintDestination(scope);
    const record = target ? prepared.scopes.get(target)?.records.get(dest.id) : null;
    return { owner: stack, record, parent: isComponent ? prepared.scopes.get(stack) : prepared.root };
  }

  _repeatedPaintSessionSources() {
    const sources = new Map();
    for (const scope of [...this._repeatedPaintScopes(), ...this._allRangeScopes()]) {
      const { owner, record } = this._getRepeatedPaintRecord(scope);
      if (!record) continue;
      const { segments, gradientStops } = this._paintSections[repeatedPaintDestination(scope).id];
      const signatures = [['segments', segments], ['gradient_stops', gradientStops]].map(([property, section]) => {
        const source = record.provenance[property];
        const rows = section.readPaintProperty(scope, property, record);
        return serializeConfig([owner.mode, record.paint?.fill_style, source,
          source === 'Local' ? undefined : record.presetReference, rows]);
      });
      sources.set(scope.componentKey ?? scope.key, { scope, signatures });
    }
    return sources;
  }

  _reconcileRepeatedPaintSessions(previous) {
    if (!previous?.size) return;
    const current = this._repeatedPaintSessionSources();
    for (const [key, { scope, signatures }] of previous) {
      const next = current.get(key)?.signatures;
      const sections = this._paintSections[repeatedPaintDestination(scope).id];
      if (signatures[0] !== next?.[0]) clearPaintSectionState(sections, scope, 'segments');
      if (signatures[1] !== next?.[1]) clearPaintSectionState(sections, scope, 'gradient_stops');
    }
  }

  _getRepeatedPaintEditorState(scope, { swatchOnly = false } = {}) {
    const { owner, record, parent } = this._getRepeatedPaintRecord(scope);
    if (!record) return null;
    const proportional = owner.mode === 'proportional';
    const resolvedScale = proportional
      ? { min: 0, max: 100 }
      : getResolvedScale(this._hass, owner.scale);
    const scale = {
      minValue: resolvedScale.min,
      maxValue: resolvedScale.max,
      scaleDirection: owner.scale?.direction ?? 'normal',
    };
    const previewScale = getPaintPreviewScale(record.paint, scale);
    if (swatchOnly) return { paint: record.paint, scale, previewScale };

    const dest = repeatedPaintDestination(scope);
    const context = this._createSectionContext();
    const parentRecord = parent?.records.get(dest.parentId);
    const raw = context.read(scope, ['paint']);
    const rawPaint = isObject(raw) ? raw : null;
    const overrides = rawPaint
      ? Object.fromEntries(['preset', 'fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops', 'opacity']
        .map(property => [property, Object.prototype.hasOwnProperty.call(rawPaint, property)]))
      : {};
    const anchorSpace = proportional ? 'composition' : 'scale';
    const styleFallback = overrides.fill_style ? resolvePaintScope({
      normalized: normalizeRepeatedPaint(deletePathValue(rawPaint, ['fill_style']), parentRecord?.normalized).paint,
      parent: parentRecord, registry: this._paintPresetRegistry, anchorSpace,
    }) : record;
    const presetReference = record.presetReference;
    const ownPreset = rawPaint && Object.prototype.hasOwnProperty.call(rawPaint, 'preset') ? rawPaint.preset : undefined;
    const presetInherited = !!parent && ownPreset === undefined && !record.authored && presetReference === parentRecord?.presetReference;
    const registryPresets = this._paintPresetRegistry?.presets ?? {};
    const presetOptions = Object.keys(registryPresets)
      .filter(name => name.trim() && isPaintPresetCompatible(cloneDeep(registryPresets[name]), anchorSpace))
      .map(name => ({ value: name, label: name }));
    const presetName = String(presetReference ?? '');
    const conflicts = this._paintPresetRegistry?.conflicts;
    const conflictCount = conflicts && Object.hasOwn(conflicts, presetName) ? conflicts[presetName] : 0;
    if (presetReference !== undefined && presetReference !== null
      && !presetOptions.some(option => option.value === presetName)) {
      const existsInRegistry = Object.hasOwn(registryPresets, presetName);
      const incompatible = existsInRegistry
        && !isPaintPresetCompatible(cloneDeep(registryPresets[presetName]), anchorSpace);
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
    return {
      bindings: createDestinationBindings(context, scope, dest),
      paint: record.paint,
      authored: rawPaint, styleFallback,
      enabled: true,
      destination: dest.id,
      inherited: !!parent && !record.authored,
      resetDisabled: parent ? !record.authored : raw === undefined,
      presetReference,
      presetInherited,
      presetEntity: !!parent,
      presetInheritedReference: parentRecord?.presetReference,
      presetOptions,
      overrides,
      canReapplyPreset,
      sources: record.provenance,
      diagnostics: record.diagnostics,
      registryStatus: this._paintPresetRegistry?.status ?? 'loading',
      scale,
      previewScale,
    };
  }

  _repeatedPaintPalette(scope, paintState) {
    const dest = repeatedPaintDestination(scope);
    const prefix = repeatedPaintPrefix(scope);
    return renderPaintPalette(this._paintSections[dest.id], scope,
      opts => this._renderCardGroup({ ...opts, group: `${prefix}-paint-${opts.group}` }), { paintState });
  }

  _hydrateRepeatedPaintPalette(scope) {
    const { key, componentKey } = scope;
    if (!key) return;
    if (scope.type !== 'range') this._visitedStackKeys.add(key);
    if (componentKey) this._visitedComponentKeys.add(`${key}:${componentKey}`);
    const editorEl = this.shadowRoot?.querySelector(paintSectionSelector(repeatedPaintDestination(scope), scope));
    const placeholder = editorEl?.querySelector('.paint-palette-lazy');
    if (!placeholder) return;
    const state = this._getRepeatedPaintEditorState(scope);
    if (!state) return;
    const template = this.ownerDocument.createElement('template');
    template.innerHTML = renderPaletteFields(this._repeatedPaintPalette(scope, state), { ...state, fields: {} });
    placeholder.replaceWith(template.content);
    this._numericDrafts.apply(editorEl);
  }

  _renderRepeatedPaintEditor(scope) {
    const state = this._getRepeatedPaintEditorState(scope);
    if (!state) return '';
    const dest = repeatedPaintDestination(scope);
    const { key, componentKey } = scope;
    const prefix = repeatedPaintPrefix(scope);
    const fields = Object.fromEntries(['preset', 'fill_style', 'color', 'solid_fill', 'opacity'].map(property => [
      property, { id: `${prefix}-paint-${property.replace(/_/g, '-')}`, kind: `${scope.type}-paint-${property}` },
    ]));
    const selector = paintSectionSelector(dest, scope);
    const visited = scope.type === 'range' ? this._isCardGroupExpanded(key)
      : key === this._expandedBarKey || this._visitedStackKeys.has(key);
    const visitedComponent = componentKey
      && (this._expandedStackComponents.has(`${key}:${componentKey}`) || this._visitedComponentKeys.has(`${key}:${componentKey}`));
    const mountPalette = (visited && (!componentKey || visitedComponent))
      || this.shadowRoot?.querySelector(selector)?.open === true;
    return renderPaintEditor({
      ...state,
      id: selector.slice(1),
      root: this.shadowRoot,
      fields,
      scopeKind: scope.type,
      scopeKey: key,
      resetLabel: scope.type === 'range' ? 'Reset Range paint' : componentKey ? 'Reset Component paint' : 'Reset Stack paint',
      paletteFields: mountPalette ? this._repeatedPaintPalette(scope, state) : null,
      paletteContent: mountPalette ? '' : '<div class="paint-palette-lazy"></div>',
    });
  }

  _syncStackPaintEditors(colorOptions = {}, targetKey = null) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
    const stackKey = typeof targetKey === 'object' ? targetKey?.key : targetKey;
    for (const scope of this._repeatedPaintScopes(stackKey, targetKey?.componentKey)) {
      this._syncRepeatedPaintEditor(scope, colorOptions);
    }
  }

  _syncRepeatedPaintEditor(scope, colorOptions) {
    const dest = repeatedPaintDestination(scope);
    const selector = paintSectionSelector(dest, scope);
    const editorEl = this.shadowRoot.querySelector(selector);
    if (!editorEl) return;
    const state = this._getRepeatedPaintEditorState(scope);
    if (!state) return;
    syncPaintEditor(this.shadowRoot, selector.slice(1), state, {
      numericDrafts: this._numericDrafts, ...colorOptions, showPresetSelector: true,
    });
    if (!editorEl.querySelector('.paint-palette-lazy')) {
      syncPaintSectionRows(this._paintSections[dest.id], scope, {
        deferActivePointerSync: colorOptions.deferActivePointerSync, paintState: state,
      });
    }
  }

  _syncExtremaColors(scope, prefix, colorOptions) {
    for (const key of ['peak', 'floor']) {
      const marker = this._extremaSection._getMarkerConfig(scope, key);
      syncColorInput(this.shadowRoot, `${prefix}${key}-color`, marker.color, key === 'peak' ? '#888' : '#888888', { ...colorOptions, authored: this._extremaSection.authoredColor(scope, key) });
    }
  }

  _syncStandaloneColorControls(colorOptions, scopes = [{ type: 'card' }, ...this._getEntitiesValue().map((_, index) => ({ type: 'entity', index }))]) {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
    for (const scope of scopes) {
      const prefix = scope.type === 'entity' ? `entity-${scope.index}-` : '';
      const needle = this._needleSection._getEffectiveScopedNeedleConfig(scope);
      this._needleSection.syncExtent(this.shadowRoot, scope, needle);
      syncColorInput(this.shadowRoot, `${prefix}${scope.type === 'entity' ? 'needle-color' : 'bar-needle-color'}`,
        needle.color, '#ffffff', { ...colorOptions, authored: this._needleSection._getScopedNeedleConfig(scope).color });
      this._syncExtremaColors(scope, prefix, colorOptions);
      this._referenceMarkersSection.syncControls(scope, { ...colorOptions, numericDrafts: this._numericDrafts });
    }
    syncCssColorDrafts(this.shadowRoot, this._cssColorDrafts);
  }

  _syncStateDependentEditorControls() {
    this._syncSorting(true);
    const scaleDependencies = this._getDynamicPaintScaleDependencies();
    const scaleSignature = serializeConfig(scaleDependencies.map(({ scope, sources }) =>
      [scope, dynamicScaleStateSignature(this._hass, sources)]));
    if (this._paintScaleStateSignature !== scaleSignature) {
      this._paintScaleStateSignature = scaleSignature;
      this._syncDynamicPaintSwatches(scaleDependencies.map(({ scope }) => scope));
      for (const { scope } of scaleDependencies) {
        if (scope.type === 'stack') this._syncStackQuantity(scope.key, this._getNormalizedScope(scope));
      }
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
  }

  _getThemeVariableSignature() {
    if (this._themeVariableSourceConfig !== this._draftConfig) {
      const configText = serializeConfig(this._draftConfig);
      this._themeVariableNames = [...new Set([...configText.matchAll(/var\(\s*(--[\w-]+)/g)].map(match => match[1]))].sort();
      this._themeVariableSourceConfig = this._draftConfig;
    }
    const view = this.ownerDocument?.defaultView;
    const style = view?.getComputedStyle?.(this);
    if (!style) return '';
    return this._themeVariableNames.map(name => `${name}:${style.getPropertyValue(name).trim()}`).join('|');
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
      const { normalized } = this._getEditorPaintConfig();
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
      const repeated = this._rangeScopes(scope);
      if (scope.type === 'stack') repeated.push(...this._repeatedPaintScopes(scope.key));
      for (const destinationScope of repeated) {
        const selector = paintSectionSelector(repeatedPaintDestination(destinationScope), destinationScope);
        const swatch = this.shadowRoot?.querySelector(`${selector} .paint-editor-swatch`);
        const state = swatch ? this._getRepeatedPaintEditorState(destinationScope, { swatchOnly: true }) : null;
        if (state) syncPaintSwatch(swatch, state.paint, state.previewScale);
      }
      if (scope.type === 'stack') continue;
      syncDynamicPaintSwatches(this.shadowRoot, context, scope, this._paintSections, this._paintPresetRegistry);
    }
  }

  _syncPresetMasterControls() {
    if (!this._canPerformDomWork() || !this.shadowRoot?.firstElementChild) return;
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
    if (!isObject(paint) || !isObject(conflicts)) return [];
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
            legend: entry?.legend,
          }
      ));
    }
    if (this._draftConfig.entity !== undefined) {
      return [{
        entity: this._draftConfig.entity ?? '',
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

  _updateConfig(nextConfig) {
    this._draftConfig = cloneDeep(nextConfig);
  }

  _recordPendingEmission(json) {
    this._pendingEmissions.push(json);
    if (this._pendingEmissions.length > 16) {
      this._pendingEmissions.splice(0, this._pendingEmissions.length - 16);
    }
  }

  _emitConfigChanged(emittedConfig) {
    const nextConfigJson = serializeConfig(emittedConfig);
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

  _commitConfigChange(nextConfig, options = {}) {
    const { rerender = false, structural = null, localText = null } = options;
    const changed = serializeConfig(nextConfig) !== serializeConfig(this._draftConfig);
    const components = structural?.kind === 'components';
    if (!changed && !structural) return false;
    if (!changed && components) {
      const previous = this._barSession.components.get(structural.stackKey);
      if (structural.sessions.every((entry, index) => entry?.key === previous?.[index]?.key)) return false;
    }

    const emittedConfig = cloneDeep(nextConfig);
    const mountedCurrentDraft = this._mountedDraftConfig === this._draftConfig;
    if (structural) {
      let blockedByFixedEntity = false;
      const normalized = this._validateBarPayload(emittedConfig, structural.expectedKeys, structural.componentCheck,
        () => { blockedByFixedEntity = true; });
      if (!normalized) {
        if (!components) {
          const message = blockedByFixedEntity
            ? 'Malformed Entity entries prevent this bar change. Correct these entries in YAML and try again.'
            : 'The bar change could not be applied. Check the configuration and try again.';
          this._reorderController?.announce(message, true);
        }
        return false;
      }
      // Fixed slots can leave the YAML identical even when the intended
      // sequence differs. Validate first, then skip a byte-identical bar edit.
      if (!changed && !components) return false;

      const action = this.shadowRoot?.activeElement?.dataset?.action;
      const structuralActions = components
        ? ['move-stack-component-up', 'move-stack-component-down', 'remove-stack-component', 'duplicate-stack-component']
        : ['move-entity-up', 'move-entity-down', 'move-bar-up', 'move-bar-down',
          'remove-entity', 'remove-stack', 'duplicate-entity', 'duplicate-stack'];
      const actionFocused = structuralActions.includes(action);
      if (actionFocused) this.shadowRoot.activeElement.blur?.();
      const focus = structural.focus !== undefined
        ? structural.focus
        : actionFocused ? null : this._captureBarFocus();
      const viewport = focus ? null : captureViewport(this);

      if (changed) {
        this._updateConfig(nextConfig);
        this._editorPaintCache = { config: this._draftConfig, normalized };
      }
      if (components) {
        this._barSession.installComponents(structural.stackKey, structural.sessions, structural.nextCounter);
        if (structural.expandComponentKey) {
          this._expandedStackComponents.add(`${structural.stackKey}:${structural.expandComponentKey}`);
        }
        if (structural.removedComponentKey) {
          this._pruneComponentState(structural.stackKey, structural.removedComponentKey);
        }
      } else {
        this._barSession.install(structural.sessions.entities, structural.sessions.stacks, structural.nextCounter);
        if (structural.expandedBarKey !== undefined) {
          this._expandedBarInitialized = true;
          this._expandedBarKey = structural.expandedBarKey;
        }
        for (const removedKey of structural.removedKeys ?? []) this._pruneBarState(removedKey);
      }

      this._barSession.refreshSnapshots(this._rawEntityList(), this._rawStackList());
      const { revealControl } = structural;
      const revealKey = components ? structural.revealComponentKey : structural.revealKey;
      if (components) {
        this._reconcileStackComponentRows(structural.stackKey, { focus, revealComponentKey: revealKey, revealControl });
        this._syncAutomaticCaptions();
      } else {
        this._reconcileBarRows({ focus, revealKey, revealControl });
      }
      if (mountedCurrentDraft) this._mountedDraftConfig = this._draftConfig;
      if (!focus && !revealKey) restoreViewport(viewport);
      if (changed) this._emitConfigChanged(emittedConfig);
      return true;
    }

    const targetOnly = rerender && mountedCurrentDraft
      && serializeConfig(withoutTarget(nextConfig)) === serializeConfig(withoutTarget(this._draftConfig));
    const interaction = options.preservePaintViewport
      ? { focus: this._captureControlFocus(), viewport: null }
      : null;
    if (interaction && !interaction.focus) interaction.viewport = captureViewport(this);
    const viewport = rerender && !targetOnly && !options.rerenderItemKey ? captureViewport(this) : null;
    const skipStackPaintSync = !localText && !options.paintScope && this._rawStackList().some(isObject)
      && stackPaintParentSignature(nextConfig) === stackPaintParentSignature(this._draftConfig);
    const expandedStackIndex = this._barSession.indexOf('stack', this._expandedBarKey);
    const syncStackMarkerDiagnostics = !localText && expandedStackIndex >= 0
      && (markerInputsChanged(this._draftConfig, nextConfig)
        || markerInputsChanged(this._draftConfig.stacks?.[expandedStackIndex], nextConfig.stacks?.[expandedStackIndex]));
    this._updateConfig(nextConfig);
    this._barSession.ensure(this._rawEntityList(), this._rawStackList());
    if (localText) {
      // Title has no dependent controls. Name also labels the mounted reorder handle.
      if (localText.type === 'entity') {
        const { index } = localText;
        this._syncEntityHeading(this._barRowByKey(this._barSession.keyAt('entity', index)), index);
      }
    } else if (rerender && !targetOnly && options.rerenderItemKey) {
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
    if (syncStackMarkerDiagnostics && !this._renderScheduled) {
      this._syncStackDiagnostics(this._expandedBarKey, null, { rootOnly: true });
    }
    if (mountedCurrentDraft && !this._renderScheduled) this._mountedDraftConfig = this._draftConfig;
    this._emitConfigChanged(emittedConfig);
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

  _syncStackQuantity(key, stack) {
    syncQuantityCaption(this._getShadowElementById(`stack-${key}-display-quantity`), stack, this._hass);
  }

  _syncSorting(liveOnly = false) {
    const stackIndex = this._barSession.indexOf('stack', this._expandedBarKey);
    const stack = stackIndex >= 0 ? this._getNormalizedScope({ type: 'stack', index: stackIndex }) : null;
    const pinned = stack?.sort?.by && stack.components.some(item => !item.available && item.position != null);
    if (liveOnly && !pinned) return;
    const issues = this._getValidationDiagnostics().filter(issue =>
      issue.code.startsWith('sort.') || issue.code.startsWith('position.'));
    if (pinned) issues.push(...componentPositionIssues(stack, this._hass));
    const notes = (group, path) => {
      const slot = group.querySelector('.sort-issues');
      const html = renderDiagnosticNotes(issues.filter(issue => issue.path === path
        || issue.path.startsWith(path + '.') || path === 'card.sort.entities' && issue.path === 'card.sort'));
      if (slot.innerHTML !== html) slot.innerHTML = html;
    };
    if (!liveOnly) {
      for (const collection of ['entities', 'stacks']) {
        const group = this._getShadowElementById(`${collection}-sort-by`)?.closest('[data-sort]');
        if (!group) continue;
        syncSortFields(group);
        notes(group, `card.sort.${collection}`);
      }
    }
    const row = this._expandedBarKey && this._barRowByKey(this._expandedBarKey);
    if (!row) return;
    const sort = row.querySelector('[data-sort="components"]');
    if (!liveOnly && sort) {
      syncSortFields(sort);
      notes(sort, `stacks[${stackIndex}].sort`);
    }
    for (const group of row.querySelectorAll('.sort-fields[data-position]')) {
      const scope = this._resolveControlScope(group);
      if (!scope) continue;
      const component = scope.type === 'component';
      const collection = scope.type === 'entity' ? 'entities' : 'stacks';
      if (!liveOnly) {
        const enabled = component ? stack?.sort?.by : this._getEditorPaintConfig().normalized.sort?.[collection];
        syncPosition(group, this._getScopedValue(scope, ['position']), enabled, this._numericDrafts);
      }
      const path = component ? `stacks[${stackIndex}].components` : collection;
      notes(group, `${path}[${scope.index}].position`);
    }
  }

  _syncAutomaticCaptions() {
    this._syncSorting();
    const { normalized } = this._getEditorPaintConfig();
    const bars = buildBarDescriptors(normalized, this._draftConfig).filter(bar => bar.renderable !== false);
    const key = bar => this._barSession.keyAt('stack', bar.declarationIndex);
    syncLegendCaptions(bars, normalized.legend?.mode, bar => this._getShadowElementById(
      !bar ? 'stack-legend-mode' : bar.kind === 'stack' ? `stack-${key(bar)}-legend` : `entity-${bar.declarationIndex}-legend`,
    ));
    for (const bar of bars) {
      if (bar.kind === 'stack') this._syncStackQuantity(key(bar), bar.config);
    }
  }

  _refreshDerivedEditorUi(options = {}) {
    if (!this.shadowRoot || !this._canPerformDomWork()) {
      return;
    }
    if (options.paintScope?.type !== 'range' && !options.rerender) this._syncAutomaticCaptions();
    if (options.paintScope?.type === 'stack') {
      if (!options.rerender) this._syncActionSelectors(this._barRowByKey(options.paintScope.key));
      this._syncLayoutControls(options.paintScope);
      this._syncScopedSourceControls(this._createSectionContext(), options.paintScope);
    } else if (options.paintScope?.type !== 'range') {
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
    const context = this._createSectionContext();
    const update = (scope, prefix) => {
      this._syncLayoutControls(scope);
      if (prefix) {
        for (const group of ['scale', 'bar']) {
          const control = this._getShadowElementById(`${prefix}${group}-direction`);
          if (control) syncDirectionControl(control, context, scope, [group, 'direction']);
        }
      }
      this._syncScopedSourceControls(context, scope);
    };
    update({ type: 'card' }, '');
    for (const row of this.shadowRoot.querySelectorAll?.('#bars-rows > [data-item-key]') ?? []) {
      const scope = this._resolveControlScope(row);
      if (scope) update(scope, scope.type === 'stack' ? `stack-${scope.key}-` : `entity-${scope.index}-`);
    }
    this._syncDecorativeEffectsControls();
    this._setElementChecked('bar-animated', getBarAnimatedValue(this._createSectionContext(), { type: 'card' }));
    this._setElementText('card-group-marker-target-summary', this._getCardTargetMarkerSummary());
    this._setElementText('card-group-needle-summary', this._needleSection._getNeedleSummary({ type: 'card' }));
    this._setElementChecked('bar-needle-mode', this._needleSection._getScopedNeedleConfig({ type: 'card' }).mode === 'enabled');
    this._setElementText('card-group-marker-peak-summary', this._getMarkerResetSummary('peak'));
    this._setElementText('card-group-marker-floor-summary', this._getMarkerResetSummary('floor'));
    this._setElementText('card-group-baseline-summary', this._getCardBaselineSummary());
    this._setElementText('card-group-segments-summary', this._getSegmentsSummary({ type: 'card' }));
    this._setElementText('card-group-gradient-stops-summary', this._getGradientStopsSummary({ type: 'card' }));
  }

  _refreshEntityDerivedUi() {
    const count = this._getEntitiesValue().length;
    for (let index = 0; index < count; index += 1) {
      const scope = { type: 'entity', index };
      this._setElementChecked(`entity-${index}-scale-inherit`, !hasScaleOverride(this._createSectionContext(), scope));
      this._setElementChecked(`entity-${index}-baseline-inherit`, !this._baselineSection._hasBaselineOverride(scope));
      this._setElementChecked(`entity-${index}-needle-inherit`, !this._hasNeedleOverride(scope));
      this._setElementChecked(`entity-${index}-needle-mode`, this._needleSection._getEffectiveScopedNeedleConfig(scope).mode === 'enabled');
      this._setElementChecked(`entity-${index}-peak-inherit`, !this._extremaSection._hasPeakOverride(scope));
      this._setElementChecked(`entity-${index}-floor-inherit`, !this._extremaSection._hasExtremumOverride(scope, 'floor'));
      this._setElementChecked(`entity-${index}-markers-inherit`, !this._referenceMarkersSection._hasMarkersOverride(scope));
      this._setElementChecked(`entity-${index}-bar-inherit`, !this._hasEntityBarAppearanceOverride(scope));
      this._setElementChecked(`entity-${index}-bar-animated`, getBarAnimatedValue(this._createSectionContext(), scope));
      this._setElementChecked(`entity-${index}-segments-inherit`, !this._hasSegmentsOverride(scope));
      this._setElementChecked(`entity-${index}-gradient-stops-inherit`, !this._gradientStopsSection._hasGradientStopsOverride(scope));
      this._setElementChecked(`entity-${index}-formatting-inherit`, !this._hasFormattingOverride(scope));

      this._setElementText(`entity-${index}-group-scale-summary`, this._getScaleOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-target-summary`, this._targetSection._getTargetOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-baseline-summary`, this._baselineSection._getBaselineOverrideSummary(scope));
      this._setElementText(`entity-${index}-group-bar-summary`, this._getBarAppearanceSummary(scope));
      this._setElementText(`entity-${index}-group-needle-summary`, this._needleSection._getNeedleSummary(scope));
      this._setElementText(`entity-${index}-group-peak-summary`, this._getPeakSummary(scope));
      this._setElementText(`entity-${index}-group-floor-summary`, this._getFloorSummary(scope));
      this._setElementText(`entity-${index}-group-segments-summary`, this._getSegmentsSummary(scope));
      this._setElementText(`entity-${index}-group-gradient-stops-summary`, this._getGradientStopsSummary(scope));
      for (const destination of [...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) {
        const sections = this._paintSections[destination.id];
        this._setElementText(`card-group-entity-${index}-${destination.id}-segments-summary`, sections.segments._getSegmentsSummary(scope));
        this._setElementText(`card-group-entity-${index}-${destination.id}-gradient-stops-summary`, sections.gradientStops._getGradientStopsSummary(scope));
      }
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
      ? deletePathValue(this._draftConfig, path)
      : setPathValue(this._draftConfig, path, value);
    return this._commitConfigChange(nextConfig, options);
  }

  _setTitle(value) {
    this._setValueAtPath(['title'], value, { localText: { type: 'card' } });
  }

  _setEntityField(index, key, value) {
    const normalizedValue = normalizeTextValue(value).trim();
    const scope = { type: 'entity', index };
    const options = key === 'name' ? { localText: scope } : {};
    if (!Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined && index === 0) {
      return this._setValueAtPath([key], normalizedValue || undefined, options);
    }
    return normalizedValue
      ? this._setScopedValue(scope, [key], normalizedValue, options)
      : this._removeScopedValue(scope, [key], options);
  }

  _actionLabel(slot) {
    return ({ tap_action: 'Tap action', hold_action: 'Hold action', double_tap_action: 'Double tap action' })[slot] ?? 'Action';
  }

  _renderActionSelectors(scope = { type: 'card' }) {
    const component = scope.type === 'component';
    const kind = component ? 'component-action' : scope.type === 'card' ? 'card-action' : 'entity-action';
    const index = component ? scope.stackIndex : scope.index;
    return ROW_ACTION_SLOTS.map(slot => `<div class="field-row">
      <label>${this._actionLabel(slot)}</label>
      <ha-selector data-kind="${kind}" data-slot="${slot}"${index === undefined ? '' : ` data-index="${index}"`}></ha-selector>
      ${index === undefined ? '' : `<div class="section-note">Inherit from ${component ? 'Stack or Card' : 'Card'}.</div>`}
    </div>`).join('');
  }

  _renderActionsGroup(scope) {
    return this._renderOverrideGroup({
      index: scope.stackIndex ?? scope.index,
      scopeKey: scope.key,
      group: scope.componentKey ? `actions-${scope.componentKey}` : 'actions',
      title: 'Actions',
      summary: 'Inherited',
      content: this._renderActionSelectors(scope),
    });
  }

  _syncActionSelectors(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('ha-selector').forEach(selector => {
      const { kind, slot } = selector.dataset;
      if (!ROW_ACTION_SLOTS.includes(slot)) return;
      const scope = this._resolveControlScope(selector)
        ?? (kind === 'entity-action' ? { type: 'entity', index: Number(selector.dataset.index) } : { type: 'card' });
      const entry = this._getScopedValue(scope, []);
      const component = scope.type === 'component';
      const parent = component ? this._rawStackList()[scope.stackIndex] : null;
      const explicit = entry?.[slot];
      const hasEntity = component
        ? slot === 'tap_action' && entry.available !== true && !!normalizeStackSource(entry.value).entity
        : scope.type !== 'stack';
      const fallback = resolveRowAction(scope.type === 'card' ? null : this._draftConfig, parent, slot, { hasEntity });
      const defaultAction = fallback?.action === 'call-service' ? 'perform-action' : fallback?.action;
      selector.hass = this._hass;
      if (!selector.selector || selector.selector.ui_action?.default_action !== defaultAction) {
        selector.selector = { ui_action: { default_action: defaultAction } };
      }
      const prefix = component ? `Stack ${scope.stackIndex + 1} Component ${scope.index + 1} `
        : scope.type === 'card' ? '' : `${scope.type === 'stack' ? 'Stack' : 'Entity'} ${scope.index + 1} `;
      selector.label = prefix + this._actionLabel(slot);
      if (serializeConfig(selector.value) !== serializeConfig(explicit)) {
        selector.value = explicit === undefined ? undefined : cloneDeep(explicit);
      }
      const note = selector.nextElementSibling;
      if (note && note.hidden !== (explicit !== undefined)) note.hidden = explicit !== undefined;
      if (slot === 'tap_action' && scope.type !== 'card') {
        const summary = selector.closest?.('.override-group')?.querySelector('.override-group-summary');
        const text = ROW_ACTION_SLOTS.some(key => entry?.[key] !== undefined)
          ? (component ? 'Custom actions' : 'Custom row actions') : 'Inherited';
        if (summary && summary.textContent !== text) summary.textContent = text;
      }
    });
  }

  _setEntityIcon(index, value) {
    const changed = this._applyScopedMutation({ type: 'entity', index }, (entry) => {
      if (value === undefined) delete entry.icon;
      else entry.icon = value;
      return entry;
    });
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

  _getEntityRawEntries() {
    if (Array.isArray(this._draftConfig.entities)) {
      return this._draftConfig.entities.map((entry) => (
        isObject(entry) ? cloneDeep(entry) : { entity: entry }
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
      // Borrow draft objects for reads. _applyScopedMutation copies before editing.
      return isObject(entry) ? entry : entry === undefined ? undefined : { entity: entry };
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
    const nextEntries = mutator(rawEntries.map((entry) => cloneDeep(entry)));
    let nextConfig = setPathValue(this._draftConfig, ['entities'], nextEntries);
    if (!Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined) {
      nextConfig = deletePathValue(nextConfig, ['entity']);
      if (this._draftConfig.name !== undefined) {
        nextConfig = deletePathValue(nextConfig, ['name']);
      }
      if (this._draftConfig.icon !== undefined) {
        nextConfig = deletePathValue(nextConfig, ['icon']);
      }
      if (this._draftConfig.attribute !== undefined) {
        nextConfig = deletePathValue(nextConfig, ['attribute']);
      }
    }
    return nextConfig;
  }

  _structuralCandidate(entities, stacks) {
    let nextConfig = cloneDeep(this._draftConfig);
    const promotesEntity = !Array.isArray(this._draftConfig.entities) && this._draftConfig.entity !== undefined;
    if (promotesEntity) {
      nextConfig = deletePathValue(nextConfig, ['entity']);
      nextConfig = deletePathValue(nextConfig, ['name']);
      nextConfig = deletePathValue(nextConfig, ['icon']);
      nextConfig = deletePathValue(nextConfig, ['attribute']);
    }
    if (promotesEntity || Array.isArray(this._draftConfig.entities) || entities.length) {
      nextConfig = setPathValue(nextConfig, ['entities'], cloneDeep(entities));
    }
    if (Array.isArray(this._draftConfig.stacks) || (stacks ?? []).length) {
      nextConfig = setPathValue(nextConfig, ['stacks'], cloneDeep(stacks));
    }
    return nextConfig;
  }

  _validateBarPayload(candidate, expectedKeys, componentCheck = null, onFixedEntityConflict) {
    try {
      const normalized = normalizeCardConfig(candidate);
      const descriptors = buildBarDescriptors(normalized, candidate);
      const actual = descriptors.map(descriptor => descriptor.key);
      if (actual.length !== expectedKeys.length) return false;
      if (!actual.every((key, index) => key === expectedKeys[index])) {
        if (onFixedEntityConflict && !componentCheck && Array.isArray(candidate.entities)) {
          const fixedKeys = new Set(descriptors.filter(bar => bar.kind === 'entity'
            && !isWritableEntity(candidate.entities[bar.declarationIndex])).map(bar => bar.key));
          if (fixedKeys.size) {
            const positions = new Map(actual.map((key, index) => [key, index]));
            if (expectedKeys.every(key => positions.has(key)) && expectedKeys.some((key, index) => {
              const previous = expectedKeys[index - 1];
              return (fixedKeys.has(previous) || fixedKeys.has(key)) && positions.get(previous) > positions.get(key);
            })) onFixedEntityConflict();
          }
        }
        return false;
      }
      if (componentCheck) {
        const normalizedStack = normalized.stacks?.find(item => item.stack_index === componentCheck.stackIndex);
        if (!normalizedStack) return false;
        const actualIndices = (normalizedStack.components ?? []).map(item => item.index);
        if (actualIndices.length !== componentCheck.expectedIndices.length
          || !actualIndices.every((idx, pos) => idx === componentCheck.expectedIndices[pos])
          || (componentCheck.requiredIndex !== null && !actualIndices.includes(componentCheck.requiredIndex))) {
          return false;
        }
      }
      return normalized;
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
    const rangeKey = element?.closest?.('[data-range-key]')?.dataset?.rangeKey;
    if (rangeKey) {
      const bar = this._resolveOwnedBar(element);
      const owner = bar ? { type: bar.kind, index: bar.index, key: bar.key } : { type: 'card' };
      return { type: 'range', key: rangeKey, owner };
    }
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
    this._reorderController?.announce('');
    const written = writeBarOrder(this._rawStackList(), desired, { manual: options.manual });
    const candidate = this._structuralCandidate(written.entities, written.stacks);
    return this._commitConfigChange(candidate, {
      structural: {
        expectedKeys: written.keys,
        sessions: written.sessions,
        nextCounter: options.nextCounter,
        removedKeys: options.removedKeys,
        expandedBarKey: options.expandedBarKey,
        focus: options.focus,
        revealKey: options.revealKey ?? null,
        revealControl: options.revealControl ?? null,
      },
    });
  }

  _syncScopedSourceControls(context, scope, root = this.shadowRoot) {
    const options = { numericDrafts: this._numericDrafts };
    syncScaleControls(context, root, scope, options);
    syncFormattingControls(context, root, scope, options);
    if (scope.type === 'stack') {
      this._setElementChecked(`stack-${scope.key}-formatting-inherit`, !this._hasFormattingOverride(scope));
      this._setElementText(`stack-${scope.key}-group-formatting-summary`, this._getFormattingSummary(scope));
    }
    if (scope.type !== 'stack') this._baselineSection.syncSourceControls(root, scope, options);
    for (const key of ['peak', 'floor']) {
      this._extremaSection.syncControls(root, scope, key, this._numericDrafts);
      if (scope.type === 'stack' && root.querySelector?.(`#stack-${scope.key}-group-${key}-summary`)) {
        this._setElementText(`stack-${scope.key}-group-${key}-summary`, key === 'peak' ? this._getPeakSummary(scope) : this._getFloorSummary(scope));
      }
    }
  }

  _initializeMountedControls({ root = this.shadowRoot, numericFocus = null, paintScope = null, syncPaint = true } = {}) {
    if (!root) return;
    const context = this._createSectionContext();
    if (root === this.shadowRoot) this._syncScopedSourceControls(context, { type: 'card' }, root);
    const rows = root.matches?.('[data-item-key]') ? [root] : root.querySelectorAll('#bars-rows > [data-item-key]');
    for (const row of rows) {
      const scope = this._resolveControlScope(row);
      if (scope) this._syncScopedSourceControls(context, scope, row);
    }
    if (!root.matches?.('.stack-component-shell')) this._syncAutomaticCaptions();
    this._syncBarSourceControls(root);
    this._syncWindowHelperOptions();
    this._syncEntityIconPickers(root);
    this._syncActionSelectors(root);
    this._numericDrafts.apply(root, numericFocus);
    if (syncPaint) this._syncPaintEditors(paintScope ? { paintScope } : {});
  }

  _reindexEntityRow(row, oldIndex, nextIndex) {
    if (oldIndex === nextIndex) return;
    const replace = value => String(value).replace(new RegExp(`entity-${oldIndex}(?=\\b|$)`, 'g'), `entity-${nextIndex}`);
    for (const node of [row, ...row.querySelectorAll('*')]) {
      // Range IDs follow the session key. Their palette indices address stops or segments.
      if (node.closest?.('.range-panel')) continue;
      for (const attribute of ['id', 'for', 'list', 'name', 'aria-label']) {
        const value = node.getAttribute?.(attribute);
        if (value) node.setAttribute(attribute, replace(value));
      }
      if (node.dataset?.index !== undefined) node.dataset.index = String(nextIndex);
    }
  }

  _syncEntityHeading(row, index, entry = this._getEntityRawEntry(index)) {
    if (!row || !entry) return;
    const { title, reorder } = entityHeading(entry, index);
    const heading = row.querySelector('.entity-title');
    if (heading && heading.textContent !== title) heading.textContent = title;
    row.querySelector('[data-action="drag-bar"]')?.setAttribute('aria-label', reorder);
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
      if (kind === 'stack' && expanded) this._hydrateRepeatedPaintPalette({ type: 'stack', key });
      barBody.style.display = expanded ? 'grid' : 'none';
    }

    if (kind === 'entity') {
      const oldIndex = Number(row.dataset.entityShellIndex ?? index);
      this._reindexEntityRow(row, oldIndex, index);
      row.dataset.entityShellIndex = String(index);
      row.dataset.barKind = 'entity';
      const entry = this._getEntitiesValue()[index] ?? { entity: '' };
      this._syncEntityHeading(row, index, entry);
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
      if (handle) handle.dataset.barKey = key;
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
    this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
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
    for (const input of row.querySelectorAll('input[type="number"][id]')) {
      if (input.validity.badInput || input === this.shadowRoot.activeElement) this._numericDrafts.transfer(input, next);
    }
    row.replaceWith(next);
    this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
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

  _moveBarToIndex(key, targetIndex, offset = 0) {
    const entries = this._barEntries();
    const current = entries.findIndex(entry => entry.session?.key === key);
    if (current < 0) return false;
    const next = Math.max(0, Math.min(entries.length - 1, targetIndex ?? current + offset));
    if (current === next) return false;
    const [item] = entries.splice(current, 1);
    entries.splice(next, 0, item);
    return this._commitDesiredBars(entries, { manual: true });
  }

  _duplicateBarRow(kind, index) {
    const entries = this._barEntries();
    const source = entries.find(entry => entry.kind === kind && entry.index === Number(index));
    if (!source) return false;
    const sourceRow = cloneDeep(source.item);
    const copy = kind === 'entity' && typeof sourceRow === 'string'
      ? { entity: sourceRow }
      : cloneDeep(sourceRow);
    if (isObject(copy) && typeof copy.name === 'string' && copy.name.trim()) {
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
    for (const range of this._barSession.ranges.get(key) ?? []) this._pruneRangeState(range.key);
    this._barSession.ranges.delete(key);
    this._barSession.pruneStackComponents(key);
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
    this._expandedOverrideGroups.delete(`${stackKey}:actions-${componentKey}`);
    this._visitedComponentKeys.delete(compoundKey);
    this._stackComponentSourceModes.delete(compoundKey);
    clearPaintSectionState(this._paintSections.component, { type: 'component', key: stackKey, componentKey });
    const prefix = `stack-${stackKey}-comp-${componentKey}-`;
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
          this._hydrateRepeatedPaintPalette({ type: 'stack', key: row.dataset.itemKey });
          this._syncStackDiagnostics(row.dataset.itemKey, null, { rootOnly: true });
        }
        body.style.display = expanded ? 'grid' : 'none';
      }
    }
    this._syncSorting();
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
      revealKey: session.key,
      revealControl: '[data-kind="stack-name"]',
    });
  }

  _visibleStackComponentEntries(stackKey, stack) {
    const rawComponents = Array.isArray(stack?.components) ? stack.components : [];
    const sessions = this._barSession.components.get(stackKey) ?? [];
    const entries = [];
    rawComponents.forEach((item, rawIndex) => {
      if (!isObject(item)) return;
      entries.push({
        item: cloneDeep(item),
        session: sessions[rawIndex] ?? null,
      });
    });
    return entries;
  }

  _commitStackComponents(stackKey, desiredEntries, {
    nextCounter = null,
    expandComponentKey = null,
    removedComponentIndex = null,
    preserveRejectedSlots = false,
    revealComponentKey = null,
    revealControl = null,
    focus = undefined,
  } = {}) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    if (stackIndex < 0) return false;
    const stacks = cloneDeep(this._rawStackList());
    if (!isObject(stacks[stackIndex])) return false;
    const original = stacks[stackIndex].components;
    const removedComponentKey = removedComponentIndex === null
      ? null
      : this._barSession.componentKeyAt(stackKey, removedComponentIndex);
    if (removedComponentIndex !== null) original.splice(removedComponentIndex, 1);
    const sessions = this._barSession.components.get(stackKey) ?? [];
    const fixedSlots = new Map(preserveRejectedSlots
      ? normalizeStackComponentList(original).duplicateAvailable.map(({ index }) => [index, sessions[index]])
      : []);
    const written = writeComponentOrder(original, desiredEntries, fixedSlots);
    const planned = normalizeStackComponentList(written.components);
    if (preserveRejectedSlots && (planned.duplicateAvailable.length !== fixedSlots.size
      || planned.duplicateAvailable.some(({ index }) => !fixedSlots.has(index)))) return false;
    stacks[stackIndex] = { ...stacks[stackIndex], components: written.components };
    const nextConfig = setPathValue(this._draftConfig, ['stacks'], stacks);
    const expectedKeys = buildBarSequence(this._rawEntityList(), stacks)
      .map(entry => `${entry.kind}:${entry.index}`);
    return this._commitConfigChange(nextConfig, {
      structural: {
        kind: 'components',
        expectedKeys,
        componentCheck: {
          stackIndex,
          expectedIndices: planned.components.map(item => item.index),
          requiredIndex: expandComponentKey ? written.sessions.findIndex(entry => entry?.key === expandComponentKey) : null,
        },
        stackKey,
        sessions: written.sessions,
        nextCounter: nextCounter ?? this._barSession.next,
        expandComponentKey,
        removedComponentKey,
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
    const scope = { type: 'component', stackIndex, index: componentIndex, key: stackKey, componentKey };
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
      modeOverride: this._stackComponentSourceModes.get(compoundKey),
      hass: this._hass,
      issues: diagnostics.components.get(componentIndex) ?? [],
      paintMarkup: this._renderRepeatedPaintEditor(scope),
      actionsMarkup: this._renderActionsGroup(scope),
    });
  }

  _refreshStackComponentRow(row, { stack, stackKey, component, componentIndex, visibleIndex, totalComponents }) {
    const componentKey = row.dataset.componentKey;
    const expanded = this._expandedStackComponents.has(`${stackKey}:${componentKey}`);
    const isAvailable = component?.available === true;
    const side = component?.side === 'negative' ? 'negative' : 'positive';
    const title = getComponentSummary(component, componentIndex);
    const badge = getComponentBadge(component);
    row.dataset.componentIndex = String(componentIndex);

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
  }

  _reconcileStackComponentRows(stackKey, { focus = null, revealComponentKey = null, revealControl = null } = {}) {
    const stackRow = this._barRowByKey(stackKey);
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!stackRow || stackIndex < 0 || !isObject(stack)) {
      this._render();
      return;
    }
    const subtitle = stackRow.querySelector('.entity-subtitle');
    if (subtitle) subtitle.textContent = getStackSubtitle(stack);
    const list = stackRow.querySelector('.stack-component-list');
    if (!list?.insertBefore || !list?.children) {
      this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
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
      .filter(({ component }) => isObject(component));

    if (!validComponents.length) {
      for (const child of Array.from(list.children)) child.remove();
      const empty = this.ownerDocument.createElement('div');
      empty.className = 'section-note stack-component-empty';
      empty.textContent = 'No components yet. Add a component to populate this stack.';
      list.append(empty);
      this._syncStackDiagnostics(stackKey, diagnostics);
      this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
      this._restoreBarFocus(focus);
      return;
    }

    list.querySelector('.stack-component-empty')?.remove();
    const byKey = new Map(
      Array.from(list.children)
        .filter(child => child.matches?.('.stack-component-shell[data-component-key]'))
        .map(row => [row.dataset.componentKey, row]),
    );
    const normalizedStack = this._getEditorPaintConfig().normalized.stacks.find(item => item.stack_index === stackIndex);
    const admitted = new Set(normalizedStack?.components.map(item => item.index));
    const insertedRows = [];
    const insertedScopes = [];
    const rows = validComponents.map(({ component, componentIndex }, visibleIndex) => {
      const componentKey = this._barSession.componentKeyAt(stackKey, componentIndex);
      const paintScope = { type: 'component', stackIndex, index: componentIndex, key: stackKey, componentKey };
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
          insertedScopes.push(paintScope);
        }
      } else if (admitted.has(componentIndex)) {
        const paintSlot = row.querySelector('.stack-component-paint');
        if (paintSlot && !paintSlot.firstElementChild) {
          paintSlot.innerHTML = this._renderRepeatedPaintEditor(paintScope);
          insertedScopes.push(paintScope);
        }
      }
      if (row) {
        this._refreshStackComponentRow(row, {
          stack,
          stackKey,
          component,
          componentIndex,
          visibleIndex,
          totalComponents: validComponents.length,
        });
      }
      return row;
    }).filter(Boolean);

    placeKeyedRows(list, rows, { keyAttribute: 'componentKey' });
    this._syncActionSelectors(list);
    this._syncStackDiagnostics(stackKey, diagnostics);
    this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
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
    if (!isObject(stack)) return false;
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
    visible.push({ item, session });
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
    if (!isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const visibleIndex = visible.findIndex(entry => entry.session?.key === componentKey);
    if (visibleIndex < 0) return false;
    const copy = cloneDeep(visible[visibleIndex].item);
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
    visible.splice(visibleIndex + 1, 0, { item: copy, session });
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
    if (!isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const visibleIndex = visible.findIndex(entry => entry.session?.key === componentKey);
    if (visibleIndex < 0) return false;
    visible.splice(visibleIndex, 1);
    return this._commitStackComponents(stackKey, visible, {
      removedComponentIndex: this._barSession.componentIndexOf(stackKey, componentKey),
    });
  }

  _moveStackComponentStep(stackKey, componentKey, delta) {
    const stackIndex = this._barSession.indexOf('stack', stackKey);
    const stack = this._rawStackList()[stackIndex];
    if (!isObject(stack)) return false;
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
    if (!isObject(stack) || !Array.isArray(stack.components)) return false;
    const visible = this._visibleStackComponentEntries(stackKey, stack);
    const fromVisible = visible.findIndex(entry => entry.session?.key === componentKey);
    if (fromVisible < 0) return false;
    const toVisible = Math.max(0, Math.min(visible.length - 1, targetVisibleIndex));
    if (toVisible === fromVisible) return false;
    const [moved] = visible.splice(fromVisible, 1);
    visible.splice(toVisible, 0, moved);
    return this._commitStackComponents(stackKey, visible, { preserveRejectedSlots: true });
  }

  _toggleStackComponentExpanded(stackKey, componentKey) {
    const fullKey = `${stackKey}:${componentKey}`;
    const opening = !this._expandedStackComponents.has(fullKey);
    if (opening) this._expandedStackComponents.add(fullKey);
    else this._expandedStackComponents.delete(fullKey);
    const row = this._barRowByKey(stackKey)?.querySelector(`.stack-component-shell[data-component-key="${componentKey}"]`);
    if (!row) return;
    if (opening) this._hydrateRepeatedPaintPalette({ type: 'component', key: stackKey, componentKey });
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
    if (scope?.type === 'range') {
      return this._barSession.ranges.get(scope.owner.key ?? 'card')?.findIndex(entry => entry.key === scope.key) ?? -1;
    }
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
    if (scope?.type === 'range') return this._getScopedValue(scope.owner, ['ranges', index, ...normalizePath(keyPath)]);
    if (scope?.type === 'component') {
      const stackIndex = scope.key ? this._barSession.indexOf('stack', scope.key) : Number(scope.stackIndex);
      const comp = this._rawStackList()[stackIndex]?.components?.[index] ?? {};
      return getPathValue(comp, normalizePath(keyPath));
    }
    if (scope?.type === 'entity') {
      const entry = this._getEntityRawEntry(index);
      return getPathValue(entry, normalizePath(keyPath));
    }
    if (scope?.type === 'stack') {
      return getPathValue(this._rawStackList()[index] ?? {}, normalizePath(keyPath));
    }
    return getPathValue(this._draftConfig, getScopedPath({ ...scope, index }, keyPath));
  }

  _removeScopedValue(scope, keyPath, options = {}) {
    if (scope?.type === 'entity') {
      return this._applyScopedMutation(scope, target => deletePathValue(target, normalizePath(keyPath)), options);
    }
    return this._setValueAtPath(getScopedPath(scope, keyPath), undefined, options);
  }

  _applyScopedMutation(scope, mutator, options = {}) {
    const index = this._resolveScopeIndex(scope);
    if (scope?.type === 'range') {
      if (index < 0 || !isObject(this._getScopedValue(scope, []))) return false;
      return this._applyScopedMutation(scope.owner, target => {
        target.ranges[index] = mutator(target.ranges[index]);
        // Keep local edits in place when two names or sources trade values.
        this._barSession.updateRangeSnapshot(scope.owner.key ?? 'card', index, target.ranges[index]);
        return target;
      }, { ...options, paintScope: scope });
    }
    const scopeKey = scope?.type === 'entity'
      ? this._barSession.keyAt('entity', Number(scope.index))
      : scope?.type === 'stack' ? this._barSession.keyAt('stack', index) : null;
    const applyOptions = {
      ...(options.paletteEdit ? { ...options, paletteScope: scope } : options),
      ...(scopeKey && !options.paletteEdit ? { rerenderItemKey: scopeKey } : {}),
    };
    if (scope?.type === 'entity') {
      const rawEntries = this._draftConfig.entities;
      const hasEntityList = Array.isArray(rawEntries);
      const rawEntry = hasEntityList ? rawEntries[index] : this._getEntityRawEntry(index);
      const entry = isObject(rawEntry)
        ? rawEntry
        : { entity: typeof rawEntry === 'string' ? rawEntry : rawEntry?.entity ?? '' };
      const nextEntry = mutator(cloneDeep(entry));
      // Preparing a shorthand entry as an object does not itself edit YAML.
      if (serializeConfig(nextEntry) === serializeConfig(entry)) return false;

      if (hasEntityList) {
        // Retain every untouched raw collection slot.
        const entries = rawEntries.slice();
        entries[index] = nextEntry;
        const nextConfig = setPathValue(this._draftConfig, ['entities'], entries);
        return this._commitConfigChange(nextConfig, applyOptions);
      }
      const nextConfig = this._withEntityScopeConfig((entries) => {
        entries[index] = nextEntry;
        return entries;
      });
      return this._commitConfigChange(nextConfig, applyOptions);
    }
    if (scope?.type === 'component') {
      const stackIndex = scope.key ? this._barSession.indexOf('stack', scope.key) : Number(scope.stackIndex);
      const stackKey = scope.key ?? this._barSession.keyAt('stack', stackIndex);
      const compIndex = scope.componentKey ? this._barSession.componentIndexOf(stackKey, scope.componentKey) : Number(scope.index);
      const stacks = cloneDeep(this._rawStackList());
      if (!isObject(stacks[stackIndex]) || !Array.isArray(stacks[stackIndex].components) || !isObject(stacks[stackIndex].components[compIndex])) {
        return false;
      }
      stacks[stackIndex].components[compIndex] = mutator(cloneDeep(stacks[stackIndex].components[compIndex]));
      const nextConfig = setPathValue(this._draftConfig, ['stacks'], stacks);
      return this._commitConfigChange(nextConfig, {
        ...applyOptions,
        ...(options.paletteEdit ? { paletteScope: scope } : { rerenderItemKey: stackKey }),
        paintScope: { type: 'component', stackIndex, index: compIndex, key: stackKey, componentKey: scope.componentKey },
      });
    }
    if (scope?.type === 'stack') {
      const stacks = cloneDeep(this._rawStackList());
      if (!isObject(stacks[index])) return false;
      stacks[index] = mutator(cloneDeep(stacks[index]));
      const nextConfig = setPathValue(this._draftConfig, ['stacks'], stacks);
      return this._commitConfigChange(nextConfig, {
        ...applyOptions, paintScope: options.paintScope ?? { type: 'stack', index, key: scopeKey },
      });
    }
    const nextConfig = mutator(cloneDeep(this._draftConfig));
    return this._commitConfigChange(nextConfig, applyOptions);
  }

  _setScopedValue(scope, keyPath, value, options = {}) {
    return this._applyScopedMutation(scope, (target) => (
      setPathValue(target, normalizePath(keyPath), value)
    ), options);
  }

  _getResolvablePartsFromTarget(target, field, options = {}) {
    const canonicalBasePath = options.canonicalBasePath ?? ['scale', field];
    const legacyFixedPath = options.legacyFixedPath ?? [field];
    const legacyEntityPath = options.legacyEntityPath ?? [`${field}_entity`];
    const canonical = getPathValue(target, canonicalBasePath);
    const legacyFixedValue = getPathValue(target, legacyFixedPath);
    const legacyEntityValue = getPathValue(target, legacyEntityPath);
    const scalarBaseline = canonicalBasePath[0] === 'baseline' && !isObject(legacyFixedValue);
    const structuredValue = canonical === undefined && scalarBaseline ? legacyFixedValue : canonical;
    if (structuredValue !== undefined) {
      // Scale keeps its established resolver display rules. Direct Value with
      // percentage fallbacks is shared by Target and Baseline only.
      if (canonicalBasePath[0] === 'scale') {
        const source = normalizeStructuredResolvableValue(structuredValue, null, null, { allowPercent: false });
        return {
          fixed: source.fixed ?? '', entity: source.entity ?? '',
          ...(source.attribute ? { attribute: source.attribute } : {}),
        };
      }
      const source = readResolvableSourceParts(structuredValue);
      return {
        fixed: source.fixed ?? '', entity: source.entity ?? '',
        ...(source.attribute ? { attribute: source.attribute } : {}),
        ...(Number.isFinite(source.percent) ? { percent: source.percent } : {}),
      };
    }
    return {
      fixed: (!isObject(legacyFixedValue) && legacyFixedValue !== undefined) ? legacyFixedValue : '',
      entity: legacyEntityValue ?? '',
    };
  }

  _getResolvableScopedValue(scope, field, options = {}) {
    const target = this._getScopedValue(scope, []);
    return this._getResolvablePartsFromTarget(target ?? {}, field, options);
  }

  _getEffectiveResolvableScopedValue(scope, field) {
    const row = this._getNormalizedScope(scope);
    const source = field === 'baseline' ? row?.baseline?.at
      : field === 'target' ? row?.target_marker?.source : row?.scale?.[field];
    return { fixed: source?.fixed ?? '', entity: source?.entity ?? '',
      ...(source?.attribute ? { attribute: source.attribute } : {}),
      ...(Number.isFinite(source?.percent) ? { percent: source.percent } : {}) };
  }

  _persistResolvableSourcePart(scope, field, part, rawValue, options = {}) {
    const canonicalBasePath = options.canonicalBasePath ?? ['scale', field];
    const legacyFixedPath = options.legacyFixedPath ?? [field];
    const legacyEntityPath = options.legacyEntityPath ?? [`${field}_entity`];
    const prunePaths = options.prunePaths ?? [canonicalBasePath, canonicalBasePath.slice(0, -1)];
    return this._applyScopedMutation(scope, (target) => {
      const localFixed = getPathValue(target, legacyFixedPath);
      const hasLocalSource = getPathValue(target, canonicalBasePath) !== undefined
        || getPathValue(target, legacyEntityPath) !== undefined
        || (localFixed !== undefined && localFixed !== null && !isObject(localFixed));
      const currentParts = canonicalBasePath[0] !== 'scale' && scope?.type === 'entity' && !hasLocalSource
        ? this._getResolvableScopedValue({ type: 'card' }, field, { canonicalBasePath, legacyFixedPath, legacyEntityPath })
        : this._getResolvablePartsFromTarget(target ?? {}, field, {
        canonicalBasePath,
        legacyFixedPath,
        legacyEntityPath,
        });
      const existingSource = getPathValue(target, canonicalBasePath);
      const nextParts = { ...currentParts,
        unknown: readResolvableSourceParts(existingSource).unknown,
      };
      const fixedDraft = part === 'fixed' && normalizeNumberValue(rawValue) === null && rawValue !== '' && rawValue !== null && rawValue !== undefined
        ? '' : rawValue;
      if (part === 'attribute' && rawValue && !nextParts.entity && (scope.type === 'entity' || scope.type === 'stack')) {
        nextParts.entity = this._getResolvableScopedValue({ type: 'card' }, field, options).entity;
      }
      const update = updateResolvableSourceParts(nextParts, part, fixedDraft);
      if (!update.valid) return target;

      let nextTarget = cloneDeep(target);
      nextTarget = deletePathValue(nextTarget, legacyEntityPath);
      const legacyFixedValue = getPathValue(nextTarget, legacyFixedPath);
      if (!isObject(legacyFixedValue)) {
        nextTarget = deletePathValue(nextTarget, legacyFixedPath);
      }
      nextTarget = deletePathValue(nextTarget, canonicalBasePath);

      const nextValue = writeResolvableSourceParts(update.parts);
      if (Object.keys(nextValue).length) {
        nextTarget = setPathValue(nextTarget, canonicalBasePath, nextValue);
      }

      prunePaths.forEach((path) => {
        if (path.length) {
          nextTarget = pruneEmptyObjectsInTarget(nextTarget, path);
        }
      });
      return nextTarget;
    }, options);
  }

  _setCanonicalResolvablePart(scope, field, part, rawValue, options = {}) {
    return this._persistResolvableSourcePart(scope, field, part, rawValue, options);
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
      const baselineEnabled = getPathValue(nextTarget, ['baseline', 'enabled']);
      const baselineParts = this._getResolvablePartsFromTarget(nextTarget ?? {}, 'baseline', {
        canonicalBasePath: ['baseline', 'at'],
        legacyFixedPath: ['baseline'],
        legacyEntityPath: ['baseline', 'at', 'entity'],
      });
      const baselineActive = baselineEnabled === true || (baselineEnabled !== false && hasResolvableOverride(baselineParts));
      if (baselineActive) {
        nextTarget = deletePathValue(nextTarget, ['baseline']);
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
        if (scope?.type === 'range') return scope.key;
        if (scope?.type === 'entity') {
          const key = scope.key ?? this._barSession.keyAt('entity', Number(scope.index));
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
        if (effective) return this._getEffectiveResolvableScopedValue(scope, key);
        const options = ['baseline', 'target'].includes(key) ? { canonicalBasePath: [key, 'at'], legacyFixedPath: [key], legacyEntityPath: key === 'target' ? ['target_entity'] : ['baseline', 'at', 'entity'] } : {};
        return this._getResolvableScopedValue(scope, key, options);
      },
      setSource: (scope, key, part, value) => key === 'baseline'
        ? this._persistBaselineSourcePart(scope, part, value)
        : this._setCanonicalResolvablePart(scope, key, part, value, key === 'target' ? { canonicalBasePath: ['target', 'at'], legacyFixedPath: ['target'], legacyEntityPath: ['target_entity'], prunePaths: [['target', 'at'], ['target']] } : {}),
      destinationState: (scope, destination) => destination.repeated
        ? editor._getRepeatedPaintEditorState(scope)
        : getDestinationEditorState(context, scope, destination),
      repeatedPaint: scope => editor._getRepeatedPaintRecord(scope).record?.paint,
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

  _hasFormattingOverride(scope) {
    return hasFormattingOverride(this._createSectionContext(), scope);
  }

  _getNormalizedScope(scope) {
    const { normalized } = this._getEditorPaintConfig();
    const index = this._resolveScopeIndex(scope);
    return scope.type === 'stack' ? normalized.stacks.find(stack => stack.stack_index === index)
      : scope.type === 'entity' ? normalized.entities[index] : normalized;
  }

  _getLayoutControlState(scope) {
    const card = scope.type === 'card';
    const prefix = card ? 'layout' : scope.type === 'stack' ? `stack-${scope.key}` : `entity-${scope.index}`;
    const raw = this._getScopedValue(scope, []) ?? {};
    const layout = isObject(raw.layout) ? raw.layout : {};
    const label = isObject(layout.label) ? layout.label : {};
    const parent = card ? null : this._getEditorPaintConfig().normalized.layout;
    const row = this._getNormalizedScope(scope);
    const effectivePosition = row?.layout.label.position ?? '';
    const canonical = label.position;
    const legacy = raw.label_position;
    const authored = canonical !== undefined || legacy !== undefined;
    const labelPosition = authored ? normalizeLabelPosition(canonical ?? legacy, 'configured')
      : scope.type === 'card' ? effectivePosition : '';
    // Stack sizing is editable only when the Stack itself selects Hero.
    const hero = effectivePosition === 'hero' && (scope.type !== 'stack' || labelPosition === 'hero')
      ? row.layout.hero : null;
    const height = layout.height ?? raw.height ?? '';
    const width = label.width ?? raw.label_width ?? '';
    const inherited = !Object.hasOwn(layout, 'height') && !Object.hasOwn(label, 'position')
      && !Object.hasOwn(label, 'hero_size') && !Object.hasOwn(label, 'width')
      && !(isObject(layout.hero) && Object.keys(layout.hero).length)
      && raw.height === undefined && legacy === undefined && raw.label_width === undefined;
    const parts = [];
    if (height !== '') parts.push(`Height ${height}`);
    if (labelPosition) parts.push(labelPosition === 'configured' ? `Configured (${effectivePosition})` : labelPosition);
    if (width !== '') parts.push(`Width ${width}`);
    return {
      prefix, parent, labelPosition, effectivePosition, hero, inherited,
      legend: legendControlValue(card ? raw.legend?.mode : raw.legend, !card),
      summary: parts.join(' • ') || 'Inherited',
      height, heightHint: String(parent?.height ?? 38),
      width, widthHint: String(parent?.label.width ?? 100),
      rawPreset: layout.hero?.size ?? label.hero_size ?? label.heroSize ?? raw.hero_size ?? raw.heroSize,
      maximum: layout.hero?.value_size,
    };
  }

  _syncLayoutControls(scope) {
    const { prefix, height, heightHint, width, widthHint, inherited, summary, hero, maximum, parent, legend } = this._getLayoutControlState(scope);
    this._setElementValue(scope.type === 'card' ? 'stack-legend-mode' : `${prefix}-legend`, legend);
    this._numericDrafts.sync(this._getShadowElementById(`${prefix}-height`), height, heightHint);
    this._numericDrafts.sync(this._getShadowElementById(`${prefix}-label-width`), width, widthHint);
    if (hero) {
      this._numericDrafts.sync(this._getShadowElementById(`${prefix}-hero-value-size`), maximum, heroMaximumHint(parent?.hero));
      const option = parent && this._getShadowElementById(`${prefix}-label-hero-size`)?.options?.[0];
      if (option && option.textContent !== `inherit (${parent.hero.size})`) option.textContent = `inherit (${parent.hero.size})`;
    }
    if (scope.type === 'card') return;
    this._setElementChecked(`${prefix}-layout-inherit`, inherited);
    this._setElementText(`${prefix}-group-layout-summary`, summary);
  }

  _renderLayoutFields(scope) {
    const { prefix, height, heightHint, width, widthHint, inherited, summary, hero, maximum, parent,
      labelPosition, effectivePosition, rawPreset } = this._getLayoutControlState(scope);
    const card = scope.type === 'card';
    const route = name => card ? `data-field="layout-${name}"`
      : `data-kind="entity-${name === 'height' ? 'override-height' : 'layout-' + name}" data-index="${scope.index}"`;
    const preset = rawPreset == null ? '' : normalizeHeroSize(rawPreset, 'configured');
    const positions = scope.type === 'stack' ? ['above', 'left', 'inside', 'hero', 'off'] : ['left', 'above', 'inside', 'hero', 'off'];
    const fields = `
      <div class="field-row"><label for="${prefix}-height">Row height</label>
        <input id="${prefix}-height" type="number" min="24" step="any" ${route('height')} ${authoredInput(height, heightHint)}></div>
      <div class="field-row">
        <label for="${prefix}-label-position">Label position</label>
        <select id="${prefix}-label-position" ${route('label-position')} value="${labelPosition}">
          ${card ? '' : `<option value=""${labelPosition === '' ? ' selected' : ''}>inherit (${labelPosition === '' ? effectivePosition : parent.label.position})</option>`}
          ${labelPosition === 'configured' ? `<option value="configured" disabled selected>configured (${effectivePosition})</option>` : ''}
          ${positions.map(value => `<option value="${value}"${labelPosition === value ? ' selected' : ''}>${value}</option>`).join('')}
        </select>
      </div>
      ${hero ? `
      <div class="field-row">
        <label for="${prefix}-label-hero-size">Hero size</label>
        <select id="${prefix}-label-hero-size" ${route('label-hero-size')} value="${preset}">
          <option value=""${preset === '' ? ' selected' : ''}>${card ? 'default' : 'inherit'} (${parent?.hero.size ?? 'medium'})</option>
          ${preset === 'configured' ? `<option value="configured" disabled selected>configured (${hero.size})</option>` : ''}
          ${['small', 'medium', 'large'].map(size => `<option value="${size}"${preset === size ? ' selected' : ''}>${size}</option>`).join('')}
        </select>
      </div>
      <div class="field-row">
        <label for="${prefix}-hero-value-size">Maximum font size</label>
        <input id="${prefix}-hero-value-size" type="number" min="12" max="112" step="1" data-clamp="true" ${route('hero-value-size')} ${authoredInput(maximum, heroMaximumHint(parent?.hero))}>
        <div class="section-note">The hero value may render smaller when needed to fit. A custom value overrides the Hero size preset.</div>
      </div>` : ''}
      <div class="field-row"><label for="${prefix}-label-width">Label width</label>
        <input id="${prefix}-label-width" type="number" step="any" ${route('label-width')} ${authoredInput(width, widthHint)}></div>`;
    if (card) return fields;
    return this._renderOverrideGroup({
      index: scope.index, scopeKey: scope.type === 'stack' ? scope.key : null,
      group: 'layout', title: 'Layout', summary,
      content: `<div class="field-row"><div class="toggle">
        <input id="${prefix}-layout-inherit" type="checkbox" ${route('inherit')}${inherited ? ' checked' : ''}>
        <label for="${prefix}-layout-inherit">Inherit card settings</label>
      </div></div>${fields}`,
    });
  }

  _writeLayoutValue(scope, path, value, aliases, rerender = false) {
    return this._applyScopedMutation(scope, target => {
      const next = value === undefined ? deletePathValue(target, path) : setPathValue(target, path, value);
      const edited = pruneEmptyObjectsInTarget(removePathsFromTarget(next, aliases), path.slice(0, -1));
      return pruneEmptyObjectsInTarget(edited, ['layout']);
    }, { rerender });
  }

  _setLayoutLabelPosition(scope, value) {
    if (value === 'configured' || value === this._getLayoutControlState(scope).labelPosition) return;
    const preserveFocus = scope.type === 'card' && this.shadowRoot?.activeElement?.id === 'layout-label-position';
    const changed = this._writeLayoutValue(scope, ['layout', 'label', 'position'], value || undefined, [['label_position']], true);
    if (changed && preserveFocus) this._queuePostRenderFocus('#layout-label-position');
  }

  _editHeroSizing(input, scope, key) {
    if (this._isRendering || input.isConnected === false || input.checkVisibility?.() === false
      || !this._getLayoutControlState(scope).hero || input.value === 'configured') return;
    const aliases = key !== 'size' ? [] : input.value === '' ? HERO_PRESET_ALIASES : [HERO_PRESET_ALIASES[0]];
    const value = key === 'size' ? input.value : normalizeHeroFontSize(normalizeNumberValue(input.value));
    if (input.value !== '' && value === null) return;
    this._writeLayoutValue(scope, ['layout', 'hero', key], input.value === '' ? undefined : value, aliases);
  }

  _setLayoutDimension(scope, key, value) {
    const height = key === 'height';
    const clear = value === '' || value == null;
    const number = clear ? undefined : normalizeNumberValue(value);
    if (!clear && (number === null || height && number < 24)) return;
    const path = height ? ['layout', 'height'] : ['layout', 'label', 'width'];
    this._writeLayoutValue(scope, path, number, [[height ? 'height' : 'label_width']]);
  }

  _clearLayoutOverride(scope) {
    return this._applyScopedMutation(scope, target => {
      const cleared = removePathsFromTarget(target, [
        ['layout', 'height'], ['layout', 'label', 'position'], ['layout', 'label', 'hero_size'],
        ['layout', 'label', 'width'], ['layout', 'hero'], ['height'], ['label_position'], ['label_width'],
      ]);
      return pruneEmptyObjectsInTarget(pruneEmptyObjectsInTarget(cleared, ['layout', 'label']), ['layout']);
    }, { rerender: true });
  }

  _setScopedGradientStops(scope, stops, options = {}) {
    const sanitizedStops = this._gradientStopsSection._sanitizeGradientStopsForEmit(stops);
    const session = this._gradientStopsSection._sessionFor(scope);
    const previousUiRowsJson = serializeConfig(session.uiRows ?? []);
    session.clearAllDrafts();
    session.uiRows = cloneDeep(options.sort === false ? stops : sanitizedStops);
    const applied = createDestinationBindings(this._createSectionContext(), scope).set('gradient_stops', sanitizedStops, options);
    if (applied === false && options?.rerender && serializeConfig(sanitizedStops) !== previousUiRowsJson) {
      this._render();
    }
    return applied;
  }

  _setScopedSegments(scope, segments, options = {}) {
    const nextSegments = options?.sort === false ? cloneDeep(segments) : this._segmentsSection._sortSegmentsForEditor(segments);
    this._segmentsSection._sessionFor(scope).uiRows = nextSegments;
    return createDestinationBindings(this._createSectionContext(), scope).set('segments', nextSegments, options);
  }

  _getPeakSummary(...args) {
    return this._extremaSection._getPeakSummary(...args);
  }

  _getEffectiveMarkerExtras(...args) {
    return this._extremaSection._getEffectiveMarkerExtras(...args);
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



  _setBuiltinMarkerLabelField(...args) {
    return setBuiltinMarkerLabelField(this._createSectionContext(), ...args);
  }


  _hasEntityBarAppearanceOverride(scope) {
    return hasBarAppearanceOverride(this._createSectionContext(), scope);
  }


  _hasNeedleOverride(...args) {
    return this._needleSection._hasNeedleOverride(...args);
  }


  _getEffectiveMarkerDirection(...args) {
    return getEffectiveMarkerDirection(this._createSectionContext(), ...args);
  }

  _setMarkerDirection(...args) {
    return setMarkerDirection(this._createSectionContext(), ...args);
  }

  _hasTargetOverride(...args) {
    return this._targetSection._hasTargetOverride(...args);
  }

  _getBaselineResolvableValue(...args) {
    return this._baselineSection._getBaselineResolvableValue(...args);
  }


  _persistBaselineSourcePart(scope, part, rawValue) {
    return this._persistResolvableSourcePart(scope, 'baseline', part, rawValue, {
      canonicalBasePath: ['baseline', 'at'],
      legacyFixedPath: ['baseline'],
      legacyEntityPath: ['baseline', 'at', 'entity'],
      prunePaths: [['baseline', 'at'], ['baseline']],
    });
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
      if (group && (entityKeys.has(itemKey) || this._barSession.indexOf('stack', itemKey) >= 0)) nextGroups.add(key);
    });
    this._expandedOverrideGroups = nextGroups;
  }

  _isCardGroupExpanded(group) {
    return this._expandedCardGroups.has(group);
  }

  _toggleCardGroupExpanded(group) {
    const opening = !this._expandedCardGroups.has(group);
    setDisclosureExpanded(this.shadowRoot, this._expandedCardGroups, group, opening);
    if (opening && group.startsWith('range-')) {
      const scope = this._resolveControlScope(this._getShadowElementById(`card-group-${group}`));
      if (scope?.type === 'range') this._hydrateRepeatedPaintPalette(scope);
    }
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

  _getScaleOverrideSummary(scope) {
    return getScaleOverrideSummary(this._createSectionContext(), scope);
  }

  _getCardBaselineSummary(...args) {
    return this._baselineSection._getCardBaselineSummary(...args);
  }

  _getBarAppearanceSummary(scope) {
    return getBarAppearanceSummary(this._createSectionContext(), scope);
  }

  _hasSegmentsOverride(...args) {
    return this._segmentsSection._hasSegmentsOverride(...args);
  }

  _getSegmentsSummary(...args) {
    return this._segmentsSection._getSegmentsSummary(...args);
  }

  _getGradientStopsSummary(...args) {
    return this._gradientStopsSection._getGradientStopsSummary(...args);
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
          >${escapeAttribute(summary)}</span>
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
      .filter(({ component }) => isObject(component));

    const componentsMarkup = validComponents.map(({ component, componentIndex }, visibleIndex) => (
      this._renderStackComponentRowMarkup(
        stack, index, key, component, componentIndex, visibleIndex, validComponents.length, diagnostics,
      )
    )).join('');

    const layoutGroup = this._renderLayoutFields(scope);
    const segmentLabelsGroup = this._renderOverrideGroup({
      index, scopeKey: key, group: 'segment-labels', title: 'In-segment labels',
      content: renderSegmentLabelFields(stack?.segment_labels, this._draftConfig.segment_labels ?? {}, `stack-${key}-segment`),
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
    const targetGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'target',
      title: 'Target',
      summary: this._targetSection._getTargetOverrideSummary(scope),
      content: this._targetSection.render(scope, { ...this._targetRenderOptions(scope), includePaint: false }),
    });
    const extremaGroups = stack.mode === 'actual' ? ['peak', 'floor'].map(group => this._renderOverrideGroup({
      index, scopeKey: key, group, title: group === 'peak' ? 'Peak' : 'Floor',
      summary: group === 'peak' ? this._getPeakSummary(scope) : this._getFloorSummary(scope),
      content: this._extremaSection.render(scope, group),
    })).join('') : '';
    const markersGroup = this._renderOverrideGroup({
      index,
      scopeKey: key,
      group: 'markers',
      title: 'Reference markers',
      summary: this._referenceMarkersSection._getGenericMarkersSummary(scope),
      content: this._referenceMarkersSection.render(scope),
    });
    const actionsGroup = this._renderActionsGroup(scope);

    const actualOnly = proportional ? ' hidden inert' : '';
    return renderStackBody({
      stack,
      stackIndex: index,
      stackKey: key,
      hass: this._hass,
      diagnostics,
      inapplicableNotes,
      iconMode,
      capacityModes: {
        positive: this._stackCapacitySourceModes.get(`${key}:positive`),
        negative: this._stackCapacitySourceModes.get(`${key}:negative`),
      },
      componentsMarkup,
      canAddAvailable,
      stackPaintMarkup: this._renderRepeatedPaintEditor(scope),
      overrideGroupsMarkup: `${layoutGroup}${segmentLabelsGroup}${scaleGroup}${formattingGroup}
        <div class="stack-actual-only" data-stack-inapplicable${actualOnly}>${proportional ? '' : this._renderRangeGroup(scope)}${targetGroup}${extremaGroups}${markersGroup}</div>${actionsGroup}`,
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
                <div class="entity-title" data-bar-label>${escapeAttribute(name)}</div>
                <div class="entity-subtitle">${escapeAttribute(subtitle)}</div>
              </div>
            </button>
            <div class="entity-actions">
              <button type="button" class="drag-handle" data-action="drag-bar" data-bar-key="${key}" aria-label="Reorder ${escapeAttribute(name)}" title="Drag to reorder">⋮⋮</button>
              <button type="button" data-action="move-bar-up" data-bar-key="${key}"${barPosition === 0 ? ' disabled' : ''} aria-label="Move ${escapeAttribute(name)} up">↑</button>
              <button type="button" data-action="move-bar-down" data-bar-key="${key}"${barPosition === totalBars - 1 ? ' disabled' : ''} aria-label="Move ${escapeAttribute(name)} down">↓</button>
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
    const { title, reorder } = entityHeading(entry, index);
    return `
	                  <div class="bar-shell entity-shell" data-item-key="${key}" data-bar-kind="entity" data-entity-shell-index="${index}" data-expanded="${expanded ? 'true' : 'false'}">
	                    <div class="entity-main">
	                      <div class="entity-header">
	                        <button type="button" class="bar-disclosure-btn" data-action="toggle-bar" data-bar-key="${key}" aria-expanded="${expanded ? 'true' : 'false'}">
	                          <span class="bar-disclosure-chevron" aria-hidden="true">${expanded ? '▾' : '▸'}</span>
	                          <span class="bar-kind-badge is-entity">Entity</span>
	                          <div class="entity-header-main">
	                            <div class="entity-title" data-bar-label>${escapeAttribute(title)}</div>
	                            <div class="entity-subtitle">${escapeAttribute(entry.entity || 'Configure entity')}</div>
	                          </div>
	                        </button>
	                        <div class="entity-actions">
	                          <button type="button" class="drag-handle" data-action="drag-bar" data-bar-key="${key}" aria-label="${escapeAttribute(reorder)}" title="Drag to reorder">⋮⋮</button>
	                          <button type="button" data-action="move-entity-up" data-index="${index}"${barPosition === 0 ? ' disabled' : ''} aria-label="Move entity ${index + 1} up">↑</button>
	                          <button type="button" data-action="move-entity-down" data-index="${index}"${barPosition === totalBars - 1 ? ' disabled' : ''} aria-label="Move entity ${index + 1} down">↓</button>
	                          <button type="button" data-action="duplicate-entity" data-index="${index}">Duplicate</button>
	                          <button type="button" data-action="remove-entity" data-index="${index}"${totalBars <= 1 ? ' disabled' : ''} aria-label="Remove" title="Remove">🗑</button>
	                        </div>
	                      </div>
	                    </div>
	                    <div class="bar-body" style="display:${expanded ? 'grid' : 'none'};">
	                      <div class="entity-fields">
	                        ${renderEntitySourceInput('entity-input', index, entry.entity)}
	                        <input type="text" data-kind="entity-name" data-index="${index}" value="${escapeAttribute(entry.name ?? '')}" placeholder="Entity name">
                        <div class="field-row">
                          <label>Attribute</label>
                          ${renderEntityAttributeInput('entity-attribute', index, entry.attribute, entry.entity, this._hass)}
                        </div>
                        ${renderLegendMode(entry.legend, `entity-${index}`)}
                        ${renderPosition(this._getEntityRawEntry(index)?.position, `entity-${index}`, 'Entity')}
                        ${(() => {
                          const iconMode = this._getEntityIconMode(entry, index);
                          const iconPicker = customElements.get?.('ha-icon-picker')
                            ? `<ha-icon-picker data-kind="entity-icon-picker" data-index="${index}" data-entity="${escapeAttribute(entry.entity)}" label="Select an icon" placeholder="Search icons"${iconMode !== 'custom' ? ' disabled' : ''}></ha-icon-picker>`
                            : `<input type="text" data-kind="entity-icon-value" data-index="${index}" value="${escapeAttribute(typeof entry.icon === 'string' ? entry.icon : '')}" placeholder="Select an icon"${iconMode !== 'custom' ? ' disabled' : ''} autocapitalize="none" autocomplete="off" autocorrect="off" spellcheck="false">`;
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
	                        const peakInherited = !this._extremaSection._hasPeakOverride(scope);
                        const floorInherited = !this._extremaSection._hasExtremumOverride(scope, 'floor');
	                        const scaleGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'scale',
	                          title: 'Scale',
	                          summary: this._getScaleOverrideSummary(scope),
	                          content: this._renderScaleSection(scope),
	                        });
	                        const layoutGroup = this._renderLayoutFields(scope);
	                        const needleGroup = this._renderOverrideGroup({
	                          index,
	                          group: 'needle',
	                          title: 'Needle',
	                          summary: this._needleSection._getNeedleSummary(scope),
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
	                          summary: this._referenceMarkersSection._getGenericMarkersSummary(scope),
	                          content: this._referenceMarkersSection.render(scope),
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
	                          summary: this._baselineSection._getBaselineOverrideSummary(scope),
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
	                          summary: this._targetSection._getTargetOverrideSummary(scope),
	                          content: this._targetSection.render(scope, this._targetRenderOptions(scope)),
	                        });
                        const actionsGroup = this._renderActionsGroup(scope);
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
                          ${this._renderRangeGroup(scope)}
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
    const active = this.shadowRoot.activeElement;
    this._isRendering = true;
    try {
      const entities = this._getEntitiesValue();
      this._syncBarSession();
      this._syncExpandedEntityOverrides();

      const html = `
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
              <input id="title" type="text" data-field="title" value="${escapeAttribute(this._draftConfig.title ?? '')}" placeholder="No title">
            </div>
	          </div>
	        </div>

	        <div class="section">
	          <div class="section-head">
	            <h3>Bars</h3>
	            <div class="section-note">Add and arrange Entity and Stacked bars. Bar overrides replace card defaults only for that bar.</div>
	          </div>
	          <div id="bar-reorder-status" class="bar-reorder-status" role="status" aria-live="polite" aria-atomic="true"></div>
	          <div class="field-grid">
              <div id="bars-list" class="list">
                <div id="bars-rows" class="bar-row-list">
	                  ${this._renderBarRows()}
                </div>
                <div class="add-bar-actions">
                  <button type="button" data-action="add-entity">+ Add entity bar</button>
                  <button type="button" data-action="add-stack">+ Add stacked bar</button>
                </div>
              </div>
          </div>
	        </div>


        ${renderCardSorting(this._draftConfig.sort)}

        <div class="section">
          <div class="section-head"><h3>Layout</h3></div>
          <div class="inline-row editor-grid">
            ${this._renderLayoutFields({ type: 'card' })}
            ${renderLegendMode(this._draftConfig.legend?.mode)}
          </div>
          <fieldset class="stack-presentation-fields">
            <legend>Stack presentation</legend>
            <div class="inline-row editor-grid">
              ${renderSegmentLabelFields(this._draftConfig.segment_labels, null, 'card-segment')}
            </div>
          </fieldset>
        </div>
${this._renderScaleSection({ type: 'card' })}

${renderBarAppearanceSection(this._createSectionContext(), { type: 'card' }, () => `${this._baselineSection.render({ type: 'card' }, options => this._renderCardGroup(options), { root: this.shadowRoot,
  registry: this._paintPresetRegistry, paletteValues: (paintScope, direction) => this._baselinePaintPaletteValues(paintScope, direction),
  paintChildren: directionalPaintChildren(this._paintSections, 'baseline', opts => this._renderCardGroup(opts)) })}${this._renderCardGroup({ group: 'needle', title: 'Needle', summary: this._needleSection._getNeedleSummary({ type: 'card' }), content: this._needleSection.render({ type: 'card' }) })}`, { heading: 'Bar', root: this.shadowRoot, animation: true, paintPresetRegistry: this._paintPresetRegistry, paletteValues: this._paintPaletteValues({ type: 'card' }), paintChildren: () => renderPaintPalette(this._paintSections.bar, { type: 'card' }, opts => this._renderCardGroup(opts)) })}

<div class="section">${this._renderRangeGroup({ type: 'card' })}</div>

${renderMarkersSection({
  renderGroup: options => this._renderCardGroup(options),
  target: { summary: this._getCardTargetMarkerSummary(), content: this._targetSection.render({ type: 'card' }, this._targetRenderOptions({ type: 'card' })) },
  peak: { summary: this._getMarkerResetSummary('peak'), content: this._extremaSection.render({ type: 'card' }, 'peak') },
  floor: { summary: this._getMarkerResetSummary('floor'), content: this._extremaSection.render({ type: 'card' }, 'floor') },
  references: { summary: this._referenceMarkersSection._getGenericMarkersSummary({ type: 'card' }), content: this._referenceMarkersSection.render({ type: 'card' }) },
})}

${this._renderFormattingSection({ type: 'card' })}

        <div class="section">
          <div class="section-head">
            <h3>Actions</h3>
            <div class="section-note">Set the default actions for Entities, Stacks and Components.</div>
          </div>
          <div class="field-grid">
            ${this._renderActionSelectors()}
          </div>
        </div>
      </div>
    `;

      if (this._mountedDraftConfig && numericFocus && active?.type === 'number') {
        const template = this.ownerDocument.createElement('template');
        template.innerHTML = html;
        this._numericDrafts.transfer(active, template.content);
        this.shadowRoot.replaceChildren(template.content);
      } else this.shadowRoot.innerHTML = html;
      this._syncPresetMasterControls();
      this._bindShadowListeners();
      this._initializeMountedControls({ root: this.shadowRoot, numericFocus, syncPaint: true });
      this._syncDecorativeEffectsContext(true);
      this._lastRenderedConfigJson = serializeConfig(this._draftConfig);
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
    return isObject(library) ? library : {};
  }

  _getPaintPresetEntries() {
    const presets = this._getPaintPresetLibrary().paint;
    return isObject(presets) ? Object.entries(presets) : [];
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
      const paint = isObject(rawPaint) ? rawPaint : {};
      const normalized = resolvePaintEditorPaint(normalizeBarConfig({ bar: { paint } }, null, { isCardScope: true }).paint);
      return `<button type="button" class="paint-preset-choice${name === selectedName ? ' is-selected' : ''}"
        data-action="select-paint-preset" data-preset-name="${escapeAttribute(name)}" role="option" aria-selected="${name === selectedName}">
        ${renderPaintSwatch('paint-preset-swatch', normalized, scale)}
        <span class="paint-preset-choice-copy"><span class="paint-preset-choice-name">${escapeAttribute(name)}</span>
          <span class="paint-preset-choice-description">${escapeAttribute(describePaint(normalized))}</span></span>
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
      paintEditor = `<div class="paint-preset-editor-heading">Editing <strong>${escapeAttribute(selectedName)}</strong></div>${renderPaintEditor({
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
      <div class="paint-preset-library-message" role="status" aria-live="polite"${this._paintPresetLibraryMessage ? '' : ' hidden'}>${escapeAttribute(this._paintPresetLibraryMessage)}</div>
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
    const readConfig = () => ({ bar: { paint: cloneDeep(
      editor._getPaintPresetEntries().find(([name]) => name === editor._getSelectedPaintPresetName())?.[1] ?? {},
    ) } });
    return {
      read: (_scope, path = []) => getPathValue(readConfig(), path),
      mutate: (_scope, mutation, options = {}) => {
        const selectedName = editor._getSelectedPaintPresetName();
        if (selectedName === null) return false;
        const nextVirtual = mutation(readConfig());
        const definition = getPathValue(nextVirtual, ['bar', 'paint']) ?? {};
        const library = cloneDeep(editor._getPaintPresetLibrary());
        library.paint = { ...(isObject(library.paint) ? library.paint : {}), [selectedName]: definition };
        const nextConfig = setPathValue(editor._draftConfig, ['preset_library'], library);
        return this._commitConfigChange(nextConfig, options);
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
      write: (scope, rows, options) => createDestinationBindings(context, scope).set(property, rows, options),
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
      const safePaint = isObject(paint) ? paint : {};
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
    const nextConfig = setPathValue(this._draftConfig, ['preset_library'], library);
    return this._commitConfigChange(nextConfig, options);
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
      if (isObject(paint) && Object.hasOwn(paint, name)) return void this._setPaintPresetMessage('A preset with this name already exists.');
      this._paintPresetLibraryMessage = '';
      this._selectedPaintPresetName = name;
      this._resetPresetPaintSections();
      const library = cloneDeep(this._getPaintPresetLibrary());
      library.paint = { ...(isObject(library.paint) ? library.paint : {}), [name]: {} };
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
      const library = cloneDeep(this._getPaintPresetLibrary());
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
      const library = cloneDeep(this._getPaintPresetLibrary());
      const nextPaint = { ...(isObject(library.paint) ? library.paint : {}) };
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
    this.shadowRoot.addEventListener('value-changed', event => {
      if (event.target?.tagName !== 'HA-ENTITY-PICKER') this._handleValueChanged(event);
    });
    this.shadowRoot.addEventListener('keydown', this._boundHandleKeydown);
    this.shadowRoot.addEventListener('toggle', event => {
      const target = event.target;
      if (!target?.open || !target.matches?.('details.paint-editor')) return;
      if (target.dataset.scopeKind === 'stack' && target.dataset.scopeKey) {
        this._hydrateRepeatedPaintPalette({ type: 'stack', key: target.dataset.scopeKey });
      } else if (target.dataset.scopeKind === 'component') {
        const comp = this._resolveOwnedComponent(target);
        if (comp) this._hydrateRepeatedPaintPalette(comp);
      }
    }, true);
    this.shadowRoot.addEventListener('focusout', event => {
      if (!this._isRendering) this._numericDrafts.complete(event, this.shadowRoot, this._boundHandleInput);
      if (event.target?.type === 'color' || event.target?.dataset?.cssColor === 'true'
        || /^(?:entity-)?(?:segment|gradient)-/.test(event.target?.dataset?.kind ?? '')) {
        const scope = this._resolveControlScope(event.target);
        const options = scope?.type === 'stack' || scope?.type === 'component' || scope?.type === 'range' ? { paintScope: scope } : { skipStackPaintSync: true };
        const synchronize = () => this._syncPaintEditors(options);
        if (!deferPaletteSyncUntilClick(event, synchronize, this.shadowRoot, this)) queueMicrotask(() => {
          if (this._canPerformDomWork()) synchronize();
        });
      }
    });
    this._shadowListenersAttached = true;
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
      for (const control of this.shadowRoot.querySelectorAll(`[data-kind="entity-${key}-window-entity"]`)) {
        const scope = this._resolveControlScope(control);
        if (!scope) continue;
        const helper = this._extremaSection._getEffectiveMarkerExtras(scope, key).windowEntity ?? '';
        const local = this._extremaSection._getScopedMarkerExtras(scope, key);
        const selected = local.hasWindowEntity ? local.windowEntity : 'inherit';
        const cacheKey = `${signature}\u0000${helper}`;
        if (control.dataset.windowHelperOptionKey !== cacheKey) {
          control.innerHTML = renderWindowHelperOptions(this._hass, selected, cardHelper || 'Static window');
          control.dataset.windowHelperOptionKey = cacheKey;
          if (control === active) control.focus({ preventScroll: true });
        }
        syncInheritedChoice(control, selected, cardHelper || 'Static window');
      }
    }
  }

  _syncBarSourceControls(root) {
    const entities = this._getEntitiesValue();
    const controls = root.querySelectorAll('[data-kind="entity-picker"], [data-kind="entity-input"], [data-kind="entity-attribute"], '
      + '[data-kind="stack-capacity-entity"], [data-kind="stack-capacity-attribute"], '
      + '[data-kind="stack-component-entity"], [data-kind="stack-component-attribute"]');
    for (const control of controls) {
      const { kind } = control.dataset;
      const index = this._resolveOwnedBar(control)?.index ?? Number(control.dataset.index);
      let source, label;
      if (kind.startsWith('entity-')) {
        source = entities[index];
        label = `Entity ${index + 1}`;
      } else if (kind.startsWith('stack-capacity-')) {
        const side = control.dataset.capacitySide === 'negative' ? 'negative' : 'positive';
        source = readStackSourceParts(this._rawStackList()[index]?.capacity?.[side]);
        label = side === 'negative' ? 'Negative capacity' : 'Positive capacity';
      } else {
        const comp = this._resolveOwnedComponent(control);
        source = readStackSourceParts(comp && this._rawStackList()[comp.stackIndex]?.components?.[comp.index]?.value);
        label = 'Component';
      }
      if (kind.endsWith('-attribute')) {
        syncAttributePicker(control, source?.attribute ?? '', label + ' attribute', source?.entity || undefined, this._hass);
      } else {
        syncPickerValue(control, source?.entity ?? '', kind.startsWith('entity-') ? label : label + ' entity', this._hass);
      }
    }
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
          if (!canAuthorControl(picker, this.shadowRoot)) return;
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
          if (!canAuthorControl(picker, this.shadowRoot)) return;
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
    if (this._isRendering || !canAuthorControl(event.target, this.shadowRoot)) return;
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      if (handlePaintPaletteEvent(this._presetPaintSections, event, 'click')) return;
    } else if (handlePaintSectionEvent(this._paintSections, event, 'click')) return;
    const target = event.target?.closest?.('[data-action]') ?? event.target;
    const action = target?.dataset?.action;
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

    if (action.startsWith('range-')) {
      const scope = this._resolveControlScope(target) ?? { type: 'card' };
      this._editRangeList(scope.owner ?? scope, action.slice(6), scope.type === 'range' ? scope.key : null);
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
      if (key) this._moveBarToIndex(key, null, -1);
      return;
    }

    if (action === 'move-entity-down' || action === 'move-bar-down') {
      const key = owned?.key ?? target.dataset.barKey
        ?? this._barSession.keyAt('entity', Number(target.dataset.index));
      if (key) this._moveBarToIndex(key, null, 1);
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
    if (this._isRendering || !canAuthorControl(event.target, this.shadowRoot)) return;
    if (['HA-ENTITY-PICKER', 'HA-ENTITY-ATTRIBUTE-PICKER'].includes(event.target?.tagName)) return;
    if (this._numericDrafts.handle(event, this._isRendering)) return;
    if (!this._handleCssColorEvent(event)) return;
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      if (handlePaintPaletteEvent(this._presetPaintSections, event, 'change')) return;
    } else if (handlePaintSectionEvent(this._paintSections, event, 'change')) return;
    this._handleFieldEvent(event);
  }

  _handleInput(event) {
    if (this._isRendering || !canAuthorControl(event.target, this.shadowRoot)) return;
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
    this._handleFieldEvent(event);
  }

  _handleValueChanged(event) {
    // An authoritative replacement can keep the old DOM through a held click.
    if (!this._mountedDraftConfig) return;
    if (event.target?.tagName === 'HA-ENTITY-PICKER' && !Object.hasOwn(event.detail ?? {}, 'value')) return;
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
    if (this._isRendering || !canAuthorControl(event.target, this.shadowRoot)) return;
    if (this._numericDrafts.complete(event, this.shadowRoot, this._boundHandleInput)) return;
    const presetManager = event.target?.closest?.('.paint-preset-manager');
    if (presetManager) {
      handlePaintPaletteEvent(this._presetPaintSections, event, 'keydown');
      return;
    }
    handlePaintSectionEvent(this._paintSections, event, 'keydown');
  }

  _handleFieldEvent(event) {
    if (this._isRendering || !canAuthorControl(event.target, this.shadowRoot)) return;
    if (handlePaintSectionEvent(this._paintSections, event, 'field')) return;
    const target = event.target;
    const rawField = target?.dataset?.field;
    const rawKind = target?.dataset?.kind;
    const field = rawField?.endsWith('-text-fallback') ? rawField.slice(0, -14) : rawField;
    const kind = rawKind?.endsWith('-text-fallback') ? rawKind.slice(0, -14) : rawKind;
    const detailValue = event.detail?.value;
    const value = event.type === 'value-changed' ? detailValue : (target?.type === 'checkbox' ? target.checked : target?.value);
    if (handleDecorativeEffectsField(this._createSectionContext(), { field, kind, value })) return;
    if (field?.startsWith('preset-paint-')) {
      handlePaintPropertyControl(this._createPresetPaintContext(), target, value);
      return;
    }
    if (kind === 'preset-master') {
      const isMaster = Object.hasOwn(this._draftConfig, 'preset_library');
      if (value && !isMaster) {
        return void this._commitConfigChange(setPathValue(this._draftConfig, ['preset_library'], {}), { rerender: true });
      }
      if (!value && isMaster) {
        const library = this._draftConfig.preset_library;
        const hasContents = isObject(library)
          ? Object.values(library).some(category => Array.isArray(category)
            ? category.length > 0 : isObject(category) ? Object.keys(category).length > 0 : category != null)
          : library != null;
        if (hasContents) {
          const confirm = this.ownerDocument?.defaultView?.confirm;
          if (typeof confirm !== 'function' || !confirm.call(this.ownerDocument.defaultView,
            "Turning off Share Paint Presets will remove this Card's preset library. Continue?")) {
            target.checked = true;
            return;
          }
        }
        return void this._commitConfigChange(deletePathValue(this._draftConfig, ['preset_library']), { rerender: true });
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

    if (kind?.startsWith('sort-')) {
      const scope = ownedComponent ?? barScope ?? { type: 'card' };
      if (this._applyScopedMutation(scope, config => editSorting(config, target), { skipPaintSync: true })) {
        target.querySelector('option:disabled')?.remove();
      }
      return;
    }

    if (field === 'stack-legend-mode' || field === 'segment-label' || (kind === 'bar-legend' && owned)
      || (kind === 'stack-segment-label' && owned?.kind === 'stack')) {
      const option = field === 'stack-legend-mode' ? 'legend' : kind === 'bar-legend' ? kind : target.dataset.segmentLabel;
      const scope = field ? { type: 'card' } : barScope;
      if (this._applyScopedMutation(scope, config => editStackPresentation(config, option, value))) {
        target.querySelector('option:disabled')?.remove();
        if (field === 'segment-label') syncInheritedSegmentLabelOptions(this.shadowRoot, this._draftConfig.segment_labels);
      }
      return;
    }

    if (kind?.startsWith('range-') && !kind.startsWith('range-paint-')) {
      const [, field, part] = kind.split('-');
      this._editRangeField(this._resolveControlScope(target), field, part, value);
      return;
    }

    if (kind === 'card-action' || kind === 'entity-action' || kind === 'component-action') {
      const slot = target.dataset.slot;
      if (!ROW_ACTION_SLOTS.includes(slot)) return;
      const scope = kind === 'card-action' ? { type: 'card' } : kind === 'component-action' ? ownedComponent : barScope;
      if (!scope) return;
      const action = event.detail && Object.hasOwn(event.detail, 'value') ? detailValue : target.value;
      return void this._applyScopedMutation(scope, entry => {
        if (action == null || action === '') delete entry[slot];
        else entry[slot] = cloneDeep(action);
        return entry;
      }, { skipPaintSync: true });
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
          const modeKey = `${owned.key}:${ownedComponent.componentKey}`;
          if (target.type === 'number' && value === '') this._stackComponentSourceModes.set(modeKey, kind.split('-').at(-1));
          else this._stackComponentSourceModes.delete(modeKey);
        }
        this._applyScopedMutation(stackScope, () => proposed, rerender ? { rerender: true } : {});
        if (!rerender) {
          const stack = this._rawStackList()[owned.index];
          const comp = stack?.components?.[ownedComponent.index];
          if (target.type === 'number') this._numericDrafts.sync(target, readStackSourceParts(comp?.value)[kind.split('-').at(-1)]);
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
        const modeKey = `${owned.key}:${side}`;
        if (target.type === 'number' && value === '') this._stackCapacitySourceModes.set(modeKey, kind.split('-').at(-1));
        else this._stackCapacitySourceModes.delete(modeKey);
      }
      if (kind === 'stack-icon-value') {
        this._stackIconCustomPending.delete(owned.key);
      }
      const rerender = kind === 'stack-mode' || kind === 'stack-capacity-entity';
      this._applyScopedMutation(stackScope, stack => mutateStackField(stack, { kind, value, side }) ?? stack,
        rerender ? { rerender: true } : {});
      if (kind.startsWith('stack-capacity-') && target.type === 'number') {
        this._numericDrafts.sync(target, readStackSourceParts(this._rawStackList()[owned.index]?.capacity?.[side])[kind.split('-').at(-1)]);
      }
      if (kind === 'stack-name') {
        const stack = this._rawStackList()[owned.index];
        const titleEl = owned.row?.querySelector('.entity-title');
        if (titleEl) titleEl.textContent = (typeof stack?.name === 'string' && stack.name.trim()) ? stack.name.trim() : `Stack ${owned.index + 1}`;
      }
      if (!rerender) this._syncStackDiagnostics(owned.key);
      return;
    }
    if (this._referenceMarkersSection.handleField({ target, kind, value })) return;

    if (field === 'title') return void this._setTitle(value);
    if (handleFormattingField(this._createSectionContext(), { field, value })) return;
    const layoutScope = field ? { type: 'card' } : barScope;
    if (field === 'layout-height' || kind === 'entity-override-height') return void this._setLayoutDimension(layoutScope, 'height', value);
    if (field === 'layout-label-width' || kind === 'entity-layout-label-width') return void this._setLayoutDimension(layoutScope, 'width', value);
    if (field === 'layout-label-position' || kind === 'entity-layout-label-position') return void this._setLayoutLabelPosition(layoutScope, value);
    if (field === 'layout-label-hero-size' || kind === 'entity-layout-label-hero-size') return void this._editHeroSizing(target, layoutScope, 'size');
    if (field === 'layout-hero-value-size' || kind === 'entity-layout-hero-value-size') return void this._editHeroSizing(target, layoutScope, 'value_size');
    if (kind === 'entity-layout-inherit') {
      if (value) this._clearLayoutOverride(layoutScope);
      return;
    }
    if (handleScaleField(this._createSectionContext(), { field, value })) return;
    if (handlePaintPresetControl(this._createSectionContext(), target, value, { eventType: event.type })) return;
    if (handlePaintPropertyControl(this._createSectionContext(), target, value)) return;
    if (handleBarAppearanceField(this._createSectionContext(), { field, value }, { animation: true })) return;
    if (this._needleSection.handleField({ field, kind, index: controlIndex, value })) return;
    if (this._baselineSection.handleField({ field, kind, index: controlIndex, value })) return;
    if (this._targetSection.handleField({ target, field, kind, index: controlIndex, value, scope: barScope })) return;
    if (this._extremaSection.handleField({ field, kind, index: controlIndex, value, scope: barScope })) return;
    if (kind === 'entity-picker' || kind === 'entity-input') {
      const selectedEntity = normalizeTextValue(value);
      if (Array.isArray(this._draftConfig.entities)) {
        this._setScopedValue({ type: 'entity', index: entityIndex }, 'entity', selectedEntity, { entitySelection: true });
      } else if (entityIndex === 0 && this._draftConfig.entity !== undefined) {
        this._setValueAtPath(['entity'], selectedEntity, { entitySelection: true });
      }
      const entry = this._getEntitiesValue()[entityIndex];
      const entity = entry?.entity ?? '';
      const row = owned?.row ?? this.shadowRoot.querySelector(`.entity-shell[data-entity-shell-index="${entityIndex}"]`);
      if (!entry?.name) this._syncEntityHeading(row, entityIndex, entry);
      const subtitle = row?.querySelector('.entity-subtitle');
      if (subtitle) subtitle.textContent = entity || 'Configure entity';
      const iconPicker = row?.querySelector('ha-icon-picker[data-kind="entity-icon-picker"]');
      if (iconPicker) iconPicker.dataset.entity = entity;
      this._syncBarSourceControls(row ?? this.shadowRoot);
      return;
    }

    if (kind === 'entity-name') return void this._setEntityField(entityIndex, 'name', value);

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

    if (handleScaleField(this._createSectionContext(), { kind, index: controlIndex, value, scope: barScope })) return;

    if (handleFormattingField(this._createSectionContext(), { kind, index: controlIndex, value, scope: barScope })) return;

    if (kind === 'entity-bar-inherit' && handleBarAppearanceField(this._createSectionContext(), { kind, index: controlIndex, value }, { animation: true })) return;

    if (handleBarAppearanceField(this._createSectionContext(), { kind, index: controlIndex, value }, { animation: true })) return;

  }
}

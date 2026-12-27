import { buildBarDescriptors, entityBarKey, hasLegendContent, LIVE_BAR_ROW_SELECTOR, updateBarSortValue, updateEntitySortValue } from '../view-model/bar-descriptor.js';
import { sortBarSlots } from '../view-model/display-order.js';
import { ALL_BARS, compileBarDependencies, dirtyBarKeys, compileHistoryDependencies } from '../view-model/dependency-set.js';
import { createConfigEditor } from '../editor-loader.js';
import { barTrackStyles, barMarkerStyles, getBarAnimationStyles } from '../render/bar-styles.js';
import { initializeUniversalMessageArea, renderUniversalMessageArea, syncUniversalMessageArea, universalMessageStyles } from '../render/universal-messages.js';
import { fitStackLabels, fitLegendPreview, hideStackLabels, stackAnnotationStyles, syncLegend, syncSecondaryActions } from '../render/stack-annotations.js';
import { resolveLegendMode } from '../config/stack-presentation.js';
import { legendPreferenceKey, readLegendPreferences, saveLegendPreferences } from './legend-preferences.js';
import { attachTooltips } from '../render/tooltip-controller.js';
import {
  clampSupportedRowHeight,
  getFiniteNumber,
  looksLikeEntityId,
  normalizeBarConfig,
  normalizeBaselineConfig,
  normalizeBaselineDirectionConfig,
  normalizeCardConfig,
  normalizeEntityConfig,
  normalizeFormattingConfig,
  normalizeGaugeSegments,
  normalizeLayoutConfig,
  normalizeNeedleConfig,
  normalizePeakMarkerConfig,
  normalizeResolvableValue,
  normalizeScaleBound,
  normalizeScaleConfig,
  normalizeSeverityToSegments,
  normalizeStructuredResolvableValue,
  normalizeTargetMarkerConfig,
} from '../config/normalize.js';
import { getNumericValue } from '../config/resolve.js';
import { validateNormalizedConfig } from '../config/validate.js';
import { buildRowViewModel, resolveEntityIcon, resolveRowGeometry } from '../view-model/row-view-model.js';
import { buildStackRenderModel, stackLegendSummary } from '../view-model/stack-render-model.js';
import { captureViewport, escapeHtml, placeBefore, restoreViewport, setStyleIfChanged, setDatasetIfChanged } from '../utils/dom.js';
import { buildRangeLayers } from '../view-model/range-layers.js';
import { createPaintColorResolver, resolveConcreteColor, safeCssColor } from '../utils/css-values.js';
import { isTightUnit } from '../utils/format.js';
import { HistoricalHostRuntime } from '../history/host-runtime.js';
import { historicalMarkerConsumers, historicalMarkerResults } from '../history/marker-consumers.js';
import { releasePaintPresetConsumer, syncPaintPresetConsumer } from '../dashboard/paint-preset-consumer.js';
import { createPaintInventory, preparePaintState } from '../view-model/paint-destinations.js';
import * as barRenderModel from '../view-model/bar-render-model.js';
import * as barRenderer from '../render/bar-renderer.js';
import { attachRowActionHandlers, resolveRowAction, secondaryActions } from '../actions/row-actions.js';
import { SeasonalController } from '../seasonal/controller.js';
import { hasOwnSeasonalMode, normalizeSeasonalMode } from '../seasonal/modes.js';

/**
 * sensor-bar-card-plus - A polished, configurable sensor bar card for Home Assistant
 *
 * Works great for: power, temperature, humidity, water flow, battery, CO2, and more.
 *
 * Installation:
 *   1. Copy this file to your HA config /www/ folder
 *   2. Add resource in Lovelace: /local/sensor-bar-card-plus.js (type: module)
 *   3. Restart or refresh browser
 *
 * ─── Global config options (all can be overridden per entity) ───────────────
 *
 *   type: custom:sensor-bar-card-plus
 *   title: My Sensors             # optional card title
 *   label_position: left          # left | above | inside | off
 *   color_mode: gradient          # gradient | severity | severity_gradient | single
 *   color: '#4a9eff'              # bar colour when color_mode is 'single'
 *   animated: true                # smooth bar fill transition on value change
 *   show_peak: true               # show the Recorder-backed peak marker
 *   peak_color: '#888888'          # colour of the peak marker (default grey)
 *   target: 2400                   # optional fixed target marker (absolute value, same scale as min/max)
 *   target_entity: sensor.my_target_sensor   # optional entity providing the target marker value
 *   target_color: '#4a9eff'        # colour of the target marker (default grey)
 *   above_target_color: '#F44336' # optional color for filled bar section beyond the target
 *   baseline: 0                    # optional neutral point for bidirectional fill
 *   baseline:
 *     at: sensor.my_baseline_sensor
 *     above: '#34d399'
 *     below: '#ef4444'
 *   decimal: 1                     # decimal places for displayed value (null = use raw value)
 *   min: 0                        # minimum value
 *   min_entity: sensor.my_min_sensor         # optional entity providing the minimum value
 *   max: 100                      # maximum value
 *   max_entity: sensor.my_max_sensor         # optional entity providing the maximum value
 *   height: 38                    # bar height in px
 *   unit: W                       # override unit of measurement
 *   severity:                     # colour bands, used when color_mode is 'severity'
 *     - from: 0
 *       to: 33
 *       color: '#4CAF50'
 *     - from: 33
 *       to: 75
 *       color: '#FF9800'
 *     - from: 75
 *       to: 100
 *       color: '#F44336'
 *
 * ─── Entity config (inherits globals, override any per entity) ──────────────
 *
 *   entities:
 *     - entity: sensor.my_sensor
 *       name: My Sensor           # display name
 *       icon: mdi:thermometer     # any mdi icon
 *       min: 0
 *       min_entity: sensor.my_min_sensor
 *       max: 100
 *       max_entity: sensor.my_max_sensor
 *       target_entity: sensor.my_target_sensor
 *       unit: °C
 *       height: 38
 *       label_position: left
 *       color_mode: gradient
 *       color: '#4a9eff'
 *       above_target_color: '#F44336'
 *       animated: true
 *       show_peak: true
 *       severity:
 *         - from: 0
 *           to: 50
 *           color: blue
 *
 * ─── Example configs ────────────────────────────────────────────────────────
 *
 *  Power monitoring:
 *   type: custom:sensor-bar-card-plus
 *   title: Power Usage
 *   color_mode: gradient
 *   entities:
 *     - entity: sensor.kettle_power
 *       name: Kettle
 *       icon: mdi:kettle
 *       max: 3000
 *
 *  Dynamic scaling from sensors:
 *   type: custom:sensor-bar-card-plus
 *   title: Grid Peak Monitoring
 *   entities:
 *     - entity: sensor.grid_projected_peak_power
 *       name: Projected Peak
 *       min: 0
 *       max_entity: sensor.grid_peak_limit
 *       target_entity: sensor.grid_peak_warning
 *       above_target_color: '#FF66AA'
 *
 *  Temperature:
 *   type: custom:sensor-bar-card-plus
 *   title: Temperatures
 *   color_mode: severity
 *   severity:
 *     - from: 0
 *       to: 18
 *       color: '#4a9eff'
 *     - from: 18
 *       to: 24
 *       color: '#4CAF50'
 *     - from: 24
 *       to: 40
 *       color: '#F44336'
 *   entities:
 *     - entity: sensor.living_room_temperature
 *       name: Living Room
 *       icon: mdi:sofa
 *       min: 0
 *       max: 40
 *
 *  Humidity:
 *   type: custom:sensor-bar-card-plus
 *   title: Humidity
 *   color_mode: single
 *   color: '#4a9eff'
 *   entities:
 *     - entity: sensor.bathroom_humidity
 *       name: Bathroom
 *       icon: mdi:water-percent
 *       max: 100
 */

function getKnownState(states, entityId) {
  if (!states || typeof entityId !== 'string' || !looksLikeEntityId(entityId)) return null;
  const key = entityId.trim();
  return Object.prototype.hasOwnProperty.call(states, key) ? states[key] : null;
}

function stackOverflowState(overflow) {
  const positive = overflow?.positive === true;
  const negative = overflow?.negative === true;
  if (positive && negative) return 'both';
  if (positive) return 'positive';
  if (negative) return 'negative';
  if (overflow?.positive === null || overflow?.negative === null) return 'unknown';
  return 'none';
}

function stackClippedState(clipped) {
  const positive = clipped?.positive === true;
  const negative = clipped?.negative === true;
  if (positive && negative) return 'both';
  if (positive) return 'positive';
  if (negative) return 'negative';
  return 'none';
}



export class SensorBarCard extends HTMLElement {
  static async getConfigElement() {
    return createConfigEditor('sensor-bar-card-plus-editor');
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._baseDomReady = false;
    this._config = {};
    this._actionConfig = {};
    this._diagnostics = { warnings: [], errors: [] };
    this._baseDiagnostics = this._diagnostics;
    this._paintPresetHandle = null;
    this._paintPresetRegistry = { status: 'loading', presets: {} };
    this._paintState = null;
    this._paintPresetDiagnostics = [];
    this._lastDiagnosticsSignature = null;
    this._seasonalController = null;
    this._hass = null;
    this._historicalRuntime = new HistoricalHostRuntime();
    this._historyDiagnostics = new Map();
    this._historicalUpdate = () => {
      if (this._historicalUpdateScheduled) return;
      this._historicalUpdateScheduled = true;
      Promise.resolve().then(() => {
        this._historicalUpdateScheduled = false;
        if (!this._historicalRuntime.attached) return;
        // A Recorder reply can change a Stack without a new HA snapshot.
        // Retain its previous geometry and palette for the mounted patch.
        for (const row of this._historyRows ?? []) {
          const cached = this._stackViewCache.get(row);
          if (cached) cached.hass = null;
        }
        this._update();
      });
    };
    this._rowScales = new WeakMap();
    this._iconGutterCache = null;
    this._rowGeneration = 0;
    this._rowPresence = [];
    this._bars = [];
    this._barsByKey = new Map();
    this._barsConfig = null;
    this._barGeneration = 0;
    this._rowNodes = new Map();
    this._leftModeResponsiveHistory = new WeakMap();
    this._rendered = false;
    this._rowActionCleanup = new Map();
    this._resizeObserver = null;
    this._themeObserver = null;
    this._themeFrame = null;
    this._barThemeReads = new Map();
    this._densityPassScheduled = false;
    this._densityPassDirty = false;
    this._densityPassFrame = null;
    this._densityPassRetries = 0;
    this._boundWindowResize = () => {
      this._repositionAllTargetLabels();
      this._schedulePostLayoutDensityPass();
    };
    this._markerHover = null;
    this._boundMarkerPointerOver = (event) => this._handleMarkerPointerOver(event);
    this._boundMarkerPointerOut = (event) => this._handleMarkerPointerOut(event);
    this._ensureBaseDom();
  }

  connectedCallback() {
    // HA can supply config and readings before the Card has a dashboard slot.
    // Reconcile any detached markup synchronously before the first paint.
    if (this._restoreLegendPreferences()) this._update();
    this._historicalRuntime.attach();
    this._syncPaintPresetRegistry();
    this._tooltipController = attachTooltips(this.shadowRoot);
    window.addEventListener('resize', this._boundWindowResize, { passive: true });
    this._setupResizeObserver();
    this._updateThemeObserverState();
    // Let the composed tree settle before checking retained samples. Changes
    // while detached and styles established on attachment may have no mutation.
    this._scheduleThemeRefresh();
    // Row action handlers are cleared while the card is detached. Reattach
    // them to the retained rows without disturbing marker and row identity.
    if (this._config?.entities && this._hass) {
      // Readings received while detached are already applied by the hass setter;
      // reconnecting restores gestures without re-rendering.
      this._attachRowActionHandlers(this.shadowRoot.querySelectorAll(LIVE_BAR_ROW_SELECTOR));
    }
    this._syncSeasonal();
    this._schedulePostLayoutDensityPass();
  }

  disconnectedCallback() {
    this._historicalRuntime.detach();
    releasePaintPresetConsumer(this);
    if (this._needsDashboardPaint()) this._refreshPaintPresetResolutions();
    this._tooltipController?.destroy();
    this._tooltipController = null;
    this._rowGeneration += 1;
    this._clearRowActionHandlers();
    window.removeEventListener('resize', this._boundWindowResize);
    this._updateThemeObserverState();
    this._clearMarkerHover();
    this._seasonalController?.destroy();
    this._disconnectResizeObserver();
    if (this._densityPassFrame) {
      cancelAnimationFrame(this._densityPassFrame);
      this._densityPassFrame = null;
    }
    this._densityPassScheduled = false;
    this._densityPassDirty = false;
  }

  setConfig(config) {
    // A present but malformed `stacks` key is a collection: it is diagnosed by
    // normalization, not treated as "no collection defined".
    const hasStacksCollection = config != null
      && Object.prototype.hasOwnProperty.call(config, 'stacks');
    if (!config?.entities && !config?.entity && !hasStacksCollection) {
      throw new Error('You must define entities, entity or stacks');
    }
    this._rendered = false; // force full rebuild on config change
    this._clearRowActionHandlers();
    this._rowGeneration += 1;
    this._barThemeReads.clear();
    this._updateThemeObserverState();
    const previousConfig = this._config;
    this._actionConfig = config;
    this._config = this.normalizeCardConfig(config);
    this._paintInventory = createPaintInventory(this._config);
    this._syncBarDescriptors(config);
    this._rowScales = new WeakMap();
    this._iconGutterCache = null;
    this._reconcileRowHistory(previousConfig?.entities ?? []);
    this._historicalRuntime.setConsumers(historicalMarkerConsumers(this._historyRows ?? [], this._hass), this._historicalUpdate);
    this._rowDiagnostics = new Map();
    this._historyDiagnostics.clear();
    this._baseDiagnostics = validateNormalizedConfig(this._config, this._paintInventory);
    this._diagnostics = this._baseDiagnostics;
    this._refreshPaintPresetResolutions();
    this._logDiagnostics();
    this._syncPaintPresetRegistry();
    this._render();
    this._syncSeasonal();
  }

  _reconcileRowHistory(previousRows) {
    if (!previousRows.length) return;
    // Compare normalized behavior, not retained raw aliases. Scale provenance
    // must be explicit here because it changes unavailable-source fallback.
    const canonical = (value, key = '') => {
      if (Array.isArray(value)) return value.map(canonical);
      if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort()
        .filter(name => !['severity', 'segment_space', 'label_precision_key'].includes(name))
        .map(name => [name, canonical(value[name], name)]));
      if (key === 'fixed') return getNumericValue(null, value);
      if (/color/i.test(key) && typeof value === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value.trim())) {
        const hex = value.trim().slice(1).toLowerCase();
        return `#${hex.length === 3 ? hex.split('').map(char => char + char).join('') : hex}`;
      }
      return value;
    };
    const signature = row => JSON.stringify(canonical({
      entity: row.entity, name: row.name, icon: row.icon ?? null,
      layout: row.layout,
      scale: {
        direction: row.scale.direction,
        ...Object.fromEntries(['min', 'max'].map(key => [key, {
          ...row.scale[key], fixed_explicit: row.scale[key].fixed_explicit !== false,
        }])),
      },
      bar: row.bar, baseline: row.baseline, formatting: row.formatting,
      target_marker: row.target_marker, peak_marker: row.peak_marker,
      floor_marker: row.floor_marker, generic_markers: row.generic_markers,
    }));
    // Consume unchanged rows one-to-one, then preserve only unique remaining
    // old/new pairs for an entity. Ambiguous edited duplicates start fresh.
    const unmatchedOld = new Set(previousRows);
    const matches = new Map();
    const oldSignatures = new Map(previousRows.map(row => [row, signature(row)]));
    for (const row of this._config.entities) {
      const key = signature(row);
      const previous = [...unmatchedOld].find(old => oldSignatures.get(old) === key);
      if (!previous) continue;
      matches.set(row, previous);
      unmatchedOld.delete(previous);
    }
    const unmatchedNew = this._config.entities.filter(row => !matches.has(row));
    for (const row of unmatchedNew) {
      const old = [...unmatchedOld].filter(previous => previous.entity === row.entity);
      const next = unmatchedNew.filter(current => current.entity === row.entity);
      if (old.length !== 1 || next.length !== 1) continue;
      matches.set(row, old[0]);
      unmatchedOld.delete(old[0]);
    }
    const responsive = new WeakMap();
    for (const [row, previous] of matches) {
      if (previous.layout?.label?.position === 'left' && row.layout?.label?.position === 'left'
        && this._leftModeResponsiveHistory.has(previous)) {
        responsive.set(row, this._leftModeResponsiveHistory.get(previous));
      }
    }
    this._leftModeResponsiveHistory = responsive;
  }

  _clearRowActionHandlers() {
    for (const entry of this._rowActionCleanup.values()) entry.cleanup();
    this._rowActionCleanup.clear();
  }

  _detachRowActions(key) {
    const entry = this._rowActionCleanup.get(key);
    if (!entry) return;
    entry.cleanup();
    this._rowActionCleanup.delete(key);
  }

  _bindRowActions(descriptor, row) {
    if (!descriptor || !row) return;
    const existing = this._rowActionCleanup.get(descriptor.key);
    if (existing?.node === row) return;
    existing?.cleanup();
    const stack = descriptor.kind === 'stack';
    const entityId = stack ? null : descriptor.config?.entity ?? row.dataset?.entity ?? null;
    const componentFor = node => stack && node.dataset?.componentIndex !== undefined
      ? descriptor.config.components.find(component => component.index === Number(node.dataset.componentIndex)) : null;
    const label = stack ? descriptor.config.name ?? 'Stack' : row.getAttribute?.('aria-label') ?? entityId;
    const actions = stack ? this._stackViewCache.get(descriptor.config)?.view.secondaryActions
      : secondaryActions(this._actionConfig, descriptor.raw, label);
    let focusTarget = stack ? row.querySelector('.stack-action') : row;
    if (actions?.length) {
      if (!stack) {
        // Keep Tap and the native buttons as peers, including after reconnect.
        row.setAttribute('role', 'group');
        if (!row.querySelector('.row-action')) row.insertAdjacentHTML('afterbegin', '<span class="row-action"></span>');
        focusTarget = row.querySelector('.row-action');
      }
      syncSecondaryActions(row, actions);
    }
    const cleanup = attachRowActionHandlers(row, {
      focusTarget,
      getTarget: stack ? node => node?.closest('.bar-paint-layer[data-component-index]') : null,
      resolveAction: (slot, node) => {
        const component = componentFor(node);
        return resolveRowAction(this._actionConfig, descriptor.raw, slot, {
          component, hasEntity: !stack || !!component?.source?.entity,
        });
      },
      label,
      dispatchAction: ({ config: actionConfig, action }, node) => {
        const eventConfig = {
          ...this._actionConfig,
          entity: actionConfig?.entity ?? componentFor(node)?.source?.entity ?? entityId,
          [action === 'double_tap' ? 'double_tap_action' : `${action}_action`]: actionConfig,
        };
        const event = new CustomEvent('hass-action', {
          bubbles: true,
          composed: true,
          detail: { config: eventConfig, action },
        });
        this.dispatchEvent(event);
      },
    });
    this._rowActionCleanup.set(descriptor.key, { cleanup, node: row });
  }

  _attachRowActionHandlers(rows) {
    // Reconcile per key. Unaffected rows keep their bindings and any pending
    // single-tap, double-tap or hold; only new or replaced rows are bound.
    const seen = new Set();
    rows.forEach((row) => {
      const descriptor = this._descriptorForRow(row);
      if (!descriptor) return;
      seen.add(descriptor.key);
      this._bindRowActions(descriptor, row);
    });
    for (const [key, entry] of [...this._rowActionCleanup]) {
      if (seen.has(key) && entry.node?.isConnected !== false) continue;
      entry.cleanup();
      this._rowActionCleanup.delete(key);
    }
  }

  _logDiagnostics() {
    const diagnostics = this._diagnostics ?? { warnings: [], errors: [] };
    const signature = JSON.stringify(diagnostics);
    if (signature === this._lastDiagnosticsSignature) return;
    this._lastDiagnosticsSignature = signature;

    diagnostics.warnings.forEach((diagnostic) => {
      console.warn(`[sensor-bar-card-plus] ${diagnostic.message}`, diagnostic);
    });
    diagnostics.errors.forEach((diagnostic) => {
      console.warn(`[sensor-bar-card-plus] ${diagnostic.message}`, diagnostic);
    });
  }

  // The normalized model is internal only. It preserves today's flat YAML
  // while giving future work one structured compatibility layer to build on.
  normalizeCardConfig(rawConfig) {
    return normalizeCardConfig(rawConfig);
  }

  normalizeEntityConfig(entityConfig, cardConfig) {
    return normalizeEntityConfig(entityConfig, cardConfig);
  }

  // Internal resolvable shape preserves today's flat `value + *_entity`
  // behavior while canonicalizing the normalized form to `fixed + entity`.
  normalizeResolvableValue(value, entityValue, percentValue = null) {
    return normalizeResolvableValue(value, entityValue, percentValue);
  }

  normalizeStructuredResolvableValue(input, inheritedResolvable = null, defaultValue = null, options = {}) {
    return normalizeStructuredResolvableValue(input, inheritedResolvable, defaultValue, options);
  }

  normalizeBaselineDirectionConfig(input, inheritedDirection = null) {
    return normalizeBaselineDirectionConfig(input, inheritedDirection);
  }

  normalizeBaselineConfig(entityConfig, cardConfig) {
    return normalizeBaselineConfig(entityConfig, cardConfig);
  }

  inferSegmentEndValues(segments, fallbackEnd = null) {
    return barRenderModel.inferSegmentEndValues(segments, fallbackEnd);
  }

  normalizeSeverityToSegments(input) {
    return normalizeSeverityToSegments(input);
  }

  normalizeGaugeSegments(input) {
    return normalizeGaugeSegments(input);
  }

  normalizeScaleBound(entityConfig, cardConfig, key, defaultValue) {
    return normalizeScaleBound(entityConfig, cardConfig, key, defaultValue);
  }

  normalizeScaleConfig(entityConfig, cardConfig) {
    return normalizeScaleConfig(entityConfig, cardConfig);
  }

  normalizeNeedleConfig(input, inheritedNeedle = null) {
    return normalizeNeedleConfig(input, inheritedNeedle);
  }

  normalizeBarConfig(entityConfig, cardConfig) {
    return normalizeBarConfig(entityConfig, cardConfig);
  }

  normalizeLayoutConfig(entityConfig, cardConfig) {
    return normalizeLayoutConfig(entityConfig, cardConfig);
  }

  normalizeFormattingConfig(entityConfig, cardConfig) {
    return normalizeFormattingConfig(entityConfig, cardConfig);
  }

  normalizeTargetMarkerConfig(entityConfig, cardConfig) {
    return normalizeTargetMarkerConfig(entityConfig, cardConfig);
  }

  normalizePeakMarkerConfig(entityConfig, cardConfig) {
    return normalizePeakMarkerConfig(entityConfig, cardConfig);
  }

  get preview() {
    return this._preview;
  }

  set preview(value) {
    if (this._preview === value) return;
    this._preview = value;
    if (this.isConnected && this._restoreLegendPreferences()) this._update();
  }

  set hass(hass) {
    const oldHass = this._hass;
    this._hass = hass;
    // A user switch may restore the Legend and take the full refresh path.
    if ((this._entitySort?.by === 'name' || this._stackSort?.by === 'name')
      && oldHass?.locale?.language !== hass?.locale?.language) this._sortDirty = true;
    const legendChanged = (!oldHass || oldHass.user?.id !== hass?.user?.id) && this._restoreLegendPreferences();
    this._syncPaintPresetRegistry();
    this._syncHistoryRuntime(hass);
    if (!this._hasEntityCollection) return;

    if (!oldHass || legendChanged) {
      this._update();
      this._syncSeasonal();
      return;
    }

    if (this._barsConfig !== this._config) this._syncBarDescriptors(this._actionConfig);
    const dirty = dirtyBarKeys(this._dependencySet, oldHass, hass);
    if (dirty) this._update(oldHass, dirty);
  }

  /**
   * Recorder consumers depend on configuration (shown Peak/Floor markers) and
   * on the selected `window_entity` value. Rebuild the consumer map only when
   * that selection changes; every other snapshot just updates the runtime.
   */
  _syncHistoryRuntime(hass) {
    const rows = this._historyRows ?? [];
    const helperIds = this._historyHelperIds ?? [];
    if (!helperIds.length) {
      this._historicalRuntime.setHass(hass, null, this._historicalUpdate);
      return;
    }
    const signature = JSON.stringify(helperIds
      .map((entityId) => [entityId, hass?.states?.[entityId]?.state ?? '']));
    if (signature === this._historySignature) {
      this._historicalRuntime.setHass(hass, null, this._historicalUpdate);
      return;
    }
    this._historySignature = signature;
    this._historicalRuntime.setHass(hass, historicalMarkerConsumers(rows, hass), this._historicalUpdate);
  }

  // Merge global config with per-entity overrides. Paint is read from the
  // configuration-time prepared state; this path never resolves or normalizes.
  _resolve(entityCfg) {
    const ecfg = entityCfg?._normalized ? entityCfg : this.normalizeEntityConfig(entityCfg, this._config);
    return this._paintState?.scopes.get(ecfg)?.appearance ?? ecfg;
  }

  _refreshPaintPresetResolutions() {
    this._stackViewCache = new WeakMap();
    this._paintState = preparePaintState(this._paintInventory, this._paintPresetRegistry);
    this._paintPresetDiagnostics = [];
    this._diagnostics = this._baseDiagnostics ?? { warnings: [], errors: [] };
    if (!this._config) return;
    const authoringDiagnostics = this._paintPresetAuthoringDiagnostics();
    const diagnostics = this._paintState.diagnostics;
    this._paintPresetDiagnostics = [...authoringDiagnostics, ...diagnostics];
    const base = this._baseDiagnostics ?? { warnings: [], errors: [] };
    this._diagnostics = {
      ...base,
      warnings: [...(base.warnings ?? []), ...authoringDiagnostics, ...diagnostics.map(diagnostic => ({
        ...diagnostic,
        message: diagnostic.message ?? `${diagnostic.code}: ${diagnostic.reference ?? 'paint'}`,
      }))],
    };
  }

  _paintPresetAuthoringDiagnostics() {
    const library = this._actionConfig?.preset_library;
    const paint = library && typeof library === 'object' && !Array.isArray(library) ? library.paint : null;
    const conflicts = this._paintPresetRegistry?.conflicts;
    if (!paint || typeof paint !== 'object' || Array.isArray(paint)
      || !conflicts || typeof conflicts !== 'object' || Array.isArray(conflicts)) return [];
    return Object.keys(paint)
      .filter(name => Object.hasOwn(conflicts, name) && Number.isInteger(conflicts[name]) && conflicts[name] > 1)
      .map(name => ({
        code: 'paint_preset_duplicate_definition',
        severity: 'warning',
        path: `preset_library.paint.${name}`,
        area: 'Shared Paint Presets',
        reference: name,
        ownerCount: conflicts[name],
        message: `Paint preset "${name}" is defined by ${conflicts[name]} Cards in this dashboard. Rename or remove this definition so only one Card defines it.`,
      }));
  }

  _needsDashboardPaint() {
    const dependencies = this._configDependencies;
    return dependencies?.usesPaintPreset === true || dependencies?.ownsPresetLibrary === true;
  }

  _syncPaintPresetRegistry() {
    if (!this.isConnected || !this._hass?.connection
      || !(this._needsDashboardPaint() || this._configDependencies?.needsSeasonalSettings)) {
      if (this._paintPresetHandle) {
        releasePaintPresetConsumer(this);
        if (this._needsDashboardPaint()) this._refreshPaintPresetResolutions();
      }
      return;
    }
    syncPaintPresetConsumer(this, () => {
      // A retained subscription can outlive the configuration that requested it.
      const needsPaint = this._needsDashboardPaint();
      if (needsPaint) {
        this._refreshPaintPresetResolutions();
        this._logDiagnostics();
      }
      this._syncSeasonal();
      if (needsPaint && this._config?.entities && this._hass) this._update();
      else this._syncUniversalMessages();
    });
  }

  _seasonalNeedsDashboardRegistry() {
    const raw = this._actionConfig;
    if (!raw) return false;
    if (Object.hasOwn(raw, 'dashboard_settings')) return true;
    if (!hasOwnSeasonalMode(raw)) return true;
    // A valid explicit mode is authoritative; only an invalid value still
    // needs dashboard discovery because it falls back to inheritance.
    return normalizeSeasonalMode(raw.easter_eggs) === null;
  }

  _seasonalDashboardSnapshot() {
    const registry = this._paintPresetRegistry ?? {};
    return {
      status: this._paintPresetHandle ? (registry.status ?? 'loading') : 'unavailable',
      settings: registry.dashboardSettings ?? {},
      settingConflicts: registry.dashboardSettingConflicts ?? {},
    };
  }

  _ensureSeasonalController() {
    if (!this._seasonalController) {
      this._seasonalController = new SeasonalController({
        getConfig: () => this._config ?? {},
        getDashboard: () => this._seasonalDashboardSnapshot(),
        getHost: () => this.shadowRoot?.querySelector?.('ha-card') ?? null,
        getDimensions: () => {
          const rect = this.shadowRoot?.querySelector?.('ha-card')?.getBoundingClientRect?.();
          return { width: rect?.width ?? 0, height: rect?.height ?? 0 };
        },
        document: this.ownerDocument ?? globalThis.document,
        window: this.ownerDocument?.defaultView ?? globalThis.window,
      });
    }
    return this._seasonalController;
  }

  _syncSeasonal() {
    if (!this.isConnected || !this._hass || !this._config) return;
    this._ensureSeasonalController().sync();
  }

  _setTextIfChanged(el, value) {
    if (!el) return false;
    const nextValue = value == null ? '' : String(value);
    if ((el.textContent ?? '') === nextValue) return false;
    el.textContent = nextValue;
    return true;
  }

  _repositionAllTargetLabels() {
    this.shadowRoot?.querySelectorAll(LIVE_BAR_ROW_SELECTOR).forEach(row => this._positionRowMarkerLabels(row));
  }

  _positionGenericMarkerLabels(row) {
    (row.querySelectorAll?.('.generic-value-label[data-marker-id]') ?? []).forEach((label) => {
      const id = label.dataset.markerId;
      this._positionMarkerValueLabel(
        row,
        `.generic-value-label[data-marker-id="${id}"]`,
        `.generic-marker[data-marker-id="${id}"]`
      );
    });
  }
  
  _positionTargetLabel(row) {
    for (const label of row.querySelectorAll('.target-value-label[data-marker-id]')) {
      const id = label.dataset.markerId;
      this._positionMarkerValueLabel(row, `.target-value-label[data-marker-id="${id}"]`, `.target-marker[data-marker-id="${id}"]`);
    }
  }

  _getMarkerLabel(markerEl) {
    const row = markerEl?.closest('.row');
    if (!row) return null;
    if (markerEl.matches('.generic-marker[data-marker-id]')) {
      const markerId = markerEl.dataset.markerId;
      return [...row.querySelectorAll('.generic-value-label[data-marker-id]')]
        .find((label) => label.dataset.markerId === markerId) ?? null;
    }
    const labelSelector = markerEl.matches('.target-marker') ? `.target-value-label[data-marker-id="${markerEl.dataset.markerId}"]`
      : markerEl.matches('.peak-marker') ? '.peak-value-label'
        : markerEl.matches('.floor-marker') ? '.floor-value-label' : null;
    return labelSelector ? row.querySelector(labelSelector) : null;
  }

  _getGenericMarkerForLabel(labelEl) {
    const row = labelEl?.closest('.row');
    const markerId = labelEl?.dataset?.markerId;
    if (!row || !markerId) return null;
    return [...row.querySelectorAll('.generic-marker[data-marker-id]')]
      .find((marker) => marker.dataset.markerId === markerId) ?? null;
  }

  _setMarkerHover(markerEl) {
    const label = this._getMarkerLabel(markerEl);
    if (!label || markerEl.style.display === 'none' || getComputedStyle(label).visibility !== 'visible') {
      this._clearMarkerHover(markerEl);
      return;
    }
    if (this._markerHover?.label === label) return;
    this._clearMarkerHover();
    label.dataset.markerHovered = 'true';
    this._markerHover = { marker: markerEl, label };
  }

  _clearMarkerHover(markerEl = null) {
    if (!this._markerHover || (markerEl && this._markerHover.marker !== markerEl)) return;
    delete this._markerHover.label.dataset.markerHovered;
    this._markerHover = null;
  }

  _handleMarkerPointerOver(event) {
    if (event.pointerType === 'touch') return;
    const target = event.target?.closest?.('.generic-value-label[data-show-marker="false"], .generic-marker, .target-marker, .peak-marker, .floor-marker');
    const markerEl = target?.matches?.('.generic-value-label') ? this._getGenericMarkerForLabel(target) : target;
    if (markerEl) this._setMarkerHover(markerEl);
  }

  _handleMarkerPointerOut(event) {
    if (event.pointerType === 'touch') return;
    const target = event.target?.closest?.('.generic-value-label[data-show-marker="false"], .generic-marker, .target-marker, .peak-marker, .floor-marker');
    if (!target || target.contains(event.relatedTarget)) return;
    const markerEl = target.matches('.generic-value-label') ? this._getGenericMarkerForLabel(target) : target;
    if (!markerEl) return;
    this._clearMarkerHover(markerEl);
  }

  _positionMarkerValueLabel(row, labelSelector, markerSelector) {
    const track = row.querySelector('.bar-track');
    const label = row.querySelector(labelSelector);
    const marker = row.querySelector(markerSelector);

    if (!label) return;
    if (!track || !marker) {
      setStyleIfChanged(label, 'visibility', 'hidden');
      return;
    }
    
    if (marker.style.display === 'none' || !label.textContent.trim()) {
      setStyleIfChanged(label, 'visibility', 'hidden');
      return;
    }
    
    // CSS left and max-width use local pixels, even under a scaled ancestor.
    const trackWidth = this._getNumericStyleValue(track, 'width');
    const maxLabelWidth = Math.max(0, Math.floor(trackWidth - 4));
    setStyleIfChanged(label, 'maxWidth', `${maxLabelWidth}px`);

    const labelWidth = this._getNumericStyleValue(label, 'width');
    
    const markerPercent = parseFloat(marker.style.left);
    if (!Number.isFinite(markerPercent) || labelWidth <= 0 || maxLabelWidth <= 10) {
      setStyleIfChanged(label, 'visibility', 'hidden');
      return;
    }
    
    const markerX = (markerPercent / 100) * trackWidth;
    const halfLabel = labelWidth / 2;
    
    const clampedX = Math.max(halfLabel, Math.min(trackWidth - halfLabel, markerX));
    
    setStyleIfChanged(label, 'left', `${clampedX}px`);
    setStyleIfChanged(label, 'transform', 'translateX(-50%)');
    setStyleIfChanged(label, 'visibility', 'visible');
  }

  _ensureBaseDom() {
    if (this._baseDomReady) return;
    if (this.shadowRoot.querySelector('ha-card')) {
      this._baseDomReady = true;
      return;
    }

    this.shadowRoot.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: 'Segoe UI', system-ui, sans-serif;
          position: relative;
          z-index: 0;
          isolation: isolate;
        }

        ha-card {
          display: block;
          background: var(--card-background-color, #fff);
          border-radius: 12px;
          box-shadow: var(--ha-card-box-shadow, 0 2px 8px rgba(0,0,0,0.08));
          overflow: hidden;
          padding: 16px;
          box-sizing: border-box;
        }
        .card {
          --sbcp-main-gap: 8px;
          --sbcp-icon-width: 28px;
          --sbcp-above-gap: 10px;
          --sbcp-left-label-share: 25%;
          --sbcp-value-width: 60px;
          --sbcp-bar-min-width: 56px;
          --sbcp-target-label-font-size: 12px;
          --sbcp-marker-label-lane-size: 15px;
          --sbcp-inline-label-padding-x: 8px;
          --sbcp-inline-label-padding-y: 2px;
          --sbcp-inline-label-font-size: 12px;
          min-width: 0;
        }
        .card[data-compact="compact"] {
          --sbcp-main-gap: 6px;
          --sbcp-icon-width: 26px;
          --sbcp-above-gap: 8px;
          --sbcp-left-label-share: 22%;
          --sbcp-value-width: 54px;
          --sbcp-bar-min-width: 52px;
          --sbcp-target-label-font-size: 11px;
          --sbcp-inline-label-padding-x: 7px;
          --sbcp-inline-label-font-size: 11px;
        }
        .card[data-compact="tight"] {
          --sbcp-main-gap: 5px;
          --sbcp-icon-width: 24px;
          --sbcp-above-gap: 6px;
          --sbcp-left-label-share: 19%;
          --sbcp-value-width: 50px;
          --sbcp-bar-min-width: 48px;
          --sbcp-target-label-font-size: 11px;
          --sbcp-inline-label-padding-x: 6px;
          --sbcp-inline-label-font-size: 11px;
        }
        .card[data-compact="dense"] {
          --sbcp-main-gap: 4px;
          --sbcp-icon-width: 23px;
          --sbcp-above-gap: 5px;
          --sbcp-left-label-share: 16%;
          --sbcp-value-width: 46px;
          --sbcp-bar-min-width: 44px;
          --sbcp-target-label-font-size: 10px;
          --sbcp-inline-label-padding-x: 5px;
          --sbcp-inline-label-font-size: 10px;
        }
        .card[data-compact="compressed"] {
          --sbcp-main-gap: 4px;
          --sbcp-icon-width: 22px;
          --sbcp-above-gap: 4px;
          --sbcp-left-label-share: 14%;
          --sbcp-value-width: 42px;
          --sbcp-bar-min-width: 40px;
          --sbcp-target-label-font-size: 10px;
          --sbcp-inline-label-padding-x: 5px;
          --sbcp-inline-label-font-size: 10px;
        }
        .card-title {
          font-size: 13px;
          font-weight: 600;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--secondary-text-color, #888);
          margin-bottom: 14px;
        }
        .row {
          position: relative;
          margin-bottom: 10px;
          cursor: pointer;
          border-radius: 8px;
          padding: 2px 4px;
        }
        .row:last-child { margin-bottom: 0; }
        .stack-action, .row-action {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          pointer-events: none;
        }
        .secondary-actions button {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          z-index: 20;
          pointer-events: none;
          opacity: 0;
          width: max-content;
          max-width: calc(100% - 8px);
          overflow-wrap: anywhere;
          font: 600 13px/1.3 var(--primary-font-family, sans-serif);
          padding: 4px 10px;
          color: var(--primary-text-color, #111);
          background: var(--card-background-color, #fff);
          border: 2px solid currentColor;
          border-radius: 6px;
          outline: 2px solid var(--card-background-color, #fff);
        }
        .secondary-actions button:focus-visible { opacity: 1; }
        .row[data-bar-kind="stack"] .inside-name { pointer-events: auto; }
        .row[data-marker-label-lane-below="true"]:not(:last-child) {
          margin-bottom: calc(10px + max(0px, var(--sbcp-marker-label-lane-size) - 12px));
        }
        /* Facing configured lanes overlap by 9px at the approved offsets; 10px leaves a 1px gap. */
        .row[data-marker-label-lane-below="true"]:has(+ .row[data-marker-label-lane-above="true"]) {
          margin-bottom: calc(10px + max(0px, var(--sbcp-marker-label-lane-size) - 12px) + 10px);
        }
        .row-stack {
          --sbcp-row-height: 38px;
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .row-stack[data-top-value="true"] .main-line.left-mode .value-right {
          display: none;
        }
        .top-right-value {
          display: none;
          align-self: flex-end;
          align-items: center;
          justify-content: flex-end;
          max-width: 100%;
          min-width: 0;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          text-align: right;
          line-height: 1.1;
          margin-bottom: 1px;
        }
        .top-right-value[data-active="true"] {
          display: flex;
        }
        .above-line,
        .hero-line,
        .top-right-value {
          position: relative;
          z-index: 10;
        }
        .row:hover .bar-track { filter: brightness(0.95); transition: filter 0.15s; }
        .main-line {
          display: flex;
          align-items: center;
          gap: var(--sbcp-main-gap);
          min-width: 0;
        }
        .row[data-marker-label-lane-above="true"] .main-line:not(.hero-mode) {
          margin-top: var(--sbcp-target-label-font-size);
        }
        .main-line[data-row-density="tight"] {
          gap: calc(var(--sbcp-main-gap) - 1px);
        }
        .main-line[data-row-density="dense"] {
          gap: calc(var(--sbcp-main-gap) - 2px);
        }
        .main-line[data-row-density="compressed"] {
          gap: calc(var(--sbcp-main-gap) - 2px);
        }
        .main-line:not(.left-mode)[data-row-density="compact"] {
          --sbcp-value-width: 52px;
        }
        .main-line:not(.left-mode)[data-row-density="tight"] {
          --sbcp-value-width: 48px;
        }
        .main-line:not(.left-mode)[data-row-density="dense"] {
          --sbcp-value-width: 44px;
        }
        .main-line:not(.left-mode)[data-row-density="compressed"] {
          --sbcp-value-width: 40px;
        }
        .main-line.off-mode[data-row-density="compressed"] .icon-wrap,
        .main-line.off-mode[data-row-density="compressed"] .label-gutter,
        .main-line.above-mode[data-row-density="compressed"] .icon-wrap,
        .main-line.above-mode[data-row-density="compressed"] .label-gutter {
          display: none;
        }
        .main-line.left-mode[data-hide-left-icon="true"] .icon-wrap,
        .main-line.left-mode[data-hide-left-icon="true"] .label-gutter,
        .main-line.above-mode[data-hide-above-icon="true"] .icon-wrap,
        .main-line.above-mode[data-hide-above-icon="true"] .label-gutter,
        .main-line.inside-mode[data-hide-inside-icon="true"] .icon-wrap,
        .main-line.inside-mode[data-hide-inside-icon="true"] .label-gutter,
        .main-line.inside-mode[data-priority-hide-inside-icon="true"] .icon-wrap,
        .main-line.inside-mode[data-priority-hide-inside-icon="true"] .label-gutter,
        .main-line.off-mode[data-hide-off-icon="true"] .icon-wrap,
        .main-line.off-mode[data-hide-off-icon="true"] .label-gutter {
          display: none;
        }
        .main-line.left-mode[data-left-density="normal"] {
          --sbcp-left-label-share: 25%;
          --sbcp-value-width: 58px;
        }
        .main-line.left-mode[data-left-density="compact"] {
          --sbcp-left-label-share: 22%;
          --sbcp-value-width: 53px;
        }
        .main-line.left-mode[data-left-density="tight"] {
          --sbcp-left-label-share: 19%;
          --sbcp-value-width: 49px;
        }
        .main-line.left-mode[data-left-density="dense"] {
          --sbcp-left-label-share: 16%;
          --sbcp-value-width: 46px;
        }
        .main-line.left-mode[data-left-density="compressed"] {
          --sbcp-left-label-share: 14%;
          --sbcp-value-width: 42px;
        }
        .icon-wrap {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: var(--sbcp-icon-width);
          height: var(--sbcp-row-height);
          min-height: var(--sbcp-row-height);
          color: var(--primary-text-color, #333);
          line-height: 1;
        }
        /* A row without an icon keeps the shared icon rail so its bar starts
           at the same x position as icon rows in the same label mode. */
        .label-gutter {
          flex: 0 0 var(--sbcp-icon-width);
          width: var(--sbcp-icon-width);
          height: var(--sbcp-row-height);
          min-height: var(--sbcp-row-height);
        }
        ha-icon {
          --mdc-icon-size: 20px;
          display: block;
        }
        .label-left {
          position: relative;
          z-index: 10;
          flex: 1 1 auto;
          height: var(--sbcp-row-height);
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          display: flex;
          align-items: center;
        }
        .label-left[data-hidden="true"],
        .label-left[data-priority-hidden="true"] {
          display: none;
        }
        .label-left-text {
          display: block;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .bar-wrap {
          flex: 1 1 var(--sbcp-bar-min-width);
          min-width: var(--sbcp-bar-min-width);
          position: relative;
        }
${barTrackStyles}
${getBarAnimationStyles('.row[data-bar-animated="false"]')}

        .bar-inner-label {
          position: absolute;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 0 6px;
          pointer-events: none;
          z-index: 10;
        }
        .bar-inner-label[data-inside-density="compact"] {
          gap: 5px;
          padding: 0 5px;
        }
        .bar-inner-label[data-inside-density="tight"] {
          gap: 4px;
          padding: 0 4px;
        }
        .bar-inner-label[data-inside-density="dense"] {
          gap: 0;
          padding: 0 4px;
          justify-content: flex-end;
        }
        .bar-inner-label[data-inside-density="compressed"] {
          gap: 0;
          padding: 0 4px;
          justify-content: flex-end;
        }
        .bar-inner-label > span {
          background: rgba(0,0,0,0.35);
          backdrop-filter: blur(4px);
          -webkit-backdrop-filter: blur(4px);
          color: #fff;
          font-size: var(--sbcp-inline-label-font-size);
          font-weight: 600;
          white-space: nowrap;
          padding: var(--sbcp-inline-label-padding-y) var(--sbcp-inline-label-padding-x);
          border-radius: 20px;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bar-inner-label .inside-name {
          flex: 0 1 auto;
          width: fit-content;
          max-width: 60%;
          display: inline-block;
        }
        .bar-inner-label[data-inside-density="compact"] .inside-name {
          max-width: 56%;
        }
        .bar-inner-label[data-inside-density="tight"] .inside-name {
          max-width: 48%;
        }
        .bar-inner-label[data-hide-name="true"] .inside-name,
        .bar-inner-label[data-priority-hide-name="true"] .inside-name {
          display: none;
        }
        .bar-inner-label .inside-value {
          flex: 0 0 auto;
          min-width: 0;
          max-width: 100%;
          display: inline-flex;
          align-items: baseline;
        }
        .bar-inner-label .inside-value[data-hide-value="true"] {
          display: none;
        }
        .bar-inner-label[data-value-fit="compact"] {
          padding: 0 2px;
        }
        .bar-inner-label .inside-value[data-value-fit="compact"] {
          padding-left: 2px;
          padding-right: 2px;
        }
        .main-line.inside-mode[data-hide-inside-icon="true"] .bar-inner-label .inside-value,
        .main-line.inside-mode[data-priority-hide-inside-icon="true"] .bar-inner-label .inside-value,
        .bar-inner-label[data-hide-name="true"] .inside-value,
        .bar-inner-label[data-priority-hide-name="true"] .inside-value {
          max-width: 100%;
        }
        .bar-inner-label[data-inside-density="dense"] .inside-value,
        .bar-inner-label[data-inside-density="compressed"] .inside-value {
          max-width: 100%;
        }
        .bar-inner-label .inside-value-text {
          display: inline-flex;
          align-items: baseline;
          gap: 0;
          max-width: 100%;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          background: transparent;
          padding: 0;
          border-radius: 0;
          backdrop-filter: none;
          -webkit-backdrop-filter: none;
        }
        .bar-inner-label .inside-value-text.has-unit {
          gap: 2px;
        }
        .bar-inner-label .inside-value-text.tight-unit {
          gap: 0;
        }
        .bar-inner-label .inside-number {
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          background: transparent;
          padding: 0;
          border-radius: 0;
        }
        .bar-inner-label .inside-unit {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          font-size: 11px;
          font-weight: 400;
          color: rgba(255, 255, 255, 0.72);
          background: transparent;
          padding: 0;
          border-radius: 0;
        }
        .target-value-label {
          position: absolute;
          top: 100%;
          margin-top: 2px;
          font-size: var(--sbcp-target-label-font-size);
          line-height: 1;
          color: var(--marker-color, var(--secondary-text-color, #888));
          text-shadow:
            0 0 0.6px var(--marker-contrast-color),
            0 0 1.2px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent);
          background-color: var(--card-background-color, #fff);
          padding: 0 2px;
          border: 0;
          border-radius: 2px;
          box-shadow: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          box-sizing: border-box;
          pointer-events: none;
          z-index: 8;
          visibility: hidden;
        }
        .peak-value-label,
        .floor-value-label,
        .generic-value-label {
          position: absolute;
          font-size: var(--sbcp-target-label-font-size);
          line-height: 1;
          color: var(--marker-color, var(--secondary-text-color, #888));
          text-shadow:
            0 0 0.6px var(--marker-contrast-color),
            0 0 1.2px color-mix(in srgb, var(--marker-contrast-color) 78%, transparent);
          background-color: var(--card-background-color, #fff);
          padding: 0 2px;
          border: 0;
          border-radius: 2px;
          box-shadow: none;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          box-sizing: border-box;
          pointer-events: none;
          z-index: 8;
          visibility: hidden;
        }
        .generic-value-label[data-show-marker="false"] {
          pointer-events: auto;
          cursor: pointer;
        }
        .peak-value-label {
          bottom: 100%;
          margin-bottom: 1px;
        }
        .floor-value-label {
          top: 100%;
          margin-top: 2px;
        }
        .generic-value-label[data-lane="above"] {
          bottom: 100%;
          margin-bottom: 1px;
        }
        .generic-value-label[data-lane="below"] {
          top: 100%;
          margin-top: 2px;
        }
        .target-value-label[data-marker-hovered="true"],
        .peak-value-label[data-marker-hovered="true"],
        .floor-value-label[data-marker-hovered="true"],
        .generic-value-label[data-marker-hovered="true"] {
          z-index: 11;
        }
        .above-line {
          display: grid;
          grid-template-columns: var(--sbcp-icon-width) minmax(0, 1fr);
          column-gap: var(--sbcp-main-gap);
          min-width: 0;
          align-items: flex-end;
        }
        .above-line[data-hide-above-icon="true"],
        .above-line[data-above-density="compressed"] {
          grid-template-columns: minmax(0, 1fr);
        }
        .above-bar-label[data-hide-name="true"] .above-bar-label-name,
        .above-bar-label[data-priority-hide-name="true"] .above-bar-label-name,
        .above-line[data-above-density="compressed"] .above-icon-spacer {
          display: none;
        }
        .above-line[data-hide-above-icon="true"] .above-icon-spacer {
          display: none;
        }
        .above-icon-spacer {
          width: var(--sbcp-icon-width);
          min-width: 0;
        }
        .above-bar-label {
          flex: 1;
          min-width: 0;
          display: flex;
          justify-content: flex-start;
          align-items: center;
          gap: var(--sbcp-main-gap);
          margin-bottom: 2px;
          min-height: 16px;
        }
        .above-bar-label[data-hide-name="true"],
        .above-bar-label[data-priority-hide-name="true"] {
          gap: 0;
        }
        .above-bar-label-name {
          flex: 1 1 auto;
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          line-height: 1.15;
        }
        .above-bar-label-value {
          flex: 0 0 auto;
          margin-left: auto;
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          text-align: right;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
        }
        .hero-line {
          --sbcp-hero-min-value-size: 10px;
          --sbcp-hero-base-size: 84px;
          --sbcp-hero-compact-size: clamp(50px, calc(var(--sbcp-hero-base-size) * 0.89), 100px);
          --sbcp-hero-tight-size: clamp(42px, calc(var(--sbcp-hero-base-size) * 0.75), 84px);
          --sbcp-hero-dense-size: clamp(29px, calc(var(--sbcp-hero-base-size) * 0.52), 58px);
          --sbcp-hero-compressed-size: clamp(21px, calc(var(--sbcp-hero-base-size) * 0.38), 43px);
          --sbcp-hero-xs-size: clamp(15px, calc(var(--sbcp-hero-base-size) * 0.26), 29px);
          --sbcp-hero-fit-tight-size: clamp(15px, calc(var(--sbcp-hero-base-size) * 0.26), 29px);
          --sbcp-hero-fit-minimum-size: 12px;
          min-width: 0;
          margin-bottom: 0;
        }

        .hero-line[data-hero-size="small"] {
          --sbcp-hero-base-size: 56px;
        }

        .hero-line[data-hero-size="large"] {
          --sbcp-hero-base-size: 112px;
        }
        .hero-header {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, auto);
          align-items: baseline;
          column-gap: var(--sbcp-main-gap);
          min-width: 0;
          overflow: hidden;
          margin-bottom: clamp(2px, calc(var(--sbcp-row-height) * 0.08), 4px);
        }
        .row[data-marker-label-lane-above="true"] .hero-header {
          margin-bottom: calc(clamp(2px, calc(var(--sbcp-row-height) * 0.08), 4px) + 4px);
        }
        .row[data-marker-label-lane-above="false"] .hero-header {
          margin-bottom: 0;
        }
        .hero-header[data-hide-name="true"] .hero-label,
        .hero-header[data-priority-hide-name="true"] .hero-label {
          display: none;
        }
        .hero-header[data-hide-name="true"],
        .hero-header[data-priority-hide-name="true"] {
          grid-template-columns: minmax(0, 1fr);
        }
        .hero-header[data-hide-name="true"] .hero-value,
        .hero-header[data-priority-hide-name="true"] .hero-value {
          grid-column: 1 / -1;
          justify-self: stretch;
          width: 100%;
        }
        .hero-label {
          min-width: 0;
          font-size: 13px;
          font-weight: 500;
          color: var(--primary-text-color, #333);
          line-height: 1.15;
        }
        .hero-value {
          min-width: 0;
          max-width: 100%;
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          justify-self: end;
          overflow: hidden;
          font-size: var(--sbcp-hero-base-size);
          font-weight: 700;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          line-height: 0.95;
          text-align: right;
        }

        .hero-line[data-hero-density="compact"] .hero-value {
          font-size: var(--sbcp-hero-compact-size);
        }
        .hero-line[data-hero-density="tight"] .hero-value {
          font-size: var(--sbcp-hero-tight-size);
        }
        .hero-line[data-hero-density="dense"] .hero-value {
          font-size: var(--sbcp-hero-dense-size);
        }
        .hero-line[data-hero-density="compressed"] .hero-value {
          font-size: var(--sbcp-hero-compressed-size);
        }
        .hero-line[data-hero-density="xs"] .hero-value {
          font-size: var(--sbcp-hero-xs-size);
        }
        .hero-line[data-hero-value-fit="tight"] .hero-value {
          font-size: var(--sbcp-hero-fit-tight-size);
        }
        .hero-line[data-hero-value-fit="minimum"] .hero-value {
          font-size: var(--sbcp-hero-fit-minimum-size);
        }
        .hero-line[data-hero-value-fit="hidden"] .hero-value {
          display: none;
        }
        .hero-line[data-hide-hero-unit="true"] .hero-value .unit-group {
          display: none;
        }
        .hero-value .value-right-text {
          display: inline-flex;
          flex: 1 1 auto;
          justify-content: flex-end;
          gap: 4px;
          align-items: baseline;
          width: 100%;
          min-width: 0;
          max-width: 100%;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
        }
        .hero-value .value-right-text.tight-unit {
          gap: 2px;
        }
        .hero-value .value-right-number {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          line-height: 0.95;
        }
        .hero-value .unit-group {
          flex: 0 0 auto;
          align-self: baseline;
          line-height: 1;
          overflow: visible;
          text-overflow: clip;
        }
        .hero-value .unit {
          font-size: clamp(10px, 0.42em, 16px);
          font-weight: 500;
          color: var(--secondary-text-color, #888);
          line-height: 1;
          overflow: visible;
          text-overflow: clip;
        }
${barMarkerStyles}
        .value-right {
          position: relative;
          z-index: 10;
          --sbcp-value-extra-width: 0px;
          flex: 0 0 calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          min-width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          max-width: calc(var(--sbcp-value-width) + var(--sbcp-value-extra-width));
          height: var(--sbcp-row-height);
          text-align: right;
          font-size: 13px;
          font-weight: 600;
          color: var(--primary-text-color, #333);
          font-variant-numeric: tabular-nums;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          overflow: hidden;
          box-sizing: border-box;
          padding-right: 1px;
          min-width: 0;
        }
        .value-right-text {
          display: inline-flex;
          align-items: baseline;
          justify-content: flex-end;
          gap: 0;
          width: 100%;
          max-width: 100%;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
        }
        .main-line.off-mode .value-right {
          flex-shrink: 1;
        }
        .value-right-text.has-unit {
          gap: 2px;
        }
        .value-right-text.tight-unit {
          gap: 0;
        }
        .value-right-number {
          flex: 0 1 auto;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          line-height: 1.1;
        }
        .value-right .unit-group,
        .top-right-value .unit-group,
        .above-bar-label-value .unit-group {
          flex: 0 1 auto;
          display: inline-flex;
          align-items: baseline;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          line-height: 1.1;
        }
        .value-right .unit,
        .top-right-value .unit,
        .above-bar-label-value .unit {
          flex: 0 1 auto;
          min-width: 0;
          display: inline-block;
          overflow: hidden;
          text-overflow: clip;
          white-space: nowrap;
          font-size: 11px;
          font-weight: 400;
          color: var(--secondary-text-color, #888);
          line-height: 1.1;
        }
        .measure-layer {
          position: fixed;
          left: -9999px;
          top: -9999px;
          visibility: hidden;
          pointer-events: none;
          white-space: nowrap;
        }
        ${universalMessageStyles}
        ${stackAnnotationStyles}
      </style>

      <ha-card tabindex="-1">
        <div class="card">
          <div class="card-title" style="display:none;"></div>
          <div class="rows"></div>
          ${renderUniversalMessageArea()}
          <div class="measure-layer"></div>
        </div>
      </ha-card>
    `;
    this.shadowRoot.addEventListener('pointerover', this._boundMarkerPointerOver);
    this.shadowRoot.addEventListener('pointerout', this._boundMarkerPointerOut);
    initializeUniversalMessageArea(this.shadowRoot.querySelector('.sbcp-messages'));
    this._baseDomReady = true;
  }

  _render() {
    const cfg = this._config;
    this._ensureBaseDom();

    const titleEl = this.shadowRoot.querySelector('.card-title');
    if (titleEl) {
      if (cfg.title) {
        titleEl.textContent = cfg.title;
        titleEl.style.display = '';
      } else {
        titleEl.textContent = '';
        titleEl.style.display = 'none';
      }
    }

    this._setupResizeObserver();
    this._update();
    this._syncUniversalMessages();
    this._schedulePostLayoutDensityPass();
  }

  _restoreLegendPreferences() {
    if (!this._legendMode || this._legendMode === 'off') return false;
    const key = legendPreferenceKey(this);
    if (key === this._legendKey) return false;
    this._legendKey = key;
    const saved = key && readLegendPreferences(this, key);
    const open = saved?.open ?? (this._legendMode !== 'collapsed');
    const details = saved?.details ?? (this._legendMode === 'expanded');
    const active = this._legendSelection || this._legendHighlight;
    let changed = open !== this._legendOpen || details !== this._legendDetails || !!active;
    this._legendOpen = open;
    this._legendDetails = details;
    this._legendSelection = this._legendHighlight = null;
    if (active) this._highlightLegendEntry();
    for (const bar of this._renderBars) {
      const states = saved?.states.get(bar);
      if (states || bar.legendStates) changed = true;
      bar.legendStates = states;
    }
    return changed;
  }

  _setLegendGroup(bar, view, entries) {
    if (bar.legendStates && view) {
      for (const entry of entries) entry.state = bar.legendStates.get(entry.id);
      // Hide the glyph and its external label after resolving the anchor.
      // Target Paint, reserved lanes and Recorder consumers are independent.
      for (const marker of view.markers) {
        if (bar.legendStates.get(marker.id) === 'hidden') marker.visible = false;
      }
    }
    bar.legendGroup = entries?.length ? { id: bar.key, name: view.name, entries, primary: view.primary?.text } : null;
    if (this._legendHighlight?.key === bar.key && !entries?.some(item => item.id === this._legendHighlight.id)) {
      this._legendHighlight = null;
    }
    this._legendDirty = true;
  }

  _legendAction(action, key, id) {
    if (action === 'open' || action === 'close') {
      this._legendOpen = action === 'open';
      saveLegendPreferences(this);
      return;
    }
    if (action === 'details') {
      this._legendDetails = !this._legendDetails;
      this._legendHighlight = null;
      saveLegendPreferences(this);
    } else if (action === 'highlight') {
      this._legendHighlight = key ? { key, id } : null;
      this._highlightLegendEntry();
      return;
    } else {
      const bar = this._barsByKey.get(key);
      const entry = bar?.legendGroup?.entries.find(item => item.id === id);
      if (!entry) return;
      if (action === 'cycle') {
        const next = !entry.state ? 'hidden' : entry.state === 'hidden' && entry.kind === 'component' ? 'excluded' : null;
        const states = new Map(bar.legendStates);
        if (next) states.set(id, next);
        else states.delete(id);
        bar.legendStates = states.size ? states : undefined;
        saveLegendPreferences(this);
        this._update(null, new Set([key]));
        return;
      }
      const selected = this._legendSelection;
      this._legendSelection = selected?.key === key && selected.id === id ? null : { key, id };
    }
    this._syncLegend(this.shadowRoot.querySelector('.sbcp-messages'), true);
  }

  _highlightLegendEntry() {
    const active = this._legendHighlight ?? this._legendSelection;
    const bar = this._barsByKey.get(active?.key);
    const entry = bar?.legendGroup?.entries.find(item => item.id === active.id);
    const row = this._rowNodes.get(active?.key);
    let matches = [];
    if (entry && this._isOwnedNode(bar, row)) {
      // All selectors use internal declaration keys, never authored names.
      const selector = entry.id === 'peak' || entry.id === 'floor' ? `.${entry.id}-marker, .${entry.id}-value-label`
        : entry.kind === 'marker' ? `[data-marker-id="${entry.id}"]`
        : entry.kind === 'range' ? `.bar-range-outlines [data-layer="${entry.id}"]`
        : `[data-layer="${entry.layerId}"]`;
      matches = [...row.querySelectorAll(selector)];
    }
    for (const node of this.shadowRoot.querySelectorAll('[data-legend-highlight]')) {
      if (!matches.includes(node)) node.removeAttribute('data-legend-highlight');
    }
    for (const node of matches) node.toggleAttribute('data-legend-highlight', true);
  }

  _syncLegend(area, interaction = false) {
    this._legendDirty = false;
    const groups = [];
    for (const bar of this._displayBars) {
      const group = bar.legendGroup;
      if (!group) continue;
      if (this._legendDetails && bar.kind === 'stack' && !group.summary) {
        const { model } = this._stackViewCache.get(bar.config).view;
        group.summary = stackLegendSummary(model, bar.config.formatting.decimal, this._hass.locale);
      }
      groups.push(group);
    }
    const result = syncLegend(area, {
      groups, mode: this._legendMode, open: this._legendOpen, details: this._legendDetails, selection: this._legendSelection,
      measureWidth: (label, text) => this._measureTextWidthWithStyles(label, text),
      onAction: (action, key, id) => this._legendAction(action, key, id),
    });
    if (result?.fitPreview) this._schedulePostLayoutDensityPass();
    if (interaction || this._legendHighlight || this._legendSelection) this._highlightLegendEntry();
  }

  _syncUniversalMessages() {
    const diagnostics = {
      ...this._diagnostics,
      warnings: [
        ...(this._diagnostics?.warnings ?? []),
        ...[...this._historyDiagnostics.values()].flat(),
      ],
    };
    const area = this.shadowRoot.querySelector('.sbcp-messages');
    if (area && this._legendDirty) this._syncLegend(area);
    syncUniversalMessageArea(area, diagnostics);
  }

  _setupThemeObserver() {
    const document = this.ownerDocument;
    const view = document?.defaultView;
    const Observer = view?.MutationObserver;
    if (!document || typeof Observer !== 'function' || this._themeObserver) return;
    this._themeObserver = new Observer(() => this._scheduleThemeRefresh());
    const options = { attributes: true, attributeFilter: ['style', 'class', 'data-theme'] };
    let surface = this.shadowRoot.querySelector('ha-card') ?? this;
    while (surface) {
      this._themeObserver.observe(surface, options);
      surface = surface.assignedSlot ?? surface.parentElement ?? surface.getRootNode().host;
    }
  }

  /**
   * Observe only when Stack or Range markup needs sampled theme colours.
   * Live CSS-variable Paints alone do not require a refresh.
   */
  _updateThemeObserverState() {
    if (this.isConnected && this._barThemeReads.size) {
      this._setupThemeObserver();
      return;
    }
    this._themeObserver?.disconnect();
    this._themeObserver = null;
    if (this._themeFrame !== null) {
      this.ownerDocument.defaultView?.cancelAnimationFrame(this._themeFrame);
      this._themeFrame = null;
    }
  }

  _scheduleThemeRefresh() {
    if (!this.isConnected || !this._barThemeReads.size || this._themeFrame !== null) return;
    this._themeFrame = this.ownerDocument.defaultView?.requestAnimationFrame(() => {
      this._themeFrame = null;
      this._refreshThemeDependentViews();
    }) ?? null;
  }

  _recordBarThemeReads(config, colors, attached) {
    const hadReads = this._barThemeReads.has(config);
    if (colors.length) this._barThemeReads.set(config, { colors, attached });
    else this._barThemeReads.delete(config);
    if (hadReads !== Boolean(colors.length)) this._updateThemeObserverState();
  }

  _refreshThemeDependentViews() {
    if (!this.isConnected || !this._barThemeReads.size) return;
    const currentColors = new Map();
    const dirty = new Set();
    for (const [config, { colors, attached }] of this._barThemeReads) {
      const changed = !attached || colors.some(([expression, sampled]) => {
        if (!currentColors.has(expression)) currentColors.set(expression, resolveConcreteColor(expression, this));
        return currentColors.get(expression) !== sampled;
      });
      if (changed) dirty.add(config);
    }
    if (!dirty.size) return;
    for (const row of this.shadowRoot.querySelectorAll(LIVE_BAR_ROW_SELECTOR)) {
      const bar = this._descriptorForRow(row);
      if (!bar || !dirty.has(bar.config)) continue;
      if (bar.kind === 'stack') {
        this._stackViewCache.delete(bar.config);
        this._patchStackRow(row, bar);
      } else {
        this._patchRow(row, bar.config, getKnownState(this._hass.states, bar.config.entity));
      }
    }
    this._syncUniversalMessages();
  }

  _setupResizeObserver() {
    if (!this.isConnected || this._resizeObserver) return;
    const surface = this.shadowRoot.querySelector('ha-card');
    const card = this.shadowRoot.querySelector('.card');
    if (!surface || !card) return;

    const observer = new ResizeObserver(() => {
      if (!this.isConnected || this._resizeObserver !== observer) return;
      this._repositionAllTargetLabels();
      this._applyCompactTier();
      this._fitLegendPreview();
      this._schedulePostLayoutDensityPass();
    });
    this._resizeObserver = observer;
    this._applyCompactTier();
    observer.observe(surface);
    observer.observe(this);
  }

  _disconnectResizeObserver() {
    if (!this._resizeObserver) return;
    this._resizeObserver.disconnect();
    this._resizeObserver = null;
  }

  _isReliableWidth(width, minWidth = 16) {
    return Number.isFinite(width) && width >= minWidth;
  }

  _getHeroLabelReservedWidth(headerEl, labelEl, labelHidden) {
    if (labelHidden || !headerEl || !labelEl) return 0;

    const headerWidth = Math.floor(headerEl.getBoundingClientRect?.().width ?? 0);
    const naturalLabelWidth = Math.ceil(labelEl.scrollWidth || labelEl.getBoundingClientRect?.().width || 0);
    if (!this._isReliableWidth(headerWidth, 8) || !Number.isFinite(naturalLabelWidth) || naturalLabelWidth <= 0) {
      return 0;
    }

    return Math.min(naturalLabelWidth, headerWidth * 0.45);
  }

  _classifyCompactTier(width, currentTier = 'normal') {
    if (!this._isReliableWidth(width)) return currentTier || 'normal';
    if (width < 180) return 'compressed';
    if (width < 220) return 'dense';
    if (width < 280) return 'tight';
    if (width < 360) return 'compact';
    return 'normal';
  }

  _classifyLeftDensity(width, currentDensity = 'normal', naturalLabelWidth = Number.POSITIVE_INFINITY) {
    if (!this._isReliableWidth(width)) return currentDensity || 'normal';
    const densities = ['normal', 'compact', 'tight', 'dense', 'compressed'];
    let density = 'normal';
    if (width < 170) density = 'compressed';
    else if (width < 210) density = 'dense';
    else if (width < 255) density = 'tight';
    else if (width < 320) density = 'compact';

    const currentIndex = densities.indexOf(density);
    const relaxBy = Number.isFinite(naturalLabelWidth)
      ? (naturalLabelWidth <= 44 && width >= 205 ? 2 : naturalLabelWidth <= 72 && width >= 185 ? 1 : 0)
      : 0;
    return densities[Math.max(0, currentIndex - relaxBy)];
  }

  _classifyRowDensity(width, currentDensity = 'normal') {
    if (!this._isReliableWidth(width)) return currentDensity || 'normal';
    if (width < 150) return 'compressed';
    if (width < 190) return 'dense';
    if (width < 245) return 'tight';
    if (width < 300) return 'compact';
    return 'normal';
  }

  _schedulePostLayoutDensityPass() {
    if (!this.isConnected) return;
    if (this._densityPassScheduled) {
      this._densityPassDirty = true;
      return;
    }
    this._densityPassScheduled = true;
    this._densityPassFrame = requestAnimationFrame(() => {
      this._densityPassScheduled = false;
      this._densityPassFrame = null;
      const runAgain = this._densityPassDirty;
      this._densityPassDirty = false;
      if (!this.isConnected) return;

      const surface = this.shadowRoot?.querySelector('ha-card');
      const width = surface?.getBoundingClientRect().width ?? 0;
      if (!this._isReliableWidth(width)) {
        if (this._densityPassRetries < 4) {
          this._densityPassRetries += 1;
          this._schedulePostLayoutDensityPass();
        }
        return;
      }

      this._densityPassRetries = 0;
      this._applyCompactTier();
      this._runPostLayoutPasses();

      if (runAgain) {
        this._schedulePostLayoutDensityPass();
      }
    });
  }

  _applyCompactTier() {
    if (!this.shadowRoot) return;
    const surface = this.shadowRoot.querySelector('ha-card');
    const card = this.shadowRoot.querySelector('.card');
    if (!surface || !card) return;
    const width = surface.getBoundingClientRect().width;
    if (!this._isReliableWidth(width)) {
      this._schedulePostLayoutDensityPass();
      if (!card.dataset.compact) card.dataset.compact = 'normal';
      return;
    }
    card.dataset.compact = this._classifyCompactTier(width, card.dataset.compact);
  }

  _applyLeftModeDensity(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.main-line.left-mode').forEach(mainLine => {
      const width = mainLine.getBoundingClientRect().width;
      if (!this._isReliableWidth(width)) {
        this._schedulePostLayoutDensityPass();
        if (!mainLine.dataset.leftDensity) mainLine.dataset.leftDensity = 'normal';
        return;
      }

      const labelText = mainLine.querySelector('.label-left-text');
      const text = (labelText?.textContent || '').trim();
      const naturalLabelWidth = labelText
        ? this._measureTextWidthWithStyles(labelText, text) || labelText.scrollWidth
        : Number.POSITIVE_INFINITY;
      const density = this._classifyLeftDensity(width, mainLine.dataset.leftDensity, naturalLabelWidth);
      mainLine.dataset.leftDensity = density;
    });
  }

  _applyInsideLabelDensity(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.bar-inner-label').forEach(innerLabel => {
      const track = innerLabel.closest('.bar-track');
      const mainLine = innerLabel.closest('.main-line');
      const nameEl = innerLabel.querySelector('.inside-name');
      const valueEl = innerLabel.querySelector('.inside-value');
      if (!track || !nameEl || !valueEl) return;

      const display = this._decodeDataAttr(valueEl.dataset.display || valueEl.textContent || '');
      const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
      valueEl.dataset.valueFit = 'normal';
      innerLabel.dataset.valueFit = 'normal';
      const fullWidth = this._measureInsideValueMarkupWidth(valueEl, display, unit, false);
      const numberWidth = this._measureInsideValueMarkupWidth(valueEl, display, unit, true);
      const rowWidth = mainLine?.getBoundingClientRect?.().width ?? 0;
      const rowDensity = this._isReliableWidth(rowWidth)
        ? this._classifyRowDensity(rowWidth, mainLine?.dataset?.rowDensity)
        : (mainLine?.dataset?.rowDensity || 'normal');
      const iconWrap = mainLine?.querySelector?.('.icon-wrap') ?? null;
      const gutter = mainLine?.querySelector?.('.label-gutter') ?? null;
      const iconReserve = iconWrap
        ? this._getLeftModeIconWidth(iconWrap, mainLine) + this._getLeftModeGap(mainLine)
        : gutter ? this._getLeftModeIconWidth(gutter, mainLine) + this._getLeftModeGap(mainLine) : 0;
      const minimum = this._getLeftModeBarMinWidth(mainLine);
      const withIconWidth = this._isReliableWidth(rowWidth)
        ? Math.max(minimum, rowWidth - iconReserve)
        : track.getBoundingClientRect().width;
      const withoutIconWidth = this._isReliableWidth(rowWidth)
        ? Math.max(minimum, rowWidth)
        : withIconWidth + iconReserve;
      const nameText = (nameEl.textContent || '').trim();
      const nameWidth = this._measureTextWidthWithStyles(nameEl, nameText) || nameEl.scrollWidth;

      const candidate = (trackWidth) => {
        const density = rowDensity === 'compressed' ? 'compressed'
          : this._classifyInsideDensity(trackWidth, fullWidth);
        innerLabel.dataset.insideDensity = density;
        innerLabel.dataset.valueFit = 'normal';
        valueEl.dataset.valueFit = 'normal';
        const padding = this._getNumericStyleValue(innerLabel, 'padding-left', 0)
          + this._getNumericStyleValue(innerLabel, 'padding-right', 0);
        let cap = Math.max(0, trackWidth - padding);
        const hideUnit = !!unit && fullWidth > cap;
        let readingWidth = hideUnit ? numberWidth : fullWidth;
        let valueFit = 'normal';
        if (readingWidth > cap) {
          // Compact existing pill padding before giving up a physically fitting number.
          valueFit = 'compact';
          innerLabel.dataset.valueFit = valueFit;
          valueEl.dataset.valueFit = valueFit;
          cap = Math.max(0, trackWidth - this._getNumericStyleValue(innerLabel, 'padding-left', 0)
            - this._getNumericStyleValue(innerLabel, 'padding-right', 0));
          readingWidth = this._measureInsideValueMarkupWidth(valueEl, display, unit, true);
        }
        const hideValue = readingWidth > cap;
        const gap = hideValue ? 0 : this._getNumericStyleValue(innerLabel, 'gap', 0);
        const nameShare = density === 'compact' ? 0.56 : density === 'tight' ? 0.48 : 0.6;
        const availableNameWidth = Math.max(0,
          Math.min(cap * nameShare, cap - (hideValue ? 0 : Math.ceil(readingWidth)) - gap));
        let hideName = density === 'dense' || density === 'compressed';
        if (nameText && nameWidth > 0) {
          const usefulWidth = this._getInsideUsefulNameWidth(nameEl, nameText, nameWidth);
          const visibleChars = this._measureVisibleLabelCharacters(nameEl, nameText, availableNameWidth);
          hideName = availableNameWidth < usefulWidth
            || (nameWidth > availableNameWidth + 1 && visibleChars < Math.min(4, nameText.length));
        }
        return { density, valueFit, hideUnit, hideValue, hideName,
          rank: hideValue ? 3 : valueFit === 'compact' ? 2 : hideUnit ? 1 : 0 };
      };

      let hideIcon = rowDensity === 'dense' || rowDensity === 'compressed';
      let chosen = candidate(hideIcon ? withoutIconWidth : withIconWidth);
      if (iconWrap && !hideIcon) {
        const withoutIcon = candidate(withoutIconWidth);
        if (withoutIcon.rank < chosen.rank
          || (withoutIcon.rank === chosen.rank && chosen.hideName && !withoutIcon.hideName)) {
          hideIcon = true;
          chosen = withoutIcon;
        }
      }
      innerLabel.dataset.insideDensity = chosen.density;
      innerLabel.dataset.valueFit = chosen.valueFit;
      innerLabel.dataset.hideName = chosen.hideName ? 'true' : 'false';
      valueEl.dataset.valueFit = chosen.valueFit;
      valueEl.dataset.hideUnit = chosen.hideUnit ? 'true' : 'false';
      valueEl.dataset.hideValue = chosen.hideValue ? 'true' : 'false';
      if (mainLine) mainLine.dataset.hideInsideIcon = hideIcon ? 'true' : 'false';
    });
  }

  _classifyInsideDensity(trackWidth, valueWidth) {
    if (trackWidth < Math.max(72, valueWidth + 12)) return 'compressed';
    if (trackWidth < valueWidth + 56) return 'dense';
    if (trackWidth < valueWidth + 92) return 'tight';
    if (trackWidth < valueWidth + 128) return 'compact';
    return 'normal';
  }

  _applyRowDensity(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.main-line').forEach(mainLine => {
      const width = mainLine.getBoundingClientRect().width;
      if (!this._isReliableWidth(width)) {
        this._schedulePostLayoutDensityPass();
        if (!mainLine.dataset.rowDensity) mainLine.dataset.rowDensity = 'normal';
        return;
      }
      mainLine.dataset.rowDensity = this._classifyRowDensity(width, mainLine.dataset.rowDensity);
    });
  }

  _applyAboveLabelDensity(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.above-line, .hero-line').forEach(aboveLine => {
      const label = aboveLine.querySelector('.above-bar-label, .hero-header');
      if (!label) return;
      const isHeroLine = aboveLine.classList.contains('hero-line');
      const width = isHeroLine
        ? this._getHeroDensityWidth(aboveLine)
        : label.getBoundingClientRect().width;
      let density = 'normal';
      if (width < 90) density = 'xs';
      else if (width < 110) density = 'compressed';
      else if (width < 150) density = 'dense';
      else if (width < 210) density = 'tight';
      else if (width < 280) density = 'compact';
      if (isHeroLine) {
        aboveLine.dataset.heroDensity = density;
        label.dataset.hideName = density === 'dense' || density === 'compressed' || density === 'xs' ? 'true' : 'false';
        aboveLine.dataset.hideHeroIcon = density === 'compressed' || density === 'xs' ? 'true' : 'false';
        return;
      }
      aboveLine.dataset.aboveDensity = density;
      const labelText = typeof label.querySelector === 'function' ? label.querySelector('.above-bar-label-name') : null;
      const valueEl = typeof label.querySelector === 'function' ? label.querySelector('.above-bar-label-value') : null;
      const display = this._decodeDataAttr(valueEl?.dataset?.display || '');
      const unit = this._decodeDataAttr(valueEl?.dataset?.unit || '');
      const row = aboveLine.closest?.('.row');
      const mainLine = row?.querySelector?.('.main-line.above-mode');
      const rowDensity = mainLine?.dataset?.rowDensity || 'normal';
      const iconWrap = mainLine?.querySelector?.('.icon-wrap') ?? null;
      const iconRect = iconWrap?.getBoundingClientRect?.();
      const iconStyle = iconWrap && typeof getComputedStyle === 'function'
        ? getComputedStyle(iconWrap)
        : null;
      const mainIconVisible = !!iconWrap
        && rowDensity !== 'compressed'
        && iconStyle?.display !== 'none'
        && (iconRect?.width ?? 0) > 0
        && (iconRect?.height ?? 0) > 0;
      const gutter = mainLine?.querySelector?.('.label-gutter') ?? null;
      const gutterRect = gutter?.getBoundingClientRect?.();
      const gutterStyle = gutter && typeof getComputedStyle === 'function'
        ? getComputedStyle(gutter)
        : null;
      const gutterVisible = !!gutter
        && rowDensity !== 'compressed'
        && gutterStyle?.display !== 'none'
        && (gutterRect?.width ?? 0) > 0
        && (gutterRect?.height ?? 0) > 0;
      const columnVisible = mainIconVisible || gutterVisible;
      let hideName = density === 'dense' || density === 'compressed';
      let hideSpacer = !columnVisible;

      if (labelText && valueEl && display) {
        const rowStack = aboveLine.closest?.('.row-stack');
        const lineWidth = rowStack?.getBoundingClientRect?.().width
          ?? aboveLine.getBoundingClientRect?.().width
          ?? width;
        const spacerEl = typeof aboveLine.querySelector === 'function' ? aboveLine.querySelector('.above-icon-spacer') : null;
        const gutterWidth = gutterVisible ? this._getLeftModeIconWidth(gutter, mainLine) : 0;
        const spacerWidth = mainIconVisible ? iconRect.width : gutterWidth;
        const lineGap = spacerEl ? this._getNumericStyleValue(aboveLine, 'gap', 0) : 0;
        const labelGap = this._getNumericStyleValue(aboveLine, '--sbcp-main-gap', this._getLeftModeGap(aboveLine));
        const fullValueWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, false) + 2);
        const valueOnlyWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, true) + 2);
        const text = (labelText.textContent || '').trim();
        const spacerReserve = columnVisible && spacerWidth > 0 ? spacerWidth + lineGap : 0;
        const nameWidth = this._measureTextWidthWithStyles(labelText, text) || labelText.scrollWidth || 0;
        const withNameBudget = Math.max(0, lineWidth - spacerReserve - labelGap);
        const fitsWithName = (valueWidth, budget = withNameBudget) => {
          const visibleWidth = Math.max(0, budget - valueWidth);
          const visibleChars = this._measureVisibleLabelCharacters(labelText, text, visibleWidth);
          return !this._shouldHideLeftLabel(text, nameWidth, visibleWidth, visibleChars);
        };
        const availableValueOnly = Math.max(0, lineWidth);

        let hideUnit = false;
        if (fullValueWidth <= withNameBudget && fitsWithName(fullValueWidth)) {
          hideName = false;
          hideSpacer = !columnVisible;
        } else if (fullValueWidth <= availableValueOnly) {
          // Header alignment and name yield before a unit that fits the full header.
          hideName = !fitsWithName(fullValueWidth, lineWidth - labelGap);
          hideSpacer = true;
        } else if (valueOnlyWidth <= withNameBudget && fitsWithName(valueOnlyWidth)) {
          hideName = false;
          hideUnit = !!unit;
          hideSpacer = !columnVisible;
        } else if (fitsWithName(valueOnlyWidth, lineWidth - labelGap)) {
          hideName = false;
          hideSpacer = true;
          hideUnit = !!unit;
        } else {
          hideName = true;
          hideSpacer = true;
          hideUnit = !!unit && fullValueWidth > availableValueOnly;
        }

        valueEl.dataset.hideUnit = hideUnit ? 'true' : 'false';
      } else if (valueEl) {
        valueEl.dataset.hideUnit = 'false';
      }

      label.dataset.hideName = hideName ? 'true' : 'false';
      aboveLine.dataset.hideAboveIcon = hideSpacer ? 'true' : 'false';
    });
  }

  _getHeroDensityWidth(heroLine) {
    const row = heroLine?.closest?.('.row');
    const rowStack = heroLine?.closest?.('.row-stack');
    const mainLine = rowStack?.querySelector?.('.main-line.hero-mode');
    const barWrap = mainLine?.querySelector?.('.bar-wrap');

    const candidates = [
      row?.getBoundingClientRect?.().width,
      rowStack?.getBoundingClientRect?.().width,
      mainLine?.getBoundingClientRect?.().width,
      barWrap?.getBoundingClientRect?.().width,
      heroLine?.getBoundingClientRect?.().width,
    ];

    for (const width of candidates) {
      if (this._isReliableWidth(width, 8)) return width;
    }

    return 0;
  }

  _measureHeroValueWidth(heroLine, valueEl, valueFit = 'normal', hideUnit = false) {
    const layer = this.shadowRoot?.querySelector('.measure-layer');
    if (!layer || !heroLine || !valueEl) return 0;

    const display = this._decodeDataAttr(valueEl.dataset.display || valueEl.textContent || '');
    const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
    if (!display) return 0;

    const wrapper = document.createElement('div');
    wrapper.className = 'hero-line';
    wrapper.dataset.heroSize = heroLine.dataset.heroSize || 'medium';
    wrapper.dataset.heroDensity = heroLine.dataset.heroDensity || 'normal';
    wrapper.dataset.heroValueFit = valueFit;
    wrapper.dataset.hideHeroUnit = hideUnit ? 'true' : 'false';
    wrapper.style.display = 'inline-block';
    setStyleIfChanged(
      wrapper,
      '--sbcp-hero-base-size',
      heroLine.style?.getPropertyValue?.('--sbcp-hero-base-size') || null
    );

    const measureValue = document.createElement('span');
    measureValue.className = 'hero-value';
    measureValue.dataset.display = valueEl.dataset.display || '';
    measureValue.dataset.unit = valueEl.dataset.unit || '';
    measureValue.innerHTML = this._formatRightValueMarkup(display, unit, hideUnit);
    measureValue.style.display = 'inline-flex';
    measureValue.style.flex = '0 0 auto';
    measureValue.style.width = 'auto';
    measureValue.style.minWidth = '0';
    measureValue.style.maxWidth = 'none';
    measureValue.style.justifyContent = 'flex-start';
    measureValue.style.justifySelf = 'start';
    measureValue.style.overflow = 'visible';

    const text = measureValue.querySelector('.value-right-text');
    if (text) {
      text.style.display = 'inline-flex';
      text.style.flex = '0 0 auto';
      text.style.width = 'auto';
      text.style.minWidth = '0';
      text.style.maxWidth = 'none';
      text.style.justifyContent = 'flex-start';
      text.style.overflow = 'visible';
    }

    const number = measureValue.querySelector('.value-right-number');
    if (number) {
      number.style.flex = '0 0 auto';
      number.style.minWidth = '0';
      number.style.overflow = 'visible';
      number.style.textOverflow = 'clip';
    }

    const unitGroup = measureValue.querySelector('.unit-group');
    if (unitGroup) {
      unitGroup.style.flex = '0 0 auto';
      unitGroup.style.minWidth = '0';
      unitGroup.style.overflow = 'visible';
    }

    wrapper.appendChild(measureValue);
    layer.replaceChildren(wrapper);

    return Math.max(
      Math.ceil(measureValue.getBoundingClientRect?.().width ?? 0),
      Math.ceil(measureValue.scrollWidth || 0),
      Math.ceil(text?.getBoundingClientRect?.().width ?? text?.scrollWidth ?? 0),
      Math.ceil(number?.getBoundingClientRect?.().width ?? number?.scrollWidth ?? 0),
      Math.ceil(unitGroup?.getBoundingClientRect?.().width ?? unitGroup?.scrollWidth ?? 0),
    );
  }

  _applyHeroValueFit(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.hero-line').forEach(heroLine => {
      const headerEl = heroLine.querySelector('.hero-header');
      const labelEl = heroLine.querySelector('.hero-label');
      const valueEl = heroLine.querySelector('.hero-value');
      const unitGroup = heroLine.querySelector('.unit-group');
      if (!headerEl || !valueEl) return;

      heroLine.dataset.hideHeroUnit = 'false';
      heroLine.dataset.heroValueFit = 'normal';
      delete headerEl.dataset.priorityHideName;

      const headerWidth = Math.floor(headerEl.getBoundingClientRect?.().width ?? 0);
      if (!this._isReliableWidth(headerWidth, 8)) {
        this._schedulePostLayoutDensityPass();
        return;
      }

      const hasUnit = !!unitGroup && unitGroup.textContent.trim().length > 0;
      const labelHiddenByDensity = headerEl.dataset.hideName === 'true';
      const visibleLabelGap = !labelHiddenByDensity && labelEl ? this._getNumericStyleValue(headerEl, 'column-gap', 0) : 0;
      const valueWidth = (valueFit = 'normal', hideUnit = false) => this._measureHeroValueWidth(heroLine, valueEl, valueFit, hideUnit);
      const availableWithLabel = Math.max(0, headerWidth - visibleLabelGap - 4);
      const availableWithoutLabel = Math.max(0, headerWidth - 4);

      if (!this._isReliableWidth(availableWithoutLabel, 8)) {
        heroLine.dataset.hideHeroUnit = hasUnit ? 'true' : 'false';
        heroLine.dataset.heroValueFit = 'minimum';
        this._schedulePostLayoutDensityPass();
        return;
      }

      if (valueWidth('normal', false) <= availableWithLabel) return;

      if (!labelHiddenByDensity && labelEl) {
        headerEl.dataset.priorityHideName = 'true';
        if (valueWidth('normal', false) <= availableWithoutLabel) return;
      }

      if (hasUnit) {
        // Keep the complete reading through the existing readable fitting sizes.
        for (const fit of ['tight', 'minimum']) {
          const readingWidth = valueWidth(fit, false);
          if (readingWidth <= availableWithoutLabel) {
            heroLine.dataset.heroValueFit = fit;
            if (!labelHiddenByDensity && labelEl) {
              const text = (labelEl.textContent || '').trim();
              const nameWidth = this._measureTextWidthWithStyles(labelEl, text);
              const availableName = Math.max(0, availableWithLabel - readingWidth);
              if (!this._shouldHideLeftLabel(text, nameWidth, availableName,
                this._measureVisibleLabelCharacters(labelEl, text, availableName))) {
                delete headerEl.dataset.priorityHideName;
              }
            }
            return;
          }
        }
        heroLine.dataset.hideHeroUnit = 'true';
        if (valueWidth('normal', true) <= availableWithoutLabel) return;
      }

      heroLine.dataset.heroValueFit = 'tight';
      if (valueWidth('tight', hasUnit) <= availableWithoutLabel) return;

      heroLine.dataset.heroValueFit = 'minimum';
      if (valueWidth('minimum', hasUnit) <= availableWithoutLabel) return;

      heroLine.dataset.heroValueFit = 'hidden';
    });
  }

  _measureValueMarkupWidth(valueEl, display, unit, hideUnit) {
    const layer = this.shadowRoot?.querySelector('.measure-layer');
    if (!layer || !valueEl) return 0;
    const clone = valueEl.cloneNode(false);
    clone.removeAttribute('data-hide-unit');
    clone.style.removeProperty('--sbcp-value-extra-width');
    clone.style.width = 'auto';
    clone.style.minWidth = '0';
    clone.style.maxWidth = 'none';
    clone.style.flex = '0 0 auto';
    clone.innerHTML = this._formatRightValueMarkup(display, unit, hideUnit);
    layer.replaceChildren(clone);
    return clone.scrollWidth;
  }

  _measureInsideValueMarkupWidth(valueEl, display, unit, hideUnit = false) {
    const layer = this.shadowRoot?.querySelector('.measure-layer');
    if (!layer || !valueEl) return valueEl?.scrollWidth || 0;
    const clone = valueEl.cloneNode(false);
    clone.style.width = 'auto';
    clone.style.minWidth = '0';
    clone.style.maxWidth = 'none';
    clone.style.flex = '0 0 auto';
    clone.style.overflow = 'visible';
    clone.style.textOverflow = 'clip';
    clone.style.whiteSpace = 'nowrap';
    clone.innerHTML = this._formatInsideValueMarkup(display, unit, hideUnit);
    // Reproduce the actual Inside typography and pill padding in the measuring layer.
    clone.removeAttribute('data-hide-value');
    const wrapper = document.createElement('div');
    wrapper.className = 'bar-inner-label';
    wrapper.style.cssText = 'position:static;display:block;padding:0';
    wrapper.appendChild(clone);
    layer.replaceChildren(wrapper);
    return clone.getBoundingClientRect().width;
  }

  _measureTextWidthWithStyles(sourceEl, text) {
    const layer = this.shadowRoot?.querySelector('.measure-layer');
    if (!layer || !sourceEl) return 0;
    const clone = sourceEl.cloneNode(false);
    clone.removeAttribute('hidden');
    clone.textContent = text;
    clone.style.width = 'auto';
    clone.style.minWidth = '0';
    clone.style.maxWidth = 'none';
    clone.style.flex = '0 0 auto';
    clone.style.overflow = 'visible';
    clone.style.textOverflow = 'clip';
    clone.style.whiteSpace = 'nowrap';
    layer.replaceChildren(clone);
    return clone.scrollWidth;
  }

  _measureVisibleLabelCharacters(labelTextEl, text, visibleWidth) {
    if (!labelTextEl || !text || !Number.isFinite(visibleWidth) || visibleWidth <= 0) return 0;
    const ellipsisWidth = this._measureTextWidthWithStyles(labelTextEl, '...');
    const availableTextWidth = Math.max(0, visibleWidth - ellipsisWidth);
    if (availableTextWidth <= 0) return 0;

    let low = 0;
    let high = text.length;
    while (low < high) {
      const mid = Math.ceil((low + high) / 2);
      const width = this._measureTextWidthWithStyles(labelTextEl, text.slice(0, mid));
      if (width <= availableTextWidth) {
        low = mid;
      } else {
        high = mid - 1;
      }
    }
    return low;
  }

  _shouldHideLeftLabel(text, fullWidth, visibleWidth, visibleChars) {
    if (!text) return false;
    if (!Number.isFinite(fullWidth) || !Number.isFinite(visibleWidth)) return false;
    const truncated = fullWidth > visibleWidth + 1;
    return truncated && visibleChars < 5;
  }

  _getInsideUsefulNameWidth(labelTextEl, text, fullWidth = NaN) {
    if (!text) return 0;
    const naturalWidth = Number.isFinite(fullWidth) && fullWidth > 0
      ? fullWidth
      : this._measureTextWidthWithStyles(labelTextEl, text);
    const usefulChars = text.slice(0, Math.min(5, text.length));
    const usefulWidth = this._measureTextWidthWithStyles(labelTextEl, usefulChars)
      + this._measureTextWidthWithStyles(labelTextEl, '...');
    const minUsefulWidth = Math.max(36, Math.min(44, usefulWidth || 0));
    return Math.min(naturalWidth || minUsefulWidth, minUsefulWidth);
  }

  _applyValueWidthReservation(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.value-right').forEach(valueEl => {
      const display = this._decodeDataAttr(valueEl.dataset.display || '');
      const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
      if (!display) {
        valueEl.style.setProperty('--sbcp-value-extra-width', '0px');
        return;
      }

      const getStyle =
        (typeof globalThis.getComputedStyle === 'function' && globalThis.getComputedStyle.bind(globalThis))
        || (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function' && window.getComputedStyle.bind(window))
        || (valueEl?.ownerDocument?.defaultView?.getComputedStyle?.bind(valueEl.ownerDocument.defaultView));
      if (!getStyle) return;
      const style = getStyle(valueEl);
      const baseWidth = parseFloat(style.getPropertyValue('--sbcp-value-width')) || valueEl.clientWidth || 0;
      const fullWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, false) + 2);
      const mainLine = valueEl.closest('.main-line');
      let desiredWidth = fullWidth;

      if (mainLine?.classList.contains('off-mode')) {
        const barWrap = mainLine.querySelector('.bar-wrap');
        const iconWrap = mainLine.querySelector('.icon-wrap');
        const gutter = mainLine.querySelector('.label-gutter');
        mainLine.dataset.hideOffIcon = 'false';
        const gap = parseFloat(getStyle(mainLine).gap) || 0;
        const rowWidth = mainLine.getBoundingClientRect?.().width ?? 0;
        const minimumRail = parseFloat(getStyle(barWrap).minWidth) || 0;
        const iconVisible = iconWrap && getStyle(iconWrap).display !== 'none';
        const gutterVisible = gutter && getStyle(gutter).display !== 'none';
        const iconWidth = iconVisible ? this._getLeftModeIconWidth(iconWrap, mainLine) : 0;
        const gutterWidth = gutterVisible ? this._getLeftModeIconWidth(gutter, mainLine) : 0;
        const columnVisible = iconVisible || gutterVisible;
        const columnWidth = iconVisible ? iconWidth : gutterWidth;
        const withoutIcon = Math.max(0, rowWidth - minimumRail - gap);
        const withIcon = Math.max(0, columnVisible
          ? rowWidth - columnWidth - minimumRail - 2 * gap
          : withoutIcon);
        const numberWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, true) + 2);
        const hideIcon = columnVisible && (
          rowWidth < columnWidth + minimumRail + 2 * gap
          || (fullWidth > withIcon && fullWidth <= withoutIcon)
          || (numberWidth > withIcon && numberWidth <= withoutIcon)
        );
        mainLine.dataset.hideOffIcon = hideIcon ? 'true' : 'false';
        const availableWidth = hideIcon ? withoutIcon : withIcon;
        if (availableWidth > 0) {
          const readableWidth = fullWidth <= availableWidth ? fullWidth : numberWidth;
          desiredWidth = Math.min(readableWidth, availableWidth);
        }
      }

      const extraWidth = Math.max(0, desiredWidth - baseWidth);
      valueEl.style.setProperty('--sbcp-value-extra-width', `${extraWidth}px`);
    });
  }

  _applyValueVisibility(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.value-right, .above-bar-label-value').forEach(valueEl => {
      const display = this._decodeDataAttr(valueEl.dataset.display || '');
      const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
      let hideUnit = valueEl.dataset.hideUnit === 'true';
      const isAboveValue = valueEl.classList?.contains('above-bar-label-value');

      if (!isAboveValue && display) {
        const availableWidth = valueEl.getBoundingClientRect?.().width ?? valueEl.clientWidth ?? 0;
        const fullValueWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, false) + 2);
        hideUnit = !!unit && availableWidth > 0 ? fullValueWidth > availableWidth : false;
        valueEl.dataset.hideUnit = hideUnit ? 'true' : 'false';
      }

      const nextMarkup = this._formatRightValueMarkup(display, unit, hideUnit);
      if (valueEl.innerHTML !== nextMarkup) valueEl.innerHTML = nextMarkup;
    });

    root.querySelectorAll('.inside-value').forEach(valueEl => {
      const display = this._decodeDataAttr(valueEl.dataset.display || '');
      const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
      const hideUnit = valueEl.dataset.hideUnit === 'true';
      const hideValue = valueEl.dataset.hideValue === 'true';

      if (!hideValue && !display) return;
      if (!valueEl.dataset.hideUnit) valueEl.dataset.hideUnit = 'false';
      if (!valueEl.dataset.hideValue) valueEl.dataset.hideValue = 'false';
      const nextMarkup = this._formatInsideValueMarkup(display, unit, hideUnit);
      if (valueEl.innerHTML !== nextMarkup) {
        valueEl.innerHTML = nextMarkup;
      }
    });
  }

  _getMinimumBarShare() {
    return 0.5;
  }

  _getMinimumBarShareHysteresis() {
    return 0.02;
  }

  _getTopValueEnableShare() {
    return this._getMinimumBarShare() - this._getMinimumBarShareHysteresis();
  }

  _getTopValueDisableShare() {
    return this._getMinimumBarShare() + this._getMinimumBarShareHysteresis();
  }

  _getNumericStyleValue(el, propertyName, fallback = 0) {
    if (!el) return fallback;
    try {
      const value = parseFloat(getComputedStyle(el).getPropertyValue(propertyName));
      return Number.isFinite(value) ? value : fallback;
    } catch (_err) {
      return fallback;
    }
  }

  _getLeftModeGap(mainLine) {
    const computedGap = this._getNumericStyleValue(mainLine, 'gap', NaN);
    if (Number.isFinite(computedGap)) return computedGap;
    const density = mainLine?.dataset?.rowDensity || 'normal';
    if (density === 'tight') return 7;
    if (density === 'dense' || density === 'compressed') return 6;
    return 8;
  }

  _getLeftModeBarMinWidth(mainLine) {
    const computedMin = this._getNumericStyleValue(mainLine, '--sbcp-bar-min-width', NaN);
    if (Number.isFinite(computedMin)) return computedMin;
    const density = mainLine?.dataset?.leftDensity || 'normal';
    if (density === 'compact') return 52;
    if (density === 'tight') return 48;
    if (density === 'dense') return 44;
    if (density === 'compressed') return 40;
    return 56;
  }

  _getLeftModeIconWidth(iconWrap, mainLine) {
    const measured = iconWrap?.getBoundingClientRect?.().width;
    if (this._isReliableWidth(measured, 1)) return measured;
    const computed = this._getNumericStyleValue(iconWrap || mainLine, '--sbcp-icon-width', NaN);
    if (Number.isFinite(computed)) return computed;
    const density = mainLine?.dataset?.leftDensity || 'normal';
    if (density === 'compact') return 26;
    if (density === 'tight') return 24;
    if (density === 'dense') return 23;
    if (density === 'compressed') return 22;
    return 28;
  }

  _getReservedInlineValueWidth(valueEl) {
    if (!valueEl) return 0;
    const display = this._decodeDataAttr(valueEl.dataset.display || '');
    const unit = this._decodeDataAttr(valueEl.dataset.unit || '');
    const baseWidth = this._getNumericStyleValue(valueEl, '--sbcp-value-width', valueEl.clientWidth || 0);
    const inlineExtra = parseFloat(valueEl.style?.getPropertyValue?.('--sbcp-value-extra-width') || valueEl.style?.['--sbcp-value-extra-width'] || '0');
    const extraWidth = Number.isFinite(inlineExtra)
      ? inlineExtra
      : this._getNumericStyleValue(valueEl, '--sbcp-value-extra-width', 0);
    const reservedWidth = Math.max(0, baseWidth + extraWidth);
    if (!display) return reservedWidth;
    const fullMarkupWidth = Math.ceil(this._measureValueMarkupWidth(valueEl, display, unit, false) + 2);
    return Math.max(reservedWidth, fullMarkupWidth);
  }

  /**
   * Icon columns are a shared horizontal rail. When any row in a label mode
   * displays an icon, rows without one reserve the same gutter so entity and
   * stack bars start at the same x position.
   */
  _getIconGutterModes() {
    const config = this._config;
    const hass = this._hass;
    if (this._iconGutterCache?.config === config && this._iconGutterCache.hass === hass) {
      return this._iconGutterCache.modes;
    }
    const modes = new Set();
    // Ordinary-only cards keep their released per-row icon layout. The shared
    // rail is needed when any renderable Stack row must align with entity rows.
    const stackModes = new Set(['actual', 'proportional']);
    const hasStack = (config?.stacks ?? []).some(stack => stackModes.has(stack?.mode));
    if (!hasStack) {
      this._iconGutterCache = { config, hass, modes };
      return modes;
    }
    for (const stack of config?.stacks ?? []) {
      if (!stackModes.has(stack?.mode)) continue;
      if (stack.icon && stack.icon !== false) {
        modes.add(stack.layout?.label?.position ?? stack.label_position ?? 'above');
      }
    }
    for (const entity of config?.entities ?? []) {
      const stateObj = getKnownState(hass?.states, entity.entity);
      if (stateObj && resolveEntityIcon(entity, stateObj)) {
        modes.add(entity.layout?.label?.position ?? 'left');
      }
    }
    this._iconGutterCache = { config, hass, modes };
    return modes;
  }

  _hasIconGutter(labelPosition) {
    if (!['left', 'above', 'inside', 'off'].includes(labelPosition)) return false;
    return this._getIconGutterModes().has(labelPosition);
  }

  _renderRowIcon(icon, position) {
    if (position === 'hero') return '';
    if (icon) return `<div class="icon-wrap"><ha-icon icon="${escapeHtml(icon)}"></ha-icon></div>`;
    return this._hasIconGutter(position) ? '<div class="label-gutter" aria-hidden="true"></div>' : '';
  }

  _patchRowIcon(row, icon, position) {
    if (position === 'hero') return false;
    const wrap = row.querySelector('.icon-wrap');
    if (wrap && icon) {
      const current = wrap.firstElementChild;
      if (current.getAttribute('icon') !== icon) current.setAttribute('icon', icon);
      return false;
    }
    if (!wrap && !icon) return false;
    if (wrap) wrap.remove();
    else row.querySelector('.main-line')?.insertAdjacentHTML('afterbegin', this._renderRowIcon(icon, position));
    // Mixed cards reconcile the entire rail after all dirty rows are patched.
    if (position === 'above' && !this._config.stacks?.length) this._reconcileIconGutters([row]);
    return true;
  }

  /**
   * Presence and configuration changes can enable or disable the shared rail.
   * Add or remove only the presentational gutter nodes so retained rows keep
   * their DOM, focus, reveal state and bindings.
   */
  _reconcileIconGutters(rows) {
    let changed = false;
    const document = this.ownerDocument;
    (rows ?? []).forEach(row => {
      const mainLine = row.querySelector?.('.main-line');
      if (!mainLine) return;
      const labelPosition = mainLine.classList?.contains('above-mode') ? 'above'
        : mainLine.classList?.contains('inside-mode') ? 'inside'
          : mainLine.classList?.contains('off-mode') ? 'off'
            : mainLine.classList?.contains('left-mode') ? 'left' : 'hero';
      const needs = this._hasIconGutter(labelPosition);
      const iconWrap = mainLine.querySelector('.icon-wrap');
      let gutter = mainLine.querySelector('.label-gutter');
      if (iconWrap && gutter) {
        gutter.remove();
        gutter = null;
        changed = true;
      }
      if (needs && !iconWrap && !gutter && document) {
        gutter = document.createElement('div');
        gutter.className = 'label-gutter';
        gutter.setAttribute('aria-hidden', 'true');
        mainLine.insertBefore(gutter, mainLine.firstElementChild);
        changed = true;
      } else if (!needs && gutter) {
        gutter.remove();
        changed = true;
      }
      if (labelPosition !== 'above') return;
      const aboveLine = row.querySelector?.('.above-line');
      if (!aboveLine) return;
      let spacer = aboveLine.querySelector('.above-icon-spacer');
      if ((iconWrap || needs) && !spacer && document) {
        spacer = document.createElement('div');
        spacer.className = 'above-icon-spacer';
        aboveLine.insertBefore(spacer, aboveLine.firstElementChild);
        changed = true;
      } else if (!iconWrap && !needs && spacer) {
        spacer.remove();
        changed = true;
      }
    });
    return changed;
  }

  _getStableLeftLabelMetrics(row, rowWidth = null) {
    const mainLine = row?.querySelector('.main-line');
    const labelWrap = row?.querySelector('.label-left');
    const labelText = row?.querySelector('.label-left-text');
    if (!mainLine || !labelWrap || !labelText) return null;

    const width = rowWidth ?? mainLine.getBoundingClientRect?.().width ?? 0;
    const text = (labelText.textContent || '').trim();
    const naturalWidth = this._measureTextWidthWithStyles(labelText, text) || labelText.scrollWidth || 0;
    const density = mainLine.dataset?.leftDensity || 'normal';
    const labelShares = { normal: 0.25, compact: 0.22, tight: 0.19, dense: 0.16, compressed: 0.14 };
    const configuredWidth = this._descriptorForRow(row)?.config.layout?.label?.width ?? 100;
    const maximumWidth = width > 0
      ? Math.min(configuredWidth, width * (labelShares[density] ?? labelShares.normal))
      : Math.min(naturalWidth, configuredWidth);

    return { text, naturalWidth, maximumWidth, labelWidth: maximumWidth, labelText };
  }

  _estimateLeftModeWidthBudget(row) {
    const mainLine = row?.querySelector('.main-line');
    if (!mainLine) return null;
    const rowWidth = mainLine.getBoundingClientRect?.().width ?? 0;
    if (!this._isReliableWidth(rowWidth)) return null;

    const labelWrap = row.querySelector('.label-left');
    const iconWrap = row.querySelector('.icon-wrap');
    const gutter = row.querySelector('.label-gutter');
    const valueEl = row.querySelector('.value-right');
    const labelMetrics = this._getStableLeftLabelMetrics(row, rowWidth);
    const labelWidth = labelMetrics?.labelWidth ?? 0;
    const iconWidth = iconWrap ? this._getLeftModeIconWidth(iconWrap, mainLine) : 0;
    const gutterWidth = gutter ? this._getLeftModeIconWidth(gutter, mainLine) : 0;
    const valueWidth = this._getReservedInlineValueWidth(valueEl);
    const gap = this._getLeftModeGap(mainLine);
    const barMinWidth = this._getLeftModeBarMinWidth(mainLine);
    const baseLabelVisible = !!labelWrap;
    const hasIcon = !!iconWrap;
    const fixedGutterWidth = hasIcon ? iconWidth : gutterWidth;
    const labelGapCount = hasIcon || gutterWidth > 0 ? 2 : 1;
    const labelAvailableWidth = Math.max(0,
      rowWidth - fixedGutterWidth - barMinWidth - (labelGapCount * gap));
    const candidateLabelWidth = Math.min(labelWidth, labelAvailableWidth);
    const labelSacrificial = !labelMetrics || this._shouldHideLeftLabel(
      labelMetrics.text,
      labelMetrics.naturalWidth,
      candidateLabelWidth,
      this._measureVisibleLabelCharacters(labelMetrics.labelText, labelMetrics.text, candidateLabelWidth),
    );

    const withoutIconLabelWidth = Math.min(labelWidth, Math.max(0, rowWidth - gutterWidth - barMinWidth - gap));
    const labelSacrificialWithoutIcon = !labelMetrics || this._shouldHideLeftLabel(
      labelMetrics.text, labelMetrics.naturalWidth, withoutIconLabelWidth,
      this._measureVisibleLabelCharacters(labelMetrics.labelText, labelMetrics.text, withoutIconLabelWidth),
    );

    return {
      rowWidth,
      gap,
      barMinWidth,
      labelSacrificialWithoutIcon,
      labelWidth: this._isReliableWidth(labelWidth, 0) ? labelWidth : 0,
      iconWidth: this._isReliableWidth(iconWidth, 0) ? iconWidth : 0,
      gutterWidth: this._isReliableWidth(gutterWidth, 0) ? gutterWidth : 0,
      valueWidth: this._isReliableWidth(valueWidth, 0) ? valueWidth : 0,
      baseLabelVisible,
      labelSacrificial,
      hasIcon,
      mainLine,
      iconWrap,
      valueEl,
      rowStack: row.querySelector('.row-stack'),
    };
  }

  _predictLeftModeBarShareForState(row, state, budget = null) {
    const effectiveBudget = budget || this._estimateLeftModeWidthBudget(row);
    if (!effectiveBudget) return null;

    const showLabel = effectiveBudget.baseLabelVisible && !state.hideLabel;
    const showIcon = effectiveBudget.hasIcon && !state.hideIcon;
    const showInlineValue = !state.topValue;
    const showColumn = (effectiveBudget.hasIcon || effectiveBudget.gutterWidth > 0) && !state.hideIcon;
    const visibleItems = 1 + (showColumn ? 1 : 0) + (showLabel ? 1 : 0) + (showInlineValue ? 1 : 0);
    const gapCount = Math.max(0, visibleItems - 1);
    const reservedWidth =
      (showColumn ? (effectiveBudget.hasIcon ? effectiveBudget.iconWidth : effectiveBudget.gutterWidth) : 0) +
      (showLabel ? effectiveBudget.labelWidth : 0) +
      (showInlineValue ? effectiveBudget.valueWidth : 0) +
      (gapCount * effectiveBudget.gap);
    const remainingWidth = Math.max(0, effectiveBudget.rowWidth - reservedWidth);
    const fits = remainingWidth >= effectiveBudget.barMinWidth;
    const predictedBarWidth = fits ? remainingWidth : effectiveBudget.barMinWidth;

    return {
      rowWidth: effectiveBudget.rowWidth,
      barWidth: predictedBarWidth,
      share: predictedBarWidth / effectiveBudget.rowWidth,
      showLabel,
      showIcon,
      showInlineValue,
      reservedWidth,
      gapCount,
      fits,
    };
  }

  _getLeftModeCandidateStates(budget) {
    const states = [];
    if (budget && !budget.labelSacrificial) {
      states.push(
        { hideLabel: false, topValue: false, hideIcon: false },
        { hideLabel: false, topValue: true, hideIcon: false },
      );
    }
    if (budget && !budget.labelSacrificialWithoutIcon) {
      states.push(
        { hideLabel: false, topValue: false, hideIcon: true },
        { hideLabel: false, topValue: true, hideIcon: true },
      );
    }
    states.push(
      { hideLabel: true, topValue: false, hideIcon: false },
      { hideLabel: true, topValue: false, hideIcon: true },
      { hideLabel: true, topValue: true, hideIcon: true },
    );
    return states;
  }

  _chooseFallbackPredictedLeftModeState(row, states, budget) {
    let fallback = null;
    for (const state of states) {
      const predicted = this._predictLeftModeBarShareForState(row, state, budget);
      if (!predicted) continue;
      fallback = { ...state, predicted };
    }
    return fallback;
  }

  _chooseLeftModeResponsiveState(row, settled = true) {
    const budget = this._estimateLeftModeWidthBudget(row);
    if (!budget) return null;
    const minimumBarShare = this._getMinimumBarShare();
    const states = this._getLeftModeCandidateStates(budget);
    const entityCfg = this._descriptorForRow(row)?.config ?? null;
    const previousTopValue = entityCfg && this._leftModeResponsiveHistory.has(entityCfg)
      ? this._leftModeResponsiveHistory.get(entityCfg)
      : budget.rowStack?.dataset?.forceTopValue === 'true';
    const topStates = states.filter(state => state.topValue);
    const enableShare = this._getTopValueEnableShare();
    const disableShare = this._getTopValueDisableShare();
    for (const state of states) {
      const threshold = state.topValue || settled
        ? minimumBarShare
        : previousTopValue ? disableShare : enableShare;
      const predicted = this._predictLeftModeBarShareForState(row, state, budget);
      if (predicted?.fits && predicted.share >= threshold) return { ...state, predicted };
    }
    return this._chooseFallbackPredictedLeftModeState(row, topStates, budget);
  }

  _applyLeftModeResponsiveState(row, state) {
    const mainLine = row?.querySelector('.main-line');
    const rowStack = row?.querySelector('.row-stack');
    const leftLabel = row?.querySelector('.label-left');
    if (!mainLine || !rowStack) return;

    const entityCfg = this._descriptorForRow(row)?.config ?? null;
    if (entityCfg) this._leftModeResponsiveHistory.set(entityCfg, state?.topValue === true);
    delete rowStack.dataset.forceTopValue;
    delete mainLine.dataset.hideLeftIcon;
    if (leftLabel) delete leftLabel.dataset.priorityHidden;

    if (state?.hideLabel && leftLabel) {
      leftLabel.dataset.priorityHidden = 'true';
    }
    if (state?.topValue) this._forceMinimumBarShareTopValue(row, 'left');
    if (state?.hideIcon) {
      mainLine.dataset.hideLeftIcon = 'true';
    }
  }

  _getVisibleRowColumn(mainLine) {
    for (const selector of ['.icon-wrap', '.label-gutter']) {
      const node = mainLine?.querySelector?.(selector);
      if (!node) continue;
      const style = typeof getComputedStyle === 'function' ? getComputedStyle(node) : null;
      if (style?.display === 'none' || style?.visibility === 'hidden') continue;
      const width = node.getBoundingClientRect?.().width ?? 0;
      if (width > 0) return { node, width };
    }
    return null;
  }

  _getMeasuredBarShare(row) {
    const mainLine = row?.querySelector('.main-line');
    const track = row?.querySelector('.bar-track');
    if (!mainLine || !track) return null;
    const rowWidth = mainLine.getBoundingClientRect().width;
    const barWidth = track.getBoundingClientRect().width;
    if (!this._isReliableWidth(rowWidth) || !this._isReliableWidth(barWidth, 1)) return null;
    return { rowWidth, barWidth, share: barWidth / rowWidth, mainLine, track };
  }

  _clearMinimumBarShareOverrides(row) {
    const mainLine = row?.querySelector('.main-line');
    const rowStack = row?.querySelector('.row-stack');
    const leftLabel = row?.querySelector('.label-left');
    const aboveLabel = row?.querySelector('.above-bar-label');
    const innerLabel = row?.querySelector('.bar-inner-label');
    const aboveLine = row?.querySelector('.above-line');
    if (rowStack) delete rowStack.dataset.forceTopValue;
    if (leftLabel) delete leftLabel.dataset.priorityHidden;
    if (aboveLabel) delete aboveLabel.dataset.priorityHideName;
    if (innerLabel) delete innerLabel.dataset.priorityHideName;
    if (!mainLine) return;
    delete mainLine.dataset.hideLeftIcon;
    delete mainLine.dataset.hideAboveIcon;
    delete mainLine.dataset.priorityHideInsideIcon;
  }

  _hideMinimumBarShareLabel(row, mode) {
    if (mode === 'left') {
      const leftLabel = row.querySelector('.label-left');
      if (leftLabel) leftLabel.dataset.priorityHidden = 'true';
      return;
    }
    if (mode === 'above') {
      const aboveLabel = row.querySelector('.above-bar-label');
      if (aboveLabel) aboveLabel.dataset.priorityHideName = 'true';
      return;
    }
    if (mode === 'inside') {
      const innerLabel = row.querySelector('.bar-inner-label');
      if (innerLabel) innerLabel.dataset.priorityHideName = 'true';
    }
  }

  _forceMinimumBarShareTopValue(row, mode) {
    if (mode !== 'left') return;
    const rowStack = row.querySelector('.row-stack');
    if (rowStack) rowStack.dataset.forceTopValue = 'true';
  }

  _hideMinimumBarShareIcon(row, mode) {
    const mainLine = row.querySelector('.main-line');
    if (!mainLine) return;
    if (mode === 'left') {
      mainLine.dataset.hideLeftIcon = 'true';
      return;
    }
    if (mode === 'above') {
      mainLine.dataset.hideAboveIcon = 'true';
      const aboveLine = row.querySelector('.above-line');
      if (aboveLine) aboveLine.dataset.hideAboveIcon = 'true';
      return;
    }
    if (mode === 'inside') {
      mainLine.dataset.priorityHideInsideIcon = 'true';
    }
  }

  _getLabelSacrificeMetrics(row, mode, measurement) {
    const rowWidth = measurement?.rowWidth ?? row?.querySelector('.main-line')?.getBoundingClientRect?.().width ?? 0;
    if (!this._isReliableWidth(rowWidth)) return null;

    if (mode === 'left') {
      const labelWrap = row.querySelector('.label-left');
      const labelText = row.querySelector('.label-left-text');
      if (!labelWrap || !labelText) return null;
      const text = (labelText.textContent || '').trim();
      const visibleWidth = labelText.clientWidth;
      const fullWidth = labelText.scrollWidth;
      const visibleChars = this._measureVisibleLabelCharacters(labelText, text, visibleWidth);
      const labelWidth = labelWrap.getBoundingClientRect?.().width ?? visibleWidth;
      return { text, visibleWidth, fullWidth, visibleChars, labelWidth, rowWidth };
    }

    if (mode === 'above') {
      const labelText = row.querySelector('.above-bar-label-name');
      if (!labelText) return null;
      const text = (labelText.textContent || '').trim();
      const visibleWidth = labelText.clientWidth;
      const fullWidth = labelText.scrollWidth;
      const visibleChars = this._measureVisibleLabelCharacters(labelText, text, visibleWidth);
      const labelWidth = labelText.getBoundingClientRect?.().width ?? visibleWidth;
      return { text, visibleWidth, fullWidth, visibleChars, labelWidth, rowWidth };
    }

    if (mode === 'inside') {
      const labelText = row.querySelector('.inside-name');
      if (!labelText) return null;
      const text = (labelText.textContent || '').trim();
      const visibleWidth = labelText.clientWidth;
      const fullWidth = labelText.scrollWidth;
      const visibleChars = this._measureVisibleLabelCharacters(labelText, text, visibleWidth);
      const labelWidth = labelText.getBoundingClientRect?.().width ?? visibleWidth;
      return { text, visibleWidth, fullWidth, visibleChars, labelWidth, rowWidth };
    }

    return null;
  }

  _isLabelWorthSacrificing(row, mode, measurement) {
    const metrics = this._getLabelSacrificeMetrics(row, mode, measurement);
    if (!metrics || !metrics.text) return false;
    return this._shouldHideLeftLabel(metrics.text, metrics.fullWidth, metrics.visibleWidth, metrics.visibleChars);
  }

  _ensureMinimumBarShare(rows = null, leftWidths = null) {
    if (!this.shadowRoot) return;
    const targetRows = rows || this.shadowRoot.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
    const minimumBarShare = this._getMinimumBarShare();
    targetRows.forEach((row) => {
      const mainLine = row.querySelector('.main-line');
      if (!mainLine) return;
      const mode = mainLine.classList.contains('left-mode')
        ? 'left'
        : mainLine.classList.contains('above-mode')
          ? 'above'
          : mainLine.classList.contains('inside-mode')
            ? 'inside'
            : 'other';
      if (mode === 'other') return;

      if (mode === 'left') {
        const settled = !leftWidths || leftWidths.get(mainLine) === mainLine.getBoundingClientRect().width;
        const state = this._chooseLeftModeResponsiveState(row, settled);
        if (state) this._applyLeftModeResponsiveState(row, state);
        if (!settled) this._schedulePostLayoutDensityPass();
        return;
      }

      const hadColumnHidden = mainLine.dataset.hideAboveIcon === 'true'
        || mainLine.dataset.priorityHideInsideIcon === 'true';
      this._clearMinimumBarShareOverrides(row);

      // A reserved icon rail can exceed the row even while the bar's own
      // share looks acceptable. Drop the rail before it can overflow.
      const column = this._getVisibleRowColumn(mainLine);
      if (column) {
        const rowWidth = mainLine.getBoundingClientRect?.().width ?? 0;
        const minimumRail = this._getLeftModeBarMinWidth(mainLine);
        const gap = this._getLeftModeGap(mainLine);
        if (this._isReliableWidth(rowWidth)
          && rowWidth < column.width + minimumRail + gap) {
          this._hideMinimumBarShareIcon(row, mode);
          if (!hadColumnHidden) this._schedulePostLayoutDensityPass();
          return;
        }
      }

      let measurement = this._getMeasuredBarShare(row);
      if (!measurement || measurement.share >= minimumBarShare) return;

      if (this._isLabelWorthSacrificing(row, mode, measurement)) {
        this._hideMinimumBarShareLabel(row, mode);
        measurement = this._getMeasuredBarShare(row);
        if (!measurement || measurement.share >= minimumBarShare) return;
      }

      this._hideMinimumBarShareIcon(row, mode);
    });
  }

  _shouldUseTopValueRow(mainLine) {
    if (!mainLine?.classList?.contains('left-mode')) return false;
    return mainLine.closest?.('.row-stack')?.dataset.forceTopValue === 'true';
  }

  _getAdaptiveDensityForMainLine(mainLine) {
    if (!mainLine) return 'normal';
    if (mainLine.classList?.contains('left-mode')) {
      return mainLine.dataset.leftDensity || 'normal';
    }
    return mainLine.dataset.rowDensity || 'normal';
  }

  _getAdaptiveDefaultHeightForDensity(density) {
    if (density === 'compressed') return 24;
    if (density === 'dense') return 28;
    return 38;
  }

  _getEffectiveRowHeight(baseHeight, heightExplicit, mainLine) {
    if (heightExplicit) return clampSupportedRowHeight(baseHeight);
    return clampSupportedRowHeight(this._getAdaptiveDefaultHeightForDensity(this._getAdaptiveDensityForMainLine(mainLine)));
  }

  _applyAdaptiveRowHeight(rows = this.shadowRoot?.querySelectorAll(LIVE_BAR_ROW_SELECTOR)) {
    rows?.forEach((row) => {
      const mainLine = row.querySelector('.main-line');
      const rowStack = row.querySelector('.row-stack');
      if (!mainLine) return;
      const baseHeight = parseFloat(row.dataset.baseHeight || '38') || 38;
      const explicit = row.dataset.heightExplicit === 'true';
      const effectiveHeight = this._getEffectiveRowHeight(baseHeight, explicit, mainLine);
      row.style.setProperty('--sbcp-row-height', `${effectiveHeight}px`);
      if (rowStack) rowStack.style.setProperty('--sbcp-row-height', `${effectiveHeight}px`);
      mainLine.style.height = `${effectiveHeight}px`;
      const labelLeft = mainLine.querySelector('.label-left');
      if (labelLeft) labelLeft.style.height = `${effectiveHeight}px`;
      const iconWrap = mainLine.querySelector('.icon-wrap');
      if (iconWrap) {
        iconWrap.style.height = `${effectiveHeight}px`;
        iconWrap.style.minHeight = `${effectiveHeight}px`;
      }
      const gutter = mainLine.querySelector('.label-gutter');
      if (gutter) {
        gutter.style.height = `${effectiveHeight}px`;
        gutter.style.minHeight = `${effectiveHeight}px`;
      }
      const track = mainLine.querySelector('.bar-track');
      if (track) track.style.height = `${effectiveHeight}px`;
      const inlineValue = mainLine.querySelector('.value-right');
      if (inlineValue) inlineValue.style.height = `${effectiveHeight}px`;
    });
  }

  _applyTopRightValueLayout(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.main-line.left-mode').forEach((mainLine) => {
      const rowStack = mainLine.closest('.row-stack');
      const inlineValue = mainLine.querySelector('.value-right');
      const topValue = rowStack?.querySelector('.top-right-value');
      if (!rowStack || !inlineValue || !topValue) return;

      const active = this._shouldUseTopValueRow(mainLine);
      rowStack.dataset.topValue = active ? 'true' : 'false';
      topValue.dataset.active = active ? 'true' : 'false';

      const display = this._decodeDataAttr(inlineValue.dataset.display || '');
      const unit = this._decodeDataAttr(inlineValue.dataset.unit || '');
      const availableWidth = rowStack.getBoundingClientRect?.().width ?? topValue.getBoundingClientRect?.().width ?? topValue.clientWidth ?? 0;
      const fullValueWidth = display
        ? Math.ceil(this._measureValueMarkupWidth(topValue, display, unit, false) + 2)
        : 0;
      const hideUnit = !!unit && availableWidth > 0 && fullValueWidth > availableWidth;
      if (setDatasetIfChanged(topValue, 'hideUnit', hideUnit ? 'true' : 'false')) {
        topValue.innerHTML = this._formatRightValueMarkup(display, unit, hideUnit);
      }
    });
  }

  _applyLeftLabelUsefulness(root = this.shadowRoot) {
    if (!root) return;
    root.querySelectorAll('.main-line.left-mode').forEach(mainLine => {
      const labelWrap = mainLine.querySelector('.label-left');
      const labelText = mainLine.querySelector('.label-left-text');
      if (!labelWrap || !labelText) return;

      const row = mainLine.closest?.('.row') || {
        dataset: {},
        querySelector: (selector) => selector === '.main-line' ? mainLine
          : selector === '.label-left' ? labelWrap
          : selector === '.label-left-text' ? labelText
          : null,
      };
      const metrics = this._getStableLeftLabelMetrics(row);
      if (!metrics) return;
      const visibleChars = this._measureVisibleLabelCharacters(metrics.labelText, metrics.text, metrics.labelWidth);
      labelWrap.dataset.hidden = this._shouldHideLeftLabel(
        metrics.text,
        metrics.naturalWidth,
        metrics.labelWidth,
        visibleChars,
      ) ? 'true' : 'false';
    });
  }

  _runPostLayoutPasses(rows = null) {
    const generation = this._rowGeneration;
    requestAnimationFrame(() => {
      if (!this.isConnected || generation !== this._rowGeneration) return;
      // Keep the measuring layer's temporary copies out of the live fitting pass.
      const root = rows?.length === 1 ? rows[0] : this.shadowRoot.querySelector('.rows');
      const targetRows = rows || root.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
      this._applyRowDensity(root);
      this._applyLeftModeDensity(root);
      this._applyAboveLabelDensity(root);
      this._applyHeroValueFit(root);
      this._applyInsideLabelDensity(root);
      this._applyValueWidthReservation(root);

      // Hysteresis smooths changing widths, but a stable width must select the
      // same candidate regardless of the row's previous inline/top placement.
      const leftWidths = new Map(
        [...root.querySelectorAll('.main-line.left-mode')]
          .map(mainLine => [mainLine, mainLine.getBoundingClientRect().width])
      );

      requestAnimationFrame(() => {
        if (!this.isConnected || generation !== this._rowGeneration) return;
        this._applyAdaptiveRowHeight(targetRows);
        this._applyValueVisibility(root);
        this._ensureMinimumBarShare(targetRows, leftWidths);
        this._applyTopRightValueLayout(root);
        this._applyLeftLabelUsefulness(root);
        targetRows.forEach(row => {
          this._positionRowMarkerLabels(row);
          if (row.dataset?.barKind === 'stack') {
            const config = this._descriptorForRow(row)?.config;
            this._fitStackLabels(row, this._stackViewCache.get(config)?.view);
          }
        });
        this._fitLegendPreview();
      });
    });
  }

  _fitLegendPreview() {
    if (this._legendMode && this._legendMode !== 'off') {
      fitLegendPreview(this.shadowRoot.querySelector('.sbcp-stack-legend'),
        (label, text) => this._measureTextWidthWithStyles(label, text));
    }
  }

  _encodeDataAttr(value) {
    return encodeURIComponent(String(value ?? ''));
  }

  _decodeDataAttr(value) {
    const raw = String(value ?? '');
    try {
      return decodeURIComponent(raw);
    } catch (_err) {
      return raw;
    }
  }

  _getMarkerLabelColorStyle(marker) {
    const color = safeCssColor(barRenderModel.getEffectiveMarkerColor(marker), '#888888');
    return `--marker-color:${color};--marker-contrast-color:${barRenderModel.getMarkerContrastColor(color)};`;
  }

  _formatRightValueMarkup(display, unit, hideUnit = false) {
    const escapedDisplay = escapeHtml(display);
    if (!unit || hideUnit) {
      return `<span class="value-right-text"><span class="value-right-number">${escapedDisplay}</span></span>`;
    }
    const cleanUnit = String(unit);
    const escapedUnit = escapeHtml(cleanUnit);
    const tightUnit = isTightUnit(cleanUnit);
    const textClass = tightUnit ? 'value-right-text tight-unit' : 'value-right-text has-unit';
    return `<span class="${textClass}"><span class="value-right-number">${escapedDisplay}</span><span class="unit-group"><span class="unit">${escapedUnit}</span></span></span>`;
  }

  _formatAboveValueMarkup(display, unit, hideUnit = false) {
    return `<span class="above-bar-label-value" data-display="${this._encodeDataAttr(display)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="${hideUnit ? 'true' : 'false'}">${this._formatRightValueMarkup(display, unit, hideUnit)}</span>`;
  }

  _formatInsideValueMarkup(display, unit, hideUnit = false) {
    const escapedDisplay = escapeHtml(display);
    if (!unit || hideUnit) return `<span class="inside-value-text"><span class="inside-number">${escapedDisplay}</span></span>`;
    const cleanUnit = String(unit);
    const escapedUnit = escapeHtml(cleanUnit);
    const unitModeClass = isTightUnit(cleanUnit) ? 'tight-unit' : 'has-unit';
    return `<span class="inside-value-text ${unitModeClass}"><span class="inside-number">${escapedDisplay}</span><span class="inside-unit">${escapedUnit}</span></span>`;
  }

  _getMarkerModel(markers, type) {
    return markers.find((marker) => marker.id === type || marker.type === type) ?? null;
  }

  _renderMarkerLabels(markers) {
    const extremum = key => {
      const marker = this._getMarkerModel(markers, key);
      return marker?.labelVisible ? `
      <div class="${key}-value-label" style="left:${marker.position ?? 0}%;visibility:hidden;${this._getMarkerLabelColorStyle(marker)}">${marker.visible && marker.label?.text ? escapeHtml(marker.label.text) : ''}</div>` : '';
    };
    const targets = markers.filter(marker => marker.type === 'target' && marker.labelVisible)
      .map(marker => this._renderTargetLabel(marker)).join('');
    const generic = markers.filter(marker => marker.type === 'generic' && marker.labelVisible)
      .map(marker => `
      <div class="generic-value-label" data-marker-id="${escapeHtml(marker.id)}" data-lane="${marker.lane}" data-show-marker="${marker.showMarker === false ? 'false' : 'true'}" style="left:${Number.isFinite(marker.position) ? marker.position : 0}%;visibility:hidden;${this._getMarkerLabelColorStyle(marker)}">${marker.visible && marker.label?.text ? escapeHtml(marker.label.text) : ''}</div>`)
      .join('');
    return extremum('peak') + targets + extremum('floor') + generic;
  }

  _renderTargetLabel(marker) {
    return `<div class="target-value-label" data-marker-id="${escapeHtml(marker.id)}" style="left:${marker.position ?? 0}%;visibility:hidden;${this._getMarkerLabelColorStyle(marker)}">${marker.visible && marker.label?.text ? escapeHtml(marker.label.text) : ''}</div>`;
  }

  _reconcileTargetLabels(row, markers) {
    const targets = markers.filter(marker => marker.type === 'target' && marker.labelVisible);
    const nodes = new Map([...row.querySelectorAll('.target-value-label')].map(node => [node.dataset.markerId ?? 'target', node]));
    for (const [id, node] of nodes) if (!targets.some(marker => marker.id === id)) node.remove();
    for (const marker of targets) {
      let node = nodes.get(marker.id);
      if (!node) {
        row.querySelector('.bar-wrap')?.insertAdjacentHTML('beforeend', this._renderTargetLabel(marker));
        node = row.querySelector(`.target-value-label[data-marker-id="${marker.id}"]`);
      }
      this._patchMarkerLabelAppearance(node, marker);
      this._setTextIfChanged(node, marker.visible ? marker.label?.text ?? '' : '');
      setStyleIfChanged(node, 'left', `${marker.position ?? 0}%`);
      if (!marker.visible) setStyleIfChanged(node, 'visibility', 'hidden');
    }
  }

  _patchGenericMarkerLabels(row, markers) {
    for (const label of row.querySelectorAll('.generic-value-label[data-marker-id]')) {
      const marker = this._getMarkerModel(markers, label.dataset.markerId);
      const text = marker?.labelVisible && marker.visible ? marker.label?.text ?? '' : '';
      setDatasetIfChanged(label, 'showMarker', marker?.showMarker === false ? 'false' : 'true');
      this._patchMarkerLabelAppearance(label, marker);
      this._setTextIfChanged(label, text);
      if (text) {
        setStyleIfChanged(label, 'left', `${Number.isFinite(marker.position) ? marker.position : 0}%`);
      } else {
        setStyleIfChanged(label, 'visibility', 'hidden');
        if (this._markerHover?.label === label) this._clearMarkerHover();
      }
    }
  }

  _patchMarkerLabelAppearance(labelEl, marker) {
    if (!labelEl || !marker) return;
    const markerColor = safeCssColor(barRenderModel.getEffectiveMarkerColor(marker), '#888888');
    setStyleIfChanged(labelEl, '--marker-color', markerColor);
    setStyleIfChanged(labelEl, '--marker-contrast-color', barRenderModel.getMarkerContrastColor(markerColor));
  }

  _syncBarDescriptors(rawConfig) {
    this._bars = buildBarDescriptors(this._config, rawConfig);
    // Stack descriptors carry configuration and dependencies; their DOM is
    // delivered by the quantity and geometry stages.
    this._renderBars = this._bars.filter((bar) => bar.renderable !== false);
    // Presence and preference identity stay in manual order. Only mounted
    // reconciliation and Legend presentation follow the live sequence.
    this._displayBars = this._renderBars;
    this._entitySort = this._config.sort?.entities;
    this._stackSort = this._config.sort?.stacks;
    this._sortDirty = !!(this._entitySort || this._stackSort);
    const hadLegend = this._legendMode && this._legendMode !== 'off';
    const mode = resolveLegendMode(this._config.legend?.mode, this._renderBars);
    this._legendMode = 'off';
    if (mode !== 'off') {
      for (const bar of this._renderBars) {
        if (bar.config.legend === false || !hasLegendContent(bar)) continue;
        bar.showLegend = true;
        this._legendMode = mode;
      }
    }
    this._legendKey = null;
    this._legendOpen = this._legendMode !== 'collapsed';
    this._legendDetails = this._legendMode === 'expanded';
    this._legendSelection = this._legendHighlight = null;
    this._legendDirty = hadLegend;
    this._barsByKey = new Map(this._bars.map((bar) => [bar.key, bar]));
    this._restoreLegendPreferences();
    this._dependencySet = compileBarDependencies(this._bars);
    this._stackViewCache = new WeakMap();
    // Configuration-derived host demands. Compiled once per generation so the
    // public `hass` setter never re-walks configuration.
    this._configDependencies = {
      usesPaintPreset: this._paintInventory?.usesPreset,
      ownsPresetLibrary: Object.hasOwn(this._actionConfig ?? {}, 'preset_library'),
      needsSeasonalSettings: this._seasonalNeedsDashboardRegistry(),
    };
    const history = compileHistoryDependencies(this._renderBars.map(bar => bar.config));
    this._historyRows = history.rows;
    this._historyHelperIds = history.helperIds;
    this._historySignature = null;
    this._hasEntityCollection = Array.isArray(this._config?.entities);
    this._barsConfig = this._config;
    this._barGeneration += 1;
    this._rowNodes = new Map();
    this._rowPresence = [];
    // A new generation cannot reuse markup that carries the previous one.
    this._rendered = false;
  }

  /**
   * The single authoritative row -> descriptor lookup.
   *
   * A row is accepted only when it belongs to the current configuration
   * generation, carries the descriptor's key and kind, and is the node this
   * card currently owns for that key. There is deliberately no positional
   * fallback: a stale or foreign row must never select a bar.
   */
  _isOwnedNode(descriptor, node, { allowPlaceholder = false } = {}) {
    if (!descriptor || !node) return false;
    if (node.dataset?.barKey !== descriptor.key) return false;
    if (this._rowNodes.get(descriptor.key) !== node) return false;
    const kind = node.dataset?.barKind;
    if (kind !== descriptor.kind && !(allowPlaceholder && kind === 'missing')) return false;
    if (Number(node.dataset?.barGeneration) !== this._barGeneration) return false;
    if (typeof node.getRootNode === 'function' && node.getRootNode() !== this.shadowRoot) return false;
    return true;
  }

  /**
   * Single authoritative ownership predicate used by live-row lookup and by
   * presence reconciliation. Connectivity is irrelevant: a row inside a
   * disconnected card is still owned, a row moved elsewhere is not.
   */
  _descriptorForRow(row) {
    if (!row) return null;
    const key = row.dataset?.barKey;
    if (!key) return null;
    const descriptor = this._barsByKey.get(key);
    if (!descriptor) return null;
    return this._isOwnedNode(descriptor, row) ? descriptor : null;
  }

  /**
   * Reconciliation safety check: every bar must occupy its declared position
   * with its registered, correctly stamped node (or an owned placeholder).
   * Any anomaly falls back to a controlled full rebuild.
   */
  _domMatchesOwnership(bars, nodes) {
    if (nodes.length !== bars.length) return false;
    const seen = new Set();
    for (let index = 0; index < bars.length; index += 1) {
      const bar = bars[index];
      const node = nodes[index];
      if (bar.key !== node?.dataset?.barKey) return false;
      if (seen.has(bar.key)) return false;
      seen.add(bar.key);
      if (!this._isOwnedNode(bar, node, { allowPlaceholder: true })) return false;
    }
    return true;
  }

  _bindRowNode(descriptor, row) {
    if (!descriptor || !row) return;
    // Controlled registration: normalise the identity metadata the lookup
    // relies on. Never called for arbitrary existing DOM nodes.
    if (row.dataset) {
      row.dataset.barKey = descriptor.key;
      // Preserve an explicit placeholder kind: a missing row is owned by the
      // descriptor but is not a live bar row.
      if (row.dataset.barKind == null) row.dataset.barKind = descriptor.kind;
      row.dataset.barGeneration = String(this._barGeneration);
    }
    this._rowNodes.set(descriptor.key, row);
  }

  _missingRowHtml(bar, index) {
    const entity = bar?.config?.entity;
    return `<div class="row" data-bar-key="${bar.key}" data-bar-kind="missing" data-row-index="${index}"><span style="color:var(--error-color,red);font-size:12px;">Entity not found: ${escapeHtml(entity)}</span></div>`;
  }

  _buildBarHtml(bar, index, stateObj) {
    if (bar.kind === 'stack') return this._buildStackRow(bar, index);
    if (!stateObj) {
      if (this._entitySort && updateEntitySortValue(bar, this._entitySort.by, null)) this._sortDirty = true;
      if (bar.legendGroup) this._setLegendGroup(bar, null, null);
      return this._missingRowHtml(bar, index);
    }
    return this._buildRow(bar.config, stateObj, index, bar.key);
  }

  _createRowElement(html) {
    const doc = this.ownerDocument ?? this.shadowRoot?.ownerDocument ?? globalThis.document ?? null;
    if (!doc?.createElement) return null;
    const template = doc.createElement('template');
    template.innerHTML = String(html).trim();
    return template.content?.firstElementChild ?? null;
  }

  _captureRowFocus() {
    const active = this.shadowRoot?.activeElement;
    if (!active) return null;
    const row = typeof active.closest === 'function' ? active.closest('.row') : null;
    if (!row?.dataset?.barKey) return null;
    const descriptor = this._descriptorForRow(row);
    if (!descriptor) return null;
    const data = active.dataset ?? {};
    const equivalent = [
      ['dataField', 'data-field'], ['dataKind', 'data-kind'],
      ['dataAction', 'data-action'], ['dataMarkerId', 'data-marker-id'],
    ].filter(([property]) => data[property] != null)
      .map(([property, attribute]) => `[${attribute}="${String(data[property])}"]`)
      .join('');
    return {
      key: descriptor.key,
      isRow: active === row,
      tag: String(active.tagName ?? '').toLowerCase(),
      equivalent,
    };
  }

  /**
   * Approved fallback order: equivalent interactive control, then the
   * replacement row when focusable, then a card-level target. Applied only
   * when the focused subtree was actually replaced.
   */
  _restoreRowFocus(focus, replacedKeys) {
    if (!focus || !replacedKeys?.has(focus.key)) return;
    const row = this._rowNodes.get(focus.key) ?? null;
    if (row) {
      const equivalent = !focus.isRow && focus.equivalent
        ? row.querySelector(focus.equivalent) : null;
      const sameTag = !focus.isRow && focus.tag ? row.querySelector(focus.tag) : null;
      const target = equivalent ?? sameTag ?? (row.tabIndex >= 0 ? row : null);
      if (target && typeof target.focus === 'function') {
        target.focus({ preventScroll: true });
        if (this.shadowRoot?.activeElement === target) return;
      }
    }
    const fallback = this.shadowRoot?.querySelector?.('ha-card') ?? null;
    if (fallback && typeof fallback.focus === 'function') fallback.focus({ preventScroll: true });
  }

  _syncRowPresence(bars) {
    const rowsEl = this.shadowRoot.querySelector('.rows');
    if (!rowsEl) return { replacedKeys: new Set(), focus: null, replaced: false };
    const focus = this._captureRowFocus();
    const nodes = [...rowsEl.querySelectorAll('[data-bar-key]')];
    // Exceptional DOM corruption (foreign, duplicate, stale or keyless nodes)
    // is not repaired incrementally: a controlled rebuild restores declaration
    // order and a consistent ownership registry. Normal presence changes never
    // take this path and keep keyed replacement.
    if (!this._domMatchesOwnership(bars, nodes)) {
      this._renderAllBars(rowsEl, bars);
      return { replacedKeys: new Set(bars.map((bar) => bar.key)), focus, replaced: true, rebuilt: true };
    }
    const replacedKeys = new Set();
    for (let index = 0; index < bars.length; index += 1) {
      const bar = bars[index];
      const node = nodes[index];
      const stateObj = bar.requiresState ? getKnownState(this._hass?.states, bar.config.entity) : null;
      const kind = bar.kind === 'stack' ? 'stack' : (bar.requiresState && !stateObj ? 'missing' : 'entity');
      if (node.dataset?.barKind === kind) continue;
      const replacement = this._createRowElement(this._buildBarHtml(bar, index, stateObj));
      // Harnesses without a document cannot build nodes; the caller falls
      // back to a full render, which never happens in a browser.
      if (!replacement) return { replacedKeys, focus, replaced: false };
      this._detachRowActions(bar.key);
      node.replaceWith(replacement);
      this._bindRowNode(bar, replacement);
      replacedKeys.add(bar.key);
      if (bar.kind === 'stack' || stateObj) this._positionRowMarkerLabels(replacement);
    }
    if (this._markerHover
      && (this._markerHover.marker?.isConnected === false || this._markerHover.label?.isConnected === false)) {
      this._clearMarkerHover();
    }
    return { replacedKeys, focus, replaced: true };
  }

  _nextDisplayOrder() {
    if (!this._sortDirty) return null;
    this._sortDirty = false;
    const locale = this._hass.locale?.language;
    const entities = sortBarSlots(this._renderBars, 'entity', this._entitySort, locale);
    const next = sortBarSlots(entities, 'stack', this._stackSort, locale);
    return next.some((bar, i) => bar !== this._displayBars[i]) ? next : null;
  }

  _placeSortedBars(rowsEl) {
    const next = this._nextDisplayOrder();
    if (!next) return null;
    // Atomic moves can scroll to focus. Reordering other Legend groups can
    // also shift the viewport. Keep one snapshot through both placements.
    const viewport = captureViewport(this);
    this._rowGeneration += 1;
    const previous = this._displayBars;
    this._displayBars = next;
    // A non-participating bar can move other groups past a Stack.
    if (this._legendMode !== 'off') this._legendDirty = true;
    if (!this._domMatchesOwnership(previous, rowsEl.children)) {
      this._attachRowActionHandlers(this._renderAllBars(rowsEl, next));
      return viewport;
    }
    // When one bar rises, place it from the front. When one drops, work
    // from the back. Both take one move within a contiguous run.
    // Unchanged slots always remain in place as anchors.
    const first = next.findIndex((bar, i) => bar !== previous[i]);
    const forward = previous[first] === next[first + 1];
    let anchor = forward ? rowsEl.firstElementChild : null;
    for (let step = 0; step < next.length; step++) {
      const i = forward ? step : next.length - 1 - step;
      const bar = next[i];
      const row = this._rowNodes.get(bar.key);
      if (bar !== previous[i]) {
        this._rowActionCleanup.get(bar.key)?.cleanup.cancelPress();
        if (row !== anchor && row.nextElementSibling !== anchor) placeBefore(rowsEl, row, anchor);
        row.dataset.rowIndex = String(i);
      }
      anchor = forward ? row.nextElementSibling : row;
    }
    return viewport;
  }

  _renderAllBars(rowsEl, bars) {
    // Sorted rows and their sibling Legend groups can both become scroll anchors.
    setStyleIfChanged(rowsEl.parentElement, 'overflowAnchor', this._entitySort || this._stackSort ? 'none' : '');
    const markup = bars.map((bar, index) => {
      const stateObj = bar.requiresState ? getKnownState(this._hass.states, bar.config.entity) : null;
      return this._buildBarHtml(bar, index, stateObj);
    });
    const next = this._nextDisplayOrder();
    if (next) {
      const byBar = new Map(bars.map((bar, i) => [bar, markup[i]]));
      this._displayBars = next;
      rowsEl.innerHTML = next.map(bar => byBar.get(bar)).join('');
    } else rowsEl.innerHTML = markup.join('');
    this._rendered = true;
    this._clearMarkerHover();
    this._clearRowActionHandlers();
    this._rowNodes = new Map();
    // Register every owned node, including missing placeholders. Registration
    // is keyed, never positional; after this the strict lookup is the only way
    // a live row can select a descriptor.
    rowsEl.querySelectorAll('[data-bar-key]').forEach((row, index) => {
      if (next) setDatasetIfChanged(row, 'rowIndex', index);
      const bar = this._barsByKey.get(row.dataset?.barKey ?? '');
      if (bar) this._bindRowNode(bar, row);
    });
    const builtRows = rowsEl.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
    builtRows.forEach((row) => {
      if (this._descriptorForRow(row)) this._positionRowMarkerLabels(row);
    });
    return builtRows;
  }

  _buildRowViewModel(entityCfg, ecfg, stateObj) {
    const entityIndex = this._config?.entities?.indexOf(entityCfg) ?? -1;
    const bar = (this._entitySort || this._legendMode !== 'off') && this._barsByKey?.get(entityBarKey(entityIndex));
    const legendEntries = bar?.showLegend ? [] : null;
    const rowViewModel = buildRowViewModel({
      hass: this._hass,
      entityConfig: ecfg,
      entityState: stateObj,
      historicalExtrema: historicalMarkerResults(this._historicalRuntime, ecfg, this._hass),
      previousScale: this._rowScales.get(entityCfg),
      legendEntries,
    });
    if (bar && this._entitySort && updateEntitySortValue(bar, this._entitySort.by, rowViewModel)) this._sortDirty = true;
    this._rowScales.set(entityCfg, { min: rowViewModel.min, max: rowViewModel.max });
    this._rowDiagnostics ??= new Map();
    this._historyDiagnostics.set(entityCfg, rowViewModel.historyDiagnostics);
    if (entityIndex >= 0) {
      const path = `entities[${entityIndex}]`;
      if (ecfg.range_definitions?.length) {
        const { themeReads, resolveColor } = createPaintColorResolver(this);
        rowViewModel.ranges = buildRangeLayers({
          config: ecfg, hass: this._hass, paintState: this._paintState, path, resolveColor,
          showLegend: bar?.showLegend, legendStates: bar?.legendStates,
          unit: rowViewModel.effectiveUnit,
          scale: { minValue: rowViewModel.min, maxValue: rowViewModel.max, scaleDirection: ecfg.scale.direction },
        });
        this._recordBarThemeReads(entityCfg, [...themeReads], this.isConnected);
        if (legendEntries) legendEntries.unshift(...rowViewModel.ranges.legendEntries);
      }
      if (legendEntries) this._setLegendGroup(bar, rowViewModel, legendEntries);
      const issues = [
        ...rowViewModel.targetDiagnostics.map(issue => ({ ...issue, path: `${path}.target` })),
        ...(rowViewModel.ranges?.diagnostics ?? []),
      ].map(issue => ({ ...issue, runtime: true }));
      const previous = this._rowDiagnostics.get(entityCfg);
      this._rowDiagnostics.set(entityCfg, issues);
      this._diagnostics = { ...this._diagnostics, warnings: [
        ...(this._diagnostics?.warnings ?? []).filter(issue => !previous?.includes(issue)),
        ...issues,
      ] };
    }
    this._logDiagnostics();
    return rowViewModel;
  }

  /**
   * Drop runtime diagnostics owned by entity rows that are no longer present.
   * Recovery and arrival are handled by the row's own rebuild; this only
   * removes warnings whose owner disappeared with a missing placeholder.
   */
  _pruneRowRuntimeDiagnostics(bars) {
    this._rowDiagnostics ??= new Map();
    const live = new Set();
    for (const bar of bars) {
      if (bar?.kind !== 'entity' || !bar.requiresState) continue;
      if (getKnownState(this._hass?.states, bar.config.entity)) live.add(bar.config);
    }
    let removed = false;
    for (const key of [...this._rowDiagnostics.keys()]) {
      if (!live.has(key)) {
        this._rowDiagnostics.delete(key);
        this._recordBarThemeReads(key, [], this.isConnected);
        removed = true;
      }
    }
    for (const key of [...this._historyDiagnostics.keys()]) {
      if (!live.has(key)) {
        this._historyDiagnostics.delete(key);
        removed = true;
      }
    }
    if (!removed) return;
    const retained = new Set([...this._rowDiagnostics.values()].flat());
    this._diagnostics = {
      ...this._diagnostics,
      warnings: (this._diagnostics?.warnings ?? []).filter(issue => issue.runtime !== true
        || !String(issue.path ?? '').startsWith('entities[')
        || retained.has(issue)),
    };
  }

  _buildRow(entityCfg, stateObj, rowIndex, barKey) {
    const ecfg = this._resolve(entityCfg);
    const row = this._buildRowViewModel(entityCfg, ecfg, stateObj);
    const { layout } = ecfg;
    const { number: stateDisplay, unit } = row.primaryPresentation;
    const { markers: markerModels, markerLaneOccupancy, markerLabelLaneOccupancy } = row;
    const lp = layout.label.position;
    const h = row.attributes.baseHeight;
    const numericLabelWidth = getFiniteNumber(layout.label.width);
    const labelWidth = numericLabelWidth === null ? 100 : Math.max(0, numericLabelWidth);
    const escapedEntityId = escapeHtml(row.entityId);
    const escapedName = escapeHtml(row.name);
    const barModel = barRenderModel.buildBarRenderModel(row, ecfg, { height: 'var(--sbcp-row-height)' });
    const aboveLabel = lp === 'above' ? `
      <div class="above-line">
        ${row.icon || this._hasIconGutter(lp) ? '<div class="above-icon-spacer"></div>' : ''}
        <div class="above-bar-label">
          <span class="above-bar-label-name label-left-text">${escapedName}</span>
          ${this._formatAboveValueMarkup(stateDisplay, unit, false)}
        </div>
      </div>` : '';
    const heroSize = layout.hero.size ?? 'small';
    const heroFontSize = layout.hero.value_size;
    const heroHeader = lp === 'hero' ? `
      <div class="hero-line" data-hero-size="${heroSize}"${Number.isFinite(heroFontSize) ? ` style="--sbcp-hero-base-size:${heroFontSize}px"` : ''}>
        <div class="hero-header">
          <span class="hero-label label-left-text">${escapedName}</span>
          <span class="hero-value" data-display="${this._encodeDataAttr(stateDisplay)}" data-unit="${this._encodeDataAttr(unit)}">${this._formatRightValueMarkup(stateDisplay, unit, false)}</span>
        </div>
      </div>` : '';

    const innerLabel = lp === 'inside' ? `
      <div class="bar-inner-label">
        <span class="inside-name">${escapedName}</span>
        <span class="inside-value" data-display="${this._encodeDataAttr(stateDisplay)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false" data-hide-value="false">${this._formatInsideValueMarkup(stateDisplay, unit, false)}</span>
      </div>` : '';

    const leftLabel  = lp === 'left'
      ? `<div class="label-left" style="flex:0 1 min(${labelWidth}px, var(--sbcp-left-label-share));max-width:min(${labelWidth}px, var(--sbcp-left-label-share));"><span class="label-left-text">${escapedName}</span></div>`
      : '';
    const rightValue = lp !== 'inside' && lp !== 'above' && lp !== 'hero'
      ? `<div class="value-right" data-display="${this._encodeDataAttr(stateDisplay)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false">${this._formatRightValueMarkup(stateDisplay, unit, false)}</div>`
      : '';
    const topRightValue = lp === 'left'
      ? `<div class="top-right-value" data-display="${this._encodeDataAttr(stateDisplay)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false" data-active="false">${this._formatRightValueMarkup(stateDisplay, unit, false)}</div>`
      : '';
    return `
      <div class="row" data-row-index="${rowIndex}" data-bar="true" data-bar-key="${barKey}" data-bar-kind="entity" data-bar-generation="${this._barGeneration}" data-entity="${escapedEntityId}" aria-label="${escapeHtml(row.actionLabel)}" data-base-height="${h}" data-height-explicit="${row.attributes.heightExplicit ? 'true' : 'false'}" data-bar-animated="${row.attributes.barAnimated ? 'true' : 'false'}" data-marker-label-lane-above="${markerLabelLaneOccupancy.above ? 'true' : 'false'}" data-marker-label-lane-below="${markerLabelLaneOccupancy.below ? 'true' : 'false'}">
        <div class="row-stack" style="--sbcp-row-height:${h}px;">
          ${aboveLabel}
          ${heroHeader}
          ${topRightValue}
          <div class="main-line ${lp}-mode" data-marker-lane-above="${markerLaneOccupancy.above ? 'true' : 'false'}" data-marker-lane-below="${markerLaneOccupancy.below ? 'true' : 'false'}" style="height:${h}px;">
            ${this._renderRowIcon(row.icon, lp)}
            ${leftLabel}
            <div class="bar-wrap">
              ${barRenderer.renderBar(barModel, { insideContent: innerLabel, revealDuration: 600 })}
              ${this._renderMarkerLabels(markerModels)}
            </div>
            ${rightValue}
          </div>
        </div>
      </div>`;
  }

  _buildStackViewModel(bar, { reuse = false } = {}) {
    const attached = this.isConnected;
    const cachedView = this._stackViewCache.get(bar.config);
    const cached = cachedView?.attached === attached ? cachedView : null;
    if (reuse && cached && cached.hass === this._hass && cached.config === this._config
      && cached.legendStates === bar.legendStates) return cached.view;
    const view = buildStackRenderModel({
      hass: this._hass,
      stackConfig: bar.config,
      historicalExtrema: bar.config.peak_marker?.show || bar.config.floor_marker?.show
        ? historicalMarkerResults(this._historicalRuntime, bar.config, this._hass) : null,
      cardConfig: this._config,
      cardActions: this._actionConfig,
      previousScale: this._rowScales.get(bar.config),
      host: this,
      paintState: this._paintState,
      previousPalette: cached?.view.palette,
      showLegend: bar.showLegend, legendStates: bar.legendStates,
    });
    if (!view) return null;
    const by = this._stackSort?.by;
    if (by && updateBarSortValue(bar, by === 'name' ? view.name : view.model.sortKeys[by])) this._sortDirty = true;
    this._stackViewCache.set(bar.config, { hass: this._hass, config: this._config, attached, view, legendStates: bar.legendStates });
    if (bar.showLegend) this._setLegendGroup(bar, view, view.legendEntries);
    this._rowScales.set(bar.config, { min: view.scale.min, max: view.scale.max });
    this._recordBarThemeReads(bar.config, view.themeReads, attached);
    const prefix = `stacks[${bar.config.stack_index ?? 0}]`;
    this._diagnostics = { ...this._diagnostics, warnings: [
      ...(this._diagnostics?.warnings ?? []).filter((issue) => {
        if (issue.runtime !== true) return true;
        const path = String(issue.path ?? '');
        return path !== prefix && !path.startsWith(`${prefix}.`);
      }),
      ...view.diagnostics.map((diagnostic) => ({ ...diagnostic, runtime: true })),
    ] };
    this._logDiagnostics();
    return view;
  }

  _stackPrimaryMarkup(view) {
    const { number, unit, value, text } = view.primary;
    const tightUtilization = view.model.displayQuantity.startsWith('utilization') && Number.isFinite(value);
    return {
      display: tightUtilization ? text : number,
      unit: tightUtilization ? '' : unit,
    };
  }

  _buildStackRow(bar, index) {
    const view = this._buildStackViewModel(bar, { reuse: true });
    if (!view) return this._missingRowHtml(bar, index);
    const layout = view.layout ?? {};
    const lp = layout.label?.position ?? 'left';
    const h = view.attributes.baseHeight;
    const numericLabelWidth = getFiniteNumber(layout.label?.width);
    const labelWidth = numericLabelWidth === null ? 100 : Math.max(0, numericLabelWidth);
    const escapedName = escapeHtml(view.name);
    const { display, unit } = this._stackPrimaryMarkup(view);
    const markerModels = view.markers;
    const markerLaneOccupancy = view.markerLaneOccupancy;
    const markerLabelLaneOccupancy = view.markerLabelLaneOccupancy;
    const aboveLabel = lp === 'above' ? `
      <div class="above-line">
        ${view.icon || this._hasIconGutter(lp) ? '<div class="above-icon-spacer"></div>' : ''}
        <div class="above-bar-label">
          <span class="above-bar-label-name label-left-text">${escapedName}</span>
          ${this._formatAboveValueMarkup(display, unit, false)}
        </div>
      </div>` : '';
    const heroSize = layout.hero?.size ?? 'small';
    const heroFontSize = layout.hero?.value_size;
    const heroHeader = lp === 'hero' ? `
      <div class="hero-line" data-hero-size="${heroSize}"${Number.isFinite(heroFontSize) ? ` style="--sbcp-hero-base-size:${heroFontSize}px"` : ''}>
        <div class="hero-header">
          <span class="hero-label label-left-text">${escapedName}</span>
          <span class="hero-value" data-display="${this._encodeDataAttr(display)}" data-unit="${this._encodeDataAttr(unit)}">${this._formatRightValueMarkup(display, unit, false)}</span>
        </div>
      </div>` : '';
    const innerLabel = lp === 'inside' ? `
      <div class="bar-inner-label">
        <span class="inside-name">${escapedName}</span>
        <span class="inside-value" data-display="${this._encodeDataAttr(display)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false" data-hide-value="false">${this._formatInsideValueMarkup(display, unit, false)}</span>
      </div>` : '';
    const leftLabel = lp === 'left'
      ? `<div class="label-left" style="flex:0 1 min(${labelWidth}px, var(--sbcp-left-label-share));max-width:min(${labelWidth}px, var(--sbcp-left-label-share));"><span class="label-left-text">${escapedName}</span></div>`
      : '';
    const rightValue = lp !== 'inside' && lp !== 'above' && lp !== 'hero'
      ? `<div class="value-right" data-display="${this._encodeDataAttr(display)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false">${this._formatRightValueMarkup(display, unit, false)}</div>`
      : '';
    const topRightValue = lp === 'left'
      ? `<div class="top-right-value" data-display="${this._encodeDataAttr(display)}" data-unit="${this._encodeDataAttr(unit)}" data-hide-unit="false" data-active="false">${this._formatRightValueMarkup(display, unit, false)}</div>`
      : '';
    const overflow = stackOverflowState(view.geometry.overflow ?? view.model.overflow);
    const clipped = stackClippedState(view.geometry.clipped);

    return `
      <div class="row" data-row-index="${index}" data-bar="true" data-bar-key="${bar.key}" data-bar-kind="stack" data-bar-generation="${this._barGeneration}" data-stack-index="${bar.config.stack_index ?? 0}" data-stack-mode="${view.model.mode}" data-stack-composition="${view.compositionState ?? 'none'}" data-stack-overflow="${overflow}" data-stack-clipped="${clipped}" data-base-height="${h}" data-height-explicit="${view.attributes.heightExplicit ? 'true' : 'false'}" data-bar-animated="${view.attributes.barAnimated ? 'true' : 'false'}" data-marker-label-lane-above="${markerLabelLaneOccupancy.above ? 'true' : 'false'}" data-marker-label-lane-below="${markerLabelLaneOccupancy.below ? 'true' : 'false'}">
        <span class="stack-action"></span>
        <div class="row-stack" style="--sbcp-row-height:${h}px;">
          ${aboveLabel}
          ${heroHeader}
          ${topRightValue}
          <div class="main-line ${lp}-mode" data-marker-lane-above="${markerLaneOccupancy.above ? 'true' : 'false'}" data-marker-lane-below="${markerLaneOccupancy.below ? 'true' : 'false'}" style="height:${h}px;">
            ${this._renderRowIcon(view.icon, lp)}
            ${leftLabel}
            <div class="bar-wrap">
              ${barRenderer.renderBar(view.barModel, { insideContent: innerLabel, revealDuration: 600 })}
              ${this._renderMarkerLabels(markerModels)}
            </div>
            ${rightValue}
          </div>
        </div>
      </div>`;
  }

  _patchRowValue(row, display, unit, name, layout) {
    // The mounted presentation retains the full reading even when fitting hid its unit.
    const encodedDisplay = this._encodeDataAttr(display);
    const encodedUnit = this._encodeDataAttr(unit);
    const valueEl = row.querySelector('.value-right');
    const current = valueEl || row.querySelector('.inside-value, .hero-value, .above-bar-label-value');
    const nameChanged = this._setTextIfChanged(row.querySelector('.label-left-text, .inside-name'), name);
    if (current && current.dataset.display === encodedDisplay && current.dataset.unit === encodedUnit) return nameChanged;

    if (valueEl) {
      const markup = this._formatRightValueMarkup(display, unit, false);
      for (const copy of [valueEl, row.querySelector('.top-right-value')]) {
        if (!copy) continue;
        copy.dataset.display = encodedDisplay;
        copy.dataset.unit = encodedUnit;
        copy.dataset.hideUnit = 'false';
        copy.innerHTML = markup;
      }
      return true;
    }
    const innerLabel = row.querySelector('.bar-inner-label');
    if (innerLabel) {
      const valueSpan = innerLabel.querySelector('.inside-value');
      if (valueSpan) {
        valueSpan.dataset.display = encodedDisplay;
        valueSpan.dataset.unit = encodedUnit;
        valueSpan.dataset.hideUnit = 'false';
        valueSpan.dataset.hideValue = 'false';
        valueSpan.innerHTML = this._formatInsideValueMarkup(display, unit, false);
      }
      return true;
    }
    const heroHeader = row.querySelector('.hero-header');
    if (heroHeader) {
      const heroLine = row.querySelector('.hero-line');
      setStyleIfChanged(
        heroLine,
        '--sbcp-hero-base-size',
        Number.isFinite(layout?.hero?.value_size) ? `${layout.hero.value_size}px` : null
      );
      heroHeader.innerHTML = `<span class="hero-label label-left-text">${escapeHtml(name)}</span><span class="hero-value" data-display="${encodedDisplay}" data-unit="${encodedUnit}">${this._formatRightValueMarkup(display, unit, false)}</span>`;
    }
    const aboveLabel = heroHeader ? null : row.querySelector('.above-bar-label');
    if (aboveLabel) {
      aboveLabel.innerHTML = `<span class="above-bar-label-name label-left-text">${escapeHtml(name)}</span>${this._formatAboveValueMarkup(display, unit, false)}`;
    }
    return true;
  }

  _fitStackLabels(row, view) {
    if (view?.segmentLabels.length || row.querySelector('.sbcp-stack-labels')) {
      fitStackLabels(row, view?.segmentLabels ?? [], (label, text) => this._measureTextWidthWithStyles(label, text));
    }
  }

  _patchStackRow(row, bar) {
    if (!row) return;
    const previous = this._stackViewCache.get(bar.config)?.view;
    const view = this._buildStackViewModel(bar, { reuse: true });
    if (!view) return;
    const { display, unit } = this._stackPrimaryMarkup(view);
    const hoveredMarker = this._markerHover?.marker;
    if (hoveredMarker && row.contains(hoveredMarker)) {
      const marker = view.markers.find((candidate) => ['generic', 'target'].includes(candidate.type)
        ? hoveredMarker.dataset.markerId === candidate.id
        : hoveredMarker.matches(`.${candidate.type}-marker`));
      if (!marker || !marker.visible) this._clearMarkerHover(hoveredMarker);
    }
    barRenderer.patchBar(row, view.barModel, { revealDuration: 600 });
    if (view.barModel.fill.stackArrangement !== previous?.barModel.fill.stackArrangement) {
      syncSecondaryActions(row, view.secondaryActions);
    }
    setDatasetIfChanged(row, 'baseHeight', view.attributes.baseHeight);
    setDatasetIfChanged(row, 'heightExplicit', view.attributes.heightExplicit ? 'true' : 'false');
    setDatasetIfChanged(row, 'barAnimated', view.attributes.barAnimated ? 'true' : 'false');
    setDatasetIfChanged(row, 'stackMode', view.model.mode);
    setDatasetIfChanged(row, 'stackComposition', view.compositionState ?? 'none');
    setDatasetIfChanged(row, 'stackOverflow', stackOverflowState(view.geometry.overflow ?? view.model.overflow));
    setDatasetIfChanged(row, 'stackClipped', stackClippedState(view.geometry.clipped));

    const needsFit = this._patchRowValue(row, display, unit, view.name, view.layout);

    this._patchRowMarkerLabels(row, view.markers);
    if (view !== previous && (view.segmentLabels.length || previous?.segmentLabels.length)) {
      const transitions = view.segmentLabels.length ? barRenderer.getStackTransitions(row.querySelector('.bar-track')) : [];
      if (transitions.length) {
        hideStackLabels(row);
        Promise.allSettled(transitions.map(transition => transition.finished)).then(() => {
          if (this.isConnected && this._descriptorForRow(row) === bar && this._stackViewCache.get(bar.config)?.view === view) {
            this._fitStackLabels(row, view);
          }
        });
      } else if (needsFit && view.segmentLabels.length) hideStackLabels(row);
      else this._fitStackLabels(row, view);
    }
    return needsFit;
  }

  _patchRow(row, entityCfg, stateObj, previousHass = null) {
    if (!row || !stateObj) return;

    const ecfg = this._resolve(entityCfg);
    const previousScale = this._rowScales.get(entityCfg);
    const rowViewModel = this._buildRowViewModel(entityCfg, ecfg, stateObj);
    const { number: display, unit: displayUnit } = rowViewModel.primaryPresentation;
    const barModel = barRenderModel.buildBarRenderModel(rowViewModel, ecfg, { height: 'var(--sbcp-row-height)' });
    const previousState = getKnownState(previousHass?.states, entityCfg.entity);
    const previous = previousState && rowViewModel.numericValue !== null
      ? resolveRowGeometry(previousHass, ecfg, previousState, previousScale) : null;
    const revealDuration = barRenderModel.getRevealTransitionDuration(previous, {
      valuePercent: rowViewModel.percent, baselinePercent: rowViewModel.baselinePercent,
    });

    // Hover belongs to the card's external labels, never to the shared renderer.
    const hoveredMarker = this._markerHover?.marker;
    if (hoveredMarker && row.contains(hoveredMarker)) {
      const marker = barModel.markers.find(candidate => ['generic', 'target'].includes(candidate.type)
        ? hoveredMarker.dataset.markerId === candidate.id
        : hoveredMarker.matches(`.${candidate.type}-marker`));
      if (!marker || !marker.visible) this._clearMarkerHover(hoveredMarker);
    }
    barRenderer.patchBar(row, barModel, { revealDuration });
    setDatasetIfChanged(row, 'baseHeight', rowViewModel.attributes.baseHeight);
    setDatasetIfChanged(row, 'heightExplicit', rowViewModel.attributes.heightExplicit ? 'true' : 'false');
    setDatasetIfChanged(row, 'barAnimated', rowViewModel.attributes.barAnimated ? 'true' : 'false');

    // A row with secondary buttons keeps its group name even without Tap.
    const actionLabel = row.getAttribute?.('aria-label');
    if (actionLabel != null && actionLabel !== rowViewModel.actionLabel) {
      row.setAttribute('aria-label', rowViewModel.actionLabel);
      if (row.getAttribute('role') === 'group') {
        row.querySelector('.row-action[role="button"]')?.setAttribute('aria-label', rowViewModel.actionLabel);
        syncSecondaryActions(row, secondaryActions(this._actionConfig, entityCfg, rowViewModel.actionLabel));
      }
    }
    const iconChanged = this._patchRowIcon(row, rowViewModel.icon, ecfg.layout.label.position);
    const needsFit = this._patchRowValue(row, display, displayUnit, rowViewModel.name, ecfg.layout);

    this._patchRowMarkerLabels(row, rowViewModel.markers ?? []);
    return needsFit || iconChanged;
  }

  _patchRowMarkerLabels(row, markers) {
    this._patchGenericMarkerLabels(row, markers);
    this._reconcileTargetLabels(row, markers);
    for (const key of ['peak', 'floor']) {
      const label = row.querySelector(`.${key}-value-label`);
      if (!label) continue;
      const marker = this._getMarkerModel(markers, key);
      this._patchMarkerLabelAppearance(label, marker);
      const text = marker?.labelVisible && marker.visible ? marker.label?.text ?? '' : '';
      this._setTextIfChanged(label, text);
      if (text) setStyleIfChanged(label, 'left', `${marker.position ?? 0}%`);
      else setStyleIfChanged(label, 'visibility', 'hidden');
    }
    this._positionRowMarkerLabels(row);
  }

  _positionRowMarkerLabels(row) {
    if (!row.querySelector('.bar-track')) return;
    this._positionTargetLabel(row);
    this._positionMarkerValueLabel(row, '.peak-value-label', '.peak-marker');
    this._positionMarkerValueLabel(row, '.floor-value-label', '.floor-marker');
    this._positionGenericMarkerLabels(row);
  }

  _update(previousHass = null, dirty = ALL_BARS) {
    if (!this._hass || !this._config) return;
    // Descriptors are derived state. Rebuild whenever the normalized config
    // object changes, including internal callers that assign it directly.
    if (this._barsConfig !== this._config) this._syncBarDescriptors(this._actionConfig);
    const rowsEl = this.shadowRoot.querySelector('.rows');
    if (!rowsEl) return;
    this._iconGutterCache = null;

    const bars = this._renderBars ?? this._bars ?? [];
    const presence = bars.map((bar) => (bar.requiresState
      ? !!getKnownState(this._hass.states, bar.config.entity)
      : true));
    const presenceChanged = presence.length !== this._rowPresence.length
      || presence.some((present, index) => present !== this._rowPresence[index]);
    // Explicit refreshes (Recorder, registry) have no previous snapshot.
    const localeChanged = previousHass && dirty === ALL_BARS;
    const shouldPatch = (bar) => dirty === ALL_BARS || dirty.has(bar.key);
    const patchBarRow = (row, bar) => {
      if (bar.kind === 'stack') return this._patchStackRow(row, bar);
      const stateObj = getKnownState(this._hass.states, bar.config.entity);
      if (stateObj) return this._patchRow(row, bar.config, stateObj, previousHass);
    };

    // First render: build the ordered bar list from descriptors.
    if (!this._rendered) {
      this._rowGeneration += 1;
      this._rowPresence = presence;
      const builtRows = this._renderAllBars(rowsEl, bars);
      this._runPostLayoutPasses(builtRows);

      // Attach the row gesture adapter after building present rows. Missing
      // entity warning rows are deliberately absent from this selector.
      this._attachRowActionHandlers(builtRows);
      this._syncUniversalMessages();
      return;
    }

    // Presence changed: replace only the affected placeholders. Unaffected
    // bars keep their DOM node, bindings, focus, reveal state and hysteresis.
    if (presenceChanged) {
      this._rowGeneration += 1;
      this._rowPresence = presence;
      const result = this._syncRowPresence(this._displayBars);
      const rebuiltAll = !result.replaced;
      let liveRows = rebuiltAll
        ? this._renderAllBars(rowsEl, this._displayBars)
        : rowsEl.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
      this._pruneRowRuntimeDiagnostics(bars);
      // A replaced row is initialised once by the presence pass; untouched
      // rows are patched only when their own dependencies changed. A full
      // rebuild already initialised every row.
      if (!rebuiltAll) {
        liveRows.forEach((row) => {
          const bar = this._descriptorForRow(row);
          if (bar && !result.replacedKeys.has(bar.key) && shouldPatch(bar)) patchBarRow(row, bar);
        });
      }
      const viewport = this._sortDirty && this._placeSortedBars(rowsEl);
      if (viewport) liveRows = rowsEl.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
      this._reconcileIconGutters(liveRows);
      this._runPostLayoutPasses(liveRows);
      this._attachRowActionHandlers(liveRows);
      // Restore focus only after the replacement is initialised and bound.
      this._restoreRowFocus(result.focus, result.replacedKeys);
      this._syncUniversalMessages();
      restoreViewport(viewport);
      return;
    }

    // Subsequent renders: patch only bars whose compiled dependencies changed,
    // preserving DOM for smooth transitions and unrelated row work.
    const liveRows = rowsEl.querySelectorAll(LIVE_BAR_ROW_SELECTOR);
    const changed = [];
    for (const row of liveRows) {
      const bar = this._descriptorForRow(row);
      if (bar && shouldPatch(bar) && patchBarRow(row, bar)) changed.push(row);
    }
    const guttersChanged = this._config.stacks?.length && this._reconcileIconGutters(liveRows);
    const viewport = this._sortDirty && this._placeSortedBars(rowsEl);
    if (viewport) this._runPostLayoutPasses();
    else if (guttersChanged || localeChanged || changed.length > 1) this._runPostLayoutPasses(liveRows);
    else if (changed.length) this._runPostLayoutPasses(changed);
    this._syncUniversalMessages();
    restoreViewport(viewport);
  }
}

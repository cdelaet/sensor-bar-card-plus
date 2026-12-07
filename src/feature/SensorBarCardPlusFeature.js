import { createConfigEditor } from '../editor-loader.js';
import { looksLikeEntityId, normalizeCardConfig } from '../config/normalize.js';
import { resolveEntitySource } from '../config/resolve.js';
import { validateNormalizedConfig } from '../config/validate.js';
import { buildRowViewModel } from '../view-model/row-view-model.js';
import { buildBarRenderModel, getRevealTransitionDuration, getEffectiveMarkerColor } from '../view-model/bar-render-model.js';
import { renderBar, patchBar } from '../render/bar-renderer.js';
import { attachTooltips } from '../render/tooltip-controller.js';
import { barTrackStyles, barMarkerStyles, getBarAnimationStyles } from '../render/bar-styles.js';
import { initializeUniversalMessageArea, renderUniversalMessageArea, syncUniversalMessageArea, universalMessageStyles } from '../render/universal-messages.js';
import { HistoricalHostRuntime } from '../history/host-runtime.js';
import { historicalMarkerConsumers, historicalMarkerResults } from '../history/marker-consumers.js';
import { releasePaintPresetConsumer, syncPaintPresetConsumer } from '../dashboard/paint-preset-consumer.js';
import { authoredPaintProperties, resolveScopedPaintPreset } from '../view-model/paint-preset-resolver.js';
import { resolveBaselinePaints } from '../view-model/baseline-paint-resolver.js';
import { resolveTargetAbovePaint, resolveTargetBelowPaint } from '../view-model/target-above-paint-resolver.js';
import { scopeUsesPaintPreset } from '../view-model/paint-destinations.js';
import { formatNumericDisplay } from '../utils/format.js';
import { setStyleIfChanged } from '../utils/dom.js';
import { safeCssColor } from '../utils/css-values.js';
import { getFeatureLabelGeometry, layoutFeatureMarkerLabels } from './marker-label-layout.js';

// Discovery sees parent context, not the feature's optional entity override.
export function supportsSensorBarFeature(_hass, context) {
  return looksLikeEntityId(context?.entity_id)
    || typeof context?.area_id === 'string' && context.area_id.trim().length > 0;
}

// v1.12 defers stacks and the Legend to v1.13 for the Feature and treats ranges
// as conditional (DESIGN-v1.12 §11, D21). Unknown capability keys are diagnosed
// instead of being silently normalised away.
const UNSUPPORTED_FEATURE_CAPABILITIES = [
  ['stacks', 'Stacks are not supported by the Tile feature; use the card.'],
  ['legend', 'The Legend is not supported by the Tile feature; use the card.'],
  ['ranges', 'Ranges are not supported by the Tile feature yet; use the card.'],
];

export function addUnsupportedFeatureDiagnostics(diagnostics, config) {
  const warnings = [...(diagnostics?.warnings ?? [])];
  for (const [key, message] of UNSUPPORTED_FEATURE_CAPABILITIES) {
    if (config?.[key] === undefined) continue;
    warnings.push({ code: `feature.unsupported.${key}`, message, path: key, entity: null });
  }
  return { ...diagnostics, warnings };
}

export class SensorBarCardPlusFeature extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._historicalRuntime = new HistoricalHostRuntime();
    this._paintPresetHandle = null;
    this._paintPresetRegistry = { status: 'loading', presets: {} };
    this._paintPresetDiagnostics = [];
    this._baseDiagnostics = { warnings: [], errors: [] };
    this._scaleHistory = null;
    this._previousRow = null;
    this._labelNodes = new Map();
    this._onLabelResize = () => {
      for (const node of this._labelNodes.values()) node.hidden = true;
      this._scheduleLabelLayout();
    };
    this._updateComplete = Promise.resolve();
  }

  static getStubConfig() {
    return { type: 'custom:sensor-bar-card-plus-feature' };
  }

  static async getConfigElement() {
    return createConfigEditor('sensor-bar-card-plus-feature-editor');
  }

  setConfig(config) {
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      throw new Error('Invalid Sensor Bar Card Plus feature configuration');
    }
    if (config.entities !== undefined) {
      throw new Error('The feature displays one entity; use entity instead of entities');
    }
    if (config.entity != null && config.entity !== '' && !looksLikeEntityId(config.entity)) {
      throw new Error('Feature entity must be a valid entity id');
    }
    const key = JSON.stringify(config);
    if (key === this._configKey) return;
    this._configKey = key;
    this._config = { ...config, ...(typeof config.entity === 'string' ? { entity: config.entity.trim() } : {}) };
    this._configChanged = true;
    this._syncPaintPresetRegistry();
    this._requestUpdate();
  }

  set hass(value) {
    this._hass = value;
    this._syncPaintPresetRegistry();
    const rows = this._normalized?.entities ?? [];
    const hasWindowHelper = rows.some(row => row.peak_marker?.window_entity || row.floor_marker?.window_entity);
    this._historicalRuntime.setHass(value, hasWindowHelper ? historicalMarkerConsumers(rows, value) : null, () => this._requestUpdate());
    this._requestUpdate();
  }
  get hass() { return this._hass; }
  set context(value) {
    if (!this._config?.entity && this._context?.entity_id !== value?.entity_id) this._historicalRuntime.setConsumers([]);
    this._context = value; this._syncPaintPresetRegistry(); this._requestUpdate();
  }
  get context() { return this._context; }
  set color(value) { this._color = value; this._requestUpdate(); }
  get color() { return this._color; }
  set position(value) { this._position = value; this._requestUpdate(); }
  get position() { return this._position; }
  get updateComplete() { return this._updateComplete; }

  connectedCallback() {
    this._historicalRuntime.attach();
    this._syncPaintPresetRegistry();
    this._requestUpdate();
  }

  disconnectedCallback() {
    this._historicalRuntime.detach();
    releasePaintPresetConsumer(this);
    this._paintPresetDiagnostics = [];
    this._tooltipController?.destroy();
    this._tooltipController = null;
    this._stopLabelLayout();
  }

  _syncPaintPresetRegistry() {
    const usesPreset = scopeUsesPaintPreset(this._config);
    if (!this.isConnected || !this._hass?.connection || !usesPreset) {
      if (this._paintPresetHandle) {
        releasePaintPresetConsumer(this);
        this._requestUpdate();
      }
      return;
    }
    syncPaintPresetConsumer(this, () => this._requestUpdate());
  }

  _requestUpdate() {
    if (this._updateScheduled) return;
    this._updateScheduled = true;
    this._updateComplete = Promise.resolve().then(() => {
      this._updateScheduled = false;
      this._reconcile();
    });
  }

  _reconcile() {
    const entity = this._config?.entity || this._context?.entity_id || null;
    if (this._configChanged || entity !== this._entity) {
      this._entity = entity;
      this._configChanged = false;
      this._scaleHistory = null;
      this._previousRow = null;
      this._structureKey = null;
      // Keep inheritance transient: never write context.entity_id into raw config.
      // Unsupported v1.12 capabilities are diagnosed by
      // `addUnsupportedFeatureDiagnostics` and are not normalised as card data.
      const {
        stacks: _unsupportedStacks,
        legend: _unsupportedLegend,
        ranges: _unsupportedRanges,
        ...featureConfig
      } = this._config ?? {};
      this._normalized = this._config ? normalizeCardConfig({
        ...featureConfig,
        type: 'custom:sensor-bar-card-plus',
        entity: undefined,
        entities: entity ? [{ entity, ...(this._config.attribute !== undefined ? { attribute: this._config.attribute } : {}) }] : [],
      }) : null;
      this._baseDiagnostics = addUnsupportedFeatureDiagnostics(
        validateNormalizedConfig(this._normalized),
        this._config
      );
      this._diagnostics = this._baseDiagnostics;
      this._historicalRuntime.setConsumers(historicalMarkerConsumers(this._normalized?.entities ?? [], this._hass), () => this._requestUpdate());
    }

    const normalizedAppearance = this._normalized?.entities?.[0] ?? null;
    this._resolvedAppearance = normalizedAppearance;
    this._paintPresetDiagnostics = [];
    this._diagnostics = this._baseDiagnostics;
    const baselinePaints = normalizedAppearance
      ? resolveBaselinePaints(normalizedAppearance.baseline, this._normalized.baseline, this._paintPresetRegistry)
      : { paints: {}, diagnostics: [] };
    const targetAbove = resolveTargetAbovePaint(normalizedAppearance?.target_above, this._normalized?.target_above, this._paintPresetRegistry);
    const targetBelow = resolveTargetBelowPaint(normalizedAppearance?.target_below, this._normalized?.target_below, this._paintPresetRegistry);
    if (normalizedAppearance && (Object.prototype.hasOwnProperty.call(authoredPaintProperties(this._normalized.bar.paint), 'preset')
      || Object.prototype.hasOwnProperty.call(authoredPaintProperties(normalizedAppearance.bar.paint), 'preset')
      || Object.keys(baselinePaints.paints).length
      || targetAbove.paint !== undefined
      || targetBelow.paint !== undefined
      || baselinePaints.diagnostics.length)) {
      const resolved = resolveScopedPaintPreset({
        inheritedPaint: this._normalized.bar.paint,
        paint: normalizedAppearance.bar.paint,
        registry: this._paintPresetRegistry,
      });
      const baseline = { ...normalizedAppearance.baseline };
      for (const side of ['above', 'below']) {
        if (Object.prototype.hasOwnProperty.call(baselinePaints.paints, side)) {
          baseline[side] = { ...normalizedAppearance.baseline?.[side], paint: baselinePaints.paints[side] };
        }
      }
      this._resolvedAppearance = {
        ...normalizedAppearance,
        bar: { ...normalizedAppearance.bar, paint: resolved.paint },
        ...(Object.keys(baselinePaints.paints).length ? { baseline } : {}),
        target_above: targetAbove,
        target_below: targetBelow,
      };
      this._paintPresetDiagnostics = resolved.diagnostics.map(diagnostic => ({
        ...diagnostic,
        path: `bar.${diagnostic.path}`,
        entity,
      })).concat(baselinePaints.diagnostics.map(diagnostic => ({
        ...diagnostic,
        path: `baseline.${diagnostic.path}`,
        entity,
      }))).concat(targetAbove.diagnostics.map(diagnostic => ({
        ...diagnostic, path: `target.when_above.${diagnostic.path}`, entity,
      }))).concat(targetBelow.diagnostics.map(diagnostic => ({
        ...diagnostic, path: `target.when_below.${diagnostic.path}`, entity,
      })));
      this._diagnostics = {
        ...this._baseDiagnostics,
        warnings: [...(this._baseDiagnostics.warnings ?? []), ...this._paintPresetDiagnostics.map(diagnostic => ({
          ...diagnostic,
          message: `${diagnostic.code}: ${diagnostic.reference ?? 'paint'}`,
        }))],
      };
    }

    const source = resolveEntitySource(this._hass, entity, this._normalized?.entities?.[0]?.attribute);
    const state = source.stateObj;
    let row = null;
    let status = !this._config ? 'Not configured'
      : !entity ? 'Configure an entity'
      : !this._hass ? 'Waiting for Home Assistant'
      : !state ? 'Entity not found'
      : null;
    let textValue = null;
    if (state && this._normalized?.entities[0]) {
      const appearance = this._resolvedAppearance;
      row = buildRowViewModel({
        hass: this._hass, entityConfig: appearance, entityState: state,
        historicalExtrema: historicalMarkerResults(this._historicalRuntime, appearance, this._hass), previousScale: this._scaleHistory,
      });
      this._scaleHistory = { min: row.min, max: row.max };
      if (row.numericValue === null) {
        const stateText = String(row.state ?? '').trim();
        const nonFiniteNumberText = /^[+-]?(?:nan|infinity)$/i.test(stateText);
        if (state.state === 'unknown') status = 'Unknown';
        else if (state.state === 'unavailable') status = 'Unavailable';
        else if (stateText && !nonFiniteNumberText) textValue = row.primaryPresentation.text;
        else status = 'Not numeric';
      }
    }
    this._diagnostics = { ...this._diagnostics, warnings: [
      ...(this._diagnostics?.warnings ?? []).filter(issue => issue.code !== 'target.invalid_ordering'),
      ...(row?.targetDiagnostics ?? []),
      ...(row?.historyDiagnostics ?? []),
    ] };
    this._row = row;
    this._status = status;
    this._textValue = textValue;
    this._render(row, status);
    // Recovery starts a fresh transition, without animating from a fictitious zero.
    this._previousRow = status || textValue !== null ? null : row;
  }

  _ensureDom() {
    if (this._surface) return;
    this.shadowRoot.innerHTML = `
      <style>
        ${barTrackStyles}
        ${barMarkerStyles}
        ${getBarAnimationStyles('.surface[data-bar-animated="false"]')}
        :host {
          display: block;
          width: 100%;
          min-width: 0;
          min-height: var(--feature-height, 42px);
          height: auto;
        }
        .surface {
          position: relative; height: var(--feature-height, 42px); min-width: 0;
          --label-above: 0px; --label-below: 0px;
          --sbcp-row-height: calc(var(--feature-height, 42px) - var(--label-above) - var(--label-below));
        }
        #bar { position: absolute; top: var(--label-above); width: 100%; }
        .compact-labels { font: inherit; font-size: 9px; line-height: 9px; letter-spacing: normal; pointer-events: none; }
        .compact-marker-label {
          position: absolute; top: 0; height: 9px; padding: 0 2px; box-sizing: border-box;
          color: var(--marker-color); white-space: nowrap; overflow: hidden;
          pointer-events: none;
        }
        .compact-marker-label[data-lane="below"] { top: auto; bottom: 0; }
        /* Any reserved label lane caps all glyphs. Uniform scaling preserves shape and edge anchoring. */
        .surface[data-compact-glyphs="true"] .marker-shape-svg { transform: translateX(-50%) scale(0.5); }
        .surface[data-compact-glyphs="true"] :is(.peak-inset, .target-inset, .floor-inset) {
          transform: translateX(-50%) scale(calc(8 / 14)); transform-origin: 50% 100%;
        }
        .surface[data-compact-glyphs="true"] .peak-inset { transform-origin: 50% 0; }
        .surface[data-compact-glyphs="true"] :is(.peak-outset, .target-outset, .floor-outset) {
          transform: translateX(-50%) scale(0.8); transform-origin: 50% 0;
        }
        .surface[data-compact-glyphs="true"] .peak-outset { transform-origin: 50% 100%; }
        .bar-track {
          border-radius: var(--feature-border-radius, 12px);
          background: var(--secondary-background-color, #e8e8e8);
          background: color-mix(in srgb, var(--feature-color, var(--primary-color, #4a9eff)) 12%, var(--secondary-background-color, #e8e8e8));
        }
        .surface .bar-track *, .surface .marker-shape-svg path[data-shape] { pointer-events: none; }
        [hidden] { display: none !important; }
        .status {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          overflow: hidden;
          padding: 0 4px;
          box-sizing: border-box;
          border-radius: var(--feature-border-radius, 12px);
          background: var(--secondary-background-color, #e8e8e8);
          color: var(--secondary-text-color, #888);
          font: inherit;
          font-size: 12px;
        }
        ${universalMessageStyles}
        @media (prefers-reduced-motion: reduce) {
          .surface *, .surface *::before, .surface *::after { transition: none !important; animation: none !important; }
        }
      </style>
      <div id="surface" class="surface" role="group">
        <div id="bar" hidden></div>
        <div id="labels" class="compact-labels" aria-hidden="true"></div>
        <div id="status" class="status" aria-hidden="true"></div>
      </div>
      ${renderUniversalMessageArea()}`;
    this._surface = this.shadowRoot.querySelector('#surface');
    this._bar = this.shadowRoot.querySelector('#bar');
    this._labels = this.shadowRoot.querySelector('#labels');
    this._statusEl = this.shadowRoot.querySelector('#status');
    initializeUniversalMessageArea(this.shadowRoot.querySelector('.sbcp-messages'));
  }

  _render(row, status) {
    this._ensureDom();
    if (this.isConnected) this._tooltipController ??= attachTooltips(this.shadowRoot);
    syncUniversalMessageArea(this.shadowRoot.querySelector('.sbcp-messages'), this._diagnostics);
    const textValue = !status ? this._textValue : null;
    if (typeof this._color === 'string' && this._color) this.style.setProperty('--feature-color', this._color);
    else this.style.removeProperty('--feature-color');
    this._bar.hidden = Boolean(status || textValue !== null);
    this._statusEl.hidden = !status && textValue === null;
    this._statusEl.textContent = status ?? textValue ?? '';
    this._surface.dataset.state = status ? 'unavailable' : textValue !== null ? 'text' : 'numeric';
    const occupancy = row?.markerLabelLaneOccupancy ?? {};
    const geometry = getFeatureLabelGeometry(0, occupancy);
    setStyleIfChanged(this._surface, '--label-above', `${geometry.above}px`);
    setStyleIfChanged(this._surface, '--label-below', `${geometry.below}px`);
    this._syncLabels(row, status || textValue !== null);
    const name = row?.name || this._entity || 'Sensor Bar Card Plus';
    const markerDescription = (row?.markers ?? [])
      .filter(marker => marker.visible && (marker.showMarker || marker.labelVisible))
      .map(marker => {
        const type = marker.type === 'generic' ? 'Reference marker' : `${marker.type[0].toUpperCase()}${marker.type.slice(1)}`;
        const anchor = `${formatNumericDisplay(marker.value, null, this._hass?.locale)}${row.displayUnit ? ` ${row.displayUnit}` : ''}`;
        return `${type} at ${anchor}${marker.labelVisible && marker.label?.text ? `; label ${marker.label.text}` : ''}.`;
      }).join(' ');
    this._surface.setAttribute('aria-label', status
      ? `${name}${this._entity && name !== this._entity ? ` (${this._entity})` : ''}: ${status}${row ? ` (${row.state})` : ''}`
      : textValue !== null ? `${name}${this._entity && name !== this._entity ? ` (${this._entity})` : ''}: ${textValue}`
      : `${name} (${this._entity}): ${row.primaryPresentation.text}. Range ${formatNumericDisplay(row.min, null, this._hass?.locale)} to ${formatNumericDisplay(row.max, null, this._hass?.locale)}${row.displayUnit ? ` ${row.displayUnit}` : ''}.${markerDescription ? ` ${markerDescription}` : ''}`);
    if (status || textValue !== null) return;

    const model = buildBarRenderModel(row, this._resolvedAppearance, { height: 'var(--sbcp-row-height)' });
    // No initial/recovery motion; subsequent numeric updates use the shared timing.
    model.animated = model.animated && Boolean(this._previousRow);
    this._surface.dataset.barAnimated = model.animated ? 'true' : 'false';
    const renderKey = JSON.stringify(model);
    const structureKey = JSON.stringify([model.baseline.configured, model.markers.filter(marker => marker.type !== 'target').map(marker => [marker.type, marker.id])]);
    if (structureKey !== this._structureKey) {
      this._bar.innerHTML = renderBar(model);
      this._structureKey = structureKey;
    } else if (renderKey !== this._barRenderKey) {
      patchBar(this._bar, model, { revealDuration: getRevealTransitionDuration(
        this._previousRow ? { valuePercent: this._previousRow.percent, baselinePercent: this._previousRow.baselinePercent } : null,
        { valuePercent: row.percent, baselinePercent: row.baselinePercent },
      ) });
    }
    this._barRenderKey = renderKey;
    this._scheduleLabelLayout();
  }

  _syncLabels(row, status) {
    const markers = (row?.markers ?? []).filter(marker => marker.labelVisible);
    const ids = new Set(markers.map(marker => marker.id));
    for (const [id, node] of this._labelNodes) {
      if (!ids.has(id)) { node.remove(); this._labelNodes.delete(id); }
    }
    for (const marker of markers) {
      if (!this._labelNodes.has(marker.id)) {
        const node = document.createElement('span');
        node.className = 'compact-marker-label';
        node.dataset.markerId = marker.id;
        node.hidden = true;
        this._labels.append(node);
        this._labelNodes.set(marker.id, node);
      }
      const node = this._labelNodes.get(marker.id);
      node.hidden = true;
      node.dataset.lane = marker.lane;
      setStyleIfChanged(node, '--marker-color', safeCssColor(getEffectiveMarkerColor(marker), '#888888'));
    }
    this._labels.hidden = Boolean(status);
    const required = row?.markerLabelLaneOccupancy?.above || row?.markerLabelLaneOccupancy?.below;
    if (!required) {
      this._stopLabelLayout();
      this._surface.dataset.compactGlyphs = 'false';
    } else if (this.isConnected && !this._labelObserver) {
      this._labelObserver = new ResizeObserver(this._onLabelResize);
      this._labelObserver.observe(this._surface);
      this._labelFonts = document.fonts;
      this._labelFonts.addEventListener('loadingdone', this._onLabelResize);
      const fonts = this._labelFonts;
      fonts.ready.then(() => {
        if (this._labelFonts === fonts) this._scheduleLabelLayout();
      });
    }
  }

  _stopLabelLayout() {
    this._labelObserver?.disconnect();
    this._labelObserver = null;
    this._labelFonts?.removeEventListener('loadingdone', this._onLabelResize);
    this._labelFonts = null;
    if (this._labelFrame) cancelAnimationFrame(this._labelFrame);
    this._labelFrame = null;
  }

  _scheduleLabelLayout() {
    if (!this._labelObserver) return;
    if (this._labelFrame) return;
    this._labelFrame = requestAnimationFrame(() => {
      this._labelFrame = null;
      this._layoutLabels();
    });
  }

  _layoutLabels() {
    const { width, height } = this._surface.getBoundingClientRect();
    const geometry = getFeatureLabelGeometry(height, this._row?.markerLabelLaneOccupancy);
    this._surface.dataset.compactGlyphs = String(geometry.compactGlyphs);
    this._labelMeasure ??= document.createElement('canvas').getContext('2d');
    this._labelMeasure.font = getComputedStyle(this._labels).font;
    const layouts = layoutFeatureMarkerLabels(this._row?.markers ?? [], width, text => this._labelMeasure.measureText(text).width);
    for (const node of this._labelNodes.values()) node.hidden = true;
    for (const label of layouts) {
      const node = this._labelNodes.get(label.id);
      node.dataset.mode = label.mode;
      if (node.textContent !== label.text) node.textContent = label.text;
      setStyleIfChanged(node, 'left', `${label.left}px`);
      setStyleIfChanged(node, 'width', `${label.width}px`);
      node.hidden = label.mode === 'hidden';
    }
  }
}

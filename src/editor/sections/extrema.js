import { cloneDeep, isObject, getPathValue, setPathValue, deletePathValue,
  pruneEmptyObjectsInTarget, normalizeTextValue, normalizeNumberValue } from '../shared/editor-config.js';
import { inheritedOption, syncInheritedChoice, escapeAttribute, normalizeEditorColorValue, normalizeColorComparisonValue, renderColorInput, renderWindowOptions, renderWindowHelperOptions, renderBuiltinMarkerLabelControls } from '../shared/editor-controls.js';
import { getBuiltinMarkerLabelOptions, setBuiltinMarkerLabelField, getEffectiveMarkerDirection, setMarkerDirection } from '../shared/editor-marker-controls.js';
import { canonicalizeHistoricalWindow, parseHistoricalWindow, isEligibleHistoricalWindow } from '../../history/time-window.js';

export function migrateExtremaConfig(config) {
  let changed = false;
  const migrateScope = (scope) => {
    if (!isObject(scope)) return scope;
    let next = scope;
    for (const key of ['peak', 'floor']) {
      const marker = scope[key];
      if (!isObject(marker)) continue;
      const hasReset = Object.prototype.hasOwnProperty.call(marker, 'reset');
      const hasWindow = Object.prototype.hasOwnProperty.call(marker, 'window');
      const canonicalWindow = hasWindow ? canonicalizeHistoricalWindow(marker.window) : undefined;
      const windowChanged = hasWindow && !Object.is(canonicalWindow, marker.window);
      if (!hasReset && !windowChanged) continue;
      if (next === scope) next = { ...scope };
      const { reset, ...rest } = marker;
      if (hasWindow) {
        if (windowChanged) rest.window = canonicalWindow;
      } else {
        const normalized = typeof reset === 'string' ? reset.trim().toLowerCase() : reset;
        const migratedWindow = normalized === 'never' ? 'today' : canonicalizeHistoricalWindow(normalized);
        rest.window = isEligibleHistoricalWindow(migratedWindow)
          ? migratedWindow
          : parseHistoricalWindow(migratedWindow) ? `invalid legacy reset: ${normalized}` : reset ?? null;
      }
      next[key] = rest;
      changed = true;
    }
    return next;
  };
  let next = migrateScope(config);
  if (Array.isArray(config?.entities)) {
    const entities = config.entities.map(migrateScope);
    if (entities.some((entry, index) => entry !== config.entities[index])) next = { ...next, entities };
  }
  return changed ? next : null;
}

// Configuration controls only. No runtime extrema/history state lives here.
export class ExtremaSection {
  constructor(context) { this.context = context; }

  _getScopedPeakConfig(scope) {
    const rawPeak = this.context.read(scope, ['peak']);
    const rawLegacyShow = this.context.read(scope, ['show_peak']);
    const rawLegacyColor = this.context.read(scope, ['peak_color']);
    let mode = scope?.type === 'entity' ? 'inherit' : 'disabled';
    let color = '';

    if (rawPeak?.enabled === true) mode = 'enabled';
    else if (rawPeak?.enabled === false) mode = 'disabled';
    else if (rawLegacyShow === true) mode = 'enabled';
    else if (rawLegacyShow === false) mode = 'disabled';
    if (isObject(rawPeak)) color = rawPeak.color ?? color;

    color = color || rawLegacyColor || '';

    return { mode, color };
  }

  _getEffectiveScopedPeakConfig(scope) {
    const localPeak = this._getScopedPeakConfig(scope);
    if (scope?.type !== 'entity') {
      return localPeak;
    }
    if (!this._hasPeakOverride(scope)) {
      return this._getScopedPeakConfig({ type: 'card' });
    }
    const inheritedPeak = this._getScopedPeakConfig({ type: 'card' });
    return {
      mode: localPeak.mode === 'inherit' ? inheritedPeak.mode : localPeak.mode,
      color: localPeak.color || inheritedPeak.color,
    };
  }

  _hasPeakOverride(scope) {
    const peakValue = this.context.read(scope, ['peak']) ?? {};
    if (isObject(peakValue) && (
      Object.prototype.hasOwnProperty.call(peakValue, 'enabled')
      || Object.prototype.hasOwnProperty.call(peakValue, 'color')
      || Object.prototype.hasOwnProperty.call(peakValue, 'window')
      || Object.prototype.hasOwnProperty.call(peakValue, 'window_entity')
      || Object.prototype.hasOwnProperty.call(peakValue, 'label')
      || Object.prototype.hasOwnProperty.call(peakValue, 'direction')
    )) {
      return true;
    }

    return this.context.read(scope, ['show_peak']) !== undefined
      || this.context.read(scope, ['peak_color']) !== undefined;
  }

  _getPeakSummary(scope) {
    if (scope?.type === 'entity' && !this._hasPeakOverride(scope)) return 'Inherited';
    const peak = this._getEffectiveScopedPeakConfig(scope);
    const custom = peak.color && normalizeColorComparisonValue(peak.color) !== normalizeColorComparisonValue('#888');
    if (peak.mode === 'disabled') return custom ? 'Disabled • Custom color' : 'Disabled';
    if (peak.mode === 'enabled') return custom ? 'Enabled • Custom color' : 'Enabled';
    if (custom) return 'Custom color';
    return 'Inherited';
  }

  _clearPeakOverride(scope) {
    return this.context.mutate(scope, (target) => {
      let nextTarget = deletePathValue(target, ['peak', 'enabled']);
      nextTarget = deletePathValue(nextTarget, ['peak', 'color']);
      nextTarget = deletePathValue(nextTarget, ['peak', 'window']);
      nextTarget = deletePathValue(nextTarget, ['peak', 'window_entity']);
      nextTarget = deletePathValue(nextTarget, ['peak', 'label']);
      nextTarget = deletePathValue(nextTarget, ['peak', 'direction']);
      nextTarget = deletePathValue(nextTarget, ['show_peak']);
      nextTarget = deletePathValue(nextTarget, ['peak_color']);
      nextTarget = pruneEmptyObjectsInTarget(nextTarget, ['peak']);
      return nextTarget;
    }, { rerender: true });
  }

  _setScopedPeakEnabled(scope, value) {
    const boolValue = !!value;
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const currentPeak = isObject(getPathValue(nextTarget, ['peak']))
        ? cloneDeep(getPathValue(nextTarget, ['peak']))
        : {};
      const legacyColor = getPathValue(nextTarget, ['peak_color']);
      if (currentPeak.color === undefined && legacyColor !== undefined) currentPeak.color = legacyColor;
      currentPeak.enabled = boolValue;
      if (scope.type !== 'entity' && boolValue && currentPeak.window === undefined) currentPeak.window = 'today';
      nextTarget = setPathValue(nextTarget, ['peak'], currentPeak);
      nextTarget = deletePathValue(nextTarget, ['show_peak']);
      nextTarget = deletePathValue(nextTarget, ['peak_color']);
      nextTarget = pruneEmptyObjectsInTarget(nextTarget, ['peak']);
      return nextTarget;
    }, { extremumEdit: { key: 'peak', path: ['enabled'], value: boolValue } });
  }

  _setScopedPeakColor(scope, rawValue) {
    const normalizedValue = normalizeEditorColorValue(rawValue);
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const currentPeak = isObject(getPathValue(nextTarget, ['peak']))
        ? cloneDeep(getPathValue(nextTarget, ['peak']))
        : {};
      delete currentPeak.color;
      if (normalizedValue) {
        currentPeak.color = normalizedValue;
      }

      if (Object.keys(currentPeak).length) {
        nextTarget = setPathValue(nextTarget, ['peak'], currentPeak);
      } else {
        nextTarget = deletePathValue(nextTarget, ['peak']);
      }

      nextTarget = deletePathValue(nextTarget, ['peak_color']);
      nextTarget = pruneEmptyObjectsInTarget(nextTarget, ['peak']);
      return nextTarget;
    }, { extremumEdit: { key: 'peak', path: ['color'], value: normalizedValue ? normalizedValue : undefined } });
  }

  _getScopedMarkerExtras(scope, key) {
    const raw = this.context.read(scope, [key]);
    const marker = isObject(raw) ? raw : {};
    const label = isObject(marker.label) ? marker.label : {};
    return {
      window: Object.prototype.hasOwnProperty.call(marker, 'window')
        ? (marker.window == null ? String(marker.window) : normalizeTextValue(marker.window).trim().toLowerCase() || '(empty)')
        : null,
      windowEntity: typeof marker.window_entity === 'string' ? marker.window_entity : '',
      hasWindowEntity: Object.prototype.hasOwnProperty.call(marker, 'window_entity'),
      labelShow: typeof label.show === 'boolean' ? label.show : null,
      labelText: typeof label.text === 'string' ? label.text.replace(/\s+/g, ' ').trim() : null,
      labelShowValue: typeof label.show_value === 'boolean' ? label.show_value : null,
      labelShowUnit: typeof label.show_unit === 'boolean' ? label.show_unit : null,
      labelPrecision: (label.precision ?? label.decimal) === undefined || (label.precision ?? label.decimal) === null || (label.precision ?? label.decimal) === ''
        ? null
        : normalizeNumberValue(label.precision ?? label.decimal),
    };
  }

  _hasExtremumOverride(scope, key) {
    const marker = this.context.read(scope, [key]);
    if (!isObject(marker)) return false;
    return ['enabled', 'color', 'window', 'window_entity', 'label', 'direction'].some((field) => (
      Object.prototype.hasOwnProperty.call(marker, field)
    ));
  }

  _getEffectiveMarkerExtras(scope, key) {
    const local = this._getScopedMarkerExtras(scope, key);
    if (scope?.type !== 'entity') {
      return {
        window: local.window ?? 'today',
        windowEntity: local.windowEntity,
        labelShow: local.labelShow ?? false,
        labelText: local.labelText,
        labelShowValue: local.labelShowValue ?? true,
        labelShowUnit: local.labelShowUnit ?? true,
        labelPrecision: local.labelPrecision,
      };
    }
    const card = this._getScopedMarkerExtras({ type: 'card' }, key);
    if (!this._hasExtremumOverride(scope, key)) {
      return {
        window: card.window ?? 'today',
        windowEntity: card.windowEntity,
        labelShow: card.labelShow ?? false,
        labelText: card.labelText,
        labelShowValue: card.labelShowValue ?? true,
        labelShowUnit: card.labelShowUnit ?? true,
        labelPrecision: card.labelPrecision,
      };
    }
    return {
      window: local.window ?? card.window ?? 'today',
      windowEntity: local.hasWindowEntity ? local.windowEntity : card.windowEntity,
      labelShow: local.labelShow ?? card.labelShow ?? false,
      labelText: Object.prototype.hasOwnProperty.call(this.context.read(scope, [key, 'label']) ?? {}, 'text') ? local.labelText : card.labelText,
      labelShowValue: local.labelShowValue ?? card.labelShowValue ?? true,
      labelShowUnit: local.labelShowUnit ?? card.labelShowUnit ?? true,
      labelPrecision: local.labelPrecision ?? card.labelPrecision,
    };
  }

  _getScopedFloorConfig(scope) {
    const raw = this.context.read(scope, ['floor']);
    const marker = isObject(raw) ? raw : {};
    let mode = scope?.type === 'entity' ? 'inherit' : 'disabled';
    if (marker.enabled === true) mode = 'enabled';
    if (marker.enabled === false) mode = 'disabled';
    const color = marker.color ?? '';
    return { mode, color };
  }

  _getEffectiveScopedFloorConfig(scope) {
    const local = this._getScopedFloorConfig(scope);
    const extras = this._getEffectiveMarkerExtras(scope, 'floor');
    if (scope?.type !== 'entity') return { ...local, ...extras };
    if (!this._hasExtremumOverride(scope, 'floor')) {
      return { ...this._getScopedFloorConfig({ type: 'card' }), ...extras };
    }
    const card = this._getEffectiveScopedFloorConfig({ type: 'card' });
    return {
      mode: local.mode === 'inherit' ? card.mode : local.mode,
      color: local.color || card.color,
      ...extras,
    };
  }

  _getFloorSummary(scope) {
    if (scope?.type === 'entity' && !this._hasExtremumOverride(scope, 'floor')) return 'Inherited';
    const floor = this._getEffectiveScopedFloorConfig(scope);
    if (floor.mode === 'enabled') return floor.color ? 'Enabled • Custom color' : 'Enabled';
    if (floor.color) return 'Disabled • Custom color';
    return 'Disabled';
  }

  _getMarkerResetSummary(key) {
    const scope = { type: 'card' };
    const marker = key === 'peak'
      ? this._getScopedPeakConfig(scope)
      : this._getEffectiveScopedFloorConfig(scope);
    const enabled = marker.mode === 'enabled';
    const window = this._getEffectiveMarkerExtras(scope, key).window;
    return `${enabled ? 'Enabled' : 'Disabled'} · ${window}`;
  }

  _setScopedExtremumEnabled(scope, key, value) {
    const boolValue = !!value;
    return this.context.mutate(scope, target => {
      let next = setPathValue(target, [key, 'enabled'], boolValue);
      if (scope.type !== 'entity' && boolValue && getPathValue(next, [key, 'window']) === undefined) {
        next = setPathValue(next, [key, 'window'], 'today');
      }
      return next;
    }, { extremumEdit: { key, path: ['enabled'], value: boolValue } });
  }

  _setScopedExtremumColor(scope, key, rawValue) {
    const normalizedValue = normalizeEditorColorValue(rawValue);
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const current = isObject(getPathValue(nextTarget, [key]))
        ? cloneDeep(getPathValue(nextTarget, [key]))
        : {};
      delete current.color;
      if (normalizedValue) {
        current.color = normalizedValue;
      }
      const mode = this._getScopedFloorConfig(scope).mode;
      if (key === 'floor' && ((scope?.type === 'entity' && mode !== 'inherit') || (scope?.type !== 'entity' && mode === 'enabled'))) {
        current.enabled = mode === 'enabled';
      }
      if (Object.keys(current).length) nextTarget = setPathValue(nextTarget, [key], current);
      else nextTarget = deletePathValue(nextTarget, [key]);
      return nextTarget;
    }, { extremumEdit: { key, path: ['color'], value: normalizedValue ? normalizedValue : undefined } });
  }

  _setScopedExtremumWindow(scope, key, value) {
    const normalized = canonicalizeHistoricalWindow(normalizeTextValue(value).trim().toLowerCase());
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const current = isObject(getPathValue(nextTarget, [key]))
        ? cloneDeep(getPathValue(nextTarget, [key]))
        : {};
      if (value === 'inherit' && scope.type === 'entity') delete current.window;
      else if (isEligibleHistoricalWindow(normalized)) current.window = normalized;
      else return target;
      if (Object.keys(current).length) nextTarget = setPathValue(nextTarget, [key], current);
      else nextTarget = deletePathValue(nextTarget, [key]);
      return nextTarget;
    }, { extremumEdit: { key, path: ['window'], value: normalized } });
  }

  _setScopedExtremumWindowEntity(scope, key, value) {
    const helper = normalizeTextValue(value).trim();
    if (helper === 'inherit' && scope.type !== 'entity') return false;
    if (helper !== 'inherit' && helper && !/^input_select\.[a-z0-9_]+$/i.test(helper)) return false;
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const current = isObject(getPathValue(nextTarget, [key]))
        ? cloneDeep(getPathValue(nextTarget, [key]))
        : {};
      if (helper === 'inherit' && scope.type === 'entity') delete current.window_entity;
      else if (helper) current.window_entity = helper;
      else if (scope?.type === 'entity') current.window_entity = null;
      else delete current.window_entity;
      if (Object.keys(current).length) nextTarget = setPathValue(nextTarget, [key], current);
      else nextTarget = deletePathValue(nextTarget, [key]);
      return nextTarget;
    }, { extremumEdit: { key, path: ['window_entity'], value: helper || undefined } });
  }

  _setScopedExtremumLabelShow(scope, key, value) {
    const enabled = !!value;
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const current = isObject(getPathValue(nextTarget, [key]))
        ? cloneDeep(getPathValue(nextTarget, [key]))
        : {};
      const label = isObject(current.label) ? cloneDeep(current.label) : {};
      if (scope?.type === 'entity' || enabled) label.show = enabled;
      else delete label.show;
      if (Object.keys(label).length) current.label = label;
      else delete current.label;
      if (Object.keys(current).length) nextTarget = setPathValue(nextTarget, [key], current);
      else nextTarget = deletePathValue(nextTarget, [key]);
      return nextTarget;
    }, { extremumEdit: { key, path: ['label', 'show'], value: enabled } });
  }

  _setScopedExtremumLabelDecimal(scope, key, value) {
    const decimal = normalizeNumberValue(value);
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const current = isObject(getPathValue(nextTarget, [key]))
        ? cloneDeep(getPathValue(nextTarget, [key]))
        : {};
      const label = isObject(current.label) ? cloneDeep(current.label) : {};
      if (decimal !== null) label.decimal = decimal;
      else delete label.decimal;
      if (Object.keys(label).length) current.label = label;
      else delete current.label;
      if (Object.keys(current).length) nextTarget = setPathValue(nextTarget, [key], current);
      else nextTarget = deletePathValue(nextTarget, [key]);
      return nextTarget;
    }, { extremumEdit: { key, path: ['label', 'decimal'], value: decimal } });
  }

  _clearFloorOverride(scope) {
    return this.context.mutate(scope, (target) => {
      let nextTarget = cloneDeep(target);
      const floor = isObject(getPathValue(nextTarget, ['floor']))
        ? cloneDeep(getPathValue(nextTarget, ['floor']))
        : {};
      ['enabled', 'color', 'window', 'window_entity', 'label', 'direction'].forEach((key) => delete floor[key]);
      if (Object.keys(floor).length) nextTarget = setPathValue(nextTarget, ['floor'], floor);
      else nextTarget = deletePathValue(nextTarget, ['floor']);
      return nextTarget;
    }, { rerender: true });
  }

  _setPeakShow(value) {
    return this._setScopedPeakEnabled({ type: 'card' }, value);
  }

  _getPeakShowValue() {
    return this._getScopedPeakConfig({ type: 'card' }).mode === 'enabled';
  }

  authoredColor(scope, key) {
    return (key === 'peak' ? this._getScopedPeakConfig(scope) : this._getScopedFloorConfig(scope)).color;
  }

  syncControls(root, scope, key, drafts, replaced = false) {
    const entity = scope.type === 'entity';
    const prefix = entity ? `entity-${scope.index}-${key}` : key;
    const find = suffix => root.querySelector?.(`#${prefix}-${suffix}`);
    const text = find('label-text');
    if (!text || scope.type === 'stack') return;
    const label = this._getBuiltinMarkerLabelOptions(scope, key);
    drafts.sync(text, label.text, label.textHint, replaced);
    drafts.sync(find('label-precision'), label.precision, label.precisionHint, replaced);
    for (const [suffix, checked] of [[entity ? 'enabled' : 'show', this._getMarkerConfig(scope, key).mode === 'enabled'],
      ['label-show', label.show], ['label-show-value', label.showValue], ['label-show-unit', label.showUnit]]) {
      const control = find(suffix);
      if (control) control.checked = checked;
    }
    const parent = { type: 'card' };
    const local = this._getScopedMarkerExtras(scope, key);
    const inherited = this._getEffectiveMarkerExtras(parent, key);
    const direction = this.context.read(scope, [key, 'direction']) ?? this.context.read(scope, [`${key}_marker`, 'direction']);
    const window = local.window == null ? entity ? 'inherit' : 'today' : canonicalizeHistoricalWindow(local.window);
    const control = find('window');
    if (control?.options && ![...control.options].some(option => option.value === window)) {
      control.innerHTML = renderWindowOptions(window, entity ? inherited.window : undefined);
    }
    syncInheritedChoice(control, window, inherited.window);
    syncInheritedChoice(find('direction'), direction ?? (entity ? 'inherit' : this._getEffectiveMarkerDirection(scope, key)), this._getEffectiveMarkerDirection(parent, key));
    syncInheritedChoice(find('window-entity'), local.hasWindowEntity ? local.windowEntity : entity ? 'inherit' : '', inherited.windowEntity || 'Static window');
  }

  _getMarkerConfig(scope, key) {
    return key === 'peak' ? this._getEffectiveScopedPeakConfig(scope) : this._getEffectiveScopedFloorConfig(scope);
  }
  _getBuiltinMarkerLabelOptions(scope, key) {
    return getBuiltinMarkerLabelOptions(this.context, scope, key, this._getEffectiveMarkerExtras(scope, key).labelShow);
  }
  _renderBuiltinMarkerLabelControls(scope, key, title) {
    return renderBuiltinMarkerLabelControls(scope, key, title, this._getBuiltinMarkerLabelOptions(scope, key));
  }
  _getEffectiveMarkerDirection(scope, key) { return getEffectiveMarkerDirection(this.context, scope, key); }

  render(scope = { type: 'card' }, key = 'peak') {
    const title = key === 'peak' ? 'Peak' : 'Floor';
    const defaultColor = key === 'peak' ? '#888' : '#888888';
    const marker = { ...this._getMarkerConfig(scope, key), ...this._getEffectiveMarkerExtras(scope, key) };
    if (scope?.type === 'entity') {
      const index = scope.index;
      const local = this._getScopedMarkerExtras(scope, key);
      const parent = this._getEffectiveMarkerExtras({ type: 'card' }, key);
      const direction = this.context.read(scope, [key, 'direction']) ?? this.context.read(scope, [`${key}_marker`, 'direction']) ?? 'inherit';
      const inherited = !(key === 'peak' ? this._hasPeakOverride(scope) : this._hasExtremumOverride(scope, key));
      const indent = key === 'peak' ? '\t' : '';
      return `
${indent}                      <div class="field-row">
${indent}                        <div class="toggle">
${indent}                          <input id="entity-${index}-${key}-inherit" type="checkbox" data-kind="entity-${key}-inherit" data-index="${index}"${inherited ? ' checked' : ''}>
                          <label for="entity-${index}-${key}-inherit">Inherit card settings</label>
                        </div>
                      </div>
                      <div class="field-row">
                        <div class="toggle">
                          <input id="entity-${index}-${key}-enabled" type="checkbox" data-kind="entity-${key}-enabled" data-index="${index}"${marker.mode === 'enabled' ? ' checked' : ''}>
                          <label for="entity-${index}-${key}-enabled">Show marker</label>
                        </div>
                      </div>
                      <div class="field-row">
                        <label for="entity-${index}-${key}-color">${title} color</label>
                        ${renderColorInput({ label: `${title} color`,
                          id: `entity-${index}-${key}-color`,
                          kind: `entity-${key}-color`,
                          index,
                          value: marker.color, authored: this.authoredColor(scope, key),
                          fallbackHex: defaultColor,
                          placeholder: 'inherit card default',
                        })}
                      </div>
                      <div class="field-row">
                        <label for="entity-${index}-${key}-window">${title} time window</label>
                        <select id="entity-${index}-${key}-window" data-kind="entity-${key}-window" data-index="${index}" value="${escapeAttribute(marker.window)}">
                          ${renderWindowOptions(local.window ?? 'inherit', parent.window)}
                        </select>
                        <small class="section-note">Recent rolling windows include completed minutes and the current minute; longer windows include completed hours and the current hour. Older history requires Home Assistant statistics.</small>
                      </div>
                      <div class="field-row">
                        <label for="entity-${index}-${key}-window-entity">${title} window Dropdown Helper</label>
                        <select id="entity-${index}-${key}-window-entity" data-kind="entity-${key}-window-entity" data-index="${index}" value="${escapeAttribute(marker.windowEntity ?? '')}">
                          ${renderWindowHelperOptions(this.context.hass, local.hasWindowEntity ? local.windowEntity : 'inherit', parent.windowEntity || 'Static window')}
                        </select>
                        <small class="section-note">The selected helper option overrides this static window. If it is unavailable or unsupported, the static window is used.</small>
                      </div>
                      <div class="field-row">
                        <label for="entity-${index}-${key}-direction">Direction</label>
                        <select id="entity-${index}-${key}-direction" data-kind="entity-${key}-direction" data-index="${index}" value="${this._getEffectiveMarkerDirection(scope, key)}">
                          ${inheritedOption(direction, this._getEffectiveMarkerDirection({ type: 'card' }, key))}
                          <option value="inward"${direction === 'inward' ? ' selected' : ''}>Inward</option>
                          <option value="outward"${direction === 'outward' ? ' selected' : ''}>Outward</option>
                        </select>
                      </div>
                      ${this._renderBuiltinMarkerLabelControls(scope, key, title)}
${indent}                          `;
    }
    return `
            <div class="field-grid">
            <div class="field-row">
              <div class="toggle">
                <input id="${key}-show" type="checkbox" data-field="${key}-show"${marker.mode === 'enabled' ? ' checked' : ''}>
                <label for="${key}-show">Show marker</label>
              </div>
            </div>
            <div class="field-row">
              <label for="${key}-color">${title} color</label>
            ${renderColorInput({ label: `${title} color`,
                id: `${key}-color`,
                field: `${key}-color`,
                value: marker.color, authored: this.authoredColor(scope, key),
                fallbackHex: defaultColor,
                placeholder: defaultColor,
              })}
            </div>
            <div class="field-row">
              <label for="${key}-window">${title} time window</label>
              <select id="${key}-window" data-field="${key}-window" value="${escapeAttribute(marker.window)}">
                ${renderWindowOptions(marker.window)}
              </select>
              <small class="section-note">Recent rolling windows include completed minutes and the current minute; longer windows include completed hours and the current hour. Older history requires Home Assistant statistics.</small>
            </div>
            <div class="field-row">
              <label for="${key}-window-entity">${title} window Dropdown Helper</label>
              <select id="${key}-window-entity" data-field="${key}-window-entity" value="${escapeAttribute(marker.windowEntity ?? '')}">
                ${renderWindowHelperOptions(this.context.hass, marker.windowEntity)}
              </select>
              <small class="section-note">The selected helper option overrides this static window. If it is unavailable or unsupported, the static window is used.</small>
            </div>
            <div class="field-row">
              <label for="${key}-direction">Direction</label>
              <select id="${key}-direction" data-field="${key}-direction" value="${this._getEffectiveMarkerDirection({ type: 'card' }, key)}">
                <option value="inward"${this._getEffectiveMarkerDirection({ type: 'card' }, key) === 'inward' ? ' selected' : ''}>Inward</option>
                <option value="outward"${this._getEffectiveMarkerDirection({ type: 'card' }, key) === 'outward' ? ' selected' : ''}>Outward</option>
              </select>
            </div>
            ${this._renderBuiltinMarkerLabelControls({ type: 'card' }, key, title)}
            </div>`;
  }

  handleField({ field, kind, index, value }) {
    const scope = kind?.startsWith('entity-') ? { type: 'entity', index: Number(index) } : { type: 'card' };
    const control = field ?? kind?.replace(/^entity-/, '');
    const match = control?.match(/^(peak|floor)-(.*)$/);
    if (!match) return false;
    const [, key, option] = match;
    if (option === 'inherit') {
      if (value) key === 'peak' ? this._clearPeakOverride(scope) : this._clearFloorOverride(scope);
      else {
        const show = this._getMarkerConfig(scope, key).mode === 'enabled';
        key === 'peak' ? this._setScopedPeakEnabled(scope, show) : this._setScopedExtremumEnabled(scope, key, show);
      }
      return true;
    }
    if (option === 'show' || option === 'enabled') {
      key === 'peak' ? this._setScopedPeakEnabled(scope, value) : this._setScopedExtremumEnabled(scope, key, value); return true;
    }
    if (option === 'color') { key === 'peak' ? this._setScopedPeakColor(scope, value) : this._setScopedExtremumColor(scope, key, value); return true; }
    if (option === 'window') { this._setScopedExtremumWindow(scope, key, value); return true; }
    if (option === 'window-entity') { this._setScopedExtremumWindowEntity(scope, key, value); return true; }
    if (option === 'direction') { setMarkerDirection(this.context, scope, key, value); return true; }
    const label = option.match(/^label-(show|text|show-value|show-unit|precision)$/);
    if (label) {
      const name = label[1];
      setBuiltinMarkerLabelField(this.context, scope, key, name === 'show-value' ? 'showValue' : name === 'show-unit' ? 'showUnit' : name, value);
      return true;
    }
    return false;
  }
}

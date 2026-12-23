import { isObject, getPathValue, setPathValue, deletePathValue,
  pruneEmptyObjectsInTarget } from '../shared/editor-config.js';
import { bindingAttributes, inheritedOption, syncInheritedChoice, normalizeEditorColorValue, renderColorInput } from '../shared/editor-controls.js';

export function expandedNeedle(raw) {
  return typeof raw === 'boolean' ? { show: raw } : isObject(raw) ? { ...raw } : {};
}

const extentLabel = value => value === 'value' ? 'To value' : 'Full';

export class NeedleSection {
  constructor(context) { this.context = context; }

  _setNeedle(value) {
    return this._setScopedNeedleMode({ type: 'card' }, value ? 'enabled' : 'disabled');
  }

  _getScopedNeedleConfig(scope) {
    const rawNeedle = this.context.read(scope, ['bar', 'needle']);
    let mode = scope?.type === 'entity' ? 'inherit' : 'disabled';
    let color = '';

    if (typeof rawNeedle === 'boolean') {
      if (scope.type === 'entity') color = '#ffffff';
      mode = rawNeedle ? 'enabled' : 'disabled';
    } else if (isObject(rawNeedle)) {
      if (rawNeedle.show === true) {
        mode = 'enabled';
      } else if (rawNeedle.show === false) {
        mode = 'disabled';
      } else if (scope?.type !== 'entity') {
        mode = 'disabled';
      }
      color = rawNeedle.color ?? '';
    }

    const extent = scope.type === 'entity' && typeof rawNeedle !== 'boolean' && rawNeedle?.fill_extent == null
      ? 'inherit' : rawNeedle?.fill_extent === 'value' ? 'value' : 'full';
    return { mode, color, extent };
  }

  _hasNeedleOverride(scope) {
    return this.context.read(scope, ['bar', 'needle']) !== undefined;
  }

  _getEffectiveScopedNeedleConfig(scope) {
    const localNeedle = this._getScopedNeedleConfig(scope);
    if (scope?.type !== 'entity') {
      return localNeedle;
    }
    if (!this._hasNeedleOverride(scope)) {
      return this._getScopedNeedleConfig({ type: 'card' });
    }
    const inheritedNeedle = this._getScopedNeedleConfig({ type: 'card' });
    return {
      mode: localNeedle.mode === 'inherit' ? inheritedNeedle.mode : localNeedle.mode,
      color: localNeedle.color || inheritedNeedle.color,
      extent: localNeedle.extent === 'inherit' ? inheritedNeedle.extent : localNeedle.extent,
    };
  }

  _setScopedNeedleMode(scope, mode) {
    return this.context.mutate(scope, (target) => {
      if (scope.type === 'entity' && mode === 'inherit') {
        return pruneEmptyObjectsInTarget(deletePathValue(target, ['bar', 'needle']), ['bar']);
      }
      const raw = getPathValue(target, ['bar', 'needle']);
      const needle = isObject(raw) ? { ...raw } : {};
      if (mode === 'enabled') needle.show = true;
      else {
        delete needle.color;
        if (scope.type === 'entity') needle.show = false;
        else delete needle.show;
      }
      const next = setPathValue(target, ['bar', 'needle'], needle);
      return pruneEmptyObjectsInTarget(pruneEmptyObjectsInTarget(next, ['bar', 'needle']), ['bar']);
    }, { needleEdit: { field: 'mode', value: mode } });
  }

  _setScopedNeedleColor(scope, rawValue) {
    const normalizedValue = normalizeEditorColorValue(rawValue);
    return this.context.mutate(scope, (target) => {
      const raw = getPathValue(target, ['bar', 'needle']);
      const needle = expandedNeedle(raw);
      if (typeof raw === 'boolean' && scope.type === 'entity'
        && this._getScopedNeedleConfig({ type: 'card' }).extent === 'value') needle.fill_extent = 'full';
      if (normalizedValue && (scope.type === 'entity' || needle.show === true)) needle.color = normalizedValue;
      else delete needle.color;
      if (scope.type !== 'entity' && needle.show === false) delete needle.show;
      const next = setPathValue(target, ['bar', 'needle'], needle);
      return pruneEmptyObjectsInTarget(pruneEmptyObjectsInTarget(next, ['bar', 'needle']), ['bar']);
    }, { needleEdit: { field: 'color', value: normalizedValue } });
  }

  _extentControl(scope) {
    const entity = scope.type === 'entity';
    const { extent } = this._getScopedNeedleConfig(scope);
    return {
      id: entity ? `entity-${scope.index}-needle-fill-extent` : 'bar-needle-fill-extent',
      extent, inherited: entity ? extentLabel(this._getScopedNeedleConfig({ type: 'card' }).extent) : null,
    };
  }

  _renderExtent(scope, needle) {
    const { id, extent, inherited } = this._extentControl(scope);
    const binding = inherited ? { kind: 'entity-needle-fill-extent', index: scope.index } : { field: id };
    return `<div class="field-row needle-extent"${needle.mode === 'enabled' ? '' : ' hidden'}>
      <label for="${id}">Fill extent</label>
      <select id="${id}" ${bindingAttributes(binding)}>
        ${inherited ? inheritedOption(extent, inherited) : ''}
        ${['full', 'value'].map(value => `<option value="${value}"${extent === value ? ' selected' : ''}>${extentLabel(value)}</option>`).join('')}
      </select>
    </div>`;
  }

  syncExtent(root, scope, needle) {
    const { id, extent, inherited } = this._extentControl(scope);
    const select = root.querySelector(`#${id}`);
    if (!select) return;
    select.parentElement.hidden = needle.mode !== 'enabled';
    syncInheritedChoice(select, extent, inherited);
  }

  _getNeedleValue() {
    return this._getScopedNeedleConfig({ type: 'card' }).mode === 'enabled';
  }

  _removeScopedNeedle(scope) {
    return this.context.mutate(scope, (target) => {
      let nextTarget = deletePathValue(target, ['bar', 'needle']);
      nextTarget = pruneEmptyObjectsInTarget(nextTarget, ['bar']);
      return nextTarget;
    });
  }

  _getNeedleSummary(scope) {
    if (scope?.type === 'entity' && !this._hasNeedleOverride(scope)) return 'Inherited';
    const needle = this._getScopedNeedleConfig(scope);
    if (needle.mode === 'disabled') return needle.color ? 'Disabled • Custom color' : 'Disabled';
    if (needle.mode === 'enabled') return needle.color ? 'Enabled • Custom color' : 'Enabled';
    if (needle.color) return 'Custom color';
    if (needle.extent !== 'inherit') return extentLabel(needle.extent);
    return 'Inherited';
  }

  handleField({ field, kind, index, value }) {
    const scope = kind?.startsWith('entity-') ? { type: 'entity', index: Number(index) } : { type: 'card' };
    const control = field ?? kind?.replace(/^entity-/, '');
    if (kind === 'entity-needle-inherit') {
      if (value) this._removeScopedNeedle(scope);
      return true;
    }
    if (['bar-needle-mode', 'needle-mode'].includes(control)) {
      this._setScopedNeedleMode(scope, typeof value === 'boolean' ? (value ? 'enabled' : 'disabled') : value);
      return true;
    }
    if (['bar-needle-fill-extent', 'needle-fill-extent'].includes(control)) {
      if (value !== 'full' && value !== 'value' && !(scope.type === 'entity' && value === 'inherit')) return true;
      this.context.mutate(scope, target => {
        const path = ['bar', 'needle'];
        const raw = getPathValue(target, path);
        const needle = expandedNeedle(raw);
        // Shorthand uses white even when the Card supplies a custom colour.
        if (typeof raw === 'boolean' && scope.type === 'entity'
          && this._getScopedNeedleConfig({ type: 'card' }).color) needle.color = '#ffffff';
        if (value === 'inherit') delete needle.fill_extent;
        else needle.fill_extent = value;
        return pruneEmptyObjectsInTarget(setPathValue(target, path, needle), path);
      });
      return true;
    }
    if (['bar-needle-color', 'needle-color'].includes(control)) { this._setScopedNeedleColor(scope, value); return true; }
    return false;
  }

  render(scope = { type: 'card' }, renderGroup = ({ content }) => content) {
    if (scope?.type === 'entity') {
      const index = scope.index;
      const needleInherited = !this._hasNeedleOverride(scope);
      const entityNeedle = this._getEffectiveScopedNeedleConfig(scope);
      return `
	                      <div class="field-row">
	                        <div class="toggle">
	                          <input id="entity-${index}-needle-inherit" type="checkbox" data-kind="entity-needle-inherit" data-index="${index}"${needleInherited ? ' checked' : ''}>
                          <label for="entity-${index}-needle-inherit">Inherit card settings</label>
                        </div>
                      </div>
                      <div class="field-row">
                        <div class="toggle">
                          <input id="entity-${index}-needle-mode" type="checkbox" data-kind="entity-needle-mode" data-index="${index}"${entityNeedle.mode === 'enabled' ? ' checked' : ''}>
                          <label for="entity-${index}-needle-mode">Enable Needle</label>
                        </div>
                      </div>
	                      ${this._renderExtent(scope, entityNeedle)}
                          <div class="field-row">
                            <label for="entity-${index}-needle-color">Needle color</label>
                        ${renderColorInput({ label: 'Needle color',
                          id: `entity-${index}-needle-color`,
                          kind: 'entity-needle-color',
                          index,
                          value: entityNeedle.color, authored: this._getScopedNeedleConfig(scope).color,
                          fallbackHex: '#ffffff',
	                          placeholder: '#ffffff',
	                        })}
	                      </div>
	                          `;
    }
    const cardNeedle = this._getScopedNeedleConfig(scope);
    return `          <div class="inline-row editor-grid">
            <div class="field-row">
              <div class="toggle">
                <input id="bar-needle-mode" type="checkbox" data-field="bar-needle-mode"${cardNeedle.mode === 'enabled' ? ' checked' : ''}>
                <label for="bar-needle-mode">Enable Needle</label>
              </div>
            </div>
            ${this._renderExtent(scope, cardNeedle)}
            <div class="field-row">
              <label for="bar-needle-color">Needle color</label>
              ${renderColorInput({ label: 'Needle color',
                id: 'bar-needle-color',
                field: 'bar-needle-color',
                value: cardNeedle.color,
                fallbackHex: '#ffffff',
                placeholder: '#ffffff',
              })}
            </div>
          </div>`;
  }
}

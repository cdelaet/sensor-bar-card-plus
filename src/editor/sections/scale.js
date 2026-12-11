import { deletePathValue, pruneEmptyObjectsInTarget } from '../shared/editor-config.js';
import { authoredInput, formatScaleValueInput, renderEntityAttributeInput, renderEntitySourceInput } from '../shared/editor-controls.js';
import { renderDirectionControl, setDirectionValue } from '../shared/direction-control.js';

// The host supplies source reading/canonicalization and a scoped mutation sink.
// No session, entities array, cleanup policy or full editor instance is required.
export function getScaleParts(context, scope, key, effective = false) {
  return context.source(scope, key, effective);
}

export function getScaleFixedValue(context, key) {
  return getScaleParts(context, { type: 'card' }, key).fixed;
}

export function getScaleEntityValue(context, key) {
  return getScaleParts(context, { type: 'card' }, key).entity;
}

export function setScalePart(context, scope, key, part, value) {
  return context.setSource(scope, key, part, value);
}

export function hasScaleOverride(context, scope) {
  const explicit = value => value !== '' && value !== undefined && value !== null;
  return explicit(context.read(scope, ['scale', 'direction'])) || ['min', 'max'].some(key => {
    const parts = getScaleParts(context, scope, key);
    return explicit(parts?.fixed) || explicit(parts?.entity);
  });
}

export function getScaleOverrideSummary(context, scope) {
  const parts = [];
  const min = getScaleParts(context, scope, 'min');
  const max = getScaleParts(context, scope, 'max');
  const direction = context.read(scope, ['scale', 'direction']);
  if (min.entity) parts.push('Min entity');
  else if (formatScaleValueInput(min)) parts.push(`Min ${formatScaleValueInput(min)}`);
  if (max.entity) parts.push('Max entity');
  else if (formatScaleValueInput(max)) parts.push(`Max ${formatScaleValueInput(max)}`);
  if (direction !== undefined) parts.push(`Direction ${direction === 'reverse' ? 'Reverse' : 'Normal'}`);
  return parts.length ? parts.join(' • ') : 'Inherited';
}

export function clearScaleOverride(context, scope) {
  return context.mutate(scope, target => {
    let nextTarget = deletePathValue(target, ['scale', 'min']);
    nextTarget = deletePathValue(nextTarget, ['scale', 'max']);
    nextTarget = deletePathValue(nextTarget, ['scale', 'direction']);
    nextTarget = deletePathValue(nextTarget, ['min']);
    nextTarget = deletePathValue(nextTarget, ['max']);
    nextTarget = deletePathValue(nextTarget, ['min_entity']);
    nextTarget = deletePathValue(nextTarget, ['max_entity']);
    return pruneEmptyObjectsInTarget(nextTarget, ['scale']);
  }, { rerender: true });
}

// Events are already decoded by the host; true means the field was handled,
// including no-op/invalid edits. The host retains delegated event lifecycle.
export function handleScaleField(context, { field, kind, index, value, scope: resolvedScope = null }) {
  if (field === 'scale-direction') {
    setDirectionValue(context, { type: 'card' }, ['scale', 'direction'], value);
    return true;
  }
  const scope = resolvedScope ?? { type: 'entity', index: Number(index) };
  if (kind === 'entity-scale-direction') {
    setDirectionValue(context, scope, ['scale', 'direction'], value);
    return true;
  }
  if (field === 'scale-min' || field === 'scale-max') {
    setScalePart(context, { type: 'card' }, field.slice(6), 'fixed', value);
    return true;
  }
  if (kind === 'scale-min-entity-source' || kind === 'scale-max-entity-source') {
    setScalePart(context, { type: 'card' }, kind.split('-')[1], 'entity', value);
    return true;
  }
  if (kind === 'scale-min-attribute' || kind === 'scale-max-attribute') {
    setScalePart(context, { type: 'card' }, kind.split('-')[1], 'attribute', value);
    return true;
  }
  if (kind === 'entity-scale-inherit') {
    if (value) clearScaleOverride(context, scope);
    return true;
  }
  if (['entity-override-min', 'entity-override-max', 'entity-override-min-entity-source', 'entity-override-max-entity-source', 'entity-override-min-attribute', 'entity-override-max-attribute'].includes(kind)) {
    const part = kind.endsWith('-entity-source') ? 'entity' : kind.endsWith('-attribute') ? 'attribute' : 'fixed';
    setScalePart(context, scope, kind.split('-')[2], part, value);
    return true;
  }
  return false;
}

export function renderScaleSection(context, scope) {
  if (scope?.type === 'entity' || scope?.type === 'stack') {
    const index = scope.index;
    const prefix = scope.type === 'stack' ? `stack-${scope.key}` : `entity-${index}`;
    const minParts = getScaleParts(context, scope, 'min');
    const maxParts = getScaleParts(context, scope, 'max');
    const parentMin = getScaleParts(context, { type: 'card' }, 'min');
    const parentMax = getScaleParts(context, { type: 'card' }, 'max');
    const scaleInherited = !hasScaleOverride(context, scope);
    return `
	                      <div class="field-row">
	                        <div class="toggle">
	                          <input id="${prefix}-scale-inherit" type="checkbox" data-kind="entity-scale-inherit" data-index="${index}"${scaleInherited ? ' checked' : ''}>
	                          <label for="${prefix}-scale-inherit">Inherit card settings</label>
                        </div>
                      </div>
	                      <div class="section-note">Fixed values are used as fallback when entity values are unavailable.</div>
                      <div class="field-row">
                        <label for="${prefix}-min">Min fallback</label>
                        <input id="${prefix}-min" type="number" step="any" data-kind="entity-override-min" data-index="${index}" ${authoredInput(formatScaleValueInput(minParts), formatScaleValueInput(parentMin) || '0')}>
                      </div>
                      <div class="field-row">
                        <label>Min entity</label>
                        ${renderEntitySourceInput('entity-override-min-entity-source', index, minParts.entity, parentMin.entity || 'sensor.example')}
                      </div>
                      ${minParts.entity || parentMin.entity ? `<div class="field-row">
                        <label>Min attribute</label>
                        ${renderEntityAttributeInput('entity-override-min-attribute', index, minParts.attribute, minParts.entity || parentMin.entity, context.hass, {}, parentMin.attribute)}
                      </div>` : ''}
                      <div class="field-row">
                        <label for="${prefix}-max">Max fallback</label>
                        <input id="${prefix}-max" type="number" step="any" data-kind="entity-override-max" data-index="${index}" ${authoredInput(formatScaleValueInput(maxParts), formatScaleValueInput(parentMax) || '100')}>
                      </div>
                      <div class="field-row">
                        <label>Max entity</label>
                        ${renderEntitySourceInput('entity-override-max-entity-source', index, maxParts.entity, parentMax.entity || 'sensor.example')}
                      </div>
                      ${maxParts.entity || parentMax.entity ? `<div class="field-row">
                        <label>Max attribute</label>
                        ${renderEntityAttributeInput('entity-override-max-attribute', index, maxParts.attribute, maxParts.entity || parentMax.entity, context.hass, {}, parentMax.attribute)}
                      </div>` : ''}
                      ${renderDirectionControl(context, scope, {
                        path: ['scale', 'direction'], id: `${prefix}-scale-direction`,
                        kind: 'entity-scale-direction', label: 'Scale Direction',
                      })}
                          `;
  }
  const scaleMin = formatScaleValueInput(getScaleParts(context, { type: 'card' }, 'min'));
  const scaleMax = formatScaleValueInput(getScaleParts(context, { type: 'card' }, 'max'));
  const scaleMinEntity = getScaleEntityValue(context, 'min');
  const scaleMaxEntity = getScaleEntityValue(context, 'max');
  return `	        <div class="section">
	          <div class="section-head">
	            <h3>Scale</h3>
	            <div class="section-note">Entity values take precedence; fixed values are fallback. Direction reverses minimum and maximum positions.</div>
	          </div>
	          <div class="inline-row editor-grid">
            <div class="field-row">
              <label for="scale-min">Min fallback</label>
              <input id="scale-min" type="number" step="any" data-field="scale-min" ${authoredInput(scaleMin, '0')}>
            </div>
            <div class="field-row">
              <label>Min entity</label>
              ${renderEntitySourceInput('scale-min-entity-source', 'card', scaleMinEntity)}
            </div>
            ${scaleMinEntity ? `<div class="field-row">
              <label>Min attribute</label>
              ${renderEntityAttributeInput('scale-min-attribute', 'card', getScaleParts(context, { type: 'card' }, 'min').attribute, scaleMinEntity, context.hass)}
            </div>` : ''}
            <div class="field-row">
              <label for="scale-max">Max fallback</label>
              <input id="scale-max" type="number" step="any" data-field="scale-max" ${authoredInput(scaleMax, '100')}>
            </div>
            <div class="field-row">
              <label>Max entity</label>
              ${renderEntitySourceInput('scale-max-entity-source', 'card', scaleMaxEntity)}
            </div>
            ${scaleMaxEntity ? `<div class="field-row">
              <label>Max attribute</label>
              ${renderEntityAttributeInput('scale-max-attribute', 'card', getScaleParts(context, { type: 'card' }, 'max').attribute, scaleMaxEntity, context.hass)}
            </div>` : ''}
            ${renderDirectionControl(context, scope, {
              path: ['scale', 'direction'], id: 'scale-direction',
              field: 'scale-direction', label: 'Scale Direction',
            })}
          </div>
	        </div>`;
}

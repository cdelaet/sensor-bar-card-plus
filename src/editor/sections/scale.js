import { renderResolvableSourceControls, syncResolvableSourceControls } from '../shared/resolvable-source-controls.js';
import { deletePathValue, pruneEmptyObjectsInTarget } from '../shared/editor-config.js';
import { formatScaleValueInput } from '../shared/editor-controls.js';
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

function scaleControls(context, scope, key, entityIdPrefix = '') {
  const bar = scope.type === 'entity' || scope.type === 'stack';
  const prefix = scope.type === 'stack' ? `stack-${scope.key}` : `entity-${scope.index}`;
  const id = bar ? `${prefix}-${key}` : `scale-${key}`;
  const index = bar ? scope.index : 'card';
  const kind = bar ? `entity-override-${key}` : id;
  const title = key === 'min' ? 'Min' : 'Max';
  return {
    source: getScaleParts(context, scope, key),
    fallback: bar ? getScaleParts(context, scope, key, true) : {},
    value: { id, type: 'number', ...(bar ? { kind, index } : { field: id }) },
    entity: { id: `${entityIdPrefix}${id}-entity`, kind: `${kind}-entity-source`, index },
    attribute: { id: `${id}-attribute`, kind: `${kind}-attribute`, index },
    labels: { value: `${title} fallback`, entity: `${title} entity`, attribute: `${title} attribute` },
    placeholders: { value: key === 'min' ? '0' : '100' }, hass: context.hass,
  };
}

export function syncScaleControls(context, root, scope, options = {}) {
  for (const key of ['min', 'max']) {
    syncResolvableSourceControls(root, scaleControls(context, scope, key, options.entityIdPrefix), options);
  }
}

export function renderScaleSection(context, scope, entityIdPrefix = '') {
  const sources = ['min', 'max'].map(key => renderResolvableSourceControls(scaleControls(context, scope, key, entityIdPrefix))).join('');
  if (scope.type === 'entity' || scope.type === 'stack') {
    const prefix = scope.type === 'stack' ? `stack-${scope.key}` : `entity-${scope.index}`;
    return `<div class="field-row"><div class="toggle">
      <input id="${prefix}-scale-inherit" type="checkbox" data-kind="entity-scale-inherit" data-index="${scope.index}"${hasScaleOverride(context, scope) ? '' : ' checked'}>
      <label for="${prefix}-scale-inherit">Inherit card settings</label>
    </div></div>
    <div class="section-note">Fixed values are used as fallback when entity values are unavailable.</div>
    ${sources}
    ${renderDirectionControl(context, scope, { path: ['scale', 'direction'], id: `${prefix}-scale-direction`,
      kind: 'entity-scale-direction', label: 'Scale Direction' })}`;
  }
  return `<div class="section"><div class="section-head">
    <h3>Scale</h3><div class="section-note">Entity values take precedence; fixed values are fallback. Direction reverses minimum and maximum positions.</div>
    </div><div class="inline-row editor-grid">${sources}
    ${renderDirectionControl(context, scope, { path: ['scale', 'direction'], id: 'scale-direction',
      field: 'scale-direction', label: 'Scale Direction' })}
  </div></div>`;
}

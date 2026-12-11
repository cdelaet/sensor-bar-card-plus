import { deletePathValue, pruneEmptyObjectsInTarget, setPathValue } from './editor-config.js';
import { escapeAttribute, inheritedOption, syncInheritedChoice } from './editor-controls.js';

const isBarScope = scope => scope?.type === 'entity' || scope?.type === 'stack';

export function getDirectionSelection(context, scope, path) {
  const local = context.read(scope, path);
  return isBarScope(scope) && local === undefined ? 'inherit' : local ?? 'normal';
}

export function setDirectionValue(context, scope, path, value) {
  const isBar = isBarScope(scope);
  if (!['normal', 'reverse'].includes(value) && !(isBar && value === 'inherit')) return false;
  return context.mutate(scope, target => {
    const remove = value === 'inherit' || (!isBar && value === 'normal');
    let nextTarget = remove
      ? deletePathValue(target, path)
      : setPathValue(target, path, value);
    nextTarget = pruneEmptyObjectsInTarget(nextTarget, path.slice(0, -1));
    return nextTarget;
  }, { preserveRawConfig: true });
}

export function renderDirectionControl(context, scope, { path, id, field, kind, label }) {
  const isBar = isBarScope(scope);
  const selection = getDirectionSelection(context, scope, path);
  const routing = isBar
    ? `data-kind="${escapeAttribute(kind)}" data-index="${escapeAttribute(scope.index)}"`
    : `data-field="${escapeAttribute(field)}"`;
  const options = [
    ['normal', 'Normal'],
    ['reverse', 'Reverse'],
  ];
  return `<div class="field-row">
    <label for="${escapeAttribute(id)}">${escapeAttribute(label)}</label>
    <select id="${escapeAttribute(id)}" ${routing} value="${escapeAttribute(selection)}">
      ${isBar ? inheritedOption(selection, getDirectionSelection(context, { type: 'card' }, path)) : ''}
      ${options.map(([value, title]) => `<option value="${value}"${selection === value ? ' selected' : ''}>${title}</option>`).join('')}
    </select>
  </div>`;
}

export function syncDirectionControl(control, context, scope, path) {
  syncInheritedChoice(control, getDirectionSelection(context, scope, path), getDirectionSelection(context, { type: 'card' }, path));
}

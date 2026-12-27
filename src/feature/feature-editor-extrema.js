import { setPathValue, deletePathValue, pruneEmptyObjectsInTarget } from '../editor/shared/editor-config.js';
import { patchExtremumWindow } from '../editor/shared/editor-marker-controls.js';

// Feature edits own a single field; standalone cleanup remains in the section.
export function patchFeatureExtremumField(config, { key, path, value, field }) {
  if (path[0] === 'window_entity') {
    if (value !== undefined && value !== null && value !== ''
      && (typeof value !== 'string' || !/^input_select\.[a-z0-9_]+$/i.test(value.trim()))) return config;
    if (typeof value === 'string') value = value.trim();
  }
  if (path[0] === 'window') return patchExtremumWindow(config, key, value);
  if ((field === 'text' && !value) || value === null) value = undefined;
  let next = value === undefined ? deletePathValue(config, [key, ...path]) : setPathValue(config, [key, ...path], value);
  if (field === 'precision') next = deletePathValue(next, [key, 'label', 'decimal']);
  if (key === 'peak' && path[0] === 'enabled') {
    next = deletePathValue(next, ['show_peak']);

  }
  if (key === 'peak' && path[0] === 'color') {
    next = deletePathValue(next, ['peak_color']);
  }
  return pruneEmptyObjectsInTarget(next, [key, ...path.slice(0, -1)]);
}

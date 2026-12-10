let validateNormalizedConfig;
let syncPaintPresetConsumer;
let releasePaintPresetConsumer;

export function installEditorRuntimeHandoff(validator, syncConsumer, releaseConsumer) {
  if ([validator, syncConsumer, releaseConsumer].some(fn => typeof fn !== 'function')) {
    throw new TypeError('The core editor dependencies are unavailable.');
  }
  validateNormalizedConfig = validator;
  syncPaintPresetConsumer = syncConsumer;
  releasePaintPresetConsumer = releaseConsumer;
}

export function validateEditorConfig(...args) {
  if (!validateNormalizedConfig) throw new Error('The core configuration validator has not been installed.');
  return validateNormalizedConfig(...args);
}

export function syncEditorPaintPresetConsumer(...args) {
  if (!syncPaintPresetConsumer) throw new Error('The core dashboard preset consumer has not been installed.');
  return syncPaintPresetConsumer(...args);
}

export function releaseEditorPaintPresetConsumer(...args) {
  if (!releasePaintPresetConsumer) throw new Error('The core dashboard preset consumer has not been installed.');
  return releasePaintPresetConsumer(...args);
}

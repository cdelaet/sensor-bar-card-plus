let validateNormalizedConfig;
let syncPaintPresetConsumer;
let releasePaintPresetConsumer;

// Paint reads Core's private normalization symbols. Core validation compares
// inventory destinations by reference. Keep these operations together.
export let normalizeCardConfig, createPaintInventory, preparePaintState, buildBarDescriptors;
export let componentPositionIssues;

export function installEditorRuntimeHandoff(validator, syncConsumer, releaseConsumer, model) {
  const {
    normalizeCardConfig: normalize, createPaintInventory: inventory,
    preparePaintState: prepare, buildBarDescriptors: descriptors,
    componentPositionIssues: positions,
  } = model ?? {};
  if ([validator, syncConsumer, releaseConsumer, normalize, inventory, prepare, descriptors, positions].some(fn => typeof fn !== 'function')) {
    throw new TypeError('The core editor dependencies are unavailable.');
  }
  validateNormalizedConfig = validator;
  syncPaintPresetConsumer = syncConsumer;
  releasePaintPresetConsumer = releaseConsumer;
  normalizeCardConfig = normalize;
  createPaintInventory = inventory;
  preparePaintState = prepare;
  buildBarDescriptors = descriptors;
  componentPositionIssues = positions;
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

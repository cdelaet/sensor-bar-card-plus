let validateNormalizedConfig;

export function installEditorRuntimeValidator(validator) {
  if (typeof validator !== 'function') throw new TypeError('The core configuration validator is unavailable.');
  validateNormalizedConfig = validator;
}

export function validateEditorConfig(...args) {
  if (!validateNormalizedConfig) throw new Error('The core configuration validator has not been installed.');
  return validateNormalizedConfig(...args);
}

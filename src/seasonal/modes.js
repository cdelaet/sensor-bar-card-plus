/**
 * Seasonal Easter egg modes.
 *
 * `forced` is a deliberate development/testing mode. It uses the production
 * scheduling and overlay path; only the calendar gate is bypassed.
 */
export const SEASONAL_MODES = Object.freeze(['never', 'random', 'always', 'forced']);
export const DEFAULT_SEASONAL_MODE = 'random';

export function normalizeSeasonalMode(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toLowerCase();
  return SEASONAL_MODES.includes(normalized) ? normalized : null;
}

export function hasOwnSeasonalMode(config, key = 'easter_eggs') {
  return Boolean(config) && Object.prototype.hasOwnProperty.call(config, key);
}

/**
 * Resolve precedence: explicit card value, dashboard value, built-in default.
 * A duplicated dashboard property is never resolved arbitrarily; it falls back
 * to the built-in default. An explicit card value always wins.
 */
export function resolveSeasonalMode({
  cardMode = null,
  dashboardMode = null,
  dashboardConflict = false,
  defaultMode = DEFAULT_SEASONAL_MODE,
} = {}) {
  const explicit = normalizeSeasonalMode(cardMode);
  if (explicit) return explicit;
  if (dashboardConflict) return defaultMode;
  return normalizeSeasonalMode(dashboardMode) ?? defaultMode;
}

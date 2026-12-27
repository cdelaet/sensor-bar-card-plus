import { getNormalizedResolvableNumericValue } from '../config/resolve.js';
import { getTargetDirections, hasTargetSource, sameTargetSource } from '../config/directional-targets.js';

export function resolveDirectionalTargets(config, hass, min, max) {
  const directions = getTargetDirections(config);
  const above = { ...directions.above, value: getNormalizedResolvableNumericValue(hass, directions.above.source, min, max) };
  const below = { ...directions.below, value: directions.below.source === above.source
    ? above.value : getNormalizedResolvableNumericValue(hass, directions.below.source, min, max) };
  const invalidOrdering = Number.isFinite(above.value) && Number.isFinite(below.value) && below.value > above.value;
  let sides = ['above', 'below'].filter(side => hasTargetSource(directions[side].source));
  if (!sides.length) sides = ['above']; // Preserve the legacy hidden marker node.
  if (sides.length === 2 && (sameTargetSource(above.source, below.source)
    || Number.isFinite(above.value) && above.value === below.value)) {
    sides = [above.marker?.enabled === false && below.marker?.enabled !== false ? 'below' : 'above'];
  }
  const hasPaint = config?.target_below?.paint || (config?.target_above?.paint
    && (!config.target_above.legacy || above.marker?.enabled !== false));
  const diagnostics = invalidOrdering ? [{ code: 'target.invalid_ordering',
    message: 'Lower Target exceeds upper Target. Check both thresholds.' + (hasPaint ? ' Target colors are disabled.' : ''),
    path: 'target', entity: config?.entity ?? null, above: above.value, below: below.value }] : [];
  return { above, below, markerSides: sides, invalidOrdering, diagnostics };
}

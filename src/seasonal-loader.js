import { defineCompanion, loadCompanion } from './companion-loader.js';
import { SEASONAL_COMPANION_API } from './seasonal/companion-contract.js';

const seasonalFile = typeof __SBCP_SEASONAL_FILE__ === 'string'
  ? __SBCP_SEASONAL_FILE__
  : './sensor-bar-card-plus-seasonal.js';
// Distinguishes companion cache entries. Fetched bytes are not hashed at
// runtime; the exported deterministic build identity is the integrity check.
const seasonalCacheKey = typeof __SBCP_SEASONAL_DIGEST__ === 'string' ? __SBCP_SEASONAL_DIGEST__ : '';

const updateMessage = 'Sensor Bar Card Plus was updated. Refresh Home Assistant to load the matching seasonal decorations.';
const loadMessage = 'Unable to load seasonal decorations. Check connectivity, then refresh Home Assistant.';

defineCompanion('seasonal', {
  file: seasonalFile,
  cacheKey: seasonalCacheKey,
  messages: {
    sourceMode: 'Use the Sensor Bar Card Plus development server for source seasonal decorations, then refresh Home Assistant.',
    updated: updateMessage,
    unavailable: loadMessage,
  },
  validate(companion) {
    if (companion.SEASONAL_COMPANION_API !== SEASONAL_COMPANION_API
        || typeof companion.createSeasonalSession !== 'function') {
      throw new Error(updateMessage);
    }
  },
});

export function loadSeasonalCompanion() {
  return loadCompanion('seasonal');
}

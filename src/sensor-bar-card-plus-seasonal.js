export { createSeasonalSession } from './seasonal/session.js';
export { SEASONAL_COMPANION_API } from './seasonal/companion-contract.js';

export const buildIdentity = typeof __SBCP_BUILD_ID__ === 'string' ? __SBCP_BUILD_ID__ : null;

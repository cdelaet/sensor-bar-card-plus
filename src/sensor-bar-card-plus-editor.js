export { SensorBarCardPlusEditor } from './editor/SensorBarCardPlusEditor.js';
export { SensorBarCardPlusFeatureEditor } from './feature/SensorBarCardPlusFeatureEditor.js';
export { installEditorRuntimeValidator } from './editor/runtime-handoff.js';

export const buildIdentity = typeof __SBCP_BUILD_ID__ === 'string' ? __SBCP_BUILD_ID__ : null;

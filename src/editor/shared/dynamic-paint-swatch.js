import { getDestinationEditorState } from './paint-destination.js';
import { PAINT_DESTINATIONS } from '../../view-model/paint-destinations.js';
import { readPaintPalette } from './paint-sections.js';
import { syncPaintSwatch } from './paint-swatch.js';

export function syncDynamicPaintSwatches(root, context, scope, sections, registry) {
  const prefix = scope.type === 'entity' ? `entity-${scope.index}-` : '';
  for (const destination of PAINT_DESTINATIONS) {
    const id = destination.id === 'bar' && scope.type === 'card'
      ? 'card-paint-editor' : `${prefix}${destination.id}-paint-editor`;
    const swatch = root?.querySelector(`#${id} .paint-editor-swatch`);
    if (!swatch) continue;
    const state = getDestinationEditorState(context, scope, destination,
      readPaintPalette(sections[destination.id], scope), registry);
    syncPaintSwatch(swatch, state.paint, state.previewScale ?? state.scale);
  }
}

export function dynamicScaleStateSignature(hass, sources) {
  return JSON.stringify(sources.map(({ entity, attribute = '' }) => {
    const state = hass?.states?.[entity];
    return [entity, attribute, state ? (attribute ? state.attributes?.[attribute] : state.state) ?? null : null];
  }));
}

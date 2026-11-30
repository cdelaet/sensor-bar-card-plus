import { getDestinationEditorState } from './paint-destination.js';
import { PAINT_DESTINATIONS } from '../../view-model/paint-destinations.js';
import { syncPaintSwatch } from './paint-swatch.js';

function paletteValues(sections, destination, scope) {
  const pair = sections[destination.id];
  return {
    segments: pair.segments._getScopedSegmentsValue(scope),
    gradient_stops: pair.gradientStops._getScopedGradientStopsValue(scope),
  };
}

export function syncDynamicPaintSwatches(root, context, scope, sections, registry) {
  const prefix = scope.type === 'entity' ? `entity-${scope.index}-` : '';
  for (const destination of PAINT_DESTINATIONS) {
    const id = destination.id === 'bar' && scope.type === 'card'
      ? 'card-paint-editor' : `${prefix}${destination.id}-paint-editor`;
    const swatch = root?.querySelector(`#${id} .paint-editor-swatch`);
    if (!swatch) continue;
    const state = getDestinationEditorState(context, scope, destination,
      paletteValues(sections, destination, scope), registry);
    syncPaintSwatch(swatch, state.paint, state.previewScale ?? state.scale);
  }
}

export function dynamicScaleStateSignature(hass, sources) {
  return JSON.stringify(sources.map(({ entity, attribute = '' }) => {
    const state = hass?.states?.[entity];
    return [entity, attribute, state ? (attribute ? state.attributes?.[attribute] : state.state) ?? null : null];
  }));
}

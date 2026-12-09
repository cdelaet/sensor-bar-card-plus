import { SegmentsSection } from '../sections/segments.js';
import { GradientStopsSection } from '../sections/gradient-stops.js';
import { BAR_PAINT, STACK_PAINT, COMPONENT_PAINT } from '../../view-model/paint-destinations.js';

export function createPaintSectionPair(context, ui, createArray) {
  return {
    segments: new SegmentsSection(context, ui, createArray('segments')),
    gradientStops: new GradientStopsSection(context, ui, createArray('gradient_stops')),
  };
}

export function paintSectionSelector(destination, scope) {
  if (scope?.type === 'component') {
    return destination === COMPONENT_PAINT ? `#stack-${scope.key}-component-${scope.componentKey}-paint-editor` : null;
  }
  if (scope?.type === 'stack') {
    return destination === STACK_PAINT ? `#stack-${scope.key}-paint-editor` : null;
  }
  if (destination === STACK_PAINT || destination === COMPONENT_PAINT) return null;
  const entity = scope?.type === 'entity' ? `entity-${scope.index}` : '';
  if (destination === BAR_PAINT) return `#${entity || 'card'}-paint-editor`;
  return `#${entity ? `${entity}-` : ''}${destination.id}-paint-editor`;
}

export function scopePaintSectionUi(root, ui, selector) {
  return {
    ...ui,
    root: scope => {
      const sel = selector(scope);
      return sel ? root?.querySelector(sel) : null;
    },
    focus: (control, scope, options) => {
      const sel = selector(scope);
      if (sel) ui.focus(`${sel} ${control}`, scope, options);
    },
  };
}

export function readPaintPalette(sections, scope) {
  return {
    segments: sections.segments._getScopedSegmentsValue(scope),
    gradient_stops: sections.gradientStops._getScopedGradientStopsValue(scope),
  };
}

export function readDirectionalPaintPalettes(sections, marker, scope) {
  return {
    above: readPaintPalette(sections[`${marker}-above`], scope),
    below: readPaintPalette(sections[`${marker}-below`], scope),
  };
}

export function renderPaintPalette(sections, scope, renderGroup, options = {}) {
  return {
    segments: sections.segments.render(scope, renderGroup, { section: false, ...options }),
    gradient_stops: sections.gradientStops.render(scope, renderGroup, { section: false, ...options }),
  };
}

export function directionalPaintChildren(sections, marker, renderGroup) {
  return (scope, direction) => {
    const group = `${marker}-${direction}`;
    const scopePrefix = scope?.type === 'entity' ? `entity-${scope.index}-` : '';
    const palette = renderPaintPalette(sections[group], scope,
      options => renderGroup({ ...options, group: `${scopePrefix}${group}-${options.group}` }));
    if (scope?.type !== 'entity') return palette;
    const parts = sections[group];
    const fillStyle = parts.segments.fillStyle(scope);
    return {
      segments: renderGroup({ group: `${scopePrefix}${group}-segments`, title: 'Segments',
        summary: parts.segments._getSegmentsSummary(scope),
        inactive: !parts.segments._isSegmentFillStyle(fillStyle), content: palette.segments }),
      gradient_stops: renderGroup({ group: `${scopePrefix}${group}-gradient-stops`, title: 'Gradient Stops',
        summary: parts.gradientStops._getGradientStopsSummary(scope), inactive: fillStyle !== 'gradient', content: palette.gradient_stops }),
    };
  };
}

export function syncPaintSectionRows(sections, scope, options) {
  sections.segments.syncRows(scope, options);
  sections.gradientStops.syncRows(scope, options);
}

export function syncDirectionalPaintRows(sections, marker, scope, options) {
  syncPaintSectionRows(sections[`${marker}-above`], scope, options);
  syncPaintSectionRows(sections[`${marker}-below`], scope, options);
}

export function clearPaintSectionState(sections, scope, property) {
  if (!property || property === 'segments') sections?.segments.clearScopeState(scope);
  if (!property || property === 'gradient_stops') sections?.gradientStops.clearScopeState(scope);
}

export function invalidatePresetPaletteDrafts(sections, scope) {
  if (!sections) return;
  for (const [section, property] of [[sections.segments, 'segments'], [sections.gradientStops, 'gradient_stops']]) {
    if (section.ownsPaintProperty(scope, property)) continue;
    const session = section._getPaletteSession(scope);
    if (session.isPinned) session.invalidate();
  }
}

export function handlePaintPaletteEvent(sections, event, mode = event.type) {
  return sections?.segments.handle(event, mode) || sections?.gradientStops.handle(event, mode) || false;
}

export function handlePaintSectionEvent(sections, event, mode = event.type) {
  return Object.values(sections ?? {}).some(section => handlePaintPaletteEvent(section, event, mode));
}

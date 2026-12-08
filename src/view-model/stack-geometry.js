// Actual-mode stack geometry.
//
// Consumes the accepted resolved quantity model and never re-resolves sources,
// percentages, capacities, completeness or overflow. Accumulates in semantic
// value space from zero, intersects each interval with the visible Scale before
// projection, and projects once. Domain error handling follows CONTRACT §5.1
// and Q29: a non-finite Scale span, endpoint offset, fraction or projected
// value suppresses composition geometry for the update.
//
// Proportional geometry belongs to S4 and is deliberately not implemented.

import { projectScalePercent } from './scale-projection.js';

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/**
 * Midpoint of two finite values without an intermediate non-finite sum.
 * Large same-sign intervals such as `[1.2e308, 1.6e308]` would otherwise
 * produce `Infinity` from `a + b` and silently sample at 0%.
 */
function safeMidpoint(a, b) {
  const sum = a + b;
  if (Number.isFinite(sum)) return sum / 2;
  return a / 2 + b / 2;
}

function componentOrder(a, b) {
  return (a.index ?? 0) - (b.index ?? 0);
}

function projectInterval(rawStart, rawEnd, scale, direction) {
  const low = Math.min(rawStart, rawEnd);
  const high = Math.max(rawStart, rawEnd);
  const clippedStart = Math.max(scale.min, low);
  const clippedEnd = Math.min(scale.max, high);
  const clipped = clippedStart > low || clippedEnd < high;
  const offScale = high <= scale.min || low >= scale.max;
  const clipEdges = [];
  if (clippedStart > low) clipEdges.push(direction === 'reverse' ? 'right' : 'left');
  if (clippedEnd < high) clipEdges.push(direction === 'reverse' ? 'left' : 'right');
  if (!(clippedEnd > clippedStart)) {
    return { empty: true, clipped, offScale, clipEdges };
  }
  const span = scale.max - scale.min;
  const offsetStart = clippedStart - scale.min;
  const offsetEnd = clippedEnd - scale.min;
  if (!isFiniteNumber(offsetStart) || !isFiniteNumber(offsetEnd)) return { failed: true };
  const fractionStart = offsetStart / span;
  const fractionEnd = offsetEnd / span;
  if (!isFiniteNumber(fractionStart) || !isFiniteNumber(fractionEnd)) return { failed: true };
  const startPosition = projectScalePercent(fractionStart * 100, direction);
  const endPosition = projectScalePercent(fractionEnd * 100, direction);
  if (!isFiniteNumber(startPosition) || !isFiniteNumber(endPosition)) return { failed: true };
  return {
    empty: false,
    clipped,
    offScale,
    clipEdges,
    startPct: Math.min(startPosition, endPosition),
    endPct: Math.max(startPosition, endPosition),
  };
}

function suppression(reason, diagnostics, message, path) {
  if (message) {
    diagnostics.push({
      code: 'stacks.geometry.numeric_overflow',
      path: `${path}.geometry`,
      message,
      reason,
    });
  }
  return {
    state: 'suppressed',
    reason,
    segments: [],
    clipped: { positive: false, negative: false },
    diagnostics,
  };
}

/**
 * Build actual composition geometry for one resolved actual-mode stack.
 *
 * Returns `{ state, reason, segments, clipped, diagnostics }`. A segment is
 * `{ id, kind, componentIndex, mode: 'actual', side, startPct, endPct,
 * painted, hidden, clipped, value, magnitude }`. Hidden components advance the
 * cursor and remain in `segments` with `painted: false`; wholly off-scale
 * intervals produce no segment but still contribute to quantities.
 */
export function buildActualStackGeometry({ model, pathPrefix = 'stacks[0]' } = {}) {
  const diagnostics = [];
  if (!model || model.mode !== 'actual') {
    return { state: 'inapplicable', reason: 'not_actual', segments: [], clipped: { positive: false, negative: false }, diagnostics };
  }
  if (model.geometry?.state === 'suppressed') {
    // Unit incompatibility and update-scoped arithmetic suppression are already
    // diagnosed by the quantity model; do not duplicate them here.
    return {
      state: 'suppressed',
      reason: model.geometry.reason,
      segments: [],
      clipped: { positive: false, negative: false },
      diagnostics,
    };
  }

  const scale = model.scale;
  const span = scale.max - scale.min;
  if (!isFiniteNumber(span) || span <= 0) {
    return suppression('numeric_overflow', diagnostics,
      'Scale span is not finite; composition geometry is suppressed for this update.', pathPrefix);
  }

  const segments = [];
  const clippedState = { positive: false, negative: false };
  const partialClipSides = new Set();
  const offScaleSides = new Set();
  const clipEdges = new Set();

  for (const side of ['positive', 'negative']) {
    let cursor = 0;
    const components = model.components
      .filter((component) => !component.available
        && component.included
        && component.known
        && component.contributes
        && component.side === side)
      .sort(componentOrder);
    for (const component of components) {
      const next = cursor + component.signedValue;
      if (!isFiniteNumber(next)) {
        return suppression('numeric_overflow', diagnostics,
          'Component accumulation is not finite; composition geometry is suppressed for this update.', pathPrefix);
      }
      const interval = projectInterval(cursor, next, scale, scale.direction);
      if (interval.failed) {
        return suppression('numeric_overflow', diagnostics,
          'Scale projection is not finite; composition geometry is suppressed for this update.', pathPrefix);
      }
      for (const edge of interval.clipEdges) clipEdges.add(edge);
      clippedState[side] = clippedState[side] || interval.clipped || interval.offScale;
      if (interval.offScale) offScaleSides.add(side);
      else if (interval.clipped && !interval.empty) partialClipSides.add(side);
      if (!interval.empty) {
        segments.push({
          id: `component:${component.index}`,
          kind: 'component',
          componentIndex: component.index,
          mode: 'actual',
          side,
          startPct: interval.startPct,
          endPct: interval.endPct,
          painted: component.visible === true,
          hidden: component.visible !== true,
          clipped: interval.clipped,
          value: component.signedValue,
          magnitude: Math.abs(component.signedValue),
          valueStart: cursor,
          valueEnd: next,
          midValue: safeMidpoint(cursor, next),
        });
      }
      cursor = next;
    }

    const available = model.components
      .filter((component) => component.available
        && component.side === side
        && component.included
        && component.known
        && component.geometryApplicable
        && component.availableMagnitude > 0)
      .sort(componentOrder);
    for (const component of available) {
      const endpoint = side === 'positive'
        ? cursor + component.availableMagnitude
        : cursor - component.availableMagnitude;
      if (!isFiniteNumber(endpoint)) {
        return suppression('numeric_overflow', diagnostics,
          'Available endpoint is not finite; composition geometry is suppressed for this update.', pathPrefix);
      }
      const interval = projectInterval(cursor, endpoint, scale, scale.direction);
      if (interval.failed) {
        return suppression('numeric_overflow', diagnostics,
          'Scale projection is not finite; composition geometry is suppressed for this update.', pathPrefix);
      }
      for (const edge of interval.clipEdges) clipEdges.add(edge);
      clippedState[side] = clippedState[side] || interval.clipped || interval.offScale;
      if (interval.offScale) offScaleSides.add(side);
      else if (interval.clipped && !interval.empty) partialClipSides.add(side);
      if (!interval.empty) {
        segments.push({
          id: `available:${component.index}`,
          kind: 'available',
          componentIndex: component.index,
          mode: 'actual',
          side,
          startPct: interval.startPct,
          endPct: interval.endPct,
          painted: component.visible === true,
          hidden: component.visible !== true,
          clipped: interval.clipped,
          value: component.signedValue,
          magnitude: component.availableMagnitude,
          valueStart: cursor,
          valueEnd: endpoint,
          midValue: safeMidpoint(cursor, endpoint),
        });
      }
      cursor = endpoint;
    }
  }

  for (const side of partialClipSides) {
    diagnostics.push({
      code: 'stacks.scale.clipped',
      path: `${pathPrefix}.scale`,
      side,
      message: `The ${side} composition extends past the visible Scale and is clipped.`,
    });
  }
  for (const side of offScaleSides) {
    diagnostics.push({
      code: 'stacks.scale.off_scale',
      path: `${pathPrefix}.scale`,
      side,
      message: `The ${side} composition lies wholly outside the visible Scale; no fill is drawn.`,
    });
  }
  const overflowSides = ['positive', 'negative'].filter((side) => model.overflow?.[side] === true);
  if (overflowSides.length) {
    diagnostics.push({
      code: 'stacks.capacity.overflow',
      path: `${pathPrefix}.capacity`,
      sides: overflowSides,
      message: `The ${overflowSides.join(' and ')} side exceeds its capacity; the values are not truncated.`,
    });
  }
  segments.sort((a, b) => a.componentIndex - b.componentIndex);
  return {
    state: 'eligible',
    reason: null,
    segments,
    clipped: clippedState,
    clipEdges: [...clipEdges],
    overflow: model.overflow,
    diagnostics,
  };
}

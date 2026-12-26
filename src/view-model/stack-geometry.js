// Stack composition geometry.
//
// Actual mode accumulates in semantic value space from zero, intersects each
// interval with the visible Scale before projection, and projects once.
// Proportional mode builds shares on the 0-100 composition track.
//
// Both modes consume the accepted resolved quantity model and never re-resolve
// sources, percentages, capacities, completeness or overflow. Domain error
// handling follows CONTRACT §5.1-§5.2 and Q29: a non-finite span, endpoint,
// denominator, share or projected value suppresses composition geometry for
// the update.

import { sortComponentSlots } from './display-order.js';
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
      'The Scale is too wide to draw the Stack. Reduce the distance between its limits.', pathPrefix);
  }

  const segments = [];
  const clippedState = { positive: false, negative: false };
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
    for (const component of sortComponentSlots(components, model.componentSort, diagnostics, pathPrefix)) {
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
          'The Stack is too large to draw with Available. Check capacity and readings.', pathPrefix);
      }
      const interval = projectInterval(cursor, endpoint, scale, scale.direction);
      if (interval.failed) {
        return suppression('numeric_overflow', diagnostics,
          'Scale projection is not finite; composition geometry is suppressed for this update.', pathPrefix);
      }
      for (const edge of interval.clipEdges) clipEdges.add(edge);
      clippedState[side] = clippedState[side] || interval.clipped || interval.offScale;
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

  for (const side of ['positive', 'negative']) {
    if (!clippedState[side]) continue;
    const intersectsScale = segments.some(segment => segment.side === side);
    const scaleLimit = side === 'positive' ? scale.max : -scale.min;
    const sharesCapacityLimit = intersectsScale && scale.min <= 0 && scale.max >= 0
      && model.overflow?.[side] === true && model.capacity[side].value === scaleLimit;
    diagnostics.push({
      code: intersectsScale ? 'stacks.scale.clipped' : 'stacks.scale.off_scale',
      path: `${pathPrefix}.scale`,
      side,
      sharesCapacityLimit,
      message: intersectsScale
        ? `Some Components on the ${side} side are not fully visible on the Scale.`
        : `The ${side} composition is entirely outside the visible Scale.`,
    });
  }
  const overflowSides = ['positive', 'negative'].filter((side) => model.overflow?.[side] === true);
  if (overflowSides.length) {
    diagnostics.push({
      code: 'stacks.capacity.overflow',
      path: `${pathPrefix}.capacity`,
      sides: overflowSides,
      message: `Capacity exceeded on the ${overflowSides.join(' and ')} ${overflowSides.length === 1 ? 'side' : 'sides'}.`,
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

function missingProportionalInput(component) {
  if (!component.included || component.known === true) return false;
  // A known negative side cannot supply a proportional share (D24).
  return component.available ? component.geometryApplicable === true : component.side !== 'negative';
}

function proportionalInvalid(components) {
  return components.some((component) => !component.available
    && component.included === true
    && component.known === true
    && component.modeValid === false
    && Number.isFinite(component.signedValue)
    && component.signedValue < 0);
}

function proportionalCandidate(component) {
  if (!component.included || !component.known) return null;
  if (component.available) {
    if (!component.geometryApplicable || !(component.availableMagnitude > 0)) return null;
    return { component, kind: 'available', magnitude: component.availableMagnitude };
  }
  if (component.modeValid !== true || component.side !== 'positive') return null;
  if (!(component.signedValue > 0)) return null;
  return { component, kind: 'component', magnitude: component.signedValue };
}

function proportionalMissingIndicators({ components, segments, direction }) {
  const byIndex = new Map(segments.map(segment => [segment.componentIndex, segment]));
  const indicators = [];
  let cursor = 0;
  let run = null;
  const flush = () => {
    if (!run) return;
    const positionPercent = projectScalePercent(run.scalePercent, direction);
    if (isFiniteNumber(positionPercent)) {
      indicators.push({
        id: `missing:${run.componentIndices[0]}`,
        kind: run.kind,
        componentIndices: [...run.componentIndices],
        scalePercent: run.scalePercent,
        positionPercent,
      });
    }
    run = null;
  };
  const append = (component, kind) => {
    if (!run) {
      run = { scalePercent: cursor, kind, componentIndices: [component.index] };
    } else {
      run.componentIndices.push(component.index);
      if (kind === 'missing') run.kind = 'missing';
    }
  };

  for (const component of components) {
    const segment = byIndex.get(component.index);
    if (segment) {
      cursor = segment.shareEnd;
      flush();
      continue;
    }
    if (!component.included || component.visible !== true) {
      flush();
      continue;
    }
    if (component.available) {
      if (!component.geometryApplicable) {
        flush();
        continue;
      }
      if (component.known !== true) {
        append(component, 'missing');
        continue;
      }
      flush();
      continue;
    }
    if (component.known === true) {
      if (component.modeValid === false
        && Number.isFinite(component.signedValue) && component.signedValue < 0) {
        append(component, 'invalid');
        continue;
      }
      flush();
      continue;
    }
    // A known negative side cannot become a valid proportional segment. It is
    // non-applicable, not missing.
    if (component.side === 'negative') {
      flush();
      continue;
    }
    append(component, 'missing');
  }
  flush();

  const merged = [];
  for (const indicator of indicators) {
    const previous = merged.at(-1);
    if (previous && Math.abs(previous.scalePercent - indicator.scalePercent) < 1e-6) {
      previous.componentIndices.push(...indicator.componentIndices);
      if (indicator.kind === 'missing') previous.kind = 'missing';
    } else {
      merged.push(indicator);
    }
  }
  return merged;
}

/**
 * Build proportional composition geometry for one resolved proportional stack.
 *
 * A segment is `{ id, kind, componentIndex, mode: 'proportional', side, share,
 * startPct, endPct, samplePercent, painted, hidden, value, magnitude,
 * shareStart, shareEnd }`. Hidden segments reserve a gap in the denominator;
 * unknown segments are omitted and mark the composition incomplete; known
 * negative components are invalid proportional contributions and are omitted.
 */
export function buildProportionalStackGeometry({ model, pathPrefix = 'stacks[0]' } = {}) {
  const diagnostics = [];
  const components = model?.components ?? [];
  const missing = components.find(missingProportionalInput);
  const incomplete = Boolean(missing);
  const empty = (state, reason = null, extra = {}) => ({
    state: state === 'suppressed' ? 'suppressed' : 'empty',
    reason,
    segments: [],
    denominator: 0,
    incomplete,
    invalid: proportionalInvalid(components),
    missingIndicators: [],
    clipped: { positive: false, negative: false },
    clipEdges: [],
    ...extra,
  });
  if (!model || model.mode !== 'proportional') {
    return empty('empty', 'not_proportional');
  }
  if (model.geometry?.state === 'suppressed') {
    return empty('suppressed', model.geometry.reason, {
      denominator: null,
      overflow: model.overflow,
      diagnostics,
    });
  }

  const invalid = proportionalInvalid(components);
  let orderedComponents = [...components].sort((a, b) =>
    (a.available ? 1 : 0) - (b.available ? 1 : 0) || componentOrder(a, b));
  let candidates = orderedComponents
    .map(proportionalCandidate)
    .filter(Boolean);

  let denominator = 0;
  for (const candidate of candidates) {
    denominator += candidate.magnitude;
    if (!isFiniteNumber(denominator)) {
      return {
        ...suppression('numeric_overflow', diagnostics,
          'The total is too large to draw proportional shares. Check capacity and readings.', pathPrefix),
        denominator: null,
        incomplete,
        invalid,
        missingIndicators: [],
        clipEdges: [],
        overflow: model.overflow,
      };
    }
  }

  if (denominator === 0) {
    if (incomplete) {
      const missingAvailable = components.some(component => component.available && missingProportionalInput(component));
      // Available needs a complete total, so even an invalid negative can block it.
      const input = missingAvailable
        ? components.find(component => component.included && !component.available && !component.modeValid)
        : missing;
      let causePath;
      if (input) {
        causePath = input.sourceState === 'capacity_unresolved'
          ? `${pathPrefix}.capacity.${input.side}`
          : `${pathPrefix}.components[${input.index}].value`;
      } else if (model.capacity?.positive?.known === false) {
        causePath = `${pathPrefix}.capacity.positive`;
      }
      diagnostics.push({
        code: 'stacks.composition.no_usable_data',
        path: `${pathPrefix}.components`,
        causePath,
        message: missingAvailable
          ? 'No shares to display. Remaining capacity cannot be calculated.'
          : 'No shares to display. Check missing Component values and capacity.',
      });
    }
    return empty('empty', 'zero_denominator', {
      overflow: model.overflow,
      diagnostics,
    });
  }

  // Preserve the denominator's original summation order. Move status cues
  // with the ranked intervals and leave Available at the outer edge.
  if (model.componentSort) {
    const byComponent = new Map(candidates.map(candidate => [candidate.component, candidate]));
    const ordinary = orderedComponents.filter(c => !c.available && c.side !== 'none');
    orderedComponents = sortComponentSlots(ordinary, model.componentSort, diagnostics, pathPrefix)
      .concat(orderedComponents.filter(c => c.available));
    candidates = orderedComponents.map(c => byComponent.get(c)).filter(Boolean);
  }
  const segments = [];
  let cursor = 0;
  for (let index = 0; index < candidates.length; index += 1) {
    const candidate = candidates[index];
    const share = candidate.magnitude / denominator;
    if (!isFiniteNumber(share)) {
      return {
        ...suppression('numeric_overflow', diagnostics,
          'Composition share is not finite; proportional geometry is suppressed for this update.', pathPrefix),
        denominator: null,
        incomplete,
        invalid,
        missingIndicators: [],
        clipEdges: [],
        overflow: model.overflow,
      };
    }
    const next = index === candidates.length - 1 ? 100 : cursor + share * 100;
    if (!isFiniteNumber(next)) {
      return {
        ...suppression('numeric_overflow', diagnostics,
          'Composition share projection is not finite; proportional geometry is suppressed for this update.', pathPrefix),
        denominator: null,
        incomplete,
        invalid,
        missingIndicators: [],
        clipEdges: [],
        overflow: model.overflow,
      };
    }
    const projectedStart = projectScalePercent(cursor, model.scale.direction);
    const projectedEnd = projectScalePercent(next, model.scale.direction);
    if (!isFiniteNumber(projectedStart) || !isFiniteNumber(projectedEnd)) {
      return {
        ...suppression('numeric_overflow', diagnostics,
          'Composition projection is not finite; proportional geometry is suppressed for this update.', pathPrefix),
        denominator: null,
        incomplete,
        invalid,
        missingIndicators: [],
        clipEdges: [],
        overflow: model.overflow,
      };
    }
    const component = candidate.component;
    segments.push({
      id: component.available ? `available:${component.index}` : `component:${component.index}`,
      kind: candidate.kind,
      componentIndex: component.index,
      mode: 'proportional',
      side: 'positive',
      share,
      startPct: Math.min(projectedStart, projectedEnd),
      endPct: Math.max(projectedStart, projectedEnd),
      samplePercent: (cursor + next) / 2,
      painted: component.visible === true,
      hidden: component.visible !== true,
      clipped: false,
      value: component.signedValue,
      magnitude: candidate.magnitude,
      shareStart: cursor,
      shareEnd: next,
    });
    cursor = next;
  }

  // Only the coordinates move. Keep keyed Paint and keyboard order stable.
  if (model.componentSort) segments.sort((a, b) => a.componentIndex - b.componentIndex);
  const overflowSides = ['positive', 'negative'].filter((side) => model.overflow?.[side] === true);
  if (overflowSides.length) {
    diagnostics.push({
      code: 'stacks.capacity.overflow',
      path: `${pathPrefix}.capacity`,
      sides: overflowSides,
      message: 'Capacity exceeded. The bar still shows proportional shares.',
    });
  }

  return {
    state: 'eligible',
    reason: null,
    segments,
    denominator,
    incomplete,
    invalid,
    missingIndicators: proportionalMissingIndicators({
      components: orderedComponents, segments, direction: model.scale.direction,
    }),
    clipped: { positive: false, negative: false },
    clipEdges: [],
    overflow: model.overflow,
    diagnostics,
  };
}

/** Dispatch composition geometry by the resolved Stack mode. */
export function buildStackGeometry({ model, pathPrefix = 'stacks[0]' } = {}) {
  if (model?.mode === 'proportional') {
    return buildProportionalStackGeometry({ model, pathPrefix });
  }
  return buildActualStackGeometry({ model, pathPrefix });
}

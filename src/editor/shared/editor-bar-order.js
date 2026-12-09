import { normalizeOrderValue } from '../../config/stack.js';
import { compareBarOrder, implicitBarOrder } from '../../view-model/bar-descriptor.js';
import { isObject, serializeConfig } from './editor-config.js';

const isStackEntry = value => isObject(value);

function orderOf(value) {
  return normalizeOrderValue(isObject(value) ? value.order : undefined).order;
}

function effectiveOrder(value, kind, index, entityCount) {
  const explicit = orderOf(value);
  return explicit ?? implicitBarOrder(kind, index, entityCount);
}

function cloneItem(kind, value) {
  if (isObject(value)) return { ...value };
  return kind === 'entity' ? value : value;
}

function withOrder(value, kind, order) {
  if (order == null) return value;
  if (kind === 'entity' && typeof value === 'string') return { entity: value, order };
  if (!isObject(value)) return value;
  return { ...value, order };
}

export function buildBarSequence(entities, stacks) {
  const items = [];
  const entityList = Array.isArray(entities) ? entities : [];
  entityList.forEach((item, index) => {
    items.push({
      kind: 'entity',
      index,
      declarationIndex: index,
      item,
      effectiveOrder: effectiveOrder(item, 'entity', index),
    });
  });
  (Array.isArray(stacks) ? stacks : []).forEach((item, index) => {
    if (!isStackEntry(item)) return;
    items.push({
      kind: 'stack',
      index,
      declarationIndex: index,
      item,
      effectiveOrder: effectiveOrder(item, 'stack', index, entityList.length),
    });
  });
  return items.sort(compareBarOrder);
}

function orderKey(kind, index) {
  return `${kind}:${index}`;
}

function sequenceMatches(entities, stacks, desired) {
  const sorted = buildBarSequence(entities, stacks);
  if (sorted.length !== desired.length) return false;
  return sorted.every((entry, index) => (
    entry.kind === desired[index].kind
    && orderKey(entry.kind, entry.index) === desired[index].key
  ));
}

function findBoundedSpan(descriptors, first, last) {
  const length = descriptors.length;
  const left = Math.max(0, first - 1);
  const right = Math.min(length - 1, last + 1);
  let maxPrefix = left;
  while (maxPrefix < right && compareBarOrder(descriptors[maxPrefix], descriptors[maxPrefix + 1]) < 0) {
    maxPrefix++;
  }
  if (maxPrefix === right) return null;
  let minSuffix = right;
  while (minSuffix > left && compareBarOrder(descriptors[minSuffix - 1], descriptors[minSuffix]) < 0) {
    minSuffix--;
  }

  const boundedByRawSlot = first > 0 || last < length - 1;
  let best = null;
  for (let count = 1; count <= last - first + 1; count += 1) {
    const firstStart = Math.max(first, minSuffix - count);
    const lastStart = Math.min(last - count + 1, maxPrefix + 1);
    for (let start = firstStart; start <= lastStart; start += 1) {
      const end = start + count - 1;
      const lower = start > 0 ? descriptors[start - 1].effectiveOrder : 0;
      const upper = end + 1 < length ? descriptors[end + 1].effectiveOrder : null;
      if (!Number.isSafeInteger(lower) || lower < 0) continue;
      if (upper !== null && !Number.isSafeInteger(upper)) continue;
      const strictSpace = upper === null
        ? lower <= Number.MAX_SAFE_INTEGER - count : upper - lower >= count + 1;
      const tiedOrders = !strictSpace && boundedByRawSlot
        ? assignOrdersWithTies(descriptors, start, end, lower, upper) : null;
      if (!strictSpace && !tiedOrders) continue;

      // Prefer interior spans that leave both prefix and tail untouched, then
      // spans that preserve the tail, then longer preserved prefixes.
      const score = (start > 0 && end + 1 < length ? 4 : 0)
        + (end + 1 < length ? 2 : 0)
        + start / length;
      if (!best || score > best.score) best = { start, count, lower, upper, tiedOrders, score };
    }
    if (best) return { start: best.start, orders: best.tiedOrders ?? assignSpanOrders(best) };
  }
  return null;
}

function assignOrdersWithTies(descriptors, start, end, lower, upper) {
  const tieFits = index => compareBarOrder(
    { ...descriptors[index - 1], effectiveOrder: 0 },
    { ...descriptors[index], effectiveOrder: 0 },
  ) < 0;
  let order = lower;
  const orders = [];
  for (let index = start; index <= end; index++) {
    if (index === 0 || !tieFits(index)) order++;
    orders.push(order);
  }
  if (!Number.isSafeInteger(order) || (upper !== null && (order > upper || order === upper && !tieFits(end + 1)))) return null;
  return orders;
}

function assignSpanOrders({ count, lower, upper }) {
  if (upper === null) {
    const step = lower <= Number.MAX_SAFE_INTEGER - 100 * count
      ? 100
      : Math.max(1, Math.floor((Number.MAX_SAFE_INTEGER - lower) / count));
    return Array.from({ length: count }, (_, offset) => lower + step * (offset + 1));
  }
  if (lower > 0 && upper - lower >= 100 * (count + 1)) {
    return Array.from({ length: count }, (_, offset) => lower + 100 * (offset + 1));
  }
  return Array.from(
    { length: count },
    (_, offset) => lower + Math.floor(((offset + 1) * (upper - lower)) / (count + 1)),
  );
}

/**
 * Apply one intended manual bar sequence using stable entry slots rather than
 * value lookup. Rejected raw Stack slots remain in place, and conflicting
 * explicit orders renumber only the smallest bounded span needed.
 */
export function writeBarOrder(entitiesInput, stacksInput, ordered) {
  const entities = (entitiesInput ?? []).map(item => cloneItem('entity', item));
  const stacks = (stacksInput ?? []).map(item => cloneItem('stack', item));

  const resolved = (ordered ?? []).map(entry => ({
    kind: entry.kind,
    item: Object.prototype.hasOwnProperty.call(entry, 'item')
      ? cloneItem(entry.kind, entry.item)
      : entry.kind === 'entity' ? entities[entry.index] : stacks[entry.index],
    session: entry.session ?? null,
    nextIndex: -1,
  }));

  const nextEntities = [];
  const stackQueue = [];
  for (const entry of resolved) {
    if (entry.kind === 'entity') {
      entry.nextIndex = nextEntities.length;
      nextEntities.push(entry.item);
    } else if (isStackEntry(entry.item)) {
      stackQueue.push(entry);
    }
  }

  const nextStacks = [];
  const nextStackSessions = [];
  let stackCursor = 0;
  for (const rawSlot of stacks) {
    if (!isStackEntry(rawSlot)) {
      nextStacks.push(rawSlot);
      nextStackSessions.push(null);
      continue;
    }
    if (stackCursor < stackQueue.length) {
      const entry = stackQueue[stackCursor++];
      entry.nextIndex = nextStacks.length;
      nextStacks.push(entry.item);
      nextStackSessions.push(entry.session);
    }
  }
  while (stackCursor < stackQueue.length) {
    const entry = stackQueue[stackCursor++];
    entry.nextIndex = nextStacks.length;
    nextStacks.push(entry.item);
    nextStackSessions.push(entry.session);
  }

  const desiredKeys = resolved
    .filter(entry => entry.nextIndex >= 0)
    .map(entry => ({
      kind: entry.kind,
      index: entry.nextIndex,
      key: orderKey(entry.kind, entry.nextIndex),
      session: entry.session,
    }));
  const sessions = {
    entities: desiredKeys.filter(entry => entry.kind === 'entity').map(entry => entry.session),
    stacks: nextStackSessions,
  };
  const collectionsChanged = serializeConfig(nextEntities) !== serializeConfig(entities)
    || serializeConfig(nextStacks) !== serializeConfig(stacks);

  if (sequenceMatches(nextEntities, nextStacks, desiredKeys)) {
    return { entities: nextEntities, stacks: nextStacks, keys: desiredKeys, sessions, changed: collectionsChanged };
  }

  const descriptors = desiredKeys.map(entry => {
    const item = entry.kind === 'entity' ? nextEntities[entry.index] : nextStacks[entry.index];
    return {
      kind: entry.kind,
      declarationIndex: entry.index,
      effectiveOrder: effectiveOrder(item, entry.kind, entry.index, nextEntities.length),
      writable: isObject(item) || entry.kind === 'entity' && typeof item === 'string',
    };
  });
  // Non-writable slots keep their implicit order at the new declaration
  // index. Solve each writable run between those fixed boundaries.
  let first = 0;
  for (let boundary = 0; boundary <= descriptors.length; boundary++) {
    if (descriptors[boundary]?.writable) continue;
    const span = first < boundary ? findBoundedSpan(descriptors, first, boundary - 1) : null;
    span?.orders.forEach((order, offset) => {
      const entry = desiredKeys[span.start + offset];
      const list = entry.kind === 'entity' ? nextEntities : nextStacks;
      list[entry.index] = withOrder(list[entry.index], entry.kind, order);
    });
    first = boundary + 1;
  }

  return { entities: nextEntities, stacks: nextStacks, keys: desiredKeys, sessions, changed: true };
}

/**
 * Apply one intended visible Component sequence into raw `stack.components`,
 * leaving rejected non-object raw slots in their original raw positions.
 */
export function writeComponentOrder(rawComponentsInput, ordered) {
  const rawComponents = Array.isArray(rawComponentsInput) ? rawComponentsInput : [];
  const queue = (ordered ?? []).filter(entry => isObject(entry?.item));
  const components = [];
  const sessions = [];
  const expectedIndices = [];
  let cursor = 0;

  for (const rawSlot of rawComponents) {
    if (!isObject(rawSlot)) {
      components.push(rawSlot);
      sessions.push(null);
      continue;
    }
    if (cursor < queue.length) {
      const entry = queue[cursor++];
      expectedIndices.push(components.length);
      components.push(entry.item);
      sessions.push(entry.session ?? null);
    }
  }
  while (cursor < queue.length) {
    const entry = queue[cursor++];
    expectedIndices.push(components.length);
    components.push(entry.item);
    sessions.push(entry.session ?? null);
  }

  return { components, sessions, expectedIndices };
}

import { normalizeOrderValue } from '../../config/stack.js';
import { compareBarOrder, implicitBarOrder } from '../../view-model/bar-descriptor.js';
import { isObject } from './editor-config.js';

function orderOf(value) {
  return normalizeOrderValue(isObject(value) ? value.order : undefined).order;
}

function effectiveOrder(value, kind, index, entityCount) {
  const explicit = orderOf(value);
  return explicit ?? implicitBarOrder(kind, index, entityCount);
}

export const isWritableEntity = item => typeof item === 'string' || isObject(item);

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
    if (!isObject(item)) return;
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

function repairWritableRun(bars, first, end, collections) {
  // Include both fixed neighbours in the check. A naturally ordered run keeps
  // its authored values and shorthand forms.
  let conflict = Math.max(1, first);
  while (conflict <= end && conflict < bars.length
    && compareBarOrder(bars[conflict - 1], bars[conflict]) < 0) conflict++;
  if (conflict > end || conflict === bars.length) return;

  let previous = bars[first - 1];
  let order = previous?.effectiveOrder ?? 0;
  const upper = bars[end];
  const needsTies = upper && upper.effectiveOrder - order <= end - first;
  for (let index = first; index < end; index++) {
    const bar = bars[index];
    // Ties are only needed when the fixed implicit orders leave too few
    // integers. Use the runtime rank and declaration order at that value.
    if (!needsTies || !previous || compareBarOrder(previous, { ...bar, effectiveOrder: order }) >= 0) order++;
    if (bar.effectiveOrder !== order) {
      const item = typeof bar.item === 'string' ? { entity: bar.item } : bar.item;
      collections[bar.kind].items[bar.declarationIndex] = { ...item, order };
      bar.effectiveOrder = order;
    }
    previous = bar;
  }
}

/** Project an intended sequence into raw collections and staged session slots. */
export function writeBarOrder(rawStacks, ordered, { manual = false } = {}) {
  const collections = {
    entity: { items: [], sessions: [] },
    stack: { items: [], sessions: [] },
  };
  const place = bar => {
    const { items, sessions } = collections[bar.kind];
    bar.declarationIndex = items.length;
    items.push(bar.item);
    sessions.push(bar.session);
  };

  const bars = ordered.map(entry => ({
    ...entry,
    writable: entry.kind === 'stack' || isWritableEntity(entry.item),
  }));
  const fixedEntities = new Map();
  const entityQueue = [];
  const stackQueue = [];
  for (const bar of bars) {
    if (bar.kind === 'stack') stackQueue.push(bar);
    else if (manual && !bar.writable) fixedEntities.set(bar.index, bar);
    else entityQueue.push(bar);
  }
  let cursor = 0;
  const entityCount = entityQueue.length + fixedEntities.size;
  for (let index = 0; index < entityCount; index++) {
    place(fixedEntities.get(index) ?? entityQueue[cursor++]);
  }

  cursor = 0;
  for (const slot of rawStacks) {
    if (!isObject(slot)) {
      collections.stack.items.push(slot);
      collections.stack.sessions.push(null);
    } else if (cursor < stackQueue.length) {
      place(stackQueue[cursor++]);
    }
  }
  for (; cursor < stackQueue.length; cursor++) place(stackQueue[cursor]);

  for (const bar of bars) {
    bar.effectiveOrder = effectiveOrder(bar.item, bar.kind, bar.declarationIndex, entityCount);
  }
  // Nonwritable Entities remain runtime descriptors with implicit orders. Only
  // those entries divide the sequence; structural preflight has the final say.
  let first = 0;
  for (let end = 0; end <= bars.length; end++) {
    if (bars[end]?.writable) continue;
    if (first < end) repairWritableRun(bars, first, end, collections);
    first = end + 1;
  }

  return {
    entities: collections.entity.items,
    stacks: collections.stack.items,
    keys: bars.map(bar => `${bar.kind}:${bar.declarationIndex}`),
    sessions: { entities: collections.entity.sessions, stacks: collections.stack.sessions },
  };
}

/**
 * Place the intended Component sequence while retaining rejected raw slots.
 * Invalid objects can still have editor sessions so they can be repaired.
 */
export function writeComponentOrder(rawComponentsInput, ordered, fixedSlots = new Map()) {
  const rawComponents = Array.isArray(rawComponentsInput) ? rawComponentsInput : [];
  const fixedSessions = new Set(fixedSlots.values());
  const queue = ordered.filter(entry => !fixedSessions.has(entry.session));
  const components = [];
  const sessions = [];
  let cursor = 0;

  rawComponents.forEach((rawSlot, index) => {
    if (!isObject(rawSlot) || fixedSlots.has(index)) {
      components.push(rawSlot);
      sessions.push(fixedSlots.get(index) ?? null);
    } else if (cursor < queue.length) {
      const entry = queue[cursor++];
      components.push(entry.item);
      sessions.push(entry.session);
    }
  });
  for (const entry of queue.slice(cursor)) {
    components.push(entry.item);
    sessions.push(entry.session);
  }
  return { components, sessions };
}

import { isObject, serializeConfig } from './editor-config.js';

// Editor-session identities. They survive local edits, reorder and HA echoes,
// and only change when an item is removed or the editor is replaced.

function snapshot(value) {
  return serializeConfig(value ?? null);
}

function isValidSlot(kind, value) {
  return kind === 'stack' || kind === 'component' ? isObject(value) : true;
}

function createEntry(session, kind, value) {
  return { key: `${kind}-${++session.next}`, snapshot: snapshot(value) };
}

function reconcileCollection(session, kind, items, previous) {
  const list = Array.isArray(items) ? items : [];
  const next = new Array(list.length).fill(null);
  const snapshots = list.map(item => (isValidSlot(kind, item) ? snapshot(item) : null));
  const unmatchedPrevious = new Set();
  previous.forEach((entry, index) => {
    if (entry?.key) unmatchedPrevious.add(index);
  });

  // 1. Preserve unchanged items at the same raw slot first so editing another
  // slot to an identical value cannot steal an untouched item's identity.
  list.forEach((_, index) => {
    if (snapshots[index] === null) return;
    if (unmatchedPrevious.has(index) && previous[index].snapshot === snapshots[index]) {
      next[index] = { key: previous[index].key, snapshot: snapshots[index] };
      unmatchedPrevious.delete(index);
    }
  });

  // 2. Match moved items by snapshot among remaining unmatched slots.
  const bySnapshot = new Map();
  for (const index of unmatchedPrevious) {
    const entry = previous[index];
    const bucket = bySnapshot.get(entry.snapshot) ?? [];
    bucket.push(index);
    bySnapshot.set(entry.snapshot, bucket);
  }
  list.forEach((_, index) => {
    if (snapshots[index] === null || next[index]) return;
    const matched = bySnapshot.get(snapshots[index])?.shift();
    if (matched !== undefined) {
      next[index] = { key: previous[matched].key, snapshot: snapshots[index] };
      unmatchedPrevious.delete(matched);
    }
  });

  // 3. Preserve in-place edits at the same slot; allocate fresh keys only for additions.
  list.forEach((item, index) => {
    if (snapshots[index] === null || next[index]) return;
    if (unmatchedPrevious.has(index)) {
      next[index] = { key: previous[index].key, snapshot: snapshots[index] };
      unmatchedPrevious.delete(index);
      return;
    }
    next[index] = createEntry(session, kind, item);
  });

  return next;
}

export class EditorBarSession {
  constructor() {
    this.next = 0;
    this.entities = [];
    this.stacks = [];
    this.components = new Map();
    this.ranges = new Map();
  }

  /** Match external raw collections to existing editor identities. */
  sync(entities, stacks) {
    this.entities = reconcileCollection(this, 'entity', entities, this.entities);
    this.stacks = reconcileCollection(this, 'stack', stacks, this.stacks);
    const liveStackKeys = new Set();
    const stackList = Array.isArray(stacks) ? stacks : [];
    this.stacks.forEach((entry, index) => {
      if (!entry?.key) return;
      liveStackKeys.add(entry.key);
      const rawComponents = isObject(stackList[index]) && Array.isArray(stackList[index].components)
        ? stackList[index].components : [];
      this.syncComponents(entry.key, rawComponents);
    });
    for (const stackKey of [...this.components.keys()]) {
      if (!liveStackKeys.has(stackKey)) this.components.delete(stackKey);
    }
    return this;
  }

  /** Ensure initial slots exist without re-matching in-place local edits by value. */
  ensure(entities, stacks) {
    const entityList = Array.isArray(entities) ? entities : [];
    const stackList = Array.isArray(stacks) ? stacks : [];
    if (this.entities.length !== entityList.length || this.stacks.length !== stackList.length) {
      return this.sync(entityList, stackList);
    }
    this.refreshSnapshots(entityList, stackList);
    this.stacks.forEach((entry, index) => {
      if (!entry?.key) return;
      const rawComponents = isObject(stackList[index]) && Array.isArray(stackList[index].components)
        ? stackList[index].components : [];
      const existing = this.components.get(entry.key);
      if (!existing || existing.length !== rawComponents.length) {
        this.syncComponents(entry.key, rawComponents);
      } else {
        existing.forEach((compEntry, compIndex) => {
          if (compEntry && isValidSlot('component', rawComponents[compIndex])) {
            compEntry.snapshot = snapshot(rawComponents[compIndex]);
          }
        });
      }
    });
    return this;
  }

  reset() {
    this.next = 0;
    this.entities = [];
    this.stacks = [];
    this.components.clear();
    this.ranges.clear();
  }

  syncRanges(key, ranges) {
    const previous = this.ranges.get(key) ?? [];
    if (!Array.isArray(ranges) || !ranges.length) {
      this.ranges.delete(key);
      return [];
    }
    const entries = reconcileCollection(this, 'range', ranges, previous);
    this.ranges.set(key, entries);
    return entries;
  }

  updateRangeSnapshot(ownerKey, index, range) {
    this.ranges.get(ownerKey)[index].snapshot = snapshot(range);
  }

  syncComponents(stackKey, components) {
    if (!stackKey) return [];
    const previous = this.components.get(stackKey) ?? [];
    const next = reconcileCollection(this, 'component', components, previous);
    this.components.set(stackKey, next);
    return next;
  }

  componentKeyAt(stackKey, index) {
    return this.components.get(stackKey)?.[index]?.key;
  }

  componentIndexOf(stackKey, componentKey) {
    if (!stackKey || !componentKey) return -1;
    return (this.components.get(stackKey) ?? []).findIndex(entry => entry?.key === componentKey);
  }

  createComponentKey(item, counter = null) {
    return this.createKey('component', item, counter);
  }

  installComponents(stackKey, entries, nextCounter = this.next) {
    this.next = nextCounter;
    if (stackKey) this.components.set(stackKey, entries);
  }

  pruneStackComponents(stackKey) {
    if (stackKey) this.components.delete(stackKey);
  }

  keyAt(kind, index) {
    const collection = kind === 'stack' ? this.stacks : this.entities;
    return collection[index]?.key;
  }

  indexOf(kind, key) {
    if (!key) return -1;
    const collection = kind === 'stack' ? this.stacks : this.entities;
    return collection.findIndex(entry => entry?.key === key);
  }

  createKey(kind = 'entity', item, counter = null) {
    const id = counter ? ++counter.next : ++this.next;
    return { key: `${kind}-${id}`, snapshot: snapshot(item) };
  }

  move(kind, fromIndex, toIndex) {
    const collection = kind === 'stack' ? this.stacks : this.entities;
    if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0
      || fromIndex >= collection.length || toIndex >= collection.length) return;
    const [entry] = collection.splice(fromIndex, 1);
    collection.splice(toIndex, 0, entry);
  }

  install(entities, stacks, nextCounter = this.next) {
    this.next = nextCounter;
    this.entities = entities;
    this.stacks = stacks;
  }

  refreshSnapshots(entities = [], stacks = []) {
    this.entities.forEach((entry, index) => {
      if (entry && entities[index] !== undefined) entry.snapshot = snapshot(entities[index]);
    });
    this.stacks.forEach((entry, index) => {
      if (entry && isValidSlot('stack', stacks[index])) entry.snapshot = snapshot(stacks[index]);
    });
  }
}

export function createEditorBarSession() {
  return new EditorBarSession();
}

import { isObject, serializeConfig } from './editor-config.js';

// Editor-session identities. They survive local edits, reorder and HA echoes,
// and only change when an item is removed or the editor is replaced.

function snapshot(value) {
  return serializeConfig(value ?? null);
}

function isValidSlot(kind, value) {
  return kind === 'stack' ? isObject(value) : true;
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
  }

  /** Match external raw collections to existing editor identities. */
  sync(entities, stacks) {
    this.entities = reconcileCollection(this, 'entity', entities, this.entities);
    this.stacks = reconcileCollection(this, 'stack', stacks, this.stacks);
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
    return this;
  }

  reset() {
    this.next = 0;
    this.entities = [];
    this.stacks = [];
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

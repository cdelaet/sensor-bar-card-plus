import { BAR_PAINT } from '../../view-model/paint-destinations.js';
import { getDestinationEditorState, ownsDestinationProperty, clearDestinationProperty, readBarPalette } from './paint-destination.js';
import { serializeConfig, cloneDeep } from './editor-config.js';
import { inputValueAttributes, isUnchangedColorControl } from './editor-controls.js';

let paletteGeneration = 0;
const trackedPointerDocuments = new WeakSet();
const pendingPalettePointerSyncs = new WeakMap();
const deferredPaletteSyncsByOwner = new WeakMap();

function releaseOwnedSync(owner, item) {
  const owned = owner && deferredPaletteSyncsByOwner.get(owner);
  owned?.delete(item);
  if (owned?.size === 0) deferredPaletteSyncsByOwner.delete(owner);
}

function registerOwnedSync(owner, item) {
  if (!owner || (typeof owner !== 'object' && typeof owner !== 'function')) return;
  if (!deferredPaletteSyncsByOwner.has(owner)) deferredPaletteSyncsByOwner.set(owner, new Set());
  deferredPaletteSyncsByOwner.get(owner).add(item);
}

export function cancelDeferredPaletteSyncs(owner) {
  const owned = deferredPaletteSyncsByOwner.get(owner);
  if (!owned) return;
  for (const item of [...owned]) item.cancel();
}

// Keep primary-pointer transactions through activation and carry any palette
// syncs requested by blur.
export function trackPalettePointerSync(root) {
  const document = root?.ownerDocument;
  if (!document?.addEventListener || trackedPointerDocuments.has(document)) return;
  trackedPointerDocuments.add(document);
  const activePointers = new Set();
  document.addEventListener('pointerdown', event => {
    if (event.button === 0 && event.pointerId !== undefined) activePointers.add(event.pointerId);
  }, true);
  document.addEventListener('pointerup', event => {
    if (event.buttons === 0) activePointers.delete(event.pointerId);
    const transaction = pendingPalettePointerSyncs.get(document);
    if (transaction?.pointerId === event.pointerId && event.buttons === 0) transaction.pointerReleased = true;
  }, true);
  document.addEventListener('pointercancel', event => {
    activePointers.delete(event.pointerId);
    const transaction = pendingPalettePointerSyncs.get(document);
    if (transaction?.pointerId === event.pointerId) transaction.finish();
  }, true);
  // Some real pointer sequences end without click or pointercancel (for example
  // a multi-touch gesture). Clear that stale transaction before a later keyboard
  // interaction can accidentally enqueue unrelated focusout synchronization.
  document.addEventListener('keydown', () => {
    const transaction = pendingPalettePointerSyncs.get(document);
    if (transaction?.pointerReleased && activePointers.size === 0) transaction.finish();
  }, true);
  document.addEventListener('pointerdown', event => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const previous = pendingPalettePointerSyncs.get(document);
    // Do not let another pointer take ownership while this activation is still
    // down. Its pointerup/cancel must not complete the original transaction.
    if (previous && (!previous.pointerReleased || activePointers.size > 1)) return;
    previous?.cleanup();
    const transaction = { callbacks: [], cleanup: null, changeRoot: null, changeListener: null,
      pointerId: event.pointerId, pointerType: event.pointerType, pointerReleased: false };
    const finish = () => {
      if (pendingPalettePointerSyncs.get(document) !== transaction) return;
      transaction.cleanup();
      pendingPalettePointerSyncs.delete(document);
      const callbacks = transaction.callbacks.splice(0);
      for (const item of callbacks) item.run();
    };
    transaction.finish = finish;
    const finishAfterClick = event => {
      const matchingPointer = event.pointerId === transaction.pointerId;
      // WebKit reports the compatibility click after touch with a mouse pointer
      // id. Accept it only after the owning touch ended and no other pointer is
      // still down, so a second pointer cannot finish this transaction.
      const compatibilityTouchClick = transaction.pointerType === 'touch'
        && transaction.pointerReleased && activePointers.size === 0
        && event.isTrusted && event.detail > 0 && event.pointerType === 'mouse';
      if (!matchingPointer && !compatibilityTouchClick) return;
      if (!event.defaultPrevented) {
        const path = event.composedPath?.() ?? [];
        const control = path.find(node => node?.matches?.('input[type="checkbox"]'))
          ?? path.find(node => node?.tagName === 'LABEL')?.control;
        if (control?.matches?.('input[type="checkbox"]')) {
          if (transaction.changeListener) return;
          // Checkbox input/change follow click. Sync only after the editor has
          // processed change, or it can restore the pre-click checked value.
          const changeRoot = path.find(node => node?.nodeType === 11 && node?.host) ?? document;
          transaction.changeRoot = changeRoot;
          transaction.changeListener = changeEvent => {
            if (changeEvent.target === control) finish();
          };
          changeRoot.addEventListener('change', transaction.changeListener);
          return;
        }
      }
      finish();
    };
    transaction.cleanup = () => {
      document.removeEventListener('click', finishAfterClick);
      if (transaction.changeRoot && transaction.changeListener) {
        transaction.changeRoot.removeEventListener('change', transaction.changeListener);
      }
    };
    if (previous) {
      transaction.callbacks.push(...previous.callbacks);
      for (const item of previous.callbacks) item.transaction = transaction;
      previous.callbacks.length = 0;
    }
    pendingPalettePointerSyncs.set(document, transaction);
    document.addEventListener('click', finishAfterClick);
  }, true);
}

// A focusout triggered by pointerdown is followed by a click on the same target.
// Keep palette synchronization until that click has been dispatched so an
// in-place control update cannot move the target out from under the pointer.
export function deferPaletteSyncUntilClick(eventOrTarget, synchronize, root, owner = null) {
  if (typeof synchronize !== 'function') return false;
  const event = eventOrTarget?.target ? eventOrTarget : null;
  const target = event?.relatedTarget ?? eventOrTarget;
  const document = event?.target?.ownerDocument ?? root?.ownerDocument ?? target?.ownerDocument;
  if (!document?.addEventListener) return false;
  const transaction = pendingPalettePointerSyncs.get(document);
  if (transaction) {
    const item = {
      owner,
      transaction,
      run() {
        if (item.transaction) {
          const index = item.transaction.callbacks.indexOf(item);
          if (index >= 0) item.transaction.callbacks.splice(index, 1);
        }
        item.transaction = null;
        releaseOwnedSync(owner, item);
        synchronize();
      },
      cancel() {
        if (item.transaction) {
          const transaction = item.transaction;
          const index = transaction.callbacks.indexOf(item);
          if (index >= 0) transaction.callbacks.splice(index, 1);
          if (!transaction.callbacks.length && transaction.changeRoot && transaction.changeListener) {
            transaction.changeRoot.removeEventListener('change', transaction.changeListener);
            transaction.changeRoot = null;
            transaction.changeListener = null;
          }
        }
        item.transaction = null;
        releaseOwnedSync(owner, item);
      },
    };
    transaction.callbacks.push(item);
    registerOwnedSync(owner, item);
    return true;
  }
  if (!target?.isConnected || !target.matches?.(':active')) return false;
  const item = {
    transaction: null,
    synchronize,
    finish: null,
    cancel: null,
  };
  const finish = () => {
    document.removeEventListener('click', finish);
    document.removeEventListener('pointercancel', finish);
    item.finish = null;
    const run = item.synchronize;
    item.synchronize = null;
    releaseOwnedSync(owner, item);
    run?.();
  };
  item.finish = finish;
  item.cancel = () => {
    document.removeEventListener('click', finish);
    document.removeEventListener('pointercancel', finish);
    item.finish = null;
    item.synchronize = null;
    releaseOwnedSync(owner, item);
  };
  registerOwnedSync(owner, item);
  document.addEventListener('click', finish, { once: true });
  document.addEventListener('pointercancel', finish, { once: true });
  return true;
}

export class PaletteRowSession {
  constructor() {
    this.generation = ++paletteGeneration;
    this.drafts = new Map();
    this.snapshot = null;
    this.currentRows = null;
    this.pendingAdd = null;
    this.uiRows = null;
  }

  get isPinned() {
    return this.drafts.size > 0 && this.currentRows !== null;
  }

  editingRows() {
    return this.isPinned ? cloneDeep(this.currentRows) : null;
  }

  reconcile(rows, preserveDrafts) {
    const list = Array.isArray(rows) ? rows : [];
    const snapshot = serializeConfig(list);
    const changed = this.snapshot !== null && snapshot !== this.snapshot;
    if (changed && !(this.isPinned && preserveDrafts?.())) this.invalidate();
    if (!this.isPinned) this.currentRows = cloneDeep(list);
    this.snapshot = snapshot;
    return !!changed;
  }

  record(rows) {
    const list = Array.isArray(rows) ? rows : [];
    this.snapshot = serializeConfig(list);
    this.currentRows = cloneDeep(list);
  }

  setDraft(index, field, value) {
    if (!this.drafts.has(index)) this.drafts.set(index, new Map());
    this.drafts.get(index).set(field, value);
  }
  getDraft(index, field) {
    return this.drafts.get(index)?.get(field);
  }
  clearDraft(index, field) {
    this.drafts.get(index)?.delete(field);
    if (!this.drafts.get(index)?.size) this.drafts.delete(index);
  }
  clearAllDrafts() {
    this.drafts.clear();
  }

  invalidate() {
    this.generation = ++paletteGeneration;
    this.clearAllDrafts();
  }
}

// Narrow UI/session boundary: sections own drafts; hosts own DOM replacement,
// focus restoration and persistence. The four-operation section context stays intact.
export class PaletteSection {
  constructor(context, ui, array, property) {
    this.context = context;
    this.ui = ui;
    this.array = array;
    this.property = property;
    this._paletteSessions = new Map();
    this.destination = array.destination ?? BAR_PAINT;
    this._reconcilingRows = false;
  }
  render(scope = { type: 'card' }, renderGroup = ({ content }) => content, { section = true, paintState } = {}) {
    return this._withPalettePass(scope, () => this.scopeMarkup(this._renderPalette(scope, renderGroup, { section }), scope), paintState);
  }

  syncRows(scope = { type: 'card' }, { deferActivePointerSync = false, paintState } = {}) {
    const draftSelector = this.property === 'segments' ? '.segment-draft' : '.gradient-stop-draft';
    if (!this._getPaletteRoot(scope)?.querySelector(draftSelector)) return false;
    if (deferActivePointerSync && this._deferActivePointerSync(scope, () => this.syncRows(scope))) return false;
    return this._withPalettePass(scope, () => this._syncPaletteRows(scope), paintState);
  }

  _getPaletteRoot(scope) { return this.ui.root(scope); }
  paintState(scope) {
    return this.context.destinationState?.(scope, this.destination)
      ?? getDestinationEditorState(this.context, scope, this.destination);
  }
  _passScopeKey(scope) {
    return this.context.scopeKey?.(scope)
      ?? (scope?.type === 'entity' ? `entity:${scope.index}` : 'card');
  }
  reset() {
    this._paletteSessions.clear();
  }

  _sessionFor(scope) {
    const key = this._passScopeKey(scope);
    let session = this._paletteSessions.get(key);
    if (!session) {
      session = new PaletteRowSession();
      this._paletteSessions.set(key, session);
    }
    return session;
  }

  clearScopeState(scope) {
    const key = this._passScopeKey(scope);
    this._paletteSessions.get(key)?.clearAllDrafts();
    this._paletteSessions.delete(key);
  }

  prepareExternalSync(scope, previousTarget, previousParent) {
    const session = this._existingSession(scope);
    if (!session) return;
    if (session.uiRows) {
      // Card Bar positions can cross while their canonical payload stays sorted.
      // An unrelated replacement still describes the same editing rows.
      const previous = readBarPalette(previousTarget, this.property, previousParent);
      const parent = scope.type === 'entity' ? this.context.read({ type: 'card' }, []) : null;
      const next = readBarPalette(this.context.read(scope, []), this.property, parent);
      if (Array.isArray(previous) && serializeConfig(previous) === serializeConfig(next)) return;
      session.uiRows = null;
    }
    // A foreign configuration can retire a pinned inherited edit. Compare
    // while the new config is installed, even when its controls are unmounted.
    if (session.isPinned) this._getPaletteSession(scope, true);
  }

  _getPaletteSession(scope, external = false) {
    const pass = this._passFor(scope);
    if (pass?.session && !external) return pass.session;
    const session = this._sessionFor(scope);
    const changed = session.reconcile(this._liveRows(scope),
      () => !external && this.resolvedPaintState(scope).sources[this.property] !== 'Local');
    if (changed && !session.isPinned) {
      session.pendingAdd = null;
      session.uiRows = null;
    }
    if (pass) pass.session = session;
    return session;
  }

  invalidatePresetDraft(scope) {
    const session = this._existingSession(scope);
    if (session?.isPinned && !this.ownsPaintProperty(scope, this.property)) session.invalidate();
  }

  _existingSession(scope) {
    return this._passFor(scope)?.session ?? this._paletteSessions.get(this._passScopeKey(scope));
  }

  readRows(scope) {
    return this._displayRows(this._existingSession(scope)?.editingRows() ?? this._liveRows(scope));
  }

  _getUiRows(scope) {
    const rows = this._existingSession(scope)?.uiRows;
    return rows ? cloneDeep(rows) : null;
  }

  _getPendingAdd(scope) {
    const session = this._passFor(scope)?.session ?? this._sessionFor(scope);
    return cloneDeep(session.pendingAdd ??= this._createPendingAdd(scope));
  }

  _passFor(scope) {
    return this._palettePass && this._palettePass.scopeKey === this._passScopeKey(scope)
      ? this._palettePass : null;
  }
  _withPalettePass(scope, run, paintState = undefined) {
    if (this._passFor(scope)) return run();
    const previous = this._palettePass;
    this._palettePass = { scopeKey: this._passScopeKey(scope), ...(paintState ? { paintState } : {}) };
    try {
      return run();
    } finally {
      this._palettePass = previous;
    }
  }
  resolvedPaintState(scope) {
    const pass = this._passFor(scope);
    return pass ? (pass.paintState ??= this.paintState(scope)) : this.paintState(scope);
  }
  _liveRows(scope) {
    const pass = this._passFor(scope);
    return pass ? (pass.rows ??= this._readLiveRows(scope)) : this._readLiveRows(scope);
  }
  _displayRows(rows) {
    return this.array.displayRows?.(rows, this) ?? rows;
  }
  _writeRows(scope, rows, options, operation) {
    const session = this._getPaletteSession(scope);
    // Capture the raw base before clearing the boundary draft. Feature applies
    // the item operation to that base, including untouched legacy raw fields.
    const rawRows = this.array.displayRows ? session.currentRows : null;
    if (operation?.type === 'edit' && operation.field !== 'color') {
      session.clearDraft(operation.index, operation.field);
    }
    const record = nextRows => session.record(nextRows);
    if (!this.array.displayRows) record(rows);
    const applied = this.array.write(scope, rows, options, operation, rawRows, record);
    if (applied !== false) {
      if (this.array.displayRows && operation.type !== 'edit') session.clearAllDrafts();
      record(session.editingRows() ?? this._readLiveRows(scope));
    }
    return applied;
  }
  fillStyle(scope) { return this.resolvedPaintState(scope).paint.fill_style; }
  readPaintProperty(scope, property, paintState) {
    if (this.destination === BAR_PAINT) {
      const local = this.context.read(scope, []);
      const parent = scope?.type === 'entity' ? this.context.read({ type: 'card' }, []) : null;
      const rows = readBarPalette(local, property, parent);
      if (Array.isArray(rows)) return rows;
      if (local?.bar?.paint?.preset !== undefined || parent?.bar?.paint?.preset !== undefined) {
        return cloneDeep((paintState ?? this.resolvedPaintState(scope)).paint[property]);
      }
      return rows;
    }
    const local = this.context.read(scope, this.destination.path);
    if (Array.isArray(local?.[property])) return cloneDeep(local[property]);
    if (this.destination.repeated) {
      return cloneDeep((paintState ?? this.resolvedPaintState(scope))?.paint?.[property]);
    }
    const parent = scope?.type === 'entity' ? this.context.read({ type: 'card' }, this.destination.path) : null;
    if (local?.preset === undefined && parent?.preset === undefined) {
      const raw = local?.[property] ?? parent?.[property];
      if (raw !== undefined) return cloneDeep(raw);
    }
    return this.resolvedPaintState(scope).paint[property];
  }
  ownsPaintProperty(scope, property) { return ownsDestinationProperty(this.context, scope, this.destination, property); }
  coordinateValue(session, index, field, effective, local) {
    return session.getDraft(index, field) ?? (local ? effective : '');
  }

  coordinateHint(field, effective, local) {
    if (!local && effective !== '') return effective;
    if (field === 'pos') return '0';
    if (field === 'from') return '0%';
    return this.array.autoEnds ? 'Auto' : '100%';
  }

  coordinateAttributes(session, index, field, effective, local) {
    const value = this.coordinateValue(session, index, field, effective, local);
    return `data-palette-coordinate="${field}" ${inputValueAttributes(value, this.coordinateHint(field, effective, local))}`;
  }

  syncCoordinates(scope, session, rows, local, fields, format) {
    const root = this._getPaletteRoot(scope);
    for (const field of fields) {
      for (const control of root?.querySelectorAll?.(`[data-palette-coordinate="${field}"]`) ?? []) {
        const index = Number(control.closest('[data-palette-index]').dataset.paletteIndex);
        if (!rows[index]) continue;
        const effective = format(rows[index][field]);
        const value = this.coordinateValue(session, index, field, effective, local);
        const hint = this.coordinateHint(field, effective, local);
        if (control.placeholder !== hint) control.placeholder = hint;
        if (control !== control.getRootNode().activeElement && control.value !== value) control.value = value;
      }
    }
  }

  clearPaintProperty(scope, property) { return clearDestinationProperty(this.context, scope, this.destination, property); }
  paletteId(id, scope = null) {
    if (scope?.type === 'range') return `${scope.key}-${id}`;
    if (scope?.type === 'component') return `stack-${scope.key}-component-${scope.componentKey}-${this.destination.id}-${id}`;
    if (scope?.type === 'stack') return `stack-${scope.key}-${this.destination.id}-${id}`;
    return this.destination === BAR_PAINT ? id : `${this.destination.id}-${id}`;
  }
  scopeMarkup(html, scope = null) {
    return this.destination === BAR_PAINT && scope?.type !== 'stack' && scope?.type !== 'component'
      ? html
      : html.replace(/\b(id|for)="([^"]+)"/g,
        (match, attribute, id) => id.startsWith('card-group-') ? match : `${attribute}="${this.paletteId(id, scope)}"`);
  }
  _getShadowElementById(id, scope) { return this._getPaletteRoot(scope)?.querySelector(`#${this.paletteId(id, scope)}`); }
  _renderListRows(items, renderItem) { return items.map(renderItem).join(''); }

  _deferActivePointerSync(scope, synchronize) {
    const root = this._getPaletteRoot(scope);
    const active = root?.matches?.(':active') ? root : root?.querySelector?.(':active');
    const lifecycleVersion = this.ui.lifecycleVersion?.();
    return active ? deferPaletteSyncUntilClick(active, () => {
      if (lifecycleVersion === undefined || lifecycleVersion === this.ui.lifecycleVersion?.()) synchronize();
    }, root, this.ui.owner?.()) : false;
  }

  _syncPaletteActivity(scope, group, active, summary) {
    const note = this._getPaletteRoot(scope)?.querySelector(`[data-palette-inactive="${group}"]`);
    if (!note) return;
    note.hidden = active;
    const disclosure = note.closest?.('.override-group');
    // Entity Baseline palettes are inline in the Baseline group; only a palette
    // disclosure owns palette activity and its status description.
    const disclosureGroup = disclosure?.dataset?.group;
    if (disclosureGroup !== group && !disclosureGroup?.endsWith(`-${group}`)) return;
    disclosure.classList.toggle('is-inactive', !active);
    const description = disclosure.querySelector('.override-group-summary');
    if (description && summary !== undefined) description.textContent = summary;
  }

  _syncRows(scope, { inputSelector, rowSelector, draftSelector, memberSelector, session, rowCount }) {
    const { generation } = session;
    draftSelector = `#${this.paletteId(draftSelector.slice(1), scope)}`;
    const root = this._getPaletteRoot(scope);
    if (!root?.ownerDocument) return false;
    const liveInputs = [...root.querySelectorAll(inputSelector)];
    const liveRows = liveInputs.map(input => input.closest(rowSelector)).filter(Boolean);
    const draft = root.querySelector(draftSelector);
    const list = liveRows[0]?.parentElement ?? draft?.closest('.list')
      ?? root.querySelector(memberSelector ? `:scope ${memberSelector}` : rowSelector)?.parentElement;
    if (!list) return false;
    if (list && Number.isInteger(rowCount)) {
      const liveMembers = [...list.children].filter(item => item.matches(memberSelector));
      const liveDraft = list.querySelector(`:scope > ${rowSelector === '.segment-editor-row' ? '.segment-draft' : '.gradient-stop-draft'}`);
      const hasBoundaryDrafts = session.drafts.size > 0;
      if (!hasBoundaryDrafts && liveInputs.length === rowCount && liveMembers.length === rowCount
        && liveDraft?.dataset.paletteGeneration === String(generation)
        && liveMembers.every(item => item.dataset.paletteGeneration === String(generation))) return false;
    }

    const template = root.ownerDocument.createElement('template');
    template.innerHTML = this.render(scope, ({ content }) => content, { section: false });
    const desired = [...template.content.querySelectorAll(rowSelector)].filter(row => row.querySelector(inputSelector));
    const members = [...template.content.querySelectorAll(memberSelector)];
    const draftContainerSelector = rowSelector === '.segment-editor-row' ? '.segment-draft' : '.gradient-stop-draft';
    const desiredDraft = template.content.querySelector(draftSelector)?.closest(draftContainerSelector);
    for (const member of members) {
      member.dataset.paletteGeneration = String(generation);
      for (const control of member.querySelectorAll('input, button')) {
        control.dataset.paletteGeneration = String(generation);
      }
      const rowInput = member.querySelector('[data-segment-index], [data-stop-index], [data-kind="segment-from"], [data-kind="gradient-pos"]');
      const rowIndex = Number(rowInput?.dataset.segmentIndex ?? rowInput?.dataset.stopIndex ?? rowInput?.dataset.index);
      if (Number.isInteger(rowIndex)) member.dataset.paletteIndex = String(rowIndex);
    }
    if (desiredDraft) {
      desiredDraft.dataset.paletteGeneration = String(generation);
      for (const control of desiredDraft.querySelectorAll('input, button')) control.dataset.paletteGeneration = String(generation);
    }
    const liveMembers = [...list.children].filter(item => item.matches(memberSelector));
    const liveDraft = list.querySelector(`:scope > ${draftContainerSelector}`);
    const generationChanged = liveMembers.some(item => item.dataset.paletteGeneration !== String(generation))
      || liveDraft?.dataset.paletteGeneration !== String(generation);
    for (const member of liveMembers) if (member.dataset.paletteGeneration === String(generation)) {
      for (const control of member.querySelectorAll('input, button')) control.dataset.paletteGeneration = String(generation);
    }
    if (liveDraft?.dataset.paletteGeneration === String(generation)) {
      for (const control of liveDraft.querySelectorAll('input, button')) control.dataset.paletteGeneration = String(generation);
    }
    if (!generationChanged && liveInputs.length === desired.length && liveMembers.length === members.length
      && liveMembers.every(item => item.dataset.paletteGeneration === String(generation))) return false;

    this._reconcilingRows = true;
    try {
      liveMembers.forEach(item => item.remove());
      if (generationChanged) liveDraft?.remove();
      const draftAnchor = list.querySelector(':scope > .segment-draft, :scope > .gradient-stop-draft');
      members.forEach(member => list.insertBefore(member.cloneNode(true), draftAnchor));
      if (generationChanged && desiredDraft) list.appendChild(desiredDraft.cloneNode(true));
    } finally {
      this._reconcilingRows = false;
    }
    return true;
  }

  handle(event, mode = event.type) {
    const target = event.target;
    if (this._reconcilingRows || this.ui.isRendering?.() || target?.isConnected === false) return true;
    if (mode === 'input' && target?.type === 'checkbox') return false;
    const rawKind = target?.dataset?.kind;
    const kind = rawKind?.replace(/-text-fallback$/, '');
    const action = target?.dataset?.action;
    const segment = this.property === 'segments';
    const prefix = segment ? 'segment' : 'gradient';
    const isEntity = (mode === 'click' ? action : kind)?.includes('entity-');
    const resolvedScope = this.context.resolveControlScope?.(target) ?? null;
    const scope = isEntity
      ? (resolvedScope ?? { type: 'entity', index: Number(target.dataset.index) })
      : (resolvedScope?.type === 'stack' || resolvedScope?.type === 'component' || resolvedScope?.type === 'range' ? resolvedScope : { type: 'card' });
    if (target?.closest && target.closest('.paint-editor') !== this._getPaletteRoot(scope)) return false;
    if (target?.closest?.('[data-paint-palette-controls][hidden]')?.dataset?.paintPaletteControls) return true;
    const local = kind?.replace(/^entity-/, '');
    const index = Number(isEntity ? target.dataset[segment ? 'segmentIndex' : 'stopIndex'] : target?.dataset?.index);
    const rows = () => this.readRows(scope);
    const write = (next, options, operation) => segment
      ? this._setScopedSegments(scope, next, options, operation)
      : this._setScopedGradientStops(scope, next, options, operation);
    const commit = () => segment ? this._commitSegmentDraft(scope) : this._commitGradientStopDraft(scope);
    const refresh = () => segment ? this._refreshSegmentUi(scope) : this._refreshGradientDraftUi(scope);
    if (mode === 'click') {
      if (!['add-segment', 'remove-segment', 'add-entity-segment', 'remove-entity-segment',
        'add-segment-from-undefined', 'add-entity-segment-from-undefined',
        'add-gradient-stop', 'remove-gradient-stop', 'add-entity-gradient-stop', 'remove-entity-gradient-stop'].includes(action)
        || !action.includes(prefix)) return false;
      const session = this._getPaletteSession(scope);
      if (Number(target?.dataset?.paletteGeneration) !== session.generation) return true;
      if (action.startsWith('add-')) {
        if (segment && action.endsWith('-from-undefined')) {
          if (!this._isCurrentSegmentGap(target, session)) return true;
          this._prepareSegmentDraftFromUndefined(scope, target.dataset.from, target.dataset.to, Number(target.dataset.insertIndex));
          this.syncRows?.(scope);
          this.ui.focus(`#${this.paletteId(`${isEntity ? `entity-${scope.index}-` : ''}${prefix}-draft-from`, scope)}`, scope, { immediate: true });
        } else {
          this.ui.focus(`#${this.paletteId(`${isEntity ? `entity-${scope.index}-` : ''}${prefix}-draft-${segment ? 'from' : 'pos'}`, scope)}`, scope);
          commit();
        }
      } else {
        if (segment && !this._isCurrentSegmentRow(scope, index, target, session)
          || !segment && !this._isCurrentGradientStopRow(scope, index, target, session)) {
          this.syncRows?.(scope);
          return true;
        }
        write(rows().filter((_, i) => i !== index), { rerender: true, paletteAction: true, ...(segment ? { sort: true } : {}) }, { type: 'remove', index });
      }
      return true;
    }
    if (kind === `entity-${segment ? 'segments' : 'gradient-stops'}-inherit`) {
      if (target.checked) segment ? this._clearSegmentsOverride(scope) : this._clearGradientStopsOverride(scope);
      return true;
    }
    if (!local?.startsWith(`${prefix}-`)) return false;
    const draft = local.startsWith(`${prefix}-draft-`);
    const field = local.slice((draft ? `${prefix}-draft-` : `${prefix}-`).length);
    const value = event.detail?.value ?? target.value;
    const session = this._getPaletteSession(scope);
    if (Number(target?.dataset?.paletteGeneration) !== session.generation) return true;
    if (segment && !draft && !this._isCurrentSegmentRow(scope, index, target, session)
      || !segment && !draft && !this._isCurrentGradientStopRow(scope, index, target, session)) {
      this.syncRows?.(scope);
      return true;
    }
    if (mode === 'keydown') {
      if (event.key === 'Escape' && draft) {
        event.preventDefault?.();
        session.pendingAdd = null;
        if (segment) this._syncSegmentDraftControls(scope);
        else this._syncGradientDraftControls(scope);
        refresh();
      } else if (event.key === 'Enter') {
        event.preventDefault?.();
        if (draft) commit();
        else if (segment && ['from', 'to'].includes(field)) this._commitSegmentBoundaryEdit(scope, index, field, value, target, mode, session);
        else if (!segment && field === 'pos') this._commitGradientStopPosEdit(scope, index, value, target, mode, session);
      }
      return true;
    }
    if (draft) {
      if (segment) {
        this._setSegmentDraftField(scope, field, value);
        if (field === 'color') this._syncSegmentDraftControls?.(scope);
      }
      else this._setGradientStopsDraftField(scope, field, value);
      return true;
    }
    if (segment && ['from', 'to'].includes(field) || !segment && field === 'pos') {
      if (mode === 'input' || mode === 'change') {
        if (segment) this._commitSegmentBoundaryEdit(scope, index, field, value, target, mode, session);
        else this._commitGradientStopPosEdit(scope, index, value, target, mode, session);
      }
      return true;
    }
    const current = rows();
    const fallback = segment ? '#4a9eff' : '#4CAF50';
    const localPalette = this.ownsPaintProperty(scope, segment ? 'segments' : 'gradient_stops');
    if ((target.type === 'color' || localPalette) && isUnchangedColorControl(target, value, current[index]?.color ?? fallback, fallback)) return true;
    const next = current.map((row, i) => i !== index ? row : segment ? { ...row, color: value }
      : { ...row, pos: this._normalizeGradientStopPosValue(row?.pos) ?? 0, color: field === 'color' ? value : row?.color ?? '#4a9eff' });
    const row = target.closest?.(segment ? '.segment-editor-row' : '.gradient-stop-row');
    if (row) row.dataset.paletteGeneration = String(session.generation);
    write(next, segment ? { sort: false, paletteSource: target } : { paletteSource: target }, { type: 'edit', index, field: 'color', value });
    return true;
  }
}

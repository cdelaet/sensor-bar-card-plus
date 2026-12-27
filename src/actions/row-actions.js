export const ROW_ACTION_SLOTS = Object.freeze([
  'tap_action',
  'hold_action',
  'double_tap_action',
]);

const NO_ACTION = Object.freeze({ action: 'none' });
const MORE_INFO = Object.freeze({ action: 'more-info' });
const SECONDARY_SLOTS = ROW_ACTION_SLOTS.slice(1);

const ACTION_NAMES = Object.freeze({
  tap_action: 'tap',
  hold_action: 'hold',
  double_tap_action: 'double_tap',
});

const HOLD_DELAY_MS = 500;
const DOUBLE_TAP_DELAY_MS = 250;

export function resolveRowAction(cardConfig, rowConfig, slot, { component, hasEntity = true } = {}) {
  if (!ROW_ACTION_SLOTS.includes(slot)) return NO_ACTION;
  // Normalized Stack and Component records also have keys for omitted slots.
  if (component?.[slot] !== undefined) return component[slot];
  const row = rowConfig && typeof rowConfig === 'object' && !Array.isArray(rowConfig)
    ? rowConfig
    : null;
  if (row && Object.prototype.hasOwnProperty.call(row, slot) && row[slot] !== undefined) return row[slot];
  if (Object.prototype.hasOwnProperty.call(cardConfig ?? {}, slot)) return cardConfig[slot];
  return hasEntity && slot === 'tap_action' ? MORE_INFO : NO_ACTION;
}

export function isRowActionEnabled(actionConfig) {
  return actionConfig?.action !== 'none';
}

// Configuration owns the slots. Only the Stack model knows which Components
// have a painted target, so it appends those to the Stack's own list.
export function secondaryActions(card, row, label, component, actions = []) {
  for (const slot of SECONDARY_SLOTS) {
    const config = resolveRowAction(card, row, slot, { component });
    if (typeof config?.action !== 'string' || !config.action.trim() || !isRowActionEnabled(config)) continue;
    const name = slot === 'hold_action' ? 'Hold' : 'Double Tap';
    actions.push({ id: `${component?.index ?? 'row'}:${slot}`, slot, componentIndex: component?.index,
      label: `${name} · ${label}` });
  }
  return actions;
}

function isInteractivePath(event, row) {
  const path = typeof event.composedPath === 'function'
    ? event.composedPath()
    : [event.target];
  for (const node of path) {
    if (!node || node === row) break;
    if (node.nodeType !== 1) continue;
    const tag = node.tagName?.toLowerCase();
    const role = node.getAttribute?.('role');
    if (node.matches?.('button,a,input,select,textarea,summary,[contenteditable="true"],[role="button"],[role="link"],[role="slider"],[role="switch"],[role="checkbox"],[role="radio"]')) return true;
    if (tag?.startsWith('ha-') && node.tabIndex >= 0) return true;
    if (role && ['button', 'link', 'slider', 'switch', 'checkbox', 'radio'].includes(role)) return true;
  }
  return event.defaultPrevented === true;
}

/** Attach the small pointer/keyboard gesture adapter used by standalone rows. */
export function attachRowActionHandlers(row, { resolveAction, dispatchAction, label, focusTarget = row, getTarget } = {}) {
  if (!row || typeof row.addEventListener !== 'function' || typeof row.setAttribute !== 'function'
    || typeof row.removeAttribute !== 'function' || typeof resolveAction !== 'function'
    || typeof dispatchAction !== 'function') return () => {};

  const targetFor = node => node === focusTarget ? focusTarget : getTarget?.(node) ?? row;
  const enabled = (slot, target) => isRowActionEnabled(resolveAction(slot, target));
  if (enabled('tap_action', row)) {
    focusTarget.setAttribute('role', 'button');
    focusTarget.setAttribute('tabindex', '0');
    if (label) focusTarget.setAttribute('aria-label', label);
  } else {
    focusTarget.removeAttribute('role');
    focusTarget.removeAttribute('tabindex');
    focusTarget.removeAttribute('aria-label');
  }

  let activePointer = null;
  let holdTimer = null;
  let pendingTapTimer = null;
  let pendingTap = null;
  let completedPointerClick = false;
  let completedPointerClickTimer = null;
  let keyboardActivation = null;

  const clearHold = () => {
    if (holdTimer !== null) clearTimeout(holdTimer);
    holdTimer = null;
  };
  const ownerDocument = row.ownerDocument;
  const currentUrl = () => ownerDocument?.location?.href;
  const isCurrent = pointer => pointer.href === currentUrl() && pointer.target.isConnected !== false;
  const matchesActivePointer = (event) => activePointer
    && (activePointer.id === undefined || event.pointerId === activePointer.id);
  const endPointer = () => {
    if (activePointer && activePointer.target !== row) activePointer.target.removeEventListener('pointerleave', onPointerCancel);
    if (getTarget) row.removeEventListener('pointermove', onPointerMove);
    activePointer = null;
    clearHold();
    ownerDocument?.removeEventListener('pointerup', onOutsidePointerEnd, true);
    ownerDocument?.removeEventListener('pointercancel', onOutsidePointerEnd, true);
  };
  const clearPendingTap = () => {
    if (pendingTapTimer !== null) clearTimeout(pendingTapTimer);
    pendingTapTimer = null;
    pendingTap = null;
  };
  const clearCompletedPointerClick = () => {
    if (completedPointerClickTimer !== null) clearTimeout(completedPointerClickTimer);
    completedPointerClickTimer = null;
    completedPointerClick = false;
  };
  const consumePointerClick = () => {
    clearCompletedPointerClick();
    completedPointerClick = true;
    // Native click follows pointerup in the same interaction. Expire the token
    // after that dispatch so it cannot suppress a later assistive activation.
    completedPointerClickTimer = setTimeout(clearCompletedPointerClick, 0);
  };
  const fire = (slot, target) => {
    const config = resolveAction(slot, target);
    if (!isRowActionEnabled(config)) return;
    dispatchAction({ config, action: ACTION_NAMES[slot] }, target);
  };

  const currentHit = (pointer, event) => {
    if (!isCurrent(pointer)) return false;
    if (!getTarget || !event.isTrusted) return true;
    // An uncaptured mouse release directly on the pressed layer already has
    // a browser target. VoiceOver can report the center of its unclipped box.
    if (event.type === 'pointerup' && event.pointerType === 'mouse' && event.target === pointer.target
      && pointer.target !== row && !event.target.hasPointerCapture(event.pointerId)) return true;
    // Movement, Hold and captured releases still need the current painted hit.
    const hit = row.getRootNode().elementFromPoint(event.clientX, event.clientY);
    return row.contains(hit) && targetFor(hit) === pointer.target;
  };
  const onPointerMove = event => {
    if (!matchesActivePointer(event)) return;
    if (!currentHit(activePointer, event)) onPointerCancel(event);
    else activePointer.event = event;
  };
  const finishTap = () => {
    const pointer = pendingTap;
    clearPendingTap();
    if (isCurrent(pointer)) fire('tap_action', pointer.target);
  };
  const onPointerDown = (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    const target = targetFor(event.target);
    if (isInteractivePath(event, target)) return;
    // Two taps make a pair only on the same retained surface in the same view.
    if (pendingTap && (pendingTap.target !== target || !isCurrent(pendingTap))) finishTap();
    if (activePointer) endPointer();
    clearCompletedPointerClick();
    activePointer = { id: event.pointerId, held: false, startedAt: event.timeStamp, target, event, href: currentUrl() };
    if (target !== row) target.addEventListener('pointerleave', onPointerCancel);
    if (getTarget) row.addEventListener('pointermove', onPointerMove);
    ownerDocument?.addEventListener('pointerup', onOutsidePointerEnd, true);
    ownerDocument?.addEventListener('pointercancel', onOutsidePointerEnd, true);
    // Classify the physical gesture independently of whether its hold action
    // is enabled. `fire` suppresses the configured `none` consequence.
    holdTimer = setTimeout(() => {
      if (!activePointer) return;
      if (!currentHit(activePointer, activePointer.event)) return endPointer();
      activePointer.held = true;
      clearPendingTap();
      fire('hold_action', target);
    }, HOLD_DELAY_MS);
  };

  const onPointerUp = (event) => {
    if (!matchesActivePointer(event)) return;
    const pointer = activePointer;
    if (pointer.target !== targetFor(event.target) || !currentHit(pointer, event)) {
      return onPointerCancel(event);
    }
    const holdThresholdReached = event.timeStamp - pointer.startedAt >= HOLD_DELAY_MS;
    if (holdThresholdReached && !pointer.held) {
      pointer.held = true;
      clearPendingTap();
      fire('hold_action', pointer.target);
    }
    endPointer();
    consumePointerClick();
    if (pointer.held || isInteractivePath(event, pointer.target)) return;
    if (enabled('double_tap_action', pointer.target)) {
      if (pendingTap) {
        clearPendingTap();
        fire('double_tap_action', pointer.target);
      } else {
        pendingTap = { target: pointer.target, href: pointer.href };
        pendingTapTimer = setTimeout(finishTap, DOUBLE_TAP_DELAY_MS);
      }
      return;
    }
    fire('tap_action', pointer.target);
  };

  const onPointerCancel = (event) => {
    if (!matchesActivePointer(event)) return;
    if (activePointer.held) consumePointerClick();
    endPointer();
  };

  const onOutsidePointerEnd = (event) => {
    // Uncaptured releases can miss the row. In-row and captured events still
    // follow the row's normal handlers, including native touch capture.
    if (!event.composedPath().includes(row)) onPointerCancel(event);
  };

  const onKeyDown = (event) => {
    // Native secondary buttons activate through click, including Space on release.
    if (event.target.dataset?.secondaryAction) {
      if (event.repeat && event.key === 'Enter') event.preventDefault();
      if (!event.repeat && event.key === ' ') keyboardActivation = { target: event.target, href: currentUrl() };
      return;
    }
    const target = targetFor(event.target);
    if (event.repeat || !enabled('tap_action', target) || isInteractivePath(event, target)) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    clearCompletedPointerClick();
    keyboardActivation = { target, until: Date.now() + 500 };
    fire('tap_action', target);
  };

  // Leaving the button abandons Space without a click. A modifier alone does not.
  const onFocusOut = (event) => {
    if (keyboardActivation?.target === event.target && event.target.dataset?.secondaryAction) keyboardActivation = null;
  };

  const onClick = (event) => {
    const slot = event.target.dataset?.secondaryAction;
    if (slot) {
      if (keyboardActivation?.target === event.target) {
        const current = isCurrent(keyboardActivation);
        keyboardActivation = null;
        if (!current) return;
      }
      if (event.target.isConnected && !event.defaultPrevented) fire(slot, event.target);
      return;
    }
    // Assistive technology can synthesize a click without a pointer sequence.
    // Keyboard activation is handled on keydown and its follow-up click is ignored.
    if (completedPointerClick) {
      clearCompletedPointerClick();
      return;
    }
    const target = targetFor(event.target);
    if (event.detail !== 0 || isInteractivePath(event, target)) return;
    if (keyboardActivation?.target === target && Date.now() < keyboardActivation.until) return;
    fire('tap_action', target);
  };

  row.addEventListener('pointerdown', onPointerDown);
  row.addEventListener('pointerup', onPointerUp);
  row.addEventListener('pointerleave', onPointerCancel);
  row.addEventListener('pointercancel', onPointerCancel);
  row.addEventListener('lostpointercapture', onPointerCancel);
  row.addEventListener('keydown', onKeyDown);
  row.addEventListener('focusout', onFocusOut);
  row.addEventListener('click', onClick);

  const cleanup = () => {
    endPointer();
    clearPendingTap();
    clearCompletedPointerClick();
    row.removeEventListener('pointerdown', onPointerDown);
    row.removeEventListener('pointerup', onPointerUp);
    row.removeEventListener('pointerleave', onPointerCancel);
    row.removeEventListener('pointercancel', onPointerCancel);
    row.removeEventListener('lostpointercapture', onPointerCancel);
    row.removeEventListener('keydown', onKeyDown);
    row.removeEventListener('focusout', onFocusOut);
    row.removeEventListener('click', onClick);
  };
  // A row changing slots can leave a captured pointer over another bar.
  // Abandon only the in-flight press, retaining completed taps and bindings.
  cleanup.cancelPress = endPointer;
  return cleanup;
}

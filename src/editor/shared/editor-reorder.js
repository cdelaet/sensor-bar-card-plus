const MAX_SCROLL_STEP = 14;

function scrollPortFor(element) {
  const document = element?.ownerDocument;
  const view = document?.defaultView;
  const parent = node => node?.assignedSlot ?? node?.parentElement ?? node?.getRootNode?.().host ?? null;
  for (let node = element?.parentElement; node; node = parent(node)) {
    if (node === document?.body || node === document?.documentElement) continue;
    const overflow = view?.getComputedStyle?.(node)?.overflowY;
    if ((overflow === 'auto' || overflow === 'scroll' || overflow === 'overlay')
      && node.scrollHeight > node.clientHeight + 1) {
      return { type: 'element', element: node, view };
    }
  }
  const scrolling = document?.scrollingElement;
  const viewportHeight = view?.innerHeight || scrolling?.clientHeight || 0;
  if (scrolling && viewportHeight > 0 && scrolling.scrollHeight > viewportHeight + 1) {
    return { type: 'document', element: scrolling, view };
  }
  return null;
}

function scrollState(port) {
  if (!port?.element) return { offset: 0, max: 0 };
  if (port.type === 'document') {
    const viewportHeight = port.view?.innerHeight || port.element.clientHeight || 0;
    const offset = port.view?.scrollY ?? port.element.scrollTop ?? 0;
    return { offset, max: Math.max(0, port.element.scrollHeight - viewportHeight) };
  }
  return {
    offset: port.element.scrollTop,
    max: Math.max(0, port.element.scrollHeight - port.element.clientHeight),
  };
}

function canScroll(port, delta) {
  if (!port || !delta) return false;
  const { offset, max } = scrollState(port);
  return delta < 0 ? offset > 0.5 : offset < max - 0.5;
}

function scrollBy(port, delta) {
  if (!canScroll(port, delta)) return false;
  const before = scrollState(port).offset;
  if (port.type === 'document' && typeof port.view?.scrollBy === 'function') {
    port.view.scrollBy(0, delta);
  } else {
    port.element.scrollTop += delta;
  }
  return Math.abs(scrollState(port).offset - before) > 0;
}

function scrollRect(port) {
  if (!port?.element) return null;
  const viewportHeight = port.view?.innerHeight || 0;
  if (port.type === 'document') {
    const height = viewportHeight || port.element.clientHeight || 0;
    return height > 0 ? { top: 0, bottom: height, height } : null;
  }
  const rect = port.element.getBoundingClientRect?.();
  if (!rect) return null;
  const top = viewportHeight > 0 ? Math.max(0, rect.top) : rect.top;
  const bottom = viewportHeight > 0 ? Math.min(viewportHeight, rect.bottom) : rect.bottom;
  return bottom > top ? { top, bottom, height: bottom - top } : null;
}

function edgeDelta(port, pointerY) {
  const rect = scrollRect(port);
  if (!rect) return 0;
  const edge = Math.min(36, Math.max(16, rect.height * 0.12));
  if (pointerY < rect.top + edge) {
    const ratio = Math.min(1, Math.max(0, (rect.top + edge - pointerY) / edge));
    return -Math.ceil(ratio * MAX_SCROLL_STEP);
  }
  if (pointerY > rect.bottom - edge) {
    const ratio = Math.min(1, Math.max(0, (pointerY - (rect.bottom - edge)) / edge));
    return Math.ceil(ratio * MAX_SCROLL_STEP);
  }
  return 0;
}

/**
 * One pointer/keyboard reorder owner for the Bars list. Rows stay in place
 * until drop; the host applies the structural transaction.
 */
export function createEditorReorderController({
  root,
  getList,
  onDrop,
  itemSelector = '.bar-shell',
  handleSelector = '[data-action="drag-bar"]',
  keyAttribute = 'itemKey',
} = {}) {
  if (!root) return null;
  const document = root.ownerDocument;
  const view = document?.defaultView;
  let list = null;
  let dragged = null;
  let activeHandle = null;
  let pointerId = null;
  let startX = 0;
  let startY = 0;
  let pointerY = 0;
  let targetIndex = -1;
  let indicator = null;
  let frame = null;
  let keyboardHandle = null;
  let moved = false;

  const rows = () => {
    const current = getList?.();
    return current ? Array.from(current.children).filter(row => row.matches?.(itemSelector)) : [];
  };

  const announce = (text, warning = false) => {
    const status = root.getElementById?.('bar-reorder-status');
    if (!status) return;
    status.classList.toggle('is-warning', warning);
    if (status.textContent !== text) status.textContent = text;
  };

  const rowName = row => row?.querySelector?.('[data-bar-label]')?.textContent?.trim()
    || row?.querySelector?.('.entity-title')?.textContent?.trim()
    || 'bar';

  const placeIndicator = (row, index, message = null) => {
    list = getList?.() ?? list;
    const without = rows().filter(item => item !== row);
    targetIndex = Math.max(0, Math.min(without.length, index));
    if (document?.createElement && list) {
      if (!indicator) {
        indicator = document.createElement('div');
        indicator.className = 'bar-drop-indicator';
        indicator.setAttribute('aria-hidden', 'true');
      }
      list.insertBefore(indicator, without[targetIndex] ?? null);
    }
    announce(message ?? `${rowName(row)} move to position ${targetIndex + 1} of ${without.length + 1}`);
  };

  const updateTarget = () => {
    const currentRows = rows();
    if (!dragged || !currentRows.length) return;
    let index = 0;
    for (const row of currentRows) {
      if (row === dragged) continue;
      const rect = row.getBoundingClientRect();
      if (pointerY > rect.top + rect.height / 2) index += 1;
    }
    placeIndicator(dragged, index);
  };

  const stopFrame = () => {
    if (frame !== null) view?.cancelAnimationFrame?.(frame);
    frame = null;
  };

  const autoScroll = () => {
    frame = null;
    if (!dragged || pointerId === null) return;
    const port = scrollPortFor(dragged);
    const delta = edgeDelta(port, pointerY);
    if (!scrollBy(port, delta)) return;
    updateTarget();
    if (canScroll(port, edgeDelta(port, pointerY))) {
      frame = view?.requestAnimationFrame?.(autoScroll) ?? null;
    }
  };

  const syncAutoScroll = () => {
    const port = dragged ? scrollPortFor(dragged) : null;
    const delta = edgeDelta(port, pointerY);
    if (!canScroll(port, delta)) {
      stopFrame();
      return;
    }
    if (frame === null) frame = view?.requestAnimationFrame?.(autoScroll) ?? null;
  };

  const detachDocument = () => {
    document?.removeEventListener?.('pointermove', handlePointerMove, true);
    document?.removeEventListener?.('pointerup', handlePointerUp, true);
    document?.removeEventListener?.('pointercancel', handlePointerCancel, true);
    document?.removeEventListener?.('keydown', cancelOnEscape, true);
    document?.removeEventListener?.('lostpointercapture', handleLostCapture, true);
    view?.removeEventListener?.('blur', handleBlur);
  };

  const clear = () => {
    stopFrame();
    detachDocument();
    const capturedHandle = activeHandle;
    const capturedId = pointerId;
    activeHandle = null;
    pointerId = null;
    if (capturedHandle && capturedId !== null) {
      try { capturedHandle.releasePointerCapture?.(capturedId); } catch { /* optional */ }
    }
    indicator?.remove?.();
    indicator = null;
    dragged?.classList?.remove?.('is-reordering');
    dragged?.removeAttribute?.('data-reordering');
    dragged = null;
    keyboardHandle?.removeEventListener('blur', cancel);
    keyboardHandle = null;
    moved = false;
    targetIndex = -1;
  };

  const finish = commit => {
    const current = dragged?.dataset?.[keyAttribute];
    const index = targetIndex;
    const shouldDrop = commit && moved && Number.isInteger(index) && index >= 0
      && rows().includes(dragged);
    clear();
    announce('');
    if (shouldDrop && current) onDrop?.(current, index);
  };

  const cancel = () => {
    const active = !!dragged || pointerId !== null || !!keyboardHandle;
    clear();
    if (active) announce('Reorder cancelled');
  };

  function handlePointerMove(event) {
    if (event.pointerId !== pointerId || !dragged) return;
    pointerY = event.clientY;
    if (!moved && Math.hypot(event.clientX - startX, pointerY - startY) < 4) return;
    moved = true;
    event.preventDefault?.();
    updateTarget();
    syncAutoScroll();
  }

  function handlePointerUp(event) {
    if (event.pointerId !== pointerId) return;
    event.preventDefault?.();
    finish(true);
  }

  function handlePointerCancel(event) {
    if (event.pointerId === pointerId) cancel();
  }

  function handleLostCapture(event) {
    if (event.pointerId === pointerId) cancel();
  }

  function handleBlur() {
    if (pointerId !== null || keyboardHandle) cancel();
  }

  function cancelOnEscape(event) {
    if (event.key !== 'Escape') return;
    event.preventDefault?.();
    event.stopPropagation?.();
    cancel();
  }

  const beginKeyboard = handle => {
    const row = handle?.closest?.(itemSelector) ?? null;
    const initial = rows().indexOf(row);
    if (initial < 0) return;
    list = getList?.();
    dragged = row;
    keyboardHandle = handle;
    moved = true;
    row.classList?.add?.('is-reordering');
    row.setAttribute?.('data-reordering', 'true');
    keyboardHandle.addEventListener('blur', cancel);
    view?.addEventListener?.('blur', handleBlur);
    placeIndicator(row, initial,
      `${rowName(row)} grabbed. Use arrow keys to move, Enter to drop, Escape to cancel.`);
  };

  function handleKeydown(event) {
    if (pointerId !== null) return;
    const handle = root.activeElement;
    // A removed handle may lose focus without emitting blur.
    if (keyboardHandle && handle !== keyboardHandle) cancel();
    if (event.target !== handle || !handle?.matches?.(handleSelector)) return;
    const activate = event.key === ' ' || event.key === 'Enter';
    if (!keyboardHandle) {
      if (activate) {
        event.preventDefault?.();
        if (!event.repeat) beginKeyboard(handle);
      }
      return;
    }
    if (event.key === 'Escape') {
      cancelOnEscape(event);
      return;
    }
    if (activate) {
      event.preventDefault?.();
      event.stopPropagation?.();
      if (!event.repeat) finish(true);
      return;
    }
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault?.();
    const delta = event.key === 'ArrowUp' ? -1 : 1;
    placeIndicator(dragged, (targetIndex < 0 ? 0 : targetIndex) + delta);
  }

  const handlePointerDown = event => {
    if (event.button !== 0 || event.isPrimary === false) return;
    const handle = event.target?.closest?.(handleSelector);
    const row = handle?.closest?.(itemSelector) ?? null;
    if (!handle || !row) return;
    list = getList?.();
    if (!list?.contains?.(row) && row.parentElement !== list) return;
    if (keyboardHandle) cancel();
    event.preventDefault?.();
    dragged = row;
    activeHandle = handle;
    pointerId = event.pointerId;
    startX = event.clientX;
    startY = pointerY = event.clientY;
    targetIndex = Math.max(0, rows().indexOf(row));
    moved = false;
    row.classList?.add?.('is-reordering');
    row.setAttribute?.('data-reordering', 'true');
    try { handle.setPointerCapture?.(event.pointerId); } catch { /* optional */ }
    document?.addEventListener?.('pointermove', handlePointerMove, true);
    document?.addEventListener?.('pointerup', handlePointerUp, true);
    document?.addEventListener?.('pointercancel', handlePointerCancel, true);
    document?.addEventListener?.('lostpointercapture', handleLostCapture, true);
    document?.addEventListener?.('keydown', cancelOnEscape, true);
    view?.addEventListener?.('blur', handleBlur);
    announce(`${rowName(row)} grabbed.`);
  };

  root.addEventListener?.('pointerdown', handlePointerDown, true);
  root.addEventListener?.('keydown', handleKeydown, true);

  return {
    announce,
    cancel,
    disconnect() {
      cancel();
      root.removeEventListener?.('pointerdown', handlePointerDown, true);
      root.removeEventListener?.('keydown', handleKeydown, true);
    },
  };
}

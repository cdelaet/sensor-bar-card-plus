export function escapeHtml(value) {
  if (value == null) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function setStyleIfChanged(el, prop, value) {
  if (!el?.style) return false;
  const nextValue = value == null ? '' : String(value);

  if (prop.startsWith('--')) {
    const currentValue = typeof el.style.getPropertyValue === 'function'
      ? el.style.getPropertyValue(prop)
      : (el.style[prop] ?? '');
    if (currentValue === nextValue) return false;
    if (typeof el.style.setProperty === 'function') {
      el.style.setProperty(prop, nextValue);
    } else {
      el.style[prop] = nextValue;
    }
    return true;
  }

  const currentValue = el.style[prop] ?? '';
  if (currentValue === nextValue) return false;
  el.style[prop] = nextValue;
  return true;
}

export function setStyleTextIfChanged(el, value) {
  if (!el?.style) return false;
  const nextValue = value == null ? '' : String(value);
  const currentValue = el.style.cssText ?? '';
  if (currentValue === nextValue) return false;
  el.style.cssText = nextValue;
  return true;
}

export function setDatasetIfChanged(el, key, value) {
  if (!el?.dataset) return false;
  const nextValue = value == null ? '' : String(value);
  const currentValue = el.dataset[key] ?? '';
  if (currentValue === nextValue) return false;
  el.dataset[key] = nextValue;
  return true;
}

export function setClassNameIfChanged(el, value) {
  if (!el) return false;
  const nextValue = value == null ? '' : String(value);
  if ((el.className ?? '') === nextValue) return false;
  el.className = nextValue;
  return true;
}

export function captureViewport(host, active = host.shadowRoot?.activeElement) {
  const elements = [];
  const seen = new Set();
  const record = element => {
    if (!element || seen.has(element)) return;
    seen.add(element);
    if (element.scrollTop || element.scrollLeft || element.scrollHeight > element.clientHeight
      || element.scrollWidth > element.clientWidth) {
      elements.push({ element, top: element.scrollTop, left: element.scrollLeft });
    }
  };
  const parent = element => element.assignedSlot ?? element.parentElement ?? element.getRootNode?.().host ?? null;
  for (let element = active; element; element = parent(element)) record(element);
  for (let element = host.shadowRoot?.host; element; element = parent(element)) record(element);
  const view = host.ownerDocument?.defaultView;
  return { view, hasFocus: !!active, x: view?.scrollX ?? 0, y: view?.scrollY ?? 0, elements };
}

export function restoreViewport(viewport) {
  if (!viewport) return;
  for (const { element, top, left } of viewport.elements) {
    if (!element.isConnected) continue;
    // A smooth reveal can be pending before the offset changes. Only cancel
    // it for focus inside this host, leaving navigation elsewhere alone.
    if (element.scrollTop !== top || element.scrollLeft !== left
      || (viewport.hasFocus && getComputedStyle(element).scrollBehavior === 'smooth')) {
      element.scrollTo({ top, left, behavior: 'instant' });
    }
  }
  if (viewport.view && (viewport.view.scrollX !== viewport.x || viewport.view.scrollY !== viewport.y)) {
    viewport.view.scrollTo({ left: viewport.x, top: viewport.y, behavior: 'instant' });
  }
}

// Atomic moves preserve focus and transitions where supported. Older engines
// detach on insertion, so restore the exact control without scrolling to it.
export function placeBefore(parent, node, next) {
  if (node.parentNode !== parent) return parent.insertBefore(node, next);
  if (parent.moveBefore) return parent.moveBefore(node, next);
  const root = parent.getRootNode();
  const active = root.activeElement;
  const restore = active && node.contains(active);
  parent.insertBefore(node, next);
  if (restore && root.activeElement !== active) active.focus({ preventScroll: true });
}

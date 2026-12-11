import { normalizeNumberValue, normalizeDecimalValue } from './editor-config.js';
import { parseScaleValueInput } from './editor-controls.js';

// Native entry fields without a section-owned text draft. Palette and built-in
// percentage controls retain their existing draft stores and commit policies.

function itemKeyFor(input) {
  try {
    return input?.closest?.('[data-item-key]')?.dataset?.itemKey ?? '';
  } catch {
    return '';
  }
}

export function draftKeyFor(input) {
  const rawId = input?.dataset?.draftKey ?? input?.id ?? '';
  const itemKey = itemKeyFor(input);
  if (!itemKey) return rawId;
  // Entity/Stack indices in DOM ids move with a row, but the draft does not.
  const stableId = rawId.replace(/^(?:entity|stack)-\d+-/, '');
  return `${itemKey}::${stableId}`;
}

function inputList(root) {
  if (!root?.querySelectorAll) return [];
  return [...root.querySelectorAll('input, textarea, select')];
}

function findInput(root, key) {
  if (!key) return null;
  if (!key.includes('::')) {
    return root?.getElementById?.(key) ?? root?.querySelector?.(`#${key}`) ?? null;
  }
  return inputList(root).find(input => draftKeyFor(input) === key) ?? null;
}

export class NumericInputDrafts {
  constructor() { this.values = new Map(); }
  reset() { this.values.clear(); }

  prune(keys) {
    for (const key of keys ?? []) this.values.delete(key);
  }

  pruneMatching(predicate) {
    for (const key of [...this.values.keys()]) {
      if (predicate(key)) this.values.delete(key);
    }
  }

  handle(event, rendering = false) {
    const input = event.target;
    const route = input?.dataset?.field ?? input?.dataset?.kind ?? '';
    const key = draftKeyFor(input);
    // innerHTML replacement can dispatch a native change before detaching the
    // old focused control; that is not a user's blank reset commit.
    const scaleValue = input?.dataset?.resolvableSourceValue === 'true'
      || route === 'generic-marker-fixed' || /^(?:entity-)?(?:target|baseline)-value$/.test(route);
    if (rendering && (input?.type === 'number' || scaleValue && input?.type === 'text')) return true;
    if (scaleValue && input?.type === 'text' && key) {
      if (input.isConnected === false) return true;
      const value = input.value.trim();
      const complete = parseScaleValueInput(value) !== null;
      const clear = value === '' && (input.dataset.liveClear === 'true' || event.type === 'change');
      if (complete || clear) { this.values.delete(key); return false; }
      this.values.set(key, input.value);
      return true;
    }
    if (input?.type !== 'number' || !key || /^(?:entity-)?gradient-/.test(route)
      || /^(?:target|baseline)-percent$/.test(route)) return false;
    if (input.isConnected === false) return true;
    const value = input.value;
    const precision = /(?:precision|decimal)$/.test(route);
    const number = precision ? normalizeDecimalValue(value) : normalizeNumberValue(value);
    const complete = number !== null && !input.validity?.badInput
      && (!/(?:layout-height|override-height)$/.test(route) || number >= 24);
    // Authored-only fields can clear on input. Other numeric owners still
    // display effective values or use a blank as a draft for a required value.
    const clear = value === '' && !input.validity?.badInput
      && (input.dataset?.liveClear === 'true' || event.type === 'change');
    if (complete || clear) { this.values.delete(key); return false; }
    this.values.set(key, value);
    return true;
  }

  // The value attribute tracks the authored value while .value belongs to the
  // native editing buffer. Setting it only when changed also protects WebKit.
  sync(input, authored, hint, replaced = false) {
    if (!input) return;
    const value = String(authored ?? '');
    if (hint !== undefined && input.placeholder !== hint) input.placeholder = hint;
    if (input.defaultValue !== value) input.defaultValue = value;
    if (replaced || input !== input.getRootNode?.()?.activeElement && !this.values.has(draftKeyFor(input))) {
      if (input.value !== value || input.validity?.badInput) input.value = value;
    }
  }

  complete(event, root, write) {
    const input = event.target;
    if (input?.dataset?.liveClear !== 'true' || event.type === 'keydown' && event.key !== 'Enter') return false;
    const finish = () => {
      if (!input.isConnected || input.getRootNode() !== root) return;
      const unfinished = this.values.delete(draftKeyFor(input));
      if (!input.disabled && input.checkVisibility() && !unfinished && !input.validity.badInput
        && input.value !== input.defaultValue && (input.value || input.type !== 'number' || normalizeNumberValue(input.defaultValue) !== null)) {
        write({ target: input, type: 'input' });
      }
      this.values.delete(draftKeyFor(input));
      input.value = input.defaultValue;
    };
    if (event.type === 'focusout') queueMicrotask(() => {
      // Moving a focused control can produce focusout before synchronous refocus.
      if (root.activeElement !== input) finish();
    });
    else finish();
    return true;
  }

  transfer(input, destination) {
    if (!input || input.type !== 'number' || !input.validity.badInput && input.dataset.liveClear !== 'true') return;
    const key = draftKeyFor(input);
    const next = findInput(destination, key);
    if (!next || next.type !== input.type || next.disabled || next.defaultValue !== input.defaultValue) {
      this.values.delete(key);
      return;
    }
    // Apply the hint before moving the focused node. WebKit loses badInput
    // when the placeholder changes between removal and refocus.
    if (input.placeholder !== next.placeholder) input.placeholder = next.placeholder;
    next.replaceWith(input);
  }

  captureFocus(root) {
    const input = root.activeElement;
    return input && (input.dataset?.liveClear === 'true' || this.values.has(draftKeyFor(input))) ? draftKeyFor(input) : null;
  }

  apply(root, focusKey = null) {
    for (const [key, value] of this.values) {
      const input = findInput(root, key);
      if (!input) continue;
      // Native number inputs expose bad-input text as ""; preserve their mounted
      // editing buffer rather than assigning .value and erasing it.
      if (input !== root.activeElement && !input.validity?.badInput) input.value = value;
    }
    if (focusKey) findInput(root, focusKey)?.focus?.({ preventScroll: true });
  }
}

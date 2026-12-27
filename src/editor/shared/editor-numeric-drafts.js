import { normalizeNumberValue } from './editor-config.js';
import { canAuthorControl, parseScaleValueInput } from './editor-controls.js';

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
    if (input?.dataset?.liveClear !== 'true') return false;
    const sourceValue = input.dataset.resolvableSourceValue === 'true';
    if (!sourceValue && input.type !== 'number') return false;
    if (rendering || input.isConnected === false) return true;
    // A native step dispatches a plain input event. Typing, paste and
    // deletion use InputEvent. For an empty zero-based field the native
    // result distinguishes decrement (0) from increment (one step).
    if (event.type === 'input' && event.isTrusted && !('inputType' in event)
      && input.type === 'number' && !input.defaultValue && input.min === '0') {
      const base = normalizeNumberValue(input.placeholder);
      const step = Number(input.step) || 1;
      const result = input.valueAsNumber;
      if (base !== null && (result === 0 || result === step)) {
        const max = input.max === '' ? Infinity : Number(input.max);
        input.valueAsNumber = Math.max(0, Math.min(max, base + (result ? step : -step)));
      }
    }
    const key = draftKeyFor(input);
    const value = input.value;
    const number = normalizeNumberValue(value);
    const numericValid = number !== null && (input.dataset.clamp === 'true'
      || ((!input.min || number >= Number(input.min)) && (!input.max || number <= Number(input.max))
        && (input.step !== '1' || Number.isInteger(number))));
    if (!input.validity?.badInput && (value === '' || (sourceValue ? parseScaleValueInput(value) !== null : numericValid))) {
      this.values.delete(key);
      if (input.type === 'number' && value === input.defaultValue) return true;
      if (value === '' && input.type === 'number' && input.defaultValue) {
        // The browser may already display the authored value as blank (e.g. "future" or "0x25").
        // Read its native representation without touching the live editing buffer.
        const authored = document.createElement('input');
        authored.type = 'number';
        authored.value = input.defaultValue;
        return authored.value === '';
      }
      return false;
    }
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
      if (!canAuthorControl(input, root)) return;
      const unfinished = this.values.delete(draftKeyFor(input));
      if (!unfinished && !input.validity.badInput && input.value !== input.defaultValue) {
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
    if (input?.type !== 'number' || input.dataset.liveClear !== 'true') return;
    const key = draftKeyFor(input);
    const next = findInput(destination, key);
    if (!next || next.type !== input.type || next.disabled || next.min !== input.min || next.max !== input.max || next.step !== input.step
      || next.dataset.kind !== input.dataset.kind || next.dataset.field !== input.dataset.field || next.defaultValue !== input.defaultValue) {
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

import { captureViewport, restoreViewport } from '../../utils/dom.js';

export { captureViewport, restoreViewport };

export function indexedControlSuffix({ segmentIndex, stopIndex, index }) {
  const item = segmentIndex ?? stopIndex ?? index;
  if (item === undefined) return '';
  const attribute = segmentIndex !== undefined ? 'segment-index' : stopIndex !== undefined ? 'stop-index' : 'index';
  return `[data-${attribute}="${item}"]`;
}

export function captureFocusState(editor, active, selector) {
  if (!selector) return null;
  const paintId = active.closest?.('.paint-editor')?.id;
  const selection = active.type === 'text'
    ? { start: active.selectionStart, end: active.selectionEnd } : null;
  return {
    selector: paintId ? `#${paintId} ${selector}` : selector,
    start: selection?.start ?? null,
    end: selection?.end ?? null,
    viewport: captureViewport(editor, active),
  };
}

export function restoreFocusState(root, focus) {
  if (!focus) return;
  const control = root?.querySelector(focus.selector);
  control?.focus?.({ preventScroll: true });
  if (control?.type === 'text' && focus.start != null) control.setSelectionRange?.(focus.start, focus.end);
  restoreViewport(focus.viewport);
}

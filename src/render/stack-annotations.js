import { getStackTransitions, patchMarker, renderMarkerGlyph } from './bar-renderer.js';
import { initializeDisclosure, renderDisclosure } from './universal-messages.js';
import { placeBefore, setStyleIfChanged } from '../utils/dom.js';

export const stackAnnotationStyles = `
  .sbcp-stack-legend {
    border-top: 1px solid var(--divider-color, color-mix(in srgb, currentColor 20%, transparent));
    margin-top: 12px; padding-top: 3px; font-size: 12px; line-height: 1.45;
    display: flex; flex-wrap: wrap; align-items: center; column-gap: 8px; overflow-wrap: anywhere;
  }
  .sbcp-stack-legend .sbcp-disclosure-panel { flex: 1 0 100%; container-type: inline-size; }
  .sbcp-stack-legend .sbcp-disclosure-toggle {
    background: transparent; padding: 5px 2px; padding-inline-end: 6px; min-height: 28px; font-weight: 650; flex: 1 1 64px;
  }
  .sbcp-stack-legend button[data-command] {
    border: 0; border-radius: 6px; padding: 4px; background: transparent; font: inherit; color: inherit;
    display: flex; gap: 6px; align-items: center; justify-content: center;
    min-width: 44px; min-height: 44px; max-width: 100%; box-sizing: border-box; cursor: pointer;
  }
  .sbcp-stack-legend button[data-command="details"] { min-height: 32px; font-weight: 600; }
  .sbcp-stack-legend[data-details] > button { min-height: 44px; }
  .sbcp-stack-legend button[data-command]:focus-visible { outline: 2px solid currentColor; outline-offset: -2px; }
  .sbcp-stack-legend button[aria-pressed="true"] {
    background: color-mix(in srgb, currentColor 9%, transparent);
  }
  @media (hover: hover) {
    .sbcp-stack-legend button[data-command]:hover { background: color-mix(in srgb, currentColor 7%, transparent); }
  }
  .sbcp-stack-legend:has(> button[aria-expanded="false"]) { padding-top: 0; }
  .sbcp-stack-legend > button[aria-expanded="false"] { flex-wrap: nowrap; padding-block: 2px; min-height: 24px; }
  .sbcp-stack-legend > button[aria-expanded="false"] + button,
  .sbcp-stack-legend > button[aria-expanded="false"] .sbcp-stack-legend-title,
  .sbcp-stack-legend > button[aria-expanded="true"] .sbcp-stack-legend-preview { display: none; }
  .sbcp-stack-legend-preview {
    flex: 1 1 0; min-width: 0; position: relative; overflow: hidden; white-space: nowrap; font-weight: normal;
  }
  .sbcp-stack-legend-preview:not([data-fitted]) { visibility: hidden; }
  .sbcp-stack-legend-preview, .sbcp-stack-legend-preview-entries { display: flex; align-items: center; gap: 10px; }
  .sbcp-stack-legend-preview-entries, .sbcp-stack-legend-preview-entry, .sbcp-stack-legend-more { flex: none; }
  .sbcp-stack-legend-preview-entries[data-empty] { position: absolute; inset-inline-start: 0; }
  .sbcp-stack-legend-preview-entry { display: inline-flex; align-items: center; gap: 5px; width: max-content; }
  .sbcp-stack-legend-preview-entry[data-overflow] { position: absolute; inset-inline-start: 0; visibility: hidden; }
  .sbcp-stack-legend-more { font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums;
    color: var(--secondary-text-color, inherit); }
  .measure-layer .sbcp-stack-legend-more { display: inline-block; }
  .sbcp-stack-legend-group + .sbcp-stack-legend-group { margin-top: 8px; }
  .sbcp-stack-legend-heading { font-weight: 600; }
  .sbcp-stack-legend-primary:not(:empty) { margin-inline-start: 6px; font-variant-numeric: tabular-nums; }
  .sbcp-stack-legend-heading:not([hidden]) ~ ul { margin-top: 3px; }
  .sbcp-stack-legend ul { display: flex; flex-wrap: wrap; gap: 5px 15px; list-style: none; padding: 0; margin: 0; }
  .sbcp-stack-legend li { display: inline-flex; gap: 5px; align-items: baseline; min-width: 0; max-width: 100%; }
  .sbcp-stack-legend-copy { display: flex; flex-wrap: wrap; column-gap: 5px; min-width: 0; }
  .sbcp-stack-legend-copy > * { min-width: 0; overflow-wrap: anywhere; }
  .sbcp-stack-legend-value { color: var(--secondary-text-color, inherit); font-variant-numeric: tabular-nums; }
  /* Explicit widths include swatches and SVG glyphs in WebKit's intrinsic entry sizes. */
  .sbcp-stack-legend-swatch { position: relative; flex: none; width: 9px; height: 9px; border-radius: 2px; overflow: hidden; outline-offset: -1px;
    box-shadow: inset 0 0 0 1px var(--divider-color, currentColor); }
  .sbcp-stack-legend-swatch > span { width: 100%; height: 100%; }
  .sbcp-stack-legend-swatch[data-shape] { width: 13px; height: 13px; box-shadow: none; overflow: visible; }
  .sbcp-stack-legend-swatch .marker-shape-svg {
    display: block; position: static; transform: none; width: 100%; height: 100%;
    filter: drop-shadow(0 0 .7px var(--marker-contrast-color));
  }
  .sbcp-stack-legend-swatch .marker-shape-svg path[data-shape] { pointer-events: none; }
  .sbcp-stack-legend[data-details] ul { gap: 2px; }
  .sbcp-stack-legend[data-details] li { width: 100%; flex-wrap: wrap; gap: 0 4px; align-items: center; }
  .sbcp-stack-legend button[data-command="select"] { flex: 1 1 120px; justify-content: start; text-align: start; }
  .sbcp-stack-legend button[data-command="cycle"] { flex: 0 1 86px; }
  .sbcp-stack-legend button[data-command="cycle"] span {
    width: 100%; padding: 4px 0; border-radius: 6px; background: color-mix(in srgb, currentColor 6%, transparent);
  }
  @media (pointer: fine) and (hover: hover) and (not (any-pointer: coarse)) {
    .sbcp-stack-legend:not([data-touch]) li button[data-command] { min-height: 28px; padding-block: 1px; }
  }
  .sbcp-stack-legend-flag { font-weight: 600; }
  .sbcp-stack-legend-detail { width: 100%; color: var(--secondary-text-color, inherit); }
  .sbcp-stack-legend-summary {
    width: 100%; table-layout: fixed; border-spacing: 0 3px; margin-top: 4px; padding-top: 4px;
    border-top: 1px solid var(--divider-color, currentColor); font-variant-numeric: tabular-nums; text-align: end;
  }
  .sbcp-stack-legend-summary th { font-weight: 600; text-align: inherit; }
  .sbcp-stack-legend-summary th[scope="row"] { text-align: start; }
  .sbcp-stack-legend-summary tr + tr { color: var(--secondary-text-color, inherit); }
  @container (max-width: 250px) {
    .sbcp-stack-legend-summary, .sbcp-stack-legend-summary :is(tbody, tr, th) { display: block; }
    .sbcp-stack-legend-summary thead { display: none; }
    .sbcp-stack-legend-summary td { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0 4px; }
    .sbcp-stack-legend-summary td::before { content: attr(data-label); font-weight: 600; }
  }
  .bar-range-outlines [data-legend-highlight] {
    z-index: 1 !important; box-shadow: inset 0 0 0 2px var(--range-color), inset 0 0 0 3px var(--range-keyline);
  }
  .bar-fill-reveal [data-legend-highlight] {
    filter: brightness(1.2) saturate(1.45);
    box-shadow: inset 0 0 0 2px rgba(255,255,255,.85), inset 0 0 0 3px rgba(0,0,0,.5);
  }
  .bar-track > [data-legend-highlight] { z-index: 8; filter: drop-shadow(0 0 2px currentColor); }
  .bar-wrap > [data-legend-highlight] { z-index: 10; text-decoration: underline; }
  .sbcp-stack-labels { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  .sbcp-stack-segment-label { position: absolute; top: 50%; transform: translate(-50%, -50%);
    padding: 0 3px; border-radius: 3px; font-size: 12px; line-height: 16px; font-weight: normal;
    font-variant-numeric: tabular-nums; white-space: nowrap; }
  .measure-layer .sbcp-stack-segment-label { position: static; display: inline-block; transform: none; }
`;

// Reconcile the children of the disclosure and track by stable id.
function patchChildren(parent, items, make, patch) {
  const existing = new Map([...parent.children].map(node => [node.dataset.key, node]));
  let changed = false;
  // Remove obsolete siblings first. Moving a retained button past a vanished
  // Target would detach it and discard keyboard focus.
  const ids = new Set(items.map(item => item.id));
  for (const [id, node] of existing) {
    if (ids.has(id)) continue;
    node.remove();
    changed = true;
  }
  let next = parent.firstElementChild;
  for (const item of items) {
    const node = existing.get(item.id) ?? make(parent.ownerDocument);
    if (node.dataset.key !== item.id) node.dataset.key = item.id;
    if (patch(node, item)) changed = true;
    if (node !== next) {
      placeBefore(parent, node, next);
      changed = true;
    }
    next = node.nextElementSibling;
  }
  return changed;
}

function setText(node, value) {
  if (node.textContent === value) return false;
  node.textContent = value;
  return true;
}

function setAttribute(node, name, value) {
  if (node.getAttribute(name) !== value) node.setAttribute(name, value);
}

// Siblings of the Tap targets, outside the clipped track and the Legend.
export function syncSecondaryActions(row, actions) {
  let group = row.querySelector('.secondary-actions');
  if (!group && !actions.length) return;
  if (!group) {
    group = row.ownerDocument.createElement('span');
    group.className = 'secondary-actions';
    row.append(group);
  }
  const focused = group.querySelector(':focus');
  patchChildren(group, actions, doc => doc.createElement('button'), (button, action) => {
    setAttribute(button, 'type', 'button');
    setAttribute(button, 'data-secondary-action', action.slot);
    if (action.componentIndex != null) setAttribute(button, 'data-component-index', String(action.componentIndex));
    return setText(button, action.label);
  });
  if (!actions.length) group.remove();
  if (focused && !focused.isConnected) row.closest('ha-card')?.focus({ preventScroll: true });
}

const swatchMarkup = '<span class="sbcp-stack-legend-swatch" aria-hidden="true"><span></span></span>';

function patchSwatch(swatch, { paintStyle, outline, glyph }) {
  if (glyph) {
    if (!swatch.dataset.shape) swatch.innerHTML = renderMarkerGlyph(glyph, true);
    patchMarker(swatch, { ...glyph, visible: true });
    return;
  }
  // The Range outline is independent of fill opacity, including a hollow swatch at zero.
  if (outline) setStyleIfChanged(swatch, 'outline', `1px solid ${outline}`);
  setAttribute(swatch.firstElementChild, 'style', paintStyle);
}

function bindLegend(root, measureWidth, onAction) {
  // Hybrid devices can report a fine primary pointer even with a touchscreen.
  root.toggleAttribute('data-touch', navigator.maxTouchPoints > 0);
  initializeDisclosure(root, expanded => {
    onAction(expanded ? 'open' : 'close');
    if (expanded) return;
    root._sbcpDisclosureButton.focus({ preventScroll: true });
    onAction('highlight');
    fitLegendPreview(root, measureWidth);
  });
  const toggle = root._sbcpDisclosureButton;
  toggle.setAttribute('aria-label', 'Legend');
  toggle.insertAdjacentHTML('afterend', '<button type="button" data-command="details" aria-controls="sbcp-stack-legend-panel"></button>');
  const dispatch = (command, item) => onAction(command, item?.closest('.sbcp-stack-legend-group').dataset.key, item?.dataset.key);
  root.addEventListener('click', event => {
    const button = event.target.closest('button[data-command]');
    if (button) dispatch(button.dataset.command, button.closest('li'));
  });
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !root._sbcpDisclosureExpanded) return;
    event.stopPropagation();
    toggle.click();
  });
  const highlight = event => {
    if (!root.hasAttribute('data-details') || event.pointerType === 'touch') return;
    const leaving = event.type === 'pointerout' || event.type === 'focusout';
    const from = event.target.closest('li');
    const to = event.relatedTarget?.closest?.('li');
    if (!from || from === to || event.type === 'focusin' && !event.target.matches(':focus-visible')) return;
    if (leaving && to && root.contains(to)) return;
    dispatch('highlight', leaving ? null : from);
  };
  for (const type of ['pointerover', 'pointerout', 'focusin', 'focusout']) root.addEventListener(type, highlight);
}

const entryMarkup = swatchMarkup
  + '<span class="sbcp-stack-legend-copy"><span></span><span class="sbcp-stack-legend-value"></span></span>';
const expandedMarkup = `<button type="button" data-command="select">${entryMarkup}</button>`
  + '<button type="button" data-command="cycle"><span></span></button>';

function patchEntry(item, entry, details, selected) {
  if (!item.firstChild || details !== (item.firstElementChild.tagName === 'BUTTON')) {
    item.innerHTML = details ? expandedMarkup : entryMarkup;
  }
  const content = details ? item.firstElementChild : item;
  const [swatch, copy] = content.children;
  patchSwatch(swatch, entry);
  setText(copy.firstElementChild, entry.name);
  setText(copy.children[1], entry.value);
  const { state, kind } = entry;
  const status = state === 'excluded' ? '⊖ Excluded' : state === 'hidden' ? '⊘ Hidden' : '◉ Visible';
  const flag = [selected && '✓ Selected', !details && state && status].filter(Boolean).join(' · ');
  for (const [part, text] of [['flag', flag], ['detail', details && entry.detail]]) {
    const name = `sbcp-stack-legend-${part}`;
    let node = copy.querySelector(`.${name}`);
    if (!text) {
      node?.remove();
      continue;
    }
    if (!node) {
      node = copy.ownerDocument.createElement('span');
      node.className = name;
      copy.append(node);
    }
    setText(node, text);
  }
  if (!details) return;
  setAttribute(content, 'aria-pressed', String(selected));
  const cycle = item.lastElementChild;
  const next = !state ? 'Hide' : state === 'hidden' && kind === 'component' ? 'Exclude' : 'Show';
  setText(cycle.firstElementChild, status);
  setAttribute(cycle, 'aria-label', `${status.slice(2)}. ${next} ${entry.name}`);
}

function patchSummary(group, summary) {
  let table = group.querySelector('.sbcp-stack-legend-summary');
  if (!summary) {
    table?.remove();
    return;
  }
  if (!table) {
    table = group.ownerDocument.createElement('table');
    table.className = 'sbcp-stack-legend-summary';
    group.append(table);
  }
  const sides = summary[0].positive !== undefined;
  const rows = sides ? ['value', 'positive', 'negative'] : ['value'];
  if (table.rows.length !== rows.length + 1) {
    const labels = ['Capacity', 'Available', 'Utilization'];
    const headings = labels.map(label => `<th scope="col">${label}</th>`).join('');
    const cells = labels.map(label => `<td data-label="${label}"></td>`).join('');
    const body = (sides ? ['Overall', 'Positive', 'Negative'] : ['']).map(label =>
      `<tr>${label ? `<th scope="row">${label}</th>` : ''}${cells}</tr>`).join('');
    table.innerHTML = `<thead><tr>${sides ? '<td></td>' : ''}${headings}</tr></thead><tbody>${body}</tbody>`;
  }
  rows.forEach((key, index) => {
    const cells = table.rows[index + 1].cells;
    summary.forEach((field, column) => setText(cells[column + Number(sides)], field[key]));
  });
}

export function syncLegend(anchor, { mode, open, groups, measureWidth, details, selection, onAction }) {
  let root = anchor.parentElement.querySelector('.sbcp-stack-legend');
  if (!groups.length) {
    if (!root) return;
    if (root.contains(root.getRootNode().activeElement)) root.closest('ha-card')?.focus({ preventScroll: true });
    root.remove();
    return;
  }
  if (root?._sbcpDisclosureExpanded !== open) {
    root?.remove();
    anchor.insertAdjacentHTML('beforebegin', renderDisclosure({ id: 'sbcp-stack-legend-panel',
      className: 'sbcp-stack-legend', expanded: open,
      heading: '<span class="sbcp-stack-legend-title">Legend</span>'
        + '<span class="sbcp-stack-legend-preview" aria-hidden="true"><span class="sbcp-stack-legend-preview-entries"></span>'
        + '<span class="sbcp-stack-legend-more" hidden></span></span>' }));
    root = anchor.previousElementSibling;
    bindLegend(root, measureWidth, onAction);
  }
  setAttribute(root, 'data-mode', mode);
  const signature = JSON.stringify([groups, details, selection]);
  if (root._sbcpLegendSignature === signature) return;
  root._sbcpLegendSignature = signature;
  root.toggleAttribute('data-details', details);
  setText(root._sbcpDisclosureButton.nextElementSibling, details ? 'Compact' : 'Details');
  const focused = root.getRootNode().activeElement;
  const restoreFocus = focused && root._sbcpDisclosurePanel.contains(focused);
  patchChildren(root._sbcpDisclosurePanel, groups, document => {
    const group = document.createElement('div');
    group.className = 'sbcp-stack-legend-group';
    group.innerHTML = '<span class="sbcp-stack-legend-heading"></span><span class="sbcp-stack-legend-primary"></span><ul role="list"></ul>';
    return group;
  }, (group, { id, name, entries, primary, summary }) => {
    const [heading, reading, list] = group.children;
    heading.toggleAttribute('hidden', groups.length === 1);
    setText(heading, groups.length > 1 ? name : '');
    const repeat = entries.length === 1 && entries[0].value === primary;
    setText(reading, !details && groups.length > 1 && primary && !repeat ? primary : '');
    setAttribute(list, 'aria-label', name);
    patchChildren(list, entries, document => document.createElement('li'), (item, entry) =>
      patchEntry(item, entry, details, selection?.key === id && selection.id === entry.id));
    patchSummary(group, details && summary);
  });
  if (restoreFocus && !focused.isConnected) root._sbcpDisclosureButton.focus({ preventScroll: true });
  const preview = root.querySelector('.sbcp-stack-legend-preview');
  const entries = groups.flatMap(group => group.entries.map(entry => ({ id: `${group.id}/${entry.id}`, entry })));
  const changed = patchChildren(preview.firstElementChild, entries, document => {
    const node = document.createElement('span');
    node.className = 'sbcp-stack-legend-preview-entry';
    node.innerHTML = `${swatchMarkup}<span></span>`;
    return node;
  }, (node, { entry }) => {
    patchSwatch(node.firstElementChild, entry);
    return setText(node.lastElementChild, entry.name);
  });
  if (changed) {
    preview.removeAttribute('data-fitted');
    preview._sbcpPreviewWidth = null;
  }
  if (changed && !root._sbcpDisclosureExpanded) return { fitPreview: true };
}

export function fitLegendPreview(root, measureWidth) {
  if (!root || root._sbcpDisclosureExpanded) return;
  const preview = root.querySelector('.sbcp-stack-legend-preview');
  const style = getComputedStyle(preview);
  const available = Number.parseFloat(style.width);
  if (!available || available === preview._sbcpPreviewWidth) return;
  preview._sbcpPreviewWidth = available;

  const [list, more] = preview.children;
  const entries = [...list.children];
  const gap = Number.parseFloat(style.columnGap);
  const widths = entries.map((entry, index) => Number.parseFloat(getComputedStyle(entry).width) + (index ? gap : 0));
  let used = 0;
  let visible = 0;
  while (visible < entries.length && used + widths[visible] <= available) used += widths[visible++];
  let remaining = entries.length - visible;
  if (remaining) {
    while (visible && used + gap + measureWidth(more, `+${remaining}`) + 1 > available) {
      used -= widths[--visible];
      remaining += 1;
    }
    setText(more, `+${remaining}`);
  }
  const showMore = remaining > 0 && (visible > 0 || measureWidth(more, `+${remaining}`) + 1 <= available);
  if (more.hidden !== !showMore) more.hidden = !showMore;
  entries.forEach((entry, index) => entry.toggleAttribute('data-overflow', index >= visible));
  list.toggleAttribute('data-empty', visible === 0);
  preview.setAttribute('data-fitted', '');
}

export function hideStackLabels(row) {
  const layer = row.querySelector('.sbcp-stack-labels');
  if (layer && !layer.hidden) layer.hidden = true;
}

export function fitStackLabels(row, labels, measureWidth) {
  const track = row.querySelector('.bar-track');
  if (!track) return;
  let layer = track.querySelector('.sbcp-stack-labels');
  if (!labels.length) {
    layer?.remove();
    return;
  }
  if (getStackTransitions(track).length) {
    hideStackLabels(row);
    return;
  }
  const trackWidth = track.offsetWidth;
  // The measured label already includes its horizontal padding. Only the
  // overflow outline reduces the height available for the 16px line.
  const inset = row.dataset.stackOverflow === 'none' ? 0 : 3;
  if (track.offsetHeight < 16 + 2 * inset || !trackWidth) {
    hideStackLabels(row);
    return;
  }
  if (!layer) {
    layer = track.ownerDocument.createElement('div');
    layer.className = 'sbcp-stack-labels';
    layer.setAttribute('aria-hidden', 'true');
    track.append(layer);
  }
  patchChildren(layer, labels, document => {
    const label = document.createElement('span');
    label.className = 'sbcp-stack-segment-label';
    return label;
  }, (label, item) => {
    const position = (item.start + item.end) / 2;
    const edgeInset = item.start === 0 || item.end === 100 ? inset : 0;
    const available = trackWidth * (item.end - item.start) / 100 - 2 * edgeInset;
    const text = available > 0 && item.candidates.find(candidate => measureWidth(label, candidate) + 1 <= available);
    if (label.hidden !== !text) label.hidden = !text;
    if (!text) return;
    setText(label, text);
    setStyleIfChanged(label, 'left', `${position}%`);
    setStyleIfChanged(label, 'color', item.color);
    setStyleIfChanged(label, 'backgroundColor', item.backing);
  });
  if (layer.hidden) layer.hidden = false;
}

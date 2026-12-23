import { getStackTransitions } from './bar-renderer.js';
import { initializeDisclosure, renderDisclosure } from './universal-messages.js';
import { setStyleIfChanged } from '../utils/dom.js';

export const stackAnnotationStyles = `
  .sbcp-stack-legend {
    border-top: 1px solid var(--divider-color, color-mix(in srgb, currentColor 20%, transparent));
    margin-top: 12px; padding-top: 3px; font-size: 12px; line-height: 1.45;
  }
  .sbcp-stack-legend .sbcp-disclosure-toggle { background: transparent; padding: 5px 2px; min-height: 28px; font-weight: 650; }
  .sbcp-stack-legend:has(> button[aria-expanded="false"]) { padding-top: 0; }
  .sbcp-stack-legend > button[aria-expanded="false"] { flex-wrap: nowrap; padding-block: 2px; min-height: 24px; }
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
  .sbcp-stack-legend-heading { margin: 0 0 3px; font-size: inherit; font-weight: 600; }
  .sbcp-stack-legend ul { display: flex; flex-wrap: wrap; gap: 5px 15px; list-style: none; padding: 0; margin: 0; }
  .sbcp-stack-legend li { display: inline-flex; gap: 5px; align-items: baseline; min-width: 0; max-width: 100%; }
  .sbcp-stack-legend-copy { display: flex; flex-wrap: wrap; column-gap: 5px; min-width: 0; }
  .sbcp-stack-legend-copy > * { min-width: 0; overflow-wrap: anywhere; }
  .sbcp-stack-legend-value { color: var(--secondary-text-color, inherit); font-variant-numeric: tabular-nums; }
  .sbcp-stack-legend-swatch { flex: 0 0 9px; height: 9px; border-radius: 2px; overflow: hidden;
    box-shadow: inset 0 0 0 1px var(--divider-color, currentColor); }
  .sbcp-stack-legend-swatch > span { width: 100%; height: 100%; }
  .sbcp-stack-labels { position: absolute; inset: 0; z-index: 3; pointer-events: none; }
  .sbcp-stack-segment-label { position: absolute; top: 50%; transform: translate(-50%, -50%);
    padding: 0 3px; border-radius: 3px; font-size: 12px; line-height: 16px; font-weight: normal;
    font-variant-numeric: tabular-nums; white-space: nowrap; }
  .measure-layer .sbcp-stack-segment-label { position: static; display: inline-block; transform: none; }
`;

export function stackLabelTransitions(track) {
  return getStackTransitions(track, ['clip-path', 'left']);
}

// Reconcile the non-interactive children of the disclosure and track by stable id.
function patchChildren(parent, items, make, patch) {
  const existing = new Map([...parent.children].map(node => [node.dataset.key, node]));
  let changed = false;
  let next = parent.firstElementChild;
  for (const item of items) {
    const node = existing.get(item.id) ?? make(parent.ownerDocument);
    existing.delete(item.id);
    if (node.dataset.key !== item.id) node.dataset.key = item.id;
    if (patch(node, item)) changed = true;
    if (node !== next) {
      parent.insertBefore(node, next);
      changed = true;
    }
    next = node.nextElementSibling;
  }
  for (const node of existing.values()) node.remove();
  return changed || existing.size > 0;
}

function setText(node, value) {
  if (node.textContent === value) return false;
  node.textContent = value;
  return true;
}

const swatchMarkup = '<span class="sbcp-stack-legend-swatch" aria-hidden="true"><span></span></span>';

function patchSwatch(swatch, paintStyle) {
  if (swatch.firstElementChild.getAttribute('style') !== paintStyle) {
    swatch.firstElementChild.setAttribute('style', paintStyle);
  }
}

export function syncStackLegend(anchor, mode, groups, measureWidth) {
  let root = anchor.parentElement.querySelector('.sbcp-stack-legend');
  if (!groups.length) {
    root?.remove();
    return;
  }
  if (root?.dataset.mode !== mode) {
    root?.remove();
    anchor.insertAdjacentHTML('beforebegin', renderDisclosure({ id: 'sbcp-stack-legend-panel',
      className: 'sbcp-stack-legend', expanded: mode !== 'collapsed',
      heading: '<span class="sbcp-stack-legend-title">Legend</span>'
        + '<span class="sbcp-stack-legend-preview" aria-hidden="true"><span class="sbcp-stack-legend-preview-entries"></span>'
        + '<span class="sbcp-stack-legend-more" hidden></span></span>' }));
    root = anchor.previousElementSibling;
    root.dataset.mode = mode;
    initializeDisclosure(root, expanded => {
      if (!expanded) fitStackLegendPreview(root, measureWidth);
    });
    root._sbcpDisclosureButton.setAttribute('aria-label', 'Legend');
  }
  const signature = JSON.stringify(groups);
  if (root._sbcpLegendSignature === signature) return;
  root._sbcpLegendSignature = signature;
  patchChildren(root._sbcpDisclosurePanel, groups, document => {
    const group = document.createElement('div');
    group.className = 'sbcp-stack-legend-group';
    group.innerHTML = '<div class="sbcp-stack-legend-heading"></div><ul role="list"></ul>';
    return group;
  }, (group, { name, entries }) => {
    const [heading, list] = group.children;
    heading.hidden = groups.length === 1;
    setText(heading, groups.length > 1 ? name : '');
    patchChildren(list, entries, document => {
      const item = document.createElement('li');
      item.innerHTML = swatchMarkup
        + '<span class="sbcp-stack-legend-copy"><span></span><span class="sbcp-stack-legend-value"></span></span>';
      return item;
    }, (item, entry) => {
      const [swatch, copy] = item.children;
      patchSwatch(swatch, entry.paintStyle);
      setText(copy.firstElementChild, entry.name);
      setText(copy.lastElementChild, entry.value);
    });
  });
  const preview = root.querySelector('.sbcp-stack-legend-preview');
  const entries = groups.flatMap(group => group.entries.map(entry => ({ id: `${group.id}/${entry.id}`, entry })));
  const changed = patchChildren(preview.firstElementChild, entries, document => {
    const node = document.createElement('span');
    node.className = 'sbcp-stack-legend-preview-entry';
    node.innerHTML = `${swatchMarkup}<span></span>`;
    return node;
  }, (node, { entry }) => {
    patchSwatch(node.firstElementChild, entry.paintStyle);
    return setText(node.lastElementChild, entry.name);
  });
  if (changed) {
    preview.removeAttribute('data-fitted');
    preview._sbcpPreviewWidth = null;
  }
  return changed && !root._sbcpDisclosureExpanded;
}

export function fitStackLegendPreview(root, measureWidth) {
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
  if (stackLabelTransitions(track).length) {
    hideStackLabels(row);
    return;
  }
  const bounds = track.getBoundingClientRect();
  if (track.offsetHeight < 20 || bounds.width <= 0 || !track.offsetWidth) {
    hideStackLabels(row);
    return;
  }
  if (!layer) {
    layer = track.ownerDocument.createElement('div');
    layer.className = 'sbcp-stack-labels';
    layer.setAttribute('aria-hidden', 'true');
    track.append(layer);
  }
  const markerBoxes = [...track.querySelectorAll('.marker-shape-svg, .target-inset, .peak-inset, .floor-inset')]
    .map(node => node.getBoundingClientRect()).filter(box => box.width && box.height);
  const midY = bounds.top + bounds.height / 2;
  const scaleX = bounds.width / track.offsetWidth;
  const halfHeight = 8 * bounds.height / track.offsetHeight;
  const clearance = row.dataset.stackOverflow === 'none' ? 4 : 7;
  patchChildren(layer, labels, document => {
    const label = document.createElement('span');
    label.className = 'sbcp-stack-segment-label';
    return label;
  }, (label, item) => {
    const position = (item.start + item.end) / 2;
    const available = track.offsetWidth * (item.end - item.start) / 100 - 2 * clearance;
    const center = bounds.left + bounds.width * position / 100;
    const text = available > 0 && item.candidates.find(candidate => {
      const width = measureWidth(label, candidate) + 1;
      const halfWidth = width * scaleX / 2;
      return width <= available && !markerBoxes.some(box => box.left < center + halfWidth
        && box.right > center - halfWidth && box.top < midY + halfHeight && box.bottom > midY - halfHeight);
    });
    if (label.hidden !== !text) label.hidden = !text;
    if (!text) return;
    setText(label, text);
    setStyleIfChanged(label, 'left', `${position}%`);
    setStyleIfChanged(label, 'color', item.color);
    setStyleIfChanged(label, 'backgroundColor', item.backing);
  });
  if (layer.hidden) layer.hidden = false;
}

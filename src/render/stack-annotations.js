import { getStackTransitions } from './bar-renderer.js';
import { initializeDisclosure, renderDisclosure } from './universal-messages.js';
import { setStyleIfChanged } from '../utils/dom.js';

export const stackAnnotationStyles = `
  .sbcp-stack-legend {
    border-top: 1px solid var(--divider-color, color-mix(in srgb, currentColor 20%, transparent));
    margin-top: 12px; padding-top: 3px; font-size: 12px; line-height: 1.45;
  }
  .sbcp-stack-legend .sbcp-disclosure-toggle { background: transparent; padding: 5px 2px; min-height: 28px; font-weight: 650; }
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
    padding: 0 3px; border-radius: 3px; font-size: 12px; line-height: 16px; font-weight: 650;
    font-variant-numeric: tabular-nums; white-space: nowrap; }
  .measure-layer .sbcp-stack-segment-label { position: static; display: inline-block; transform: none; }
`;

export function stackLabelTransitions(track) {
  return getStackTransitions(track, ['clip-path', 'left']);
}

// Reconcile the non-interactive children of the disclosure and track by stable id.
function patchChildren(parent, items, make, patch) {
  const existing = new Map([...parent.children].map(node => [node.dataset.key, node]));
  let next = parent.firstElementChild;
  for (const item of items) {
    const node = existing.get(item.id) ?? make(parent.ownerDocument);
    existing.delete(item.id);
    if (node.dataset.key !== item.id) node.dataset.key = item.id;
    patch(node, item);
    if (node !== next) parent.insertBefore(node, next);
    next = node.nextElementSibling;
  }
  for (const node of existing.values()) node.remove();
}

function setText(node, value) {
  if (node.textContent !== value) node.textContent = value;
}

export function syncStackLegend(anchor, mode, groups) {
  let root = anchor.parentElement.querySelector('.sbcp-stack-legend');
  if (!groups.length) {
    root?.remove();
    return;
  }
  if (root?.dataset.mode !== mode) {
    root?.remove();
    anchor.insertAdjacentHTML('beforebegin', renderDisclosure({ id: 'sbcp-stack-legend-panel',
      className: 'sbcp-stack-legend', title: 'Legend', expanded: mode !== 'collapsed' }));
    root = anchor.previousElementSibling;
    root.dataset.mode = mode;
    initializeDisclosure(root);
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
      item.innerHTML = '<span class="sbcp-stack-legend-swatch" aria-hidden="true"><span></span></span>'
        + '<span class="sbcp-stack-legend-copy"><span></span><span class="sbcp-stack-legend-value"></span></span>';
      return item;
    }, (item, entry) => {
      const [swatch, copy] = item.children;
      if (swatch.firstElementChild.getAttribute('style') !== entry.paintStyle) {
        swatch.firstElementChild.setAttribute('style', entry.paintStyle);
      }
      setText(copy.firstElementChild, entry.name);
      setText(copy.lastElementChild, entry.value);
    });
  });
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

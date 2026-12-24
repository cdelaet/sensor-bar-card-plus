import { normalizeMarkerShape } from '../view-model/marker-view-model.js';
import { getEffectiveMarkerColor, getMarkerContrastColor } from '../view-model/bar-render-model.js';
import { escapeHtml, setStyleIfChanged, setStyleTextIfChanged, setDatasetIfChanged, setClassNameIfChanged } from '../utils/dom.js';
import { safeCssColor } from '../utils/css-values.js';

// Operates inside the adapter's existing DOM. No entity, history or layout state.

// The rail keeps its paired CSS triangles. Inline symbols use the same SVG
// orientation rules and a single triangle inside the shared view box.
export function renderMarkerGlyph({ shape, lane, direction }, inline = false) {
  const shapePaths = `<g class="marker-shape-paths">${inline ? '<path data-shape="triangle" d="M1 2H15L8 13Z"></path>' : ''}
    <path data-shape="circle" d="M8 1A7 7 0 1 0 8 15A7 7 0 1 0 8 1Z"></path>
    <path data-shape="diamond" d="M8 1L15 8L8 15L1 8Z"></path>
    <path data-shape="chevron" d="M2 2L8 8L14 2 M2 8L8 14L14 8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path>
    <path data-shape="arrow" d="M8 15 L3 3 H6 L8 7 L10 3 H13 Z"></path>
    <path data-shape="pin" fill-rule="evenodd" d="M8 15.5 C7.1 14 3 9.7 3 6 A5 5 0 1 1 13 6 C13 9.7 8.9 14 8 15.5 Z M8 4.2 A1.8 1.8 0 1 0 8 7.8 A1.8 1.8 0 1 0 8 4.2 Z"></path>
  </g>`;
  return `<svg class="marker-shape-svg" data-shape="${shape}" data-lane="${lane}" data-direction="${direction ?? 'inward'}" viewBox="0 0 16 16" aria-hidden="true" focusable="false">${shapePaths}</svg>`;
}

export function renderMarker(marker) {
  if (!marker) return '';
  const position = Number.isFinite(marker.position) ? marker.position : 0;
  const color = safeCssColor(getEffectiveMarkerColor(marker), '#888888');
  const contrastColor = getMarkerContrastColor(color);
  const display = marker.visible ? '' : 'none';
  const defaultShape = marker.type === 'target' ? 'diamond' : marker.type === 'generic' ? 'circle' : 'triangle';
  const shape = normalizeMarkerShape(marker.shape, defaultShape);
  const lane = marker.lane ?? (marker.type === 'peak' ? 'above' : 'below');
  const glyph = renderMarkerGlyph({ shape, lane, direction: marker.direction });

  if (marker.type === 'generic') {
    const triangleClasses = lane === 'above'
      ? ['peak-inset', 'peak-outset']
      : ['target-inset', 'target-outset'];
    return `
    <div class="generic-marker" data-marker-id="${escapeHtml(marker.id)}" data-shape="${shape}" data-lane="${lane}" data-direction="${marker.direction ?? 'inward'}" data-show-marker="${marker.showMarker === false ? 'false' : 'true'}" style="left:${position}%;--marker-color:${color};--marker-contrast-color:${contrastColor};display:${display};">
      <div class="${triangleClasses[0]}"></div>
      <div class="${triangleClasses[1]}"></div>
      ${glyph}
    </div>`;
  }

  if (marker.type === 'target' || marker.type === 'floor') {
    const markerClass = `${marker.type}-marker`;
    return `
    <div class="${markerClass}" data-marker-id="${escapeHtml(marker.id)}" data-shape="${shape}" data-lane="${lane}" data-direction="${marker.direction ?? 'inward'}" style="left:${position}%;--marker-color:${color};--marker-contrast-color:${contrastColor};display:${display};">
      <div class="${marker.type}-inset"></div>
      <div class="${marker.type}-outset"></div>
      ${glyph}
    </div>`;
  }

  return `
    <div class="peak-marker" data-shape="${shape}" data-lane="${lane}" data-direction="${marker.direction ?? 'inward'}" style="left:${position}%;--marker-color:${color};--marker-contrast-color:${contrastColor};display:${display};">
      <div class="peak-outset"></div>
      <div class="peak-inset"></div>
      ${glyph}
    </div>`;
}

export function patchMarker(markerEl, marker) {
  if (!markerEl || !marker) return;

  const defaultShape = marker.type === 'generic' ? 'circle' : marker.type === 'peak' || marker.type === 'floor' ? 'triangle' : 'diamond';
  const shape = normalizeMarkerShape(marker.shape, defaultShape);
  setDatasetIfChanged(markerEl, 'shape', shape);
  setDatasetIfChanged(markerEl, 'lane', marker.lane ?? (marker.type === 'peak' ? 'above' : 'below'));
  setDatasetIfChanged(markerEl, 'direction', marker.direction ?? 'inward');
  if (marker.type === 'generic') {
    setDatasetIfChanged(markerEl, 'showMarker', marker.showMarker === false ? 'false' : 'true');
  }
  const shapeSvg = markerEl.querySelector?.('.marker-shape-svg');
  if (shapeSvg) {
    setDatasetIfChanged(shapeSvg, 'shape', shape);
    setDatasetIfChanged(shapeSvg, 'lane', marker.lane ?? (marker.type === 'peak' ? 'above' : 'below'));
    setDatasetIfChanged(shapeSvg, 'direction', marker.direction ?? 'inward');
  }

  setStyleIfChanged(markerEl, 'display', marker.visible ? '' : 'none');
  if (marker.visible && Number.isFinite(marker.position)) {
    setStyleIfChanged(markerEl, 'left', `${marker.position}%`);
  }
  const markerColor = safeCssColor(getEffectiveMarkerColor(marker), '#888888');
  setStyleIfChanged(markerEl, '--marker-color', markerColor);
  setStyleIfChanged(markerEl, '--marker-contrast-color', getMarkerContrastColor(markerColor));
}

function layerPaintStyle(layer) {
  return `z-index:${layer.zIndex};${layer.paintStyle}`;
}

export function getStackTransitions(container) {
  return container?.getAnimations?.({ subtree: true })
    .filter(animation => animation.playState !== 'finished' && animation.transitionProperty === 'clip-path') ?? [];
}

function canAnimateStack(container, { stackArrangement, paintLayers }) {
  if (!container.isConnected || container.dataset.stackArrangement !== stackArrangement
    || !container.getAnimations || container.children.length !== paintLayers.length) return false;
  let retargeted = false;
  for (const [index, layer] of paintLayers.entries()) {
    const node = container.children[index];
    const style = node.getAttribute('style');
    const paint = layerPaintStyle(layer);
    if (node.dataset.layer !== layer.id || !style?.startsWith(paint)) return false;
    if (style !== paint + layer.revealStyle) retargeted = true;
  }

  // Resolve pending styles before changing the transition rule. This commits any
  // preceding immediate geometry and exposes transitions started in the same task.
  const firstLayer = container.firstElementChild;
  return firstLayer && getComputedStyle(firstLayer).clipPath !== 'none'
    // An annotation-only update leaves the current transition's destination intact.
    && (!retargeted || !getStackTransitions(container).length);
}

function reconcilePaintLayers(container, layers) {
  const existing = new Map([...container.children]
    .filter(node => node.matches('.bar-paint-layer[data-layer]'))
    .map(node => [node.dataset.layer, node]));
  const ids = new Set(layers.map(layer => layer.id));
  for (const [id, node] of existing) {
    if (!ids.has(id)) node.remove();
  }

  let nextNode = container.firstElementChild;
  for (const layer of layers) {
    let node = existing.get(layer.id);
    if (!node) {
      node = container.ownerDocument.createElement('div');
      node.className = 'bar-paint-layer';
      node.dataset.layer = layer.id;
      // Action ownership is fixed for the lifetime of this keyed layer.
      if (layer.componentIndex !== undefined) node.dataset.componentIndex = layer.componentIndex;
      if (layer.actionLabel) {
        node.setAttribute('role', 'button');
        node.setAttribute('tabindex', '0');
        node.setAttribute('aria-label', layer.actionLabel);
      }
    }
    const style = layerPaintStyle(layer) + layer.revealStyle;
    // Compare the authored attribute; CSSOM serializes cssText differently.
    if (node.getAttribute('style') !== style) node.setAttribute('style', style);
    if (layer.label && node.getAttribute('aria-label') !== layer.label) {
      node.setAttribute('role', 'img');
      node.setAttribute('aria-label', layer.label);
    }
    if (node !== nextNode) container.insertBefore(node, nextNode);
    nextNode = node.nextElementSibling;
  }
}

function renderPaintLayers(layers) {
  return layers.map(layer => {
    const style = escapeHtml(layerPaintStyle(layer) + layer.revealStyle);
    const component = layer.componentIndex !== undefined ? ` data-component-index="${layer.componentIndex}"` : '';
    const label = layer.actionLabel ? ` role="button" tabindex="0" aria-label="${escapeHtml(layer.actionLabel)}"`
      : layer.label ? ` role="img" aria-label="${escapeHtml(layer.label)}"` : '';
    return `
                  <div class="bar-paint-layer" data-layer="${layer.id}" style="${style}"${component}${label}></div>`;
  }).join('');
}

function renderRangeGroup(kind, layers) {
  return layers?.length ? `<div class="bar-range-${kind}">${renderPaintLayers(layers)}</div>` : '';
}

function patchRangeGroup(reveal, kind, layers) {
  const group = reveal.parentElement.querySelector(`.bar-range-${kind}`);
  if (!layers.length) group?.remove();
  else if (group) reconcilePaintLayers(group, layers);
  else reveal.insertAdjacentHTML('afterend', renderRangeGroup(kind, layers));
}

function renderNeedle(needleState) {
  const color = safeCssColor(needleState.color, '#ffffff');
  const borderColor = safeCssColor(needleState.borderColor, '#f3f4f6');
  return needleState.configured ? `
      <div class="needle-layer">
        <div class="needle-marker" data-edge="${needleState.edge}" style="left:${needleState.pct ?? 0}%;--needle-color:${color};--needle-border-color:${borderColor};display:${needleState.show ? 'block' : 'none'};"></div>
      </div>` : '';
}

function separatorStyle(separator) {
  const position = separator?.positionPercent ?? separator?.percent;
  if (!separator?.configured || !Number.isFinite(position)) return 'display:none;';
  const lineColor = safeCssColor(separator.lineColor, 'rgba(255,255,255,0.96)');
  const leftGlow = safeCssColor(separator.leftGlow, 'transparent');
  const rightGlow = safeCssColor(separator.rightGlow, 'transparent');
  return `left:${position}%;display:block;--sbcp-separator-line-color:${lineColor};--sbcp-separator-left-glow:${leftGlow};--sbcp-separator-right-glow:${rightGlow};`;
}

function renderSeparator(separator) {
  if (!separator?.configured) return '';
  return `<div class="baseline-indicator" data-separator-kind="${escapeHtml(separator.kind ?? 'baseline')}" aria-hidden="true" style="${escapeHtml(separatorStyle(separator))}"></div>`;
}

/** Patch persistent bar nodes. The adapter supplies transition timing. */
export function patchBar(root, model, { revealDuration = 600 } = {}) {
  const fillReveal = root.querySelector('.bar-fill-reveal');
  let baselineIndicator = root.querySelector('.baseline-indicator');
  if (fillReveal) {
    const stack = model.fill.stackArrangement !== undefined;
    const animated = model.animated && (!stack || canAnimateStack(fillReveal, model.fill));
    setClassNameIfChanged(fillReveal, `bar-fill-reveal${model.fill.needleMode ? ' needle-mode' : ''}${animated ? '' : ' no-anim'}`);
    if (stack) setDatasetIfChanged(fillReveal, 'stackArrangement', model.fill.stackArrangement);
    setStyleTextIfChanged(fillReveal, `${model.fill.revealStyle};--sbcp-reveal-duration:${revealDuration}ms`);
    reconcilePaintLayers(fillReveal, model.fill.paintLayers);
    if (model.ranges) {
      // Both groups appear and disappear together. Insert the nearer sibling last.
      patchRangeGroup(fillReveal, 'outlines', model.ranges.outlines);
      patchRangeGroup(fillReveal, 'fills', model.ranges.fills);
    }
  }
  if (!model.baseline.configured) {
    if (typeof baselineIndicator?.remove === 'function') baselineIndicator.remove();
  } else {
    if (!baselineIndicator && typeof fillReveal?.insertAdjacentHTML === 'function') {
      const anchor = (model.ranges && root.querySelector('.bar-range-outlines')) || fillReveal;
      anchor.insertAdjacentHTML('afterend', renderSeparator(model.baseline));
      baselineIndicator = root.querySelector('.baseline-indicator');
    }
    if (baselineIndicator) {
      setDatasetIfChanged(baselineIndicator, 'separatorKind', model.baseline.kind ?? 'baseline');
      setStyleTextIfChanged(baselineIndicator, separatorStyle(model.baseline));
    }
  }
  let needleEl = root.querySelector('.needle-marker');
  if (!model.needle.configured) {
    root.querySelector('.needle-layer')?.remove();
    needleEl = null;
  } else if (!needleEl) {
    const track = root.querySelector('.bar-track');
    if (track) {
      track.insertAdjacentHTML('beforeend', renderNeedle(model.needle));
      needleEl = track.querySelector('.needle-marker');
    }
  }
  if (needleEl) {
    setStyleIfChanged(needleEl, 'display', model.needle.show ? 'block' : 'none');
    setStyleIfChanged(needleEl, '--sbcp-reveal-duration', model.needle.show && !model.fill.needleMode ? `${revealDuration}ms` : '');
    setStyleIfChanged(needleEl, 'left', `${model.needle.pct ?? 0}%`);
    setStyleIfChanged(needleEl, '--needle-color', safeCssColor(model.needle.color, '#ffffff'));
    setStyleIfChanged(needleEl, '--needle-border-color', safeCssColor(model.needle.borderColor, '#f3f4f6'));
    setDatasetIfChanged(needleEl, 'edge', model.needle.edge);
  }
  const markers = model.markers;
  const getMarker = (id) => markers.find(marker => marker.id === id || marker.type === id) ?? null;
  const targets = markers.filter(marker => marker.type === 'target');
  const targetNodes = new Map([...(root.querySelectorAll?.('.target-marker') ?? [])].map(node => [node.dataset.markerId ?? 'target', node]));
  for (const [id, node] of targetNodes) if (!targets.some(marker => marker.id === id)) node.remove();
  for (const marker of targets) {
    let node = targetNodes.get(marker.id);
    if (!node) {
      const track = root.querySelector('.bar-track');
      track?.insertAdjacentHTML('beforeend', renderMarker(marker));
      node = [...(track?.querySelectorAll('.target-marker') ?? [])].find(node => node.dataset.markerId === marker.id);
    }
    patchMarker(node, marker);
  }
  patchMarker(root.querySelector('.peak-marker'), getMarker('peak'));
  patchMarker(root.querySelector('.floor-marker'), getMarker('floor'));
  (root.querySelectorAll?.('.generic-marker[data-marker-id]') ?? []).forEach(markerEl => {
    patchMarker(markerEl, getMarker(markerEl.dataset.markerId));
  });
}

/** The optional inside content is rendered and owned by the card adapter. */
export function renderBar(model, { insideContent = '', revealDuration } = {}) {
  const fillState = model.fill;
  const timing = Number.isFinite(revealDuration) ? `;--sbcp-reveal-duration:${revealDuration}ms` : '';
  const needleState = model.needle;
  const arrangement = fillState.stackArrangement === undefined ? ''
    : ` data-stack-arrangement="${escapeHtml(fillState.stackArrangement)}"`;
  const baselineIndicator = renderSeparator(model.baseline);
  const getMarker = (type) => model.markers.find(marker => marker.id === type || marker.type === type) ?? null;
  const peakMarker = renderMarker(getMarker('peak'));
  const targetMarker = model.markers.filter(marker => marker.type === 'target').map(renderMarker).join('');
  const floorMarker = renderMarker(getMarker('floor'));
  const genericMarkers = model.markers.filter(marker => marker.type === 'generic').map(renderMarker).join('');
  const needleMarker = renderNeedle(needleState);
  return `<div class="bar-track">
                <div class="bar-fill-reveal${fillState.needleMode ? ' needle-mode' : ''}${model.animated ? '' : ' no-anim'}"${arrangement} style="${escapeHtml(fillState.revealStyle)}${timing}">
${renderPaintLayers(fillState.paintLayers)}
                </div>${renderRangeGroup('fills', model.ranges?.fills)}${renderRangeGroup('outlines', model.ranges?.outlines)}
                ${baselineIndicator}
                ${insideContent}
                ${peakMarker}
                ${targetMarker}
                ${floorMarker}
                ${genericMarkers}
                ${needleMarker}
              </div>`;
}

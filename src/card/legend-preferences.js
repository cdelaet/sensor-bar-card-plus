import { normalizeLegendMode } from '../config/stack-presentation.js';
import { componentKey } from '../view-model/stack-components.js';

// Lovelace supplies no required Card ID. Prefer the owning layout's declaration
// over its responsive column. Retain the inner path for nested Cards and use
// sibling positions through shadow hosts when no layout exposes its cards.
function cardSlot(card) {
  const path = [];
  let wrapper;
  let inner;
  for (let node = card; node && node.localName !== 'hui-view'; node = node.parentElement ?? node.getRootNode().host) {
    if (wrapper && Array.isArray(node.cards) && Array.isArray(node.path)) {
      const index = node.cards.indexOf(wrapper);
      if (index >= 0) return [node.path, index, path.slice(0, inner)];
    }
    if (node.localName === 'hui-card') {
      wrapper = node;
      inner = path.length;
    }
    let index = 0;
    for (let before = node.previousElementSibling; before; before = before.previousElementSibling) {
      if (before.localName === node.localName) index++;
    }
    path.push([node.localName, index]);
  }
  return path;
}

export function legendPreferenceKey(card) {
  // HA sets preview first, then mirrors it to the legacy editMode property.
  if (!card.isConnected || !card._hass || (card.preview ?? card.editMode)) return null;
  return 'sbcp.legend:' + JSON.stringify([card._hass.user?.id, location.pathname, cardSlot(card)]);
}

// Declaration keys are safe only within this exact ordered set of definitions.
// Never store readings, actions or the entire dashboard configuration.
function declarations(card) {
  const source = s => s && [s.kind, s.entity, s.attribute, s.fixed, s.percent];
  return JSON.stringify([card._config.title, ...card._renderBars.map(({ key, kind, config: c, showLegend }) => [
    key, showLegend, c.name, c.entity, c.attribute, c.scale,
    kind === 'stack' && [c.mode, source(c.capacity.positive.source), source(c.capacity.negative.source),
      c.components.map(item => [item.index, item.name, item.side, source(item.source), item.position, item.paint.color])],
    c.range_definitions?.map(item => [item.index, item.name, item.start, item.end, item.paint.color]),
    c.generic_markers.map(item => [item.id, item.source, item.lane, item.shape, item.color,
      item.label?.text, item.label?.entity, item.label?.attribute]),
    ...Object.values(c.target_directions).map(item => [item.source, item.marker.enabled, item.marker.label_text]),
    c.peak_marker?.window, c.floor_marker?.window,
  ])]);
}

export function readLegendPreferences(card, key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (saved?.version !== 1 || typeof saved.open !== 'boolean' || typeof saved.details !== 'boolean'
      || !Array.isArray(saved.states) || saved.mode !== normalizeLegendMode(saved.mode)
      || saved.declarations !== declarations(card)) return null;
    const states = new Map();
    for (const row of saved.states) {
      if (!Array.isArray(row) || row.length !== 3) return null;
      const [barKey, id, state] = row;
      const bar = card._barsByKey.get(barKey);
      if (!bar?.showLegend || typeof id !== 'string' || states.get(bar)?.has(id)) return null;
      if (id.startsWith('component:')) {
        if (bar.kind !== 'stack' || !bar.config.components.some(item => componentKey(item) === id)
          || !['hidden', 'excluded'].includes(state)) return null;
      } else if (state !== 'hidden') return null;
      if (!states.has(bar)) states.set(bar, new Map());
      states.get(bar).set(id, state);
    }
    // A changed starting mode takes precedence over the last presentation.
    return saved.mode === normalizeLegendMode(card._config.legend?.mode)
      ? { states, open: saved.open, details: saved.details } : { states };
  } catch {
    return null; // Unavailable storage or invalid JSON.
  }
}

export function saveLegendPreferences(card) {
  if (!card._legendKey || !card.isConnected || card.preview || card.editMode) return;
  try {
    const states = [];
    for (const bar of card._renderBars) {
      bar.legendStates?.forEach((state, id) => states.push([bar.key, id, state]));
    }
    localStorage.setItem(card._legendKey, JSON.stringify({
      version: 1, declarations: declarations(card), mode: normalizeLegendMode(card._config.legend?.mode),
      open: card._legendOpen, details: card._legendDetails, states,
    }));
  } catch {
    // A denied or full store leaves the live Card usable.
  }
}

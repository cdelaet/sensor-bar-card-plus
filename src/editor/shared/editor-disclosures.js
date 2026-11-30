import { escapeAttribute } from './editor-controls.js';

// Canonical root disclosure markup; each host owns its local expanded Set.
export function renderCardGroup({ group, title, summary, content, inactive = false, action = 'toggle-card-group' }, expanded) {
    return `
      <div class="override-group card-subgroup${inactive ? ' is-inactive' : ''}" data-group="${group}" data-expanded="${expanded ? 'true' : 'false'}">
        <button
          type="button"
          id="card-group-${group}"
          class="override-group-toggle"
          data-action="${escapeAttribute(action)}"
          data-group="${group}"
          aria-expanded="${expanded ? 'true' : 'false'}"
        >
          <span id="card-group-${group}-title" class="override-group-title">${expanded ? '▾' : '▸'} ${title}</span>
          <span id="card-group-${group}-summary" class="override-group-summary">${escapeAttribute(summary)}</span>
        </button>
        <div class="override-group-body" style="display:${expanded ? 'grid' : 'none'};">
          ${content}
        </div>
      </div>
    `;
}

/** The initial palette disclosures are a view of the selected fill style.
 * Hosts keep ownership of disclosure state and supply their normal setter so
 * contextual expansion never renders or changes configuration. */
export function contextualPaintDisclosureDefaults(fillStyle) {
  return {
    segments: ['bands', 'soft_bands', 'band_gradient'].includes(fillStyle),
    'gradient-stops': fillStyle === 'gradient',
  };
}

export function syncDisclosureElement(root, group, expanded) {
  const button = root?.querySelector?.(`#card-group-${group}`);
  const wrapper = button?.closest?.('.override-group');
  button?.setAttribute('aria-expanded', String(expanded));
  wrapper?.setAttribute('data-expanded', String(expanded));
  const title = button?.querySelector?.('.override-group-title');
  if (title?.textContent) title.textContent = `${expanded ? '▾' : '▸'} ${title.textContent.slice(2)}`;
  const body = wrapper?.querySelector?.('.override-group-body');
  if (body) body.style.display = expanded ? 'grid' : 'none';
}

export function applyPaintDisclosureDefaults(paintEditor, setExpanded) {
  if (!paintEditor) return;
  const fillStyle = paintEditor.querySelector('[data-paint-property="fill_style"]')?.value ?? 'bands';
  const defaults = contextualPaintDisclosureDefaults(fillStyle);
  for (const button of paintEditor.querySelectorAll('.override-group-toggle')) {
    const group = button.dataset.group;
    const match = /(?:^|-)(segments|gradient-stops)$/.exec(group ?? '');
    if (match) {
      const key = button.dataset.action === 'toggle-override-group'
        ? `${button.dataset.index}:${group}` : group;
      setExpanded(key, defaults[match[1]], button);
    }
  }
}

export function handlePaintDisclosureClick(root, event, setExpanded) {
  const summary = event.target?.closest?.('.paint-editor > summary');
  if (!summary || summary.parentElement.open) return false;
  applyPaintDisclosureDefaults(summary.parentElement, (group, expanded, button) =>
    setExpanded(group, expanded, button));
  return true;
}

export function applyEnabledPaintDisclosureDefaults(paintEditors, setExpanded) {
  for (const paintEditor of paintEditors ?? []) {
    if (!paintEditor) continue;
    const activation = paintEditor.querySelector('[data-paint-enabled="true"]');
    const enabled = !activation || activation.checked;
    paintEditor.open = enabled;
    if (enabled) applyPaintDisclosureDefaults(paintEditor, setExpanded);
  }
}

export function setDisclosureExpanded(root, expandedGroups, group, expanded, button = null) {
  if (expanded) expandedGroups.add(group);
  else expandedGroups.delete(group);
  if (button) {
    button.setAttribute('aria-expanded', String(expanded));
    const wrapper = button.closest('.override-group');
    wrapper?.setAttribute('data-expanded', String(expanded));
    const title = button.querySelector('.override-group-title');
    if (title?.textContent) title.textContent = `${expanded ? '▾' : '▸'} ${title.textContent.slice(2)}`;
    const body = wrapper?.querySelector('.override-group-body');
    if (body) body.style.display = expanded ? 'grid' : 'none';
  } else syncDisclosureElement(root, group, expanded);
}

export function renderMarkersSection({ renderGroup, target, peak, floor, references }) {
  return `	        <div class="section">
          <div class="section-head">
	            <h3>Markers</h3>
	            <div class="section-note">Configure Target, Peak, Floor, and custom reference markers.</div>
	          </div>
	          <div class="field-grid">
            ${renderGroup({ group: 'marker-target', title: 'Target', ...target })}
            ${renderGroup({ group: 'marker-peak', title: 'Peak', ...peak })}
            ${renderGroup({ group: 'marker-floor', title: 'Floor', ...floor })}
            ${renderGroup({ group: 'generic-markers', title: 'Generic Reference Markers', ...references })}
          </div>
	        </div>`;
}

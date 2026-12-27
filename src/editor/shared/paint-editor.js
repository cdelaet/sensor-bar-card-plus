import { authoredInput, escapeAttribute, inheritedOption, renderColorInput, syncColorInput, syncInheritedChoice } from './editor-controls.js';
import { renderPaintSwatch, syncPaintSwatch } from './paint-swatch.js';

const styleNames = { solid: 'Solid', gradient: 'Gradient', bands: 'Bands', soft_bands: 'Soft bands', band_gradient: 'Band gradient' };
export const INHERITED_PAINT_PRESET_VALUE = '__paint_preset_inherited__';

function fillStyleHint(record, paint) {
  const source = record?.provenance.fill_style;
  const style = record?.paint?.fill_style ?? paint.fill_style ?? 'bands';
  return { label: source === 'Inherited' ? 'Inherit' : source === 'Preset' ? 'Preset' : 'Default',
    name: styleNames[style] ?? style };
}

export function describePaint(paint, inherited = false) {
  const style = paint.fill_style ?? 'bands';
  const parts = [styleNames[style] ?? style];
  if (style === 'solid') parts.push(paint.color || 'Default color');
  else if (style === 'gradient') parts.push(`${paint.gradient_stops?.length ?? 3} ${paint.gradient_stops?.length === 1 ? 'stop' : 'stops'}`);
  else parts.push(paint.segments ? `${paint.segments.length} ${paint.segments.length === 1 ? 'segment' : 'segments'}` : 'Default bands');
  if (paint.solid_fill) parts.push('Sampled color');
  return `${inherited ? 'Inherited · ' : ''}${parts.join(' · ')}`;
}

function fieldAttributes({ id, field, kind, index }) {
  return `id="${escapeAttribute(id)}"${field ? ` data-field="${escapeAttribute(field)}"` : ''}${kind ? ` data-kind="${escapeAttribute(kind)}"` : ''}${index !== undefined ? ` data-index="${index}"` : ''}`;
}

function renderPropertyMeta(property, label, { sources = {}, overrides = {}, fields = {}, showPropertyMeta = true, blockedPalettes }) {
  const source = sources[property] ?? (overrides[property] ? 'Local' : 'Default');
  return showPropertyMeta
    ? `<span class="paint-property-meta${source === 'Override' ? ' is-overridden' : ''}" data-paint-source="${property}">${source}</span>
      <button type="button" class="paint-clear-override" data-action="clear-paint-property" data-property="${property}"${fields.index !== undefined ? ` data-index="${fields.index}"` : ''} aria-label="Clear ${escapeAttribute(label)} ${source === 'Override' ? 'override' : 'value'}"${overrides[property] ? '' : ' hidden'}${blockedPalettes?.[property] ? ' disabled' : ''}>Clear</button>`
    : '';
}

function paletteWarning(blocked) {
  return blocked === 'inherited'
    ? 'Correct the Card palette in the YAML editor or use Reset in Card Paint.'
    : 'Correct this legacy palette in the YAML editor or use Reset.';
}

export function renderPaletteFields(paletteFields, options) {
  return ['segments', 'gradient_stops'].map(property => {
    const content = paletteFields[property];
    if (!content) return '';
    const label = property === 'segments' ? 'Segments' : 'Gradient stops';
    const blocked = options.blockedPalettes?.[property];
    const palette = options.blockedPalettes ? `
      <div class="section-note" role="status" data-paint-palette-warning="${property}"${blocked ? '' : ' hidden'}>${paletteWarning(blocked)}</div>
      <div data-paint-palette-controls="${property}"${blocked ? ' hidden' : ''}>${content}</div>` : content;
    return `<div class="paint-palette-field"><div class="paint-property-heading"><span>${label}</span>${renderPropertyMeta(property, label, options)}</div>${palette}</div>`;
  }).join('');
}

/** Destination-neutral paint controls. Bindings own raw properties; the host
 * supplies effective display paint, field routing and existing palette editors.
 * Native disclosure state survives host renders by reading the mounted node.
 */
export function renderPaintEditor({ id, bindings, paint = bindings.read() ?? {}, inherited = false,
  scale, previewScale = scale, fields = {}, root, paletteContent = '', paletteFields = null,
  presetReference, presetInherited = false, presetEntity = false, presetInheritedReference, presetOptions = [], overrides = {}, authored = {}, styleFallback, diagnostics = [], registryStatus = 'unknown',
  showPropertyMeta = true, showPresetSelector = true, bodyId = null, resetLabel, resetDisabled = true,
  sources = {}, activation = null, enabled = true, destination = 'bar', scopeKind = null, scopeKey = null,
  stackKey = null, blockedPalettes, canReapplyPreset }) {
  const controls = Object.fromEntries(['fill_style', 'solid_fill', 'color', 'opacity'].map(key => [key,
    fields[key] ?? { id: `${id}-${key}`, field: key },
  ]));
  controls.preset = fields.preset ?? { id: `${id}-preset`, field: 'paint-preset' };
  const open = root?.querySelector(`#${id}`)?.open === true;
  const fillStyle = authored?.fill_style ?? paint.fill_style ?? 'bands';
  const hint = fillStyleHint(styleFallback, paint);
  const referenceName = presetReference == null ? '' : String(presetReference);
  const selection = presetInherited ? INHERITED_PAINT_PRESET_VALUE : referenceName;
  const propertyHeader = (property, label) => renderPropertyMeta(property, label, { sources, overrides, fields, showPropertyMeta });
  const labelRow = (property, label, control) => `<div class="paint-property-row"><div class="paint-property-heading"><label for="${controls[property].id}">${label}</label>${propertyHeader(property, label)}</div>${control}</div>`;
  const inheritedReferenceName = presetInheritedReference == null ? '' : String(presetInheritedReference);
  const inheritedPresetOption = presetEntity
    ? `<option value="${INHERITED_PAINT_PRESET_VALUE}"${presetInherited ? ' selected' : ''}>Inherited${inheritedReferenceName ? ` (${escapeAttribute(inheritedReferenceName)})` : ''}</option>` : '';
  const options = [inheritedPresetOption, `<option value=""${!presetInherited && presetReference == null ? ' selected' : ''}>None</option>`,
    ...presetOptions.map(option => `<option value="${escapeAttribute(option.value)}"${selection === option.value ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${escapeAttribute(option.label)}</option>`),
    ...(presetReference != null && !presetInherited && !presetOptions.some(option => option.value === referenceName)
      ? [`<option value="${escapeAttribute(referenceName)}" selected>${escapeAttribute(`${referenceName || '(empty name)'} (${diagnostics.some(item => item.code === 'paint_preset_conflict' && item.reference === referenceName) ? 'conflict' : 'unavailable'})`)}</option>`] : [])].join('');
  const feedback = diagnostics.find(item => item.code?.startsWith('paint_preset') || item.code === 'paint_registry_unavailable');
  const feedbackText = feedback?.code === 'paint_preset_conflict'
    ? `Preset “${feedback.reference}” is defined by ${feedback.ownerCount ?? 'multiple'} Cards in this dashboard. ${feedback.fallback === 'default' ? 'Using default paint.' : 'Using inherited paint.'}`
    : feedback?.code === 'paint_preset_missing'
    ? `Preset “${feedback.reference}” was not found. Using inherited paint.`
    : feedback?.code === 'paint_preset_invalid'
      ? `Preset “${feedback.reference}” is invalid. Using inherited paint.`
      : feedback?.code === 'paint_preset_reference_invalid'
        ? 'Preset name is invalid. Using inherited paint.'
        : feedback?.code === 'paint_registry_unavailable'
          ? `Preset “${feedback.reference}” cannot be checked. Using inherited paint.`
          : '';
  const description = presetReference != null
    ? `${inherited || presetInherited ? 'Inherited · ' : ''}Preset · ${referenceName || '(empty name)'} · ${describePaint(paint)}`
    : describePaint(paint, inherited);
  const paintChildren = paletteFields && typeof paletteFields === 'object'
    ? renderPaletteFields(paletteFields, { sources, overrides, fields, showPropertyMeta, blockedPalettes }) : paletteContent;
  const registryMessage = registryStatus === 'loading' && !presetOptions.length
    ? 'Loading dashboard presets…'
    : registryStatus === 'empty' && !presetOptions.length && !feedbackText
      ? 'No dashboard paint presets available.' : '';
  const resetAction = resetLabel ? `<div class="paint-editor-actions"><button type="button" data-action="reset-paint"${fields.index !== undefined ? ` data-index="${fields.index}"` : ''}${resetDisabled ? ' disabled' : ''}>${escapeAttribute(resetLabel)}</button></div>` : '';
  return `<details id="${id}" class="paint-editor" data-paint-destination="${destination}"${scopeKind ? ` data-scope-kind="${escapeAttribute(scopeKind)}"` : ''}${scopeKey ? ` data-scope-key="${escapeAttribute(scopeKey)}"` : ''}${stackKey ? ` data-stack-key="${escapeAttribute(stackKey)}"` : ''}${open ? ' open' : ''}>
    <summary class="paint-editor-summary">
      ${renderPaintSwatch('paint-editor-swatch', paint, previewScale)}
      <span class="paint-editor-heading">Paint</span>
      <span class="paint-editor-description">${escapeAttribute(description)}</span>
    </summary>
    <div${bodyId ? ` id="${escapeAttribute(bodyId)}"` : ''} class="paint-editor-body">
      ${activation ? `<div class="toggle"><input ${fieldAttributes(activation)} type="checkbox" data-paint-enabled="true"${enabled ? ' checked' : ''}><label for="${activation.id}">Enable Paint</label></div>` : ''}
      ${activation ? resetAction : ''}
      ${activation ? `<div class="paint-editor-properties"${enabled ? '' : ' hidden'}>` : ''}
      ${showPresetSelector ? `<div class="paint-preset-row">
        <label for="${controls.preset.id}">Paint preset</label>
        <div class="paint-preset-control">
          <select ${fieldAttributes(controls.preset)} data-paint-preset="true">${options}</select>
          <button type="button" data-action="reapply-paint-preset"${fields.index !== undefined ? ` data-index="${fields.index}"` : ''}${canReapplyPreset ? '' : ' hidden'}>Reapply preset</button>
        </div>
      </div>` : ''}
      ${activation ? '' : resetAction}
      <div class="paint-preset-feedback" role="status" aria-live="polite"${feedbackText ? '' : ' hidden'}>${escapeAttribute(feedbackText)}</div>
      <div class="paint-registry-status" role="status"${registryMessage ? '' : ' hidden'}>${escapeAttribute(registryMessage)}</div>
      <div class="paint-editor-grid">
        ${labelRow('fill_style', 'Fill style', `<select ${fieldAttributes(controls.fill_style)} value="${escapeAttribute(overrides.fill_style ? fillStyle : 'inherit')}" data-paint-property="fill_style">
            ${inheritedOption(overrides.fill_style ? fillStyle : 'inherit', hint.name, 'inherit', hint.label)}
            ${overrides.fill_style && !Object.hasOwn(styleNames, fillStyle) ? `<option value="${escapeAttribute(fillStyle)}" disabled selected>Configured (${escapeAttribute(fillStyle)})</option>` : ''}
            ${Object.entries(styleNames).map(([value, label]) => `<option value="${value}"${overrides.fill_style && fillStyle === value ? ' selected' : ''}>${label}</option>`).join('')}
          </select>`)}
        <div class="paint-property-row"><div class="paint-property-heading"><div class="toggle">
          <input ${fieldAttributes(controls.solid_fill)} type="checkbox" data-paint-property="solid_fill"${paint.solid_fill ? ' checked' : ''}>
          <label for="${controls.solid_fill.id}">Solid fill</label>
        </div>${propertyHeader('solid_fill', 'Solid fill')}</div></div>
        <div class="paint-color-opacity">
          ${labelRow('color', 'Base color', renderColorInput({ ...controls.color, value: paint.color, authored: authored?.color ?? (overrides.color ? paint.color : ''), fallbackHex: '#4a9eff', label: 'Base color', extraDataset: { 'paint-property': 'color' } }))}
          ${labelRow('opacity', 'Opacity', `<div class="paint-opacity-control"><input ${fieldAttributes(controls.opacity)} type="number" min="0" max="100" step="any" data-paint-property="opacity" ${authoredInput(authored?.opacity ?? (overrides.opacity ? paint.opacity : ''), paint.opacity ?? 100)}>%</div>`)}
        </div>
      </div>
      ${paintChildren}
      ${activation ? '</div>' : ''}
    </div>
  </details>`;
}

export function syncPaintEditor(root, id, state, { numericDrafts, cssColorDrafts, replaced, paletteFields, showPresetSelector = true } = {}) {
  const editor = root?.querySelector(`#${id}`);
  if (!editor) return;
  if (!showPresetSelector) editor.querySelector?.('.paint-preset-row')?.remove();
  const { paint, inherited, scale } = state;
  const reset = editor.querySelector?.('[data-action="reset-paint"]');
  if (reset) reset.disabled = state.resetDisabled ?? true;
  const reapply = editor.querySelector?.('[data-action="reapply-paint-preset"]');
  if (reapply) reapply.hidden = !state.canReapplyPreset;
  const activation = editor.querySelector?.('[data-paint-enabled="true"]');
  if (activation) activation.checked = state.enabled;
  const properties = editor.querySelector?.('.paint-editor-properties');
  if (properties) {
    properties.hidden = state.enabled === false;
    // Mount lazily on first activation; subsequent edits keep the same controls,
    // disclosures and native focus/scroll anchoring as ordinary Paint edits.
    if (state.enabled && !properties.querySelector('.paint-palette-field') && paletteFields) {
      const template = properties.ownerDocument.createElement('template');
      template.innerHTML = renderPaletteFields(paletteFields(), { ...state, fields: { index: activation?.dataset.index } });
      properties.append(template.content);
    }
  }
  const previewScale = state.previewScale ?? scale;
  const description = editor.querySelector?.('.paint-editor-description');
  const reference = state.presetReference == null ? '' : String(state.presetReference);
  const text = state.presetReference != null
    ? `${inherited || state.presetInherited ? 'Inherited · ' : ''}Preset · ${reference || '(empty name)'} · ${describePaint(paint)}`
    : describePaint(paint, inherited);
  if (description && description.textContent !== text) description.textContent = text;
  const swatch = editor.querySelector?.('.paint-editor-swatch');
  syncPaintSwatch(swatch, paint, previewScale);
  const presetControl = showPresetSelector ? editor.querySelector?.('[data-paint-preset="true"]') : null;
  if (presetControl?.options) {
    const activeReference = state.presetReference == null ? '' : String(state.presetReference);
    const inheritedReferenceName = state.presetInheritedReference == null ? '' : String(state.presetInheritedReference);
    const inheritedPresetOption = state.presetEntity
      ? `<option value="${INHERITED_PAINT_PRESET_VALUE}">Inherited${inheritedReferenceName ? ` (${escapeAttribute(inheritedReferenceName)})` : ''}</option>` : '';
    const conflict = state.diagnostics?.find(item => item.code === 'paint_preset_conflict' && item.reference === activeReference);
    const optionHtml = `${inheritedPresetOption}<option value="">None</option>${(state.presetOptions ?? []).map(option => `<option value="${escapeAttribute(option.value)}"${option.disabled ? ' disabled' : ''}>${escapeAttribute(option.label)}</option>`).join('')}${activeReference && !state.presetInherited && !(state.presetOptions ?? []).some(option => option.value === activeReference)
      ? `<option value="${escapeAttribute(activeReference)}">${escapeAttribute(`${activeReference} (${conflict ? 'conflict' : 'unavailable'})`)}</option>` : ''}`;
    if (presetControl.dataset.options !== optionHtml) {
      presetControl.innerHTML = optionHtml;
      presetControl.dataset.options = optionHtml;
    }
    presetControl.closest?.('.paint-preset-row')?.removeAttribute('hidden');
    const selectedPreset = state.presetInherited ? INHERITED_PAINT_PRESET_VALUE : activeReference;
    if (root.activeElement !== presetControl || presetControl.value !== selectedPreset) {
      presetControl.value = selectedPreset;
      if (presetControl.value !== selectedPreset) {
        const match = Array.from(presetControl.options).find(opt => opt.value === selectedPreset);
        if (match) match.selected = true;
      }
    }
  }
  const picker = editor.querySelector?.('input[type="color"][data-paint-property="color"]');
  if (picker) syncColorInput(editor, picker.id, paint.color, '#4a9eff', { cssColorDrafts, replaced, authored: state.authored?.color ?? (state.overrides?.color ? paint.color : '') });
  for (const [property, blocked] of Object.entries(state.blockedPalettes ?? {})) {
    const controls = editor.querySelector(`[data-paint-palette-controls="${property}"]`);
    const warning = editor.querySelector(`[data-paint-palette-warning="${property}"]`);
    if (controls) controls.hidden = !!blocked;
    if (warning) {
      warning.hidden = !blocked;
      if (blocked) {
        const text = paletteWarning(blocked);
        if (warning.textContent !== text) warning.textContent = text;
      }
    }
  }
  const solid = editor.querySelector?.('[data-paint-property="solid_fill"]');
  if (solid) solid.checked = !!paint.solid_fill;
  const style = editor.querySelector?.('[data-paint-property="fill_style"]');
  const hint = fillStyleHint(state.styleFallback, paint);
  syncInheritedChoice(style, state.overrides?.fill_style ? state.authored?.fill_style ?? paint.fill_style : 'inherit', hint.name, 'inherit', hint.label);
  const opacity = editor.querySelector?.('[data-paint-property="opacity"]');
  const value = state.authored?.opacity ?? (state.overrides?.opacity ? paint.opacity : '');
  numericDrafts?.sync(opacity, value, String(paint.opacity ?? 100), replaced);
  for (const property of ['fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops', 'opacity']) {
    const source = editor.querySelector?.(`[data-paint-source="${property}"]`);
    const clear = editor.querySelector?.(`[data-action="clear-paint-property"][data-property="${property}"]`);
    const overridden = !!state.overrides?.[property];
    if (source) {
      source.textContent = state.sources?.[property] ?? (overridden ? 'Local' : 'Default');
      source.classList?.toggle('is-overridden', source.textContent === 'Override');
    }
    if (clear) {
      clear.hidden = !overridden;
      if (state.blockedPalettes && Object.hasOwn(state.blockedPalettes, property)) clear.disabled = !!state.blockedPalettes[property];
      const label = clear.getAttribute?.('aria-label');
      if (label) clear.setAttribute?.('aria-label', label.replace(/(?:override|value)$/, source?.textContent === 'Override' ? 'override' : 'value'));
    }
  }
  const diagnostic = state.diagnostics?.find(item => item.code?.startsWith('paint_preset') || item.code === 'paint_registry_unavailable');
  const message = diagnostic?.code === 'paint_preset_conflict'
    ? `Preset “${diagnostic.reference}” is defined by ${diagnostic.ownerCount ?? 'multiple'} Cards in this dashboard. ${diagnostic.fallback === 'default' ? 'Using default paint.' : 'Using inherited paint.'}`
    : diagnostic?.code === 'paint_preset_missing'
    ? `Preset “${diagnostic.reference}” was not found. Using inherited paint.`
    : diagnostic?.code === 'paint_preset_invalid'
      ? `Preset “${diagnostic.reference}” is invalid. Using inherited paint.`
      : diagnostic?.code === 'paint_preset_reference_invalid'
        ? 'Preset name is invalid. Using inherited paint.'
        : diagnostic?.code === 'paint_registry_unavailable'
          ? `Preset “${diagnostic.reference}” cannot be checked. Using inherited paint.` : '';
  const feedback = editor.querySelector?.('.paint-preset-feedback');
  if (feedback) { feedback.textContent = message; feedback.hidden = !message; }
  const registryMessage = state.registryStatus === 'loading' && !state.presetOptions?.length
    ? 'Loading dashboard presets…'
    : state.registryStatus === 'empty' && !state.presetOptions?.length && !message
      ? 'No dashboard paint presets available.' : '';
  const status = editor.querySelector?.('.paint-registry-status');
  if (status) { status.textContent = registryMessage; status.hidden = !registryMessage; }
}

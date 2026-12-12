import { describe, it, expect } from 'vitest';
import { createEditor } from '../support/load-card-class.cjs';
import { createDomEditorFixture } from '../support/dom-editor-fixture.mjs';
const root = { type: 'card' }, row = { type: 'entity', index: 0 };
const edit = (editor, field, value) => editor._referenceMarkersSection._setGenericMarkerField(root, 0, `generic-marker-${field}`, value);
const dispatchMarkerInput = (editor, kind, value) => {
  const input = editor.shadowRoot.querySelector(`[data-kind="${kind}"][data-marker-index="0"]`);
  input.value = value;
  input.dispatchEvent(new editor.ownerDocument.defaultView.Event('input', { bubbles: true, composed: true }));
};
const click = (editor, action, index = 0) => editor._handleClick({ target: { dataset: { action: `${action}-generic-marker${action === 'move' ? '-down' : ''}`, scopeType: 'card', markerIndex: String(index) }, closest() { return this; } } });
for (const source of ['src', 'dist']) describe(`standalone Reference Marker characterization (${source})`, () => {
  it('starts empty, appends default anchors without a maximum, preserves duplicates and moves identities with rows', async () => {
    const editor = await createEditor({ source }); editor.setConfig({});
    expect(editor._referenceMarkersSection._getGenericMarkersSummary(root)).toBe('No reference markers');
    for (let i = 0; i < 9; i++) click(editor, 'add');
    expect(editor._draftConfig.markers).toHaveLength(9); expect(editor._draftConfig.markers[0]).toEqual({ at: { fixed: 50 } });
    const ids = editor._referenceMarkersSection._getGenericMarkerUiIds(root, 9).slice();
    click(editor, 'move'); expect(editor._referenceMarkersSection._getGenericMarkerUiIds(root, 9).slice(0,2)).toEqual([ids[1], ids[0]]);
    click(editor, 'remove', 1); expect(editor._referenceMarkersSection._getGenericMarkerUiIds(root, 8)).not.toContain(ids[0]);
    expect(editor._referenceMarkersSection._expandedGenericMarkerUiIds.has(ids[1])).toBe(true);
    expect(editor._draftConfig.markers[0]).not.toHaveProperty('markerUiId');
  });
  for (const [at, value, entity] of [
    [25, '25', ''], [{ value: 25 }, '25', ''], [{ fixed: 25 }, '25', ''], ['25%', '25%', ''],
    ['sensor.reference', '', 'sensor.reference'], [{ entity: 'sensor.reference', fixed: 25 }, '25', 'sensor.reference'],
  ]) it(`reads source ${JSON.stringify(at)} with direct value support`, async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ markers: [{ at }] });
    const field = name => editor.shadowRoot.querySelectorAll(`input[data-kind="generic-marker-${name}"]`)[0];
    expect(field('fixed').value).toBe(value);
    expect(field('entity').value).toBe(entity);
    expect(editor._referenceMarkersSection.render(root)).toContain(`Below · Circle · ${entity || value}`);
    expect(editor._draftConfig.markers[0].at).toEqual(at);
  });
  it('edits percentage suffixes in the direct value while retaining Entity and validating drafts', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ markers: [{ at: { entity: { id: 'sensor.a', attribute: 'temperature' }, fixed: 25, future: true } }] });
    edit(editor, 'fixed', '50%');
    expect(editor._draftConfig.markers[0].at).toEqual({ entity: { id: 'sensor.a', attribute: 'temperature' }, future: true, percent: 50 });
    edit(editor, 'fixed', '101%');
    expect(editor._draftConfig.markers[0].at).toEqual({ entity: { id: 'sensor.a', attribute: 'temperature' }, future: true, percent: 50 });
    edit(editor, 'fixed', '50');
    expect(editor._draftConfig.markers[0].at).toEqual({ entity: { id: 'sensor.a', attribute: 'temperature' }, future: true, fixed: 50 });
  });
  it('blank/invalid numeric and precision inputs clear owned fields; aliases and unrelated fields survive draft mutation', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ markers: [{ at: { fixed: 25, value: 12, future: true }, label: { precision: 1, decimal: 2, future: true } }] });
    edit(editor, 'fixed', '-');
    expect(editor._draftConfig.markers[0].at).toEqual({ fixed: 25, value: 12, future: true });
    edit(editor, 'label-precision', '-1'); expect(editor._draftConfig.markers[0].label).toEqual({ future: true });
    edit(editor, 'label-precision', '0'); expect(editor._draftConfig.markers[0].label.precision).toBe(0);
  });
  it('label-only anchors keep independent label entities and supported label fields', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ markers: [{ at: { fixed: 25 }, label: { text: 'Limit', future: true, decimal: 2 } }] });
    for (const [field,value] of [['show-marker',false],['label-show',true],['label-entity',' sensor.information '],['label-text','  Limit   energy '],['label-show-value',false],['label-show-unit',false],['label-precision','0']]) edit(editor,field,value);
    expect(editor._draftConfig.markers[0]).toEqual({ at: { fixed: 25 }, show_marker: false, label: { show: true, text: 'Limit energy', entity: 'sensor.information', show_value: false, show_unit: false, precision: 0, future: true } });
    edit(editor,'show-marker',true); edit(editor,'label-entity',''); expect(editor._draftConfig.markers[0]).not.toHaveProperty('show_marker'); expect(editor._draftConfig.markers[0].label).not.toHaveProperty('entity');
    editor.setConfig({ markers: [{ at: 50, label: { text: 'Only' } }] });
    edit(editor, 'label-text', '');
    expect(editor._draftConfig.markers[0]).toEqual({ at: 50, label: {} });
  });
  it('renders every shape/direction/lane plus percentage and CSS text fallback; defaults remain unchanged', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ markers: [{ at: '25%', color: 'red' }] });
    const html = editor._referenceMarkersSection.render(root);
    expect(html).toContain('class="field-row resolvable-source-value"');
    expect(html).toContain('data-resolvable-source-value="true"');
    for (const option of ['circle','diamond','triangle','chevron','arrow','pin','above','below','inward','outward']) expect(html).toContain(`value="${option}"`);
    expect(html).toContain('value="25%"');
    expect(html).not.toContain('generic-marker-source-mode');
    expect(html).not.toContain('generic-marker-percent');
    expect(html).toContain('generic-marker-color-text-fallback');
    for (const shape of ['circle','diamond','triangle','chevron','arrow','pin']) { edit(editor,'shape',shape); expect(editor._draftConfig.markers[0].shape).toBe(shape); }
    edit(editor,'direction','OUTWARD'); expect(editor._draftConfig.markers[0].direction).toBe('outward');
    edit(editor,'direction','invalid'); expect(editor._draftConfig.markers[0].direction).toBe('inward');
  });
  it('retains echo identities/expansion, resetting them only on foreign replacement', async () => {
    const { editor } = await createDomEditorFixture({ source }); editor.setConfig({ markers: [{ at: '25%' }] });
    const events = [];
    editor.addEventListener('config-changed', event => events.push(event));
    const id = editor._referenceMarkersSection._getGenericMarkerUiIds(root,1)[0]; editor._referenceMarkersSection._expandedGenericMarkerUiIds.add(id);
    dispatchMarkerInput(editor, 'generic-marker-label-text', 'Edited');
    const echo = events.at(-1).detail.config;
    editor.setConfig(echo);
    expect(editor._referenceMarkersSection._getGenericMarkerUiIds(root,1)[0]).toBe(id); expect(editor._referenceMarkersSection._expandedGenericMarkerUiIds.has(id)).toBe(true);
    editor.setConfig({ markers: [{ at: '50%' }] }); expect(editor._referenceMarkersSection._getGenericMarkerUiIds(root,1)[0]).not.toBe(id); expect(editor._referenceMarkersSection._expandedGenericMarkerUiIds.size).toBe(0);
  });
  it('inherits complete marker lists; empty entity overrides clear all inherited markers', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ markers: [{ at: '25%', future: true }], entities: ['sensor.a'] });
    expect(editor._referenceMarkersSection._getGenericMarkersSummary(row)).toBe('Inherited');
    editor._referenceMarkersSection._setGenericMarkerList(row, editor._referenceMarkersSection._getGenericMarkers(row)); expect(editor._referenceMarkersSection._getGenericMarkersSummary(row)).toBe('1 reference marker');
    editor._referenceMarkersSection._setGenericMarkerList(row, []); expect(editor._referenceMarkersSection._getGenericMarkers(row)).toEqual([]);
  });
  it('preserves untouched marker defaults, aliases, and unknown keys in emitted config', async () => {
    const sourceMarker = { at: { fixed: '25', entity: ' ', future: true }, show_marker: true, lane: 'below', shape: 'circle', direction: 'inward', color: '#888', future: true, label: { show: false, show_value: true, show_unit: true, decimal: '2', unit: 'W', future: true } };
    const { editor } = await createDomEditorFixture({ source }); editor.setConfig({ markers: [sourceMarker] });
    const events = [];
    editor.addEventListener('config-changed', event => events.push(event));

    dispatchMarkerInput(editor, 'generic-marker-label-text', 'Edited label');

    const emitted = events.at(-1).detail.config;
    expect(emitted.markers[0]).toEqual({ ...sourceMarker, label: { ...sourceMarker.label, text: 'Edited label' } });
    expect(emitted.markers[0]).not.toBe(sourceMarker);
  });
});

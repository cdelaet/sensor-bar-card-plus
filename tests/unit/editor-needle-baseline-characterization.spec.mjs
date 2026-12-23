import { BASELINE_PAINTS } from '../../src/view-model/paint-destinations.js';
import { setDestinationEnabled, resetDestinationPaint } from '../../src/editor/shared/paint-destination.js';
import { describe, it, expect } from 'vitest';
import { createEditor } from '../support/load-card-class.cjs';
const root = { type: 'card' }, row = { type: 'entity', index: 0 };
for (const source of ['src', 'dist']) describe(`standalone Needle/Baseline characterization (${source})`, () => {
  for (const needle of [undefined, true, false, { show: true, color: '#123456' }, { color: 'red' }]) it(`reads/inherits Needle ${JSON.stringify(needle)}`, async () => {
    const editor = await createEditor({ source }); editor.setConfig({ bar: { needle }, entities: [{ entity: 'sensor.a' }] });
    const mode = needle === true || needle?.show === true ? 'enabled' : 'disabled';
    expect(editor._needleSection._getScopedNeedleConfig(root).mode).toBe(mode);
    expect(editor._needleSection._getEffectiveScopedNeedleConfig(row)).toEqual(editor._needleSection._getScopedNeedleConfig(root));
    expect(editor._hasNeedleOverride(row)).toBe(false);
  });
  it('removes only local active Baseline on Needle enable, leaving disabled/percentage-only Baselines', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ baseline: { enabled: true, at: 10 }, entities: [{ entity: 'sensor.a', baseline: { at: { entity: 'sensor.b', fixed: 0 } } }] });
    editor._needleSection._setScopedNeedleMode(row, 'enabled');
    expect(editor._draftConfig.entities[0]).not.toHaveProperty('baseline');
    expect(editor._draftConfig.baseline).toEqual({ enabled: true, at: 10 });
    editor._needleSection._setScopedNeedleMode(root, 'enabled'); expect(editor._draftConfig).not.toHaveProperty('baseline');
    for (const baseline of [{ enabled: false, at: 10 }, { at: '50%' }]) {
      editor.setConfig({ baseline }); editor._needleSection._setScopedNeedleMode(root, 'enabled');
      expect(editor._draftConfig.baseline).toEqual(baseline);
    }
  });
  it('canonicalizes boolean Needle and retains root disabled-color behavior', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ bar: { needle: true }, baseline: { enabled: false, at: 20 } });
    editor._needleSection._setScopedNeedleColor(root, '#123456');
    expect(editor._draftConfig.bar.needle).toEqual({ show: true, color: '#123456' });
    editor._needleSection._setScopedNeedleMode(root, 'disabled'); expect(editor._draftConfig.bar?.needle).toBeUndefined();
    editor._needleSection._setScopedNeedleColor(root, 'red'); expect(editor._draftConfig.bar?.needle).toBeUndefined();
    editor.setConfig({ bar: { needle: { show: true, future: 'keep' } } });
    editor._needleSection._setScopedNeedleColor(root, '#ffffff');
    expect(editor._draftConfig.bar.needle).toEqual({ show: true, color: '#ffffff', future: 'keep' });
    editor._needleSection._setScopedNeedleMode(root, 'disabled');
    expect(editor._draftConfig.bar.needle).toEqual({ future: 'keep' });
  });
  it.each([true, { show: true, color: 'red', fill_extent: 'value' }])(
    'promotes an Entity boolean independently of the current Card setting %j', async needle => {
      const editor = await createEditor({ source });
      editor.setConfig({ bar: { needle }, entities: [true, true, true, false].map((value, i) =>
        ({ entity: `sensor.row_${i}`, bar: { needle: value, animated: false } })) });
      const section = editor._needleSection;
      const local = index => editor._draftConfig.entities[index].bar.needle;
      const extent = (index, value) => section.handleField({ kind: 'entity-needle-fill-extent', index, value });

      extent(0, 'value');
      section._setScopedNeedleColor({ ...row, index: 1 }, '#008000');
      section._setScopedNeedleColor(root, 'red');
      section.handleField({ field: 'bar-needle-fill-extent', value: 'value' });
      expect.soft(local(0)).toEqual({ show: true, color: '#ffffff', fill_extent: 'value' });
      expect.soft(local(1)).toEqual({ show: true, color: '#008000', fill_extent: 'full' });

      const toggle = { ...row, index: 2 };
      expect(local(2)).toBe(true);
      section._setScopedNeedleMode(toggle, 'disabled');
      expect(local(2).show).toBe(false);
      section._setScopedNeedleMode(toggle, 'enabled');
      expect.soft(local(2)).toMatchObject({ show: true, fill_extent: 'full' });
      section._setScopedNeedleMode({ ...row, index: 3 }, 'enabled');
      expect.soft(local(3)).toEqual({ show: true, color: '#ffffff', fill_extent: 'full' });

      extent(1, 'inherit');
      expect(local(1)).toEqual({ show: true, color: '#008000' });
      section._setScopedNeedleColor(row, '');
      expect(local(0)).toEqual({ show: true, fill_extent: 'value' });
      section.handleField({ kind: 'entity-needle-inherit', index: 0, value: true });
      expect(editor._draftConfig.entities[0].bar).toEqual({ animated: false });
    });
  it('reads percent, fixed/value/entity sources and preserves current source commit canonicalization', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ baseline: { at: { value: 5, entity: 'sensor.b', future: true } }, bar: { needle: true }, entities: [{ entity: 'sensor.a' }] });
    expect(editor._getBaselineResolvableValue(root)).toEqual({ fixed: 5, entity: 'sensor.b' });
    expect(editor._baselineSection._getEffectiveBaselineResolvableValue(row)).toEqual({ fixed: 5, entity: 'sensor.b' });
    editor._baselineSection._setBaselineResolvablePart(root, 'fixed', '8');
    expect(editor._draftConfig.baseline.at).toEqual({ fixed: 8, entity: 'sensor.b', future: true });
    expect(editor._draftConfig.bar.needle).toBe(true);
    editor.setConfig({ baseline: { at: '50%' } });
    expect(editor._getBaselineResolvableValue(root)).toEqual({ fixed: '', entity: '', percent: 50 });
    editor._baselineSection._setBaselineResolvablePart(root, 'entity', 'sensor.b');
    expect(editor._draftConfig.baseline.at).toEqual({ entity: 'sensor.b', percent: 50 });
  });
  it('disables Paint across echoes and resets to the matching inherited destination', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ baseline: { at: 0, above: { color: 'red' } }, entities: [{ entity: 'sensor.row' }] });
    setDestinationEnabled(editor._createSectionContext(), row, BASELINE_PAINTS[0], false);
    editor.setConfig(editor._draftConfig); editor._render();
    expect(editor._draftConfig.entities[0].baseline.above.paint).toBeNull();
    resetDestinationPaint(editor._createSectionContext(), row, BASELINE_PAINTS[0]);
    expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row' });
    expect(editor._draftConfig.baseline.above.color).toBe('red');
  });

  it('edits Card Baseline as one Value with Entity/Attribute and fixed/percentage fallbacks', async () => {
    const editor = await createEditor({ source });
    const config = { baseline: { at: { entity: { id: 'sensor.base', attribute: 'reading' }, percent: 25, future_source: true }, enabled: true, future_baseline: true }, entities: [{ entity: 'sensor.row', future_row: true }] };
    editor.setConfig(config);
    const cardMarkup = editor._baselineSection.render(root);
    expect(cardMarkup).toContain('>Value</label>');
    expect(cardMarkup).toContain('class="field-row resolvable-source-value"');
    expect(cardMarkup).toContain('data-resolvable-source-value="true"');
    expect(cardMarkup).toContain('type="text"');
    expect(cardMarkup).toContain('value="25%"');
    expect(cardMarkup).toContain('data-kind="baseline-entity-source"');
    expect(cardMarkup).toContain('data-kind="baseline-attribute"');
    expect(editor._draftConfig).toEqual(config);

    editor._baselineSection.handleField({ field: 'baseline-value', value: '25' });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, fixed: 25, future_source: true });
    editor._baselineSection.handleField({ field: 'baseline-value', value: '0' });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, fixed: 0, future_source: true });
    editor._baselineSection.handleField({ field: 'baseline-value', value: '25%' });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, percent: 25, future_source: true });
    editor._baselineSection.handleField({ field: 'baseline-value', value: '' });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, future_source: true });
    editor._baselineSection.handleField({ field: 'baseline-value', value: 'invalid' });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, future_source: true });
    editor._baselineSection.handleField({ field: 'baseline-value', value: '25%' });
    editor._baselineSection.handleField({ kind: 'baseline-entity-source', value: '' });
    expect(editor._draftConfig.baseline.at).toEqual({ percent: 25, future_source: true });
    editor._baselineSection.handleField({ kind: 'entity-baseline-entity-source', index: 0, value: 'sensor.next' });
    editor._baselineSection.handleField({ kind: 'entity-baseline-attribute', index: 0, value: 'temperature' });
    expect(editor._draftConfig.entities[0]).toMatchObject({ future_row: true, baseline: { at: { entity: { id: 'sensor.next', attribute: 'temperature' }, percent: 25 } } });
  });

  it('inherits a percentage Baseline Value/Entity, creates an override on edit, and restores inheritance', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ baseline: { at: { entity: { id: 'sensor.base', attribute: 'reading' }, percent: 25 } }, entities: [{ entity: 'sensor.row' }] });
    const rowMarkup = editor._baselineSection.render(row);
    expect(rowMarkup).toContain('id="entity-0-baseline-inherit"');
    expect(rowMarkup).toContain('checked');
    expect(rowMarkup).toContain('value="" placeholder="25%"');
    expect(editor._baselineSection._getEffectiveBaselineResolvableValue(row)).toMatchObject({ entity: 'sensor.base', attribute: 'reading', percent: 25 });

    editor._baselineSection.handleField({ kind: 'entity-baseline-value', index: 0, value: '35%' });
    expect(editor._draftConfig.entities[0].baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, percent: 35 });
    editor._baselineSection.handleField({ kind: 'entity-baseline-inherit', index: 0, value: true });
    expect(editor._draftConfig.baseline.at).toEqual({ entity: { id: 'sensor.base', attribute: 'reading' }, percent: 25 });
    expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row' });
    expect(editor._baselineSection._getEffectiveBaselineResolvableValue(row)).toMatchObject({ entity: 'sensor.base', attribute: 'reading', percent: 25 });
  });

  it('labels Baseline as Enable Baseline and keeps inherited controls editable', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ baseline: { enabled: true, at: 25, above: { color: 'red' } }, entities: [{ entity: 'sensor.row', future_row: true }] });
    const cardMarkup = editor._baselineSection.render(root);
    const rowMarkup = editor._baselineSection.render(row);
    expect(cardMarkup).toContain('<label for="baseline-show">Enable Baseline</label>');
    expect(cardMarkup).not.toContain('<label for="baseline-show">Show marker</label>');
    expect(rowMarkup).toContain('<label for="entity-0-baseline-show">Enable Baseline</label>');
    expect(rowMarkup).toContain('value="" placeholder="25"');
    expect(rowMarkup).toContain('placeholder="red"');
    expect(rowMarkup).toContain('id="entity-0-baseline-above-paint-enabled"');
    expect(rowMarkup).toContain('data-paint-enabled="true" checked');
    expect(rowMarkup).not.toMatch(/id="entity-0-baseline-(?:show|value|above-color-enabled)[^>]* disabled/);

    editor._baselineSection.handleField({ kind: 'entity-baseline-show', index: 0, value: false });
    expect(editor._draftConfig.entities[0].baseline).toEqual({ enabled: false });
    expect(editor._baselineSection.render(row)).not.toMatch(/id="entity-0-baseline-show"[^>]* disabled/);
    editor._baselineSection.handleField({ kind: 'entity-baseline-inherit', index: 0, value: true });
    expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row', future_row: true });
    expect(editor._draftConfig.baseline).toEqual({ enabled: true, at: 25, above: { color: 'red' } });
    expect(editor._baselineSection.render(row)).toContain('<label for="entity-0-baseline-show">Enable Baseline</label>');

    setDestinationEnabled(editor._createSectionContext(), row, BASELINE_PAINTS[0], false);
    expect(editor._draftConfig.entities[0].baseline.above).toEqual({ paint: null });
    expect(editor._baselineSection.render(row)).not.toContain('id="entity-0-baseline-above-paint-enabled" type="checkbox" data-kind="entity-baseline-above-paint-enabled" data-index="0" checked');
    editor._baselineSection.handleField({ kind: 'entity-baseline-inherit', index: 0, value: true });
    expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row', future_row: true });
    expect(editor._baselineSection.render(row)).toContain('placeholder="red"');
  });

  it('reads legacy scalar Baseline as direct Value without materializing edits on open', async () => {
    const editor = await createEditor({ source });
    const config = { baseline: 12, entities: [{ entity: 'sensor.row', future_row: true }] };
    editor.setConfig(config);
    expect(editor._baselineSection.render(root)).toContain('value="12"');
    expect(editor._draftConfig).toEqual(config);
  });

  it('edits legacy scalar Baseline forms through direct Value without losing siblings', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ baseline: 0, future_baseline: true,
      entities: [{ entity: 'sensor.row', baseline: 12, future_row: true }] });
    expect(editor._baselineSection.render(root)).toContain('value="0"');
    expect(editor._baselineSection.render(row)).toContain('value="12"');
    editor._baselineSection.handleField({ field: 'baseline-value', value: '25%' });
    expect(editor._draftConfig.baseline).toEqual({ at: { percent: 25 } });
    expect(editor._draftConfig.future_baseline).toBe(true);
    editor._baselineSection.handleField({ kind: 'entity-baseline-value', index: 0, value: '35%' });
    expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row', future_row: true,
      baseline: { at: { percent: 35 } } });
  });
});

import { describe, it, expect } from 'vitest';
import { createEditor, loadCardClass } from '../support/load-card-class.cjs';
import { canonicalizeHistoricalWindow, parseHistoricalWindow } from '../../src/history/time-window.js';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { renderWindowOptions } from '../../src/editor/shared/editor-controls.js';
const root = { type: 'card' }, row = { type: 'entity', index: 0 };
const configOf = (editor, scope, key) => key === 'peak' ? editor._extremaSection._getEffectiveScopedPeakConfig(scope) : editor._extremaSection._getEffectiveScopedFloorConfig(scope);
const setEnabled = (editor, scope, key, value) => key === 'peak' ? editor._extremaSection._setScopedPeakEnabled(scope, value) : editor._extremaSection._setScopedExtremumEnabled(scope, key, value);

describe('historical window selector presets', () => {
  it('shows the curated presets while preserving year aliases and non-preset values', () => {
    const html = renderWindowOptions('today');
    const options = [...html.matchAll(/<option value="([^"]+)"(?: selected)?>([^<]+)<\/option>/g)]
      .map(([, value, label]) => [value, label]);
    expect(options).toEqual([
      ['quarterly', 'This quarter-hour'], ['hourly', 'This hour'], ['today', 'Today'], ['yesterday', 'Yesterday'],
      ['this_week', 'This week'], ['previous_week', 'Previous week'], ['this_month', 'This month'], ['previous_month', 'Previous month'],
      ['this_year', 'This year'], ['previous_year', 'Previous year'],
      ['5m', 'Last 5 minutes'], ['10m', 'Last 10 minutes'], ['15m', 'Last 15 minutes'], ['30m', 'Last 30 minutes'],
      ['1h', 'Last 1 hour'], ['2h', 'Last 2 hours'], ['3h', 'Last 3 hours'], ['6h', 'Last 6 hours'],
      ['12h', 'Last 12 hours'], ['24h', 'Last 24 hours'], ['48h', 'Last 48 hours'],
      ['7d', 'Last 7 days'], ['14d', 'Last 14 days'], ['30d', 'Last 30 days'],
    ]);
    expect(parseHistoricalWindow('yearly')).toEqual(parseHistoricalWindow('this_year'));
    expect(options.some(([, label]) => label === 'Current year')).toBe(false);
    expect(renderWindowOptions('last_week')).toContain('<option value="previous_week" selected>Previous week</option>');
    expect(renderWindowOptions('yearly')).toContain('<option value="this_year" selected>This year</option>');
    expect(renderWindowOptions('yearly')).not.toContain('<option value="yearly"');

    for (const value of ['1500m']) {
      expect(renderWindowOptions(value)).toContain(`<option value="${value}" selected>`);
    }
  });
});

for (const source of ['src', 'dist']) describe(`standalone extrema characterization (${source})`, () => {
  for (const key of ['peak', 'floor']) {
    it(`${key}: defaults, enable/disable, inheritance and summaries`, async () => {
      const editor = await createEditor({ source }); editor.setConfig({ entities: ['sensor.a'] });
      expect(configOf(editor, root, key)).toMatchObject({ mode: 'disabled', color: '' });
      expect(editor._getEffectiveMarkerExtras(root, key)).toMatchObject({ window: 'today', labelShow: false, labelShowValue: true, labelShowUnit: true });
      expect(editor._getMarkerResetSummary(key)).toBe('Disabled · today');
      setEnabled(editor, root, key, true); expect(configOf(editor, row, key).mode).toBe('enabled');
      setEnabled(editor, row, key, false); expect(configOf(editor, row, key).mode).toBe('disabled');
      expect(configOf(editor, root, key).mode).toBe('enabled');
      setEnabled(editor, root, key, false); expect(editor._draftConfig[key]).toEqual({ enabled: false });
    });
    it(`${key}: inherited visibility is editable and clearing it restores card visibility`, async () => {
      const editor = await createEditor({ source });
      editor.setConfig({ [key]: { enabled: true, window: 'today' }, entities: [{ entity: 'sensor.row', future_row: true }] });
      const inherited = editor._extremaSection.render(row, key);
      expect(inherited).toContain(`id="entity-0-${key}-inherit"`);
      expect(inherited).toContain(`id="entity-0-${key}-enabled" type="checkbox" data-kind="entity-${key}-enabled" data-index="0" checked`);
      expect(inherited).not.toMatch(new RegExp(`id="entity-0-${key}-enabled"[^>]* disabled`));
      editor._extremaSection.handleField({ kind: `entity-${key}-enabled`, index: 0, value: false });
      expect(editor._draftConfig.entities[0][key]).toEqual({ enabled: false });
      expect(editor._extremaSection.render(row, key)).not.toMatch(new RegExp(`id="entity-0-${key}-enabled"[^>]* disabled`));
      editor._extremaSection.handleField({ kind: `entity-${key}-inherit`, index: 0, value: true });
      expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row', future_row: true });
      expect(editor._draftConfig[key]).toEqual({ enabled: true, window: 'today' });
      expect(editor._extremaSection.render(row, key)).toContain(`id="entity-0-${key}-enabled" type="checkbox" data-kind="entity-${key}-enabled" data-index="0" checked`);
    });
    it(`${key}: explicit inherited label visibility remains an entity override`, async () => {
      const editor = await createEditor({ source });
      editor.setConfig({ [key]: { enabled: true, label: { show: true } }, entities: [{ entity: 'sensor.row' }] });
      editor._extremaSection.handleField({ kind: `entity-${key}-label-show`, index: 0, value: true });
      expect(editor._draftConfig.entities[0][key].label.show).toBe(true);
      expect(editor._extremaSection.render(row, key)).not.toContain(`id="entity-0-${key}-inherit" type="checkbox" data-kind="entity-${key}-inherit" data-index="0" checked`);
    });
    it(`${key}: accepts supported windows and rejects invalid values`, async () => {
      const editor = await createEditor({ source }); editor.setConfig({ [key]: { enabled: true }, entities: ['sensor.a'] });
      for (const window of ['1m', '59m', '1h', '1440m', '24h', '1500m', '48h', '7d', 'today', 'yesterday',
        'quarterly', 'hourly', 'previous_week', 'previous_month', 'previous_year', 'last_week', 'last_month', 'last_year', 'yearly']) {
        editor._extremaSection._setScopedExtremumWindow(root, key, window);
        const canonical = canonicalizeHistoricalWindow(window);
        expect(editor._draftConfig[key].window).toBe(canonical); expect(parseHistoricalWindow(window)).not.toBeNull();
        expect(editor._getMarkerResetSummary(key)).toBe(`Enabled · ${canonical}`);
      }
      const before = editor._draftConfig[key].window;
      for (const window of ['never', '0m', '1s', '1441m', 'invalid']) {
        editor._extremaSection._setScopedExtremumWindow(root, key, window); expect(editor._draftConfig[key].window).toBe(before);
      }
    });
    it(`${key}: direction, color and inherited label fields retain current canonicalization`, async () => {
      const editor = await createEditor({ source }); editor.setConfig({ [key]: { enabled: true, color: '#123456', direction: 'outward', label: { show: true, text: 'Root', decimal: 2 } }, entities: ['sensor.a'] });
      expect(editor._getEffectiveMarkerDirection(row, key)).toBe('outward');
      expect(editor._extremaSection._getBuiltinMarkerLabelOptions(row, key)).toMatchObject({ show: true, text: '', textHint: 'Root', precision: '', precisionHint: '2' });
      editor._setMarkerDirection(root, key, 'inward'); expect(editor._draftConfig[key].direction).toBeUndefined();
      editor._setBuiltinMarkerLabelField(root, key, 'text', '  Peak   energy ');
      editor._setBuiltinMarkerLabelField(root, key, 'precision', '0');
      editor._setBuiltinMarkerLabelField(root, key, 'showValue', false); editor._setBuiltinMarkerLabelField(root, key, 'showUnit', false);
      expect(editor._draftConfig[key].label).toEqual({ show: true, text: 'Peak energy', precision: 0, show_value: false, show_unit: false });
      editor.setConfig(editor._draftConfig); expect(editor._extremaSection._getBuiltinMarkerLabelOptions(root, key).precision).toBe(0);
      expect(editor._setBuiltinMarkerLabelField(root, key, 'precision', '-1')).toBe(false);
    });
    it(`${key}: preserves an existing unsupported duration through unrelated edits`, async () => {
      const editor = await createEditor({ source });
      editor.setConfig({ [key]: { enabled: true, window: '1441m' }, entities: [{ entity: 'sensor.a', [key]: { window: '1441m' } }] });
      editor._setMarkerDirection(root, key, 'outward');
      expect(editor._draftConfig[key].window).toBe('1441m');
      expect(editor._draftConfig.entities[0][key].window).toBe('1441m');
      expect(renderWindowOptions('1441m')).toContain('Invalid window: 1441m');
    });
    it(`${key}: clears only its override and preserves unknown marker siblings`, async () => {
      const editor = await createEditor({ source }); editor.setConfig({ [key]: { enabled: true, window: 'daily' }, entities: [{ entity: 'sensor.a', [key]: { enabled: false, color: 'red', direction: 'outward', window: 'today', reset: 'weekly', label: { show: true }, future: true }, [key === 'peak' ? 'floor' : 'peak']: { enabled: true } }] });
      if (key === 'peak') editor._extremaSection._clearPeakOverride(row); else editor._extremaSection._clearFloorOverride(row);
      expect(editor._draftConfig.entities[0][key]).toEqual({ future: true });
      expect(editor._draftConfig.entities[0][key === 'peak' ? 'floor' : 'peak']).toEqual({ enabled: true });
      expect(editor._draftConfig[key]).toEqual({ enabled: true, window: 'daily' });
    });
    it(`${key}: edits or removes only the addressed Entity window and restores live inheritance`, async () => {
      const editor = await createEditor({ source }), events = [];
      const config = { [key]: { enabled: true, reset: 'weekly' }, entities: [
        { entity: 'sensor.a', [key]: { reset: '23h', future: 1 } },
        { entity: 'sensor.b', [key]: { reset: 'never' } },
      ] };
      editor.dispatchEvent = event => { events.push(event.detail.config); editor.setConfig(event.detail.config); return true; };
      editor.setConfig(config);
      await editor.updateComplete;
      const section = editor._extremaSection;
      expect(section._getEffectiveMarkerExtras(row, key).window).toBe('23h');
      expect(section.render(row, key)).not.toMatch(new RegExp(`id="entity-0-${key}-inherit"[^>]* checked`));
      const change = value => section.handleField({ kind: `entity-${key}-window`, index: 0, value });
      change('inherit');
      const inherited = { ...config, entities: [{ entity: 'sensor.a', [key]: { future: 1 } }, config.entities[1]] };
      expect(events).toEqual([inherited]);
      expect(section.render(row, key)).toContain('value="inherit" selected>Inherit (this_week)');
      expect(normalizeCardConfig(events[0]).entities[0][key + '_marker'].window).toBe('this_week');
      change('weekly');
      const explicit = { ...config, entities: [{ entity: 'sensor.a', [key]: { future: 1, window: 'this_week' } }, config.entities[1]] };
      section.handleField({ field: key + '-window', value: 'yesterday' });
      const parent = { ...explicit, [key]: { enabled: true, window: 'yesterday' } };
      expect(section._getEffectiveMarkerExtras(row, key).window).toBe('this_week');
      change('inherit');
      expect(events).toEqual([inherited, explicit, parent, { ...parent, entities: inherited.entities }]);
      expect(section._getEffectiveMarkerExtras(row, key).window).toBe('yesterday');
    });
    it(`${key}: preserves raw unsupported reset objects on load, with no reset draft state`, async () => {
      const editor = await createEditor({ source }), reset = { mode: 'duration', duration: '15m', future: true };
      editor.setConfig({ [key]: { reset } }); expect(editor._draftConfig[key]).toEqual({ reset });
      expect(editor._getEffectiveMarkerExtras(root, key).window).toBe('[object object]');
      expect(editor.shadowRoot.innerHTML).not.toContain(`${key}-window-duration`);
    });
  }
  it('uses canonical Peak enabled before legacy show_peak and retains legacy color fallback', async () => {
    const editor = await createEditor({ source }); editor.setConfig({ peak: { enabled: true, color: 'red' }, peak_marker: { show: true, color: 'blue', future: true }, show_peak: false, peak_color: 'green' });
    expect(editor._extremaSection._getScopedPeakConfig(root)).toEqual({ mode: 'enabled', color: 'red' });
    editor._extremaSection._setScopedPeakEnabled(root, true);
    expect(editor._draftConfig.peak).toEqual({ enabled: true, color: 'red' });
    expect(editor._draftConfig.peak_marker).toEqual({ show: true, color: 'blue', future: true });
    expect(editor._draftConfig.show_peak).toBeUndefined(); expect(editor._draftConfig.peak_color).toBeUndefined();
  });
});

for (const source of ['src', 'dist']) describe(`extremum override summaries (${source})`, () => {
  const row = { type: 'entity', index: 0 };

  for (const key of ['peak', 'floor']) {
    it(`${key} shows the effective local status for helper and static-window overrides, then restores Inherited when cleared`, async () => {
      const editor = await createEditor({ source });
      const summary = () => key === 'peak' ? editor._getPeakSummary(row) : editor._getFloorSummary(row);
      const clear = () => key === 'peak' ? editor._extremaSection._clearPeakOverride(row) : editor._extremaSection._clearFloorOverride(row);
      const cardMarker = { enabled: true, window: 'today', window_entity: 'input_select.card_window' };

      editor.setConfig({ [key]: cardMarker, entities: [{ entity: 'sensor.row' }] });
      expect(summary()).toBe('Inherited');

      editor.setConfig({ [key]: cardMarker, entities: [{ entity: 'sensor.row', [key]: {
        window_entity: 'input_select.row_window',
      } }] });
      expect(summary()).toBe('Enabled');
      expect(editor._draftConfig.entities[0][key]).toEqual({ window_entity: 'input_select.row_window' });

      editor.setConfig({ [key]: cardMarker, entities: [{ entity: 'sensor.row', [key]: { window: 'yesterday' } }] });
      expect(summary()).toBe('Enabled');
      expect(editor._draftConfig.entities[0][key]).toEqual({ window: 'yesterday' });

      editor.setConfig({ [key]: cardMarker, entities: [{ entity: 'sensor.row', [key]: {
        window_entity: 'input_select.row_window',
      } }] });
      const persistedBeforeSummaryAndClear = structuredClone(editor._draftConfig);
      expect(summary()).toBe('Enabled');
      expect(editor._draftConfig).toEqual(persistedBeforeSummaryAndClear);

      clear();
      expect(summary()).toBe('Inherited');
      expect(editor._draftConfig.entities[0]).toEqual({ entity: 'sensor.row' });
      expect(editor._draftConfig[key]).toEqual(cardMarker);
    });
  }

  it('keeps Feature root summaries and helper configuration unchanged', async () => {
    const classes = loadCardClass({ source });
    await classes.editorReady;
    const FeatureEditor = classes.featureEditor;
    const editor = new FeatureEditor();
    const config = {
      type: 'custom:sensor-bar-card-plus-feature',
      peak: { enabled: true, window: 'today', window_entity: 'input_select.peak_window' },
      floor: { enabled: false, window: 'yesterday', window_entity: 'input_select.floor_window' },
    };

    editor.setConfig(config);
    expect(editor._extremaSection._getMarkerResetSummary('peak')).toBe('Enabled · today');
    expect(editor._extremaSection._getMarkerResetSummary('floor')).toBe('Disabled · yesterday');
    expect(editor._config).toEqual(config);
  });
});

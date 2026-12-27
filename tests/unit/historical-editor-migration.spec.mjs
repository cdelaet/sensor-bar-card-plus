import { describe, expect, it } from 'vitest';
import { loadCardClass } from '../support/load-card-class.cjs';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { resolveHistoricalMarkerWindow } from '../../src/history/marker-consumers.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';

for (const source of ['src', 'dist']) {
  for (const editorType of ['editor', 'featureEditor']) {
    describe(`authored historical windows (${source}, ${editorType})`, () => {
      const root = { type: 'card' };
      const feature = editorType === 'featureEditor';
      async function open(config) {
        const classes = loadCardClass({ source }); await classes.editorReady;
        const editor = new classes[editorType](), events = [];
        editor.dispatchEvent = event => {
          events.push(structuredClone(event.detail.config));
          editor.setConfig(event.detail.config);
          return true;
        };
        editor.setConfig(config);
        await editor.updateComplete;
        return { editor, events, section: editor._extremaSection,
          draft: () => feature ? editor._config : editor._draftConfig };
      }

      it('opens, inspects and replaces raw windows silently with effective runtime captions', async () => {
        const config = { entity: 'sensor.a', peak: { enabled: true, reset: 'never', color: 'red' },
          floor: { reset: 'weekly', window: 'last_week', label: { text: 'Keep' } }, other: { reset: 'never' } };
        const before = structuredClone(config);
        const { editor, events, section, draft } = await open(config);
        expect(section._getMarkerResetSummary('peak')).toBe('Enabled · today');
        expect(section._getMarkerResetSummary('floor')).toBe('Disabled · previous_week');
        expect(section.render(root, 'floor')).toContain('value="previous_week" selected');
        expect(normalizeCardConfig(draft()).floor_marker.window).toBe('previous_week');
        editor.setConfig(config);
        editor.setConfig({ entity: 'sensor.other' });
        editor.setConfig(config);
        await editor.updateComplete;
        expect(events).toEqual([]);
        expect(draft()).toEqual(before);
        expect(config).toEqual(before);
      });

      it('preserves invalid reset, including null and unsupported durations, and invalid window precedence', async () => {
        const config = { entity: 'sensor.a', peak: { reset: 'bad' }, floor: { reset: '1441m' } };
        const { editor, events, section, draft } = await open(config);
        const normalized = normalizeCardConfig(draft());
        expect(normalized.peak_marker.window_invalid).toBe(true);
        expect(normalized.floor_marker.window_invalid).toBe(true);
        expect(validateNormalizedConfig(normalized).errors.map(item => item.code)).toEqual(expect.arrayContaining([
          'peak_marker.invalid_window', 'floor_marker.invalid_window',
        ]));
        expect(section.render(root, 'floor')).toContain('Invalid window: 1441m');
        section.handleField({ field: 'peak-window', value: '0m' });
        section.handleField({ field: 'floor-show', value: true });
        expect(events).toEqual([{ ...config, floor: { reset: '1441m', enabled: true } }]);
        const replacement = { entity: 'sensor.a', peak: { reset: null }, floor: { reset: 'weekly', window: 'never' } };
        editor.setConfig(replacement);
        await editor.updateComplete;
        expect(draft()).toEqual(replacement);
        expect(section.render(root, 'peak')).toContain('value="null" selected disabled');
        expect(section.render(root, 'floor')).toContain('Invalid window: never');
        expect(normalizeCardConfig(draft()).floor_marker.window_invalid).toBe(true);
        const malformed = { entity: 'sensor.a', peak: { reset: ['15m'] }, floor: { reset: 'inherit' } };
        editor.setConfig(malformed);
        await editor.updateComplete;
        expect(section.render(root, 'peak')).toContain('Invalid window: (array)');
        expect(section.render(root, 'floor')).toContain('Invalid window: &quot;inherit&quot;');
        expect(draft()).toEqual(malformed);
        expect(events).toHaveLength(1);
      });

      it('edits enablement, appearance and helper without changing either static window', async () => {
        const config = { entity: 'sensor.a', peak: { reset: ' 23H ', future: { keep: true } },
          floor: { reset: 'yearly', extra: 3 } };
        const { section, events, draft } = await open(config);
        expect(section._getEffectiveMarkerExtras(root, 'peak').window).toBe('23h');
        expect(section._getEffectiveMarkerExtras(root, 'floor').window).toBe('this_year');
        const enabled = { ...config, peak: { ...config.peak, enabled: true } };
        const colored = { ...enabled, floor: { ...config.floor, color: '#123456' } };
        const helper = { ...colored, peak: { ...enabled.peak, window_entity: 'input_select.period' } };
        section.handleField({ field: 'peak-show', value: true });
        section.handleField({ field: 'floor-color', value: '#123456' });
        section.handleField({ field: 'peak-window-entity', value: 'input_select.period' });
        const row = normalizeCardConfig(draft()).entities[0];
        expect(resolveHistoricalMarkerWindow(row, 'peak').window).toBe('23h');
        expect(resolveHistoricalMarkerWindow(row, 'peak', { states: { 'input_select.period': { state: '15m' } } }).window).toBe('15m');
        section.handleField({ field: 'peak-window-entity', value: '' });
        expect(events).toEqual([enabled, colored, helper, colored]);
        expect(normalizeCardConfig(draft()).peak_marker.window).toBe('23h');
      });

      it('canonicalizes only the explicitly selected side, even with both keys and unknown siblings', async () => {
        const config = { entity: 'sensor.a', peak: { window: 'last_week', reset: 'yearly', keep: true },
          floor: { reset: '7d', label: { text: 'Low' } }, unrelated: { window: 'last_month' } };
        const { section, events, draft } = await open(config);
        section.handleField({ field: 'floor-window', value: 'last_month' });
        const floorEdit = { ...config, floor: { window: 'previous_month', label: { text: 'Low' } } };
        section.handleField({ field: 'peak-window', value: '24h' });
        expect(events).toEqual([floorEdit, { ...floorEdit, peak: { window: '24h', keep: true } }]);
        const runtime = normalizeCardConfig(draft());
        expect(runtime.peak_marker.window_spec.duration).toEqual({ amount: 24, unit: 'hour' });
        expect(runtime.floor_marker.window).toBe('previous_month');
      });

      it('does not migrate or interpret unsupported marker aliases', async () => {
        const classes = loadCardClass({ source }); await classes.editorReady;
        const Editor = classes[editorType]; const editor = new Editor(); const events = [];
        editor.dispatchEvent = event => { events.push(event.detail.config); return true; };
        const config = { entity: 'sensor.a', peak_marker: { enabled: true, show: true, reset: 'daily', color: 'red' },
          floor_marker: { enabled: true, reset: 'hourly' } };
        editor.setConfig(config); await Promise.resolve(); await Promise.resolve();
        expect(events).toHaveLength(0);
        expect(editor._extremaSection._getScopedPeakConfig({ type: 'card' })).toEqual({ mode: 'disabled', color: '' });
        expect(editor._extremaSection._getScopedFloorConfig({ type: 'card' }).mode).toBe('disabled');
        editor._extremaSection.handleField({ field: 'peak-show', value: true });
        expect(events.at(-1).peak).toEqual({ enabled: true });
        expect(events.at(-1).peak_marker).toEqual(config.peak_marker);
        expect(events.at(-1).floor_marker).toEqual(config.floor_marker);
      });

      it('displays implicit defaults and independently edits and re-enables both markers', async () => {
        const classes = loadCardClass({ source }); await classes.editorReady;
        const Editor = classes[editorType]; const editor = new Editor(); const events = [];
        editor.dispatchEvent = event => { events.push(event.detail.config); return true; };
        editor.setConfig({ entity: 'sensor.a', custom: 'keep' });
        const change = (field, value) => editor._extremaSection.handleField({ field, value });
        change('peak-show', true); change('floor-show', true);
        expect(events.at(-1)).toEqual({ entity: 'sensor.a', custom: 'keep', peak: { enabled: true }, floor: { enabled: true } });
        change('peak-window', '24h'); change('floor-window', '7d');
        change('peak-show', false); change('peak-show', true);
        const config = events.at(-1);
        expect(config.peak).toMatchObject({ enabled: true, window: '24h' });
        expect(config.floor).toMatchObject({ enabled: true, window: '7d' });
        expect(config.custom).toBe('keep');
        expect(config.peak).not.toHaveProperty('reset'); expect(config.floor).not.toHaveProperty('reset');
        expect(config).not.toHaveProperty('peak_marker'); expect(config).not.toHaveProperty('floor_marker');
        expect(editor._extremaSection.render({ type: 'card' }, 'peak')).toContain('Time window'.toLowerCase());
      });
    });
  }
}

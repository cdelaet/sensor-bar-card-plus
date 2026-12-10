import { describe, expect, it } from 'vitest';
import { createDomEditorFixture, dispatchDomEvent } from '../support/dom-editor-fixture.mjs';
import {
  formatSeasonalEndDate,
  getDecorativeEffectsContext,
  getDecorativeEffectsState,
} from '../../src/editor/sections/decorative-effects.js';

function contextFor({
  config = {},
  dashboardSettings = {},
  conflicts = {},
  status = 'ready',
  diagnostic = null,
} = {}) {
  return {
    read: (_scope, path) => path.reduce((value, key) => (
      value && Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined
    ), config),
    paintPresetRegistry: {
      status,
      dashboardSettings,
      dashboardSettingConflicts: conflicts,
      ...(diagnostic ? { diagnostic } : {}),
    },
  };
}

function change(editor, element, value) {
  if (element.type === 'checkbox') element.checked = value;
  else element.value = value;
  dispatchDomEvent(element, 'change');
}

async function flush() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

async function createEditor(config, dashboardConfig = { views: [{ cards: [] }] }) {
  const fixture = await createDomEditorFixture();
  fixture.window.history.replaceState({}, '', '/test-dashboard');
  const realmDashboardConfig = fixture.window.eval(`(${JSON.stringify(dashboardConfig)})`);
  const events = [];
  fixture.editor.addEventListener('config-changed', event => events.push(event.detail.config));
  fixture.editor.setConfig(config);
  fixture.editor.hass = {
    states: {},
    config: { time_zone: 'UTC' },
    locale: { language: 'nl-BE', date_format: 'DMY' },
    connection: {
      connected: true,
      sendMessagePromise: async () => realmDashboardConfig,
      subscribeEvents: async () => () => {},
      addEventListener() {},
      removeEventListener() {},
    },
  };
  await flush();
  return { ...fixture, events };
}

describe('decorative effects editor state', () => {
  it('represents the built-in default, card overrides and inherited dashboard settings', () => {
    expect(getDecorativeEffectsState(contextFor()).summary).toBe('On · default');
    expect(getDecorativeEffectsState(contextFor({ config: { easter_eggs: 'never' } })).summary)
      .toBe('Off · card override');
    expect(getDecorativeEffectsState(contextFor({
      dashboardSettings: { easter_eggs: 'never' },
    })).summary).toBe('Off · inherited');
    expect(getDecorativeEffectsState(contextFor({
      config: { easter_eggs: 'random' },
      dashboardSettings: { easter_eggs: 'never' },
    }))).toMatchObject({ effectiveMode: 'random', summary: 'On · card override' });
  });

  it('keeps YAML-only modes visible without making them normal choices', () => {
    for (const mode of ['always', 'forced']) {
      const state = getDecorativeEffectsState(contextFor({ config: { easter_eggs: mode } }));
      expect(state.summary).toBe(`${mode === 'always' ? 'On (always)' : 'Forced'} · card override`);
      expect(state.cardOptions.filter(option => ['always', 'forced'].includes(option.value)))
        .toEqual([expect.objectContaining({ value: mode })]);
    }
    const normal = getDecorativeEffectsState(contextFor());
    expect(normal.cardOptions.map(option => option.value)).toEqual(['inherit', 'random', 'never']);
  });

  it('preserves conflict, invalid and ownership states without inventing a dashboard value', () => {
    expect(getDecorativeEffectsState(contextFor({
      dashboardSettings: {},
      conflicts: { easter_eggs: 2 },
    }))).toMatchObject({
      summary: 'Conflict · built-in fallback',
      dashboardConflict: true,
      dashboardEditable: false,
      dashboardChecked: false,
    });
    expect(getDecorativeEffectsState(contextFor({
      dashboardSettings: { easter_eggs: 'snow' },
    }))).toMatchObject({
      summary: 'Invalid dashboard · built-in fallback',
      dashboardInvalid: true,
    });
    expect(getDecorativeEffectsState(contextFor({
      dashboardSettings: { easter_eggs: 'never' },
      status: 'ready',
    }))).toMatchObject({
      dashboardEditable: false,
      dashboardChecked: true,
      showRemove: false,
    });
    expect(getDecorativeEffectsState(contextFor({
      config: { dashboard_settings: { easter_eggs: 'never' } },
      dashboardSettings: { easter_eggs: 'never' },
    }))).toMatchObject({
      dashboardEditable: true,
      dashboardChecked: true,
      pendingSave: false,
    });
    expect(getDecorativeEffectsState(contextFor({
      config: { dashboard_settings: { easter_eggs: 'never' } },
      dashboardSettings: {},
    }))).toMatchObject({
      dashboardEditable: true,
      dashboardChecked: true,
      pendingSave: true,
    });
  });

  it('does not treat registry loading as an editable or resolved dashboard setting', () => {
    const state = getDecorativeEffectsState(contextFor({ status: 'loading' }));
    expect(state).toMatchObject({
      summary: 'Checking dashboard…',
      dashboardEditable: false,
      effectiveMode: null,
    });
  });
});

describe('decorative effects calendar context', () => {
  const localDate = (year, month, day) => new Date(year, month, day, 12, 0, 0);

  it('stays hidden on December 23 and 27 and is visible on 24 and 26', () => {
    expect(getDecorativeEffectsContext(localDate(2026, 11, 23), { language: 'nl-BE' }).message).toBe('');
    expect(getDecorativeEffectsContext(localDate(2026, 11, 27), { language: 'nl-BE' }).message).toBe('');
    expect(getDecorativeEffectsContext(localDate(2026, 11, 24), { language: 'nl-BE' }).message)
      .toContain('Christmas decorations automatically end after');
    expect(getDecorativeEffectsContext(localDate(2026, 11, 26), { language: 'nl-BE' }).message)
      .toContain('Christmas decorations automatically end after');
  });

  it('recurs annually and derives the end date from the shared calendar', () => {
    for (const year of [2027, 2028, 2031, 2042]) {
      const context = getDecorativeEffectsContext(localDate(year, 11, 24), {
        language: 'en-GB', date_format: 'language',
      });
      expect(context.message).toContain('26 December');
    }
  });

  it('formats the derived end date using locale and date-format preferences', () => {
    const end = localDate(2026, 11, 26);
    expect(formatSeasonalEndDate(end, { language: 'nl-BE', date_format: 'DMY' })).toBe('26 december');
    expect(formatSeasonalEndDate(end, { language: 'en-US', date_format: 'MDY' })).toBe('December 26');
    expect(formatSeasonalEndDate(end, { language: 'en-GB', date_format: 'language' })).toBe('26 December');
    expect(formatSeasonalEndDate(end, { language: 'en-US', date_format: 'YMD' })).toBe('December 26');
    expect(formatSeasonalEndDate(end, { date_format: 'system' }))
      .toBe(new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' }).format(end));
  });
});

describe('decorative effects editor controls', () => {
  it('renders below Share Paint Presets, collapsed, with the effective setting in the summary', async () => {
    const { editor } = await await createEditor({ entity: 'sensor.power' });
    const html = editor.shadowRoot.innerHTML;
    expect(html.indexOf('id="preset-master"')).toBeLessThan(html.indexOf('id="card-group-decorative-effects"'));
    expect(html.indexOf('id="card-group-decorative-effects"')).toBeLessThan(html.indexOf('<h3>Basics</h3>'));
    expect(editor.shadowRoot.querySelector('#card-group-decorative-effects').getAttribute('aria-expanded')).toBe('false');
    expect(editor.shadowRoot.querySelector('#card-group-decorative-effects-summary').textContent).toBe('On · default');
  });

  it('writes card overrides and preserves unrelated configuration', async () => {
    const config = { entity: 'sensor.power', extra: { keep: true }, dashboard_settings: { future: { keep: true } } };
    const { editor, events } = await await createEditor(config);
    const select = editor.shadowRoot.querySelector('#decorative-effects-card-mode');

    change(editor, select, 'never');
    expect(events.at(-1)).toEqual({
      entity: 'sensor.power', extra: { keep: true }, dashboard_settings: { future: { keep: true } }, easter_eggs: 'never',
    });
    change(editor, select, 'inherit');
    expect(events.at(-1)).toEqual({ entity: 'sensor.power', extra: { keep: true }, dashboard_settings: { future: { keep: true } } });
    change(editor, select, 'random');
    expect(events.at(-1).easter_eggs).toBe('random');
    expect(events.at(-1).extra).toEqual({ keep: true });
  });

  it('writes and removes the dashboard opt-out without touching other dashboard settings', async () => {
    const config = { entity: 'sensor.power', dashboard_settings: { future: { keep: true } } };
    const { editor, events } = await await createEditor(config);
    const checkbox = editor.shadowRoot.querySelector('#decorative-effects-dashboard-off');
    expect(checkbox.disabled).toBe(false);

    change(editor, checkbox, true);
    expect(events.at(-1).dashboard_settings).toEqual({ future: { keep: true }, easter_eggs: 'never' });
    expect(editor.shadowRoot.querySelector('#card-group-decorative-effects-summary').textContent).toBe('Off · pending dashboard save');

    change(editor, checkbox, false);
    expect(events.at(-1).dashboard_settings).toEqual({ future: { keep: true } });
  });

  it('prevents claiming a dashboard setting owned by another card and allows a local override', async () => {
    const dashboardConfig = { views: [{ cards: [
      { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'never' } },
    ] }] };
    const { editor, events } = await await createEditor({ entity: 'sensor.power' }, dashboardConfig);
    const checkbox = editor.shadowRoot.querySelector('#decorative-effects-dashboard-off');
    expect(checkbox.disabled).toBe(true);
    expect(checkbox.checked).toBe(true);
    expect(editor.shadowRoot.querySelector('#card-group-decorative-effects-summary').textContent).toBe('Off · inherited');
    expect(editor.shadowRoot.querySelector('#decorative-effects-dashboard-status').textContent)
      .toContain('Another card stores the setting');

    change(editor, editor.shadowRoot.querySelector('#decorative-effects-card-mode'), 'random');
    expect(events.at(-1)).toEqual({ entity: 'sensor.power', easter_eggs: 'random' });
    expect(editor.shadowRoot.querySelector('#card-group-decorative-effects-summary').textContent).toBe('On · card override');
  });

  it('removes an owned non-off dashboard setting without exposing it as an option', async () => {
    const dashboardConfig = { views: [{ cards: [
      { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'always' } },
    ] }] };
    const { editor, events } = await await createEditor({
      entity: 'sensor.power', dashboard_settings: { easter_eggs: 'always', future: { keep: true } },
    }, dashboardConfig);
    const remove = editor.shadowRoot.querySelector('[data-action="remove-dashboard-decorative-effects"]');
    expect(remove.hidden).toBe(false);
    dispatchDomEvent(remove, 'click');
    expect(events.at(-1)).toEqual({ entity: 'sensor.power', dashboard_settings: { future: { keep: true } } });
  });
});

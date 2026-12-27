import { JSDOM } from 'jsdom';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { createPaintInventory, preparePaintState } from '../../src/view-model/paint-destinations.js';
import { buildStackRenderModel } from '../../src/view-model/stack-render-model.js';
import { describe, expect, it } from 'vitest';
import {
  initializeDisclosure, initializeUniversalMessageArea, renderDisclosure, renderUniversalMessageArea,
  syncUniversalMessageArea,
} from '../../src/render/universal-messages.js';

function makeArea() {
  const document = new JSDOM(`<body>${renderUniversalMessageArea()}</body>`).window.document;
  const area = document.querySelector('.sbcp-messages');
  initializeUniversalMessageArea(area);
  return { area, document };
}

describe('universal message presentation', () => {
  it('stays hidden when empty and shows all severity counts with the diagnostic cause and fallback', () => {
    const { area } = makeArea();
    syncUniversalMessageArea(area, { warnings: [], errors: [] });
    expect(area.hidden).toBe(true);

    const diagnostic = { code: 'paint_preset_missing', severity: 'warning', path: 'entities[0].target.when_above.paint.preset',
      entity: 'sensor.power', reference: 'Alert', fallback: 'inherited' };
    syncUniversalMessageArea(area, {
      warnings: [diagnostic, diagnostic],
      errors: [{ code: 'runtime.failure', path: 'bar.paint', message: 'Rendering failed.' }],
    });

    expect(area.hidden).toBe(false);
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(2);
    expect(area.querySelector('.sbcp-message-count[data-severity="info"]')).toBeNull();
    expect(area.querySelector('.sbcp-message-count[data-severity="warning"] span:last-child').textContent).toBe('1');
    expect(area.querySelector('.sbcp-message-count[data-severity="error"] span:last-child').textContent).toBe('1');
    expect(area.textContent).toContain('sensor.power · Target above Paint · preset');
    expect(area.textContent).toContain('Paint preset “Alert” was not found. Check its name and dashboard library. Using inherited Paint settings.');
  });

  it('keeps the native disclosure state through updates and automatically removes recovered messages', () => {
    const { area } = makeArea();
    const warning = { code: 'target.invalid_ordering', path: 'target',
      message: 'Lower Target exceeds upper Target. Check both thresholds.' };
    syncUniversalMessageArea(area, { warnings: [warning], errors: [] });
    const button = area.querySelector('button');
    button.click();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(area.querySelector('.sbcp-disclosure-panel').hidden).toBe(false);

    syncUniversalMessageArea(area, { warnings: [{ ...warning, below: 25 }], errors: [] });
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(area.querySelector('.sbcp-disclosure-panel').hidden).toBe(false);

    syncUniversalMessageArea(area, { warnings: [{ severity: 'info', code: 'info', message: 'Info' }], errors: [] });
    expect(area.querySelectorAll('.sbcp-message-count')).toHaveLength(1);
    expect(area.querySelector('.sbcp-message-count[data-severity="info"] span:last-child').textContent).toBe('1');
    expect(button.getAttribute('aria-label')).toBe('1 information Hide messages');
    syncUniversalMessageArea(area, { warnings: [], errors: [] });
    expect(area.hidden).toBe(true);
    expect(area.querySelector('.sbcp-message-list').childNodes).toHaveLength(0);
    expect(area.querySelector('.sbcp-message-counts').childNodes).toHaveLength(0);

    syncUniversalMessageArea(area, { warnings: [warning], errors: [] });
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(area.hidden).toBe(false);
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(1);
    expect(area.querySelector('.sbcp-message-count[data-severity="warning"] span:last-child').textContent).toBe('1');
    expect(area.querySelector('.sbcp-message-count[data-severity="error"]')).toBeNull();

    syncUniversalMessageArea(area, { warnings: [warning], errors: [] });
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(1);
    expect(area.querySelector('.sbcp-message-count[data-severity="warning"] span:last-child').textContent).toBe('1');
  });

  it('formats the diagnostic fallback without replacing its underlying reason', () => {
    const { area } = makeArea();
    syncUniversalMessageArea(area, { warnings: [{ code: 'paint.invalid_value', path: 'card.bar.paint.opacity',
      message: 'Invalid opacity. Using 100%. Enter a number from 0 to 100.' }], errors: [] });
    expect(area.textContent).toContain('Invalid opacity. Using 100%. Enter a number from 0 to 100.');
    expect(area.querySelector('.sbcp-message-area').textContent).toBe('Bar Paint · opacity');
  });

  it('reports invalid and missing presets with their real fallback', () => {
    const { area } = makeArea();
    syncUniversalMessageArea(area, { warnings: [
      { code: 'paint_preset_invalid', path: 'target.when_above.paint.preset', reference: 'broken',
        reason: 'invalid_paint_property', fallback: 'inherited' },
      { code: 'paint_preset_missing', path: 'entities.sensor.power.target.when_below.paint.preset',
        entity: 'sensor.power', reference: 'low', fallback: 'inherited' },
    ], errors: [] });
    expect(area.textContent).toContain('Cannot use Paint preset “broken”. Check the preset’s colors, fill style and palette. Using inherited Paint settings.');
    expect(area.textContent).not.toContain('preset resolution is disabled');
    expect(area.textContent).toContain('sensor.power · Target below Paint · preset');
  });

  it('explains a conflicting preset reference and its inherited fallback', () => {
    const { area } = makeArea();
    syncUniversalMessageArea(area, { warnings: [{
      code: 'paint_preset_conflict', path: 'bar.paint.preset', reference: 'Thermal', fallback: 'inherited',
    }], errors: [] });
    expect(area.textContent).toContain('Several Cards define “Thermal”. Keep one definition. Using inherited Paint settings.');
  });

  it('formats each authored duplicate separately from a consumed conflict and keeps the count visible while collapsed', () => {
    const { area } = makeArea();
    syncUniversalMessageArea(area, { warnings: [
      { code: 'paint_preset_duplicate_definition', severity: 'warning', path: 'preset_library.paint.Thermal',
        area: 'Shared Paint Presets', reference: 'Thermal', ownerCount: 3 },
      { code: 'paint_preset_conflict', severity: 'warning', path: 'bar.paint.preset',
        reference: 'Thermal', fallback: 'inherited' },
      { code: 'paint_preset_duplicate_definition', severity: 'warning', path: 'preset_library.paint.Energy',
        area: 'Shared Paint Presets', reference: 'Energy', ownerCount: 2 },
    ], errors: [] });

    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(3);
    expect(area.querySelector('.sbcp-message-count[data-severity="warning"] span:last-child').textContent).toBe('3');
    expect(area.querySelector('button').getAttribute('aria-expanded')).toBe('false');
    expect(area.querySelector('.sbcp-disclosure-panel').hidden).toBe(true);
    expect(area.textContent).toContain('Shared Paint Presets');
    expect(area.textContent).toContain('Paint preset ‘Thermal’ is defined by 3 Cards in this dashboard. Rename or remove this definition so only one Card defines it.');
    expect(area.textContent).toContain('Paint preset ‘Energy’ is defined by 2 Cards in this dashboard. Rename or remove this definition so only one Card defines it.');
    expect(area.textContent).toContain('Several Cards define “Thermal”. Keep one definition. Using inherited Paint settings.');
  });

  it('renders marker history diagnostics by severity and deduplicates repeated conditions', () => {
    const { area } = makeArea();
    const peak = { code: 'history.marker.partial', severity: 'warning', path: 'history.peak', entity: 'sensor.power',
      area: 'Peak marker · Configured window: today', window: 'today', reason: 'History is incomplete',
      message: 'History is incomplete. The displayed Peak may miss the true high.' };
    const floor = { code: 'history.marker.unavailable', severity: 'error', path: 'history.floor', entity: 'sensor.power',
      area: 'Floor marker · Configured window: 24h', window: '24h', reason: 'Statistics and Recorder units are incompatible',
      message: 'Statistics and Recorder units are incompatible. Cannot show Floor. Check the entity and statistics units.' };
    syncUniversalMessageArea(area, { warnings: [peak, peak], errors: [floor] });

    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(2);
    expect(area.textContent).toContain('sensor.power · Peak marker · Configured window: today');
    expect(area.textContent).toContain('sensor.power · Floor marker · Configured window: 24h');
    expect(area.querySelector('.sbcp-message-count[data-severity="warning"] span:last-child').textContent).toBe('1');
    expect(area.querySelector('.sbcp-message-count[data-severity="error"] span:last-child').textContent).toBe('1');
  });

  it('uses the live invalid-window message once while retaining config diagnostics without a row status', () => {
    const { area } = makeArea();
    const configDiagnostic = { code: 'peak_marker.invalid_window', severity: 'error', path: 'entities[0].peak_marker.window',
      entity: 'sensor.power', window: 'bad', area: 'Peak marker · Configured window: bad',
      message: '“bad” is not a supported Peak window. Set a valid static window.' };
    const statusDiagnostic = { code: 'history.marker.invalid', severity: 'error', path: 'history.peak',
      entity: 'sensor.power', window: 'bad', area: 'Peak marker · Configured window: bad',
      message: 'Cannot show Peak. Check the history window “bad”.' };
    syncUniversalMessageArea(area, { warnings: [statusDiagnostic], errors: [configDiagnostic] });
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(1);
    expect(area.querySelector('.sbcp-message-count[data-severity="error"] span:last-child').textContent).toBe('1');

    syncUniversalMessageArea(area, { warnings: [], errors: [configDiagnostic] });
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(1);
    expect(area.textContent).toContain('Peak marker · Configured window: bad');
  });

  it('keeps YAML feedback but only shows unsupported local Stack settings and material errors', () => {
    const { area } = makeArea();
    const settings = { bar: { direction: 'reverse' }, target: { at: 5 }, markers: [{ at: 4 }], ranges: [{ start: 1, end: 2 }] };
    const diagnostics = validateNormalizedConfig(normalizeCardConfig({
      ...settings, easter_eggs: 'bad', dashboard_settings: { easter_eggs: 'bad' },
      entities: [{ entity: 'sensor.a', order: 1 }, { entity: 'sensor.b', order: 1 }],
      stacks: [
        { mode: 'proportional', order: 0, components: [{ value: 5, side: 'negative' }, { available: true, position: 'first' }] },
        { ...settings, mode: 'proportional', peak: { enabled: false }, floor: { enabled: false } },
        { mode: 'actual', components: [false] }, { mode: 'invalid' },
      ],
    }));
    expect(diagnostics.warnings.map(issue => issue.code)).toEqual(expect.arrayContaining([
      'order.duplicate', 'order.invalid', 'stacks.component.side_not_applicable', 'stacks.component.available_position_ignored',
      'easter_eggs.invalid_value', 'dashboard_settings.easter_eggs_invalid_value',
    ]));
    syncUniversalMessageArea(area, diagnostics);
    expect(area.querySelector('button').getAttribute('aria-label')).toBe('4 warnings, 2 errors Show messages');
    expect(diagnostics.errors.map(issue => issue.severity)).toEqual(['error', 'error']);
    expect([...area.querySelectorAll('[role="listitem"][data-severity="warning"] .sbcp-message-area')].map(e => e.textContent))
      .toEqual(['stacks[1] · bar · direction', 'stacks[1] · target', 'stacks[1] · markers', 'stacks[1] · ranges']);

    const overrides = validateNormalizedConfig(normalizeCardConfig({
      target: { at: 5 }, stacks: [
        { mode: 'proportional', target: { when_above: { marker: { enabled: false } } } },
        { mode: 'proportional', target: { when_below: { marker: { color: 'blue' } } } },
        { mode: 'proportional', target: { enabled: true } },
      ],
    }));
    syncUniversalMessageArea(area, overrides);
    expect([...area.querySelectorAll('.sbcp-message-area')].map(e => e.textContent))
      .toEqual(['stacks[1] · target', 'stacks[2] · target']);
  });

  it('identifies the Paint fallback at its source and respects a local opacity override', () => {
    const { area } = makeArea();
    const config = normalizeCardConfig({
      bar: { paint: { preset: 'fade', opacity: 55 } },
      baseline: { at: 10, above: { paint: { preset: 'absent' } } },
      entities: [{ entity: 'sensor.a', baseline: { above: { paint: { opacity: 30 } } } },
        { entity: 'sensor.b', bar: { paint: { preset: 'bad' } } }],
      ranges: [{ start: 1, end: 2, paint: { preset: 'unknown' } }],
    });
    const prepared = preparePaintState(createPaintInventory(config), { status: 'ready', presets: { fade: { opacity: 150 } } });
    expect(prepared.root.records.get('bar').paint.opacity).toBe(55);
    syncUniversalMessageArea(area, { warnings: prepared.diagnostics });
    expect(area.querySelectorAll('.sbcp-message')).toHaveLength(4);
    expect(area.textContent).toContain('Preset “fade” has invalid opacity. It defaults to 100% unless overridden.');
    expect(area.textContent).toContain('“bad” was not found. Check its name and dashboard library. Using inherited Paint settings.');
    for (const name of ['absent', 'unknown']) {
      expect(area.textContent).toContain('“' + name + '” was not found. Check its name and dashboard library. Using the default Paint settings.');
    }
  });

  function proportionalMessages(stacks) {
    const { area } = makeArea();
    const config = normalizeCardConfig({ stacks: stacks.map(stack => ({ ...stack, mode: 'proportional' })) });
    const diagnostics = validateNormalizedConfig(config);
    const paintState = preparePaintState(createPaintInventory(config));
    const show = (states, warnings = diagnostics.warnings) => {
      const live = config.stacks.flatMap(stackConfig => buildStackRenderModel({
        stackConfig, cardConfig: config, hass: { states }, paintState,
      }).diagnostics);
      syncUniversalMessageArea(area, { warnings: [...warnings, ...live] });
      return [...area.querySelectorAll('.sbcp-message-explanation')].map(e => e.textContent);
    };
    return { area, show };
  }

  it('folds no-share consequences into the matching source and keeps independent failures across recovery', () => {
    const { area, show } = proportionalMessages([
      { components: [{}] },
      { capacity: { positive: { entity: 'sensor.limit' }, negative: { entity: 'sensor.other' } },
        components: [{ value: { percent: 40 } }, { available: true }] },
      { components: [{ value: { entity: { id: 'sensor.meter', attribute: 'power' } } }, { available: true }] },
    ]);
    expect(show({ 'sensor.meter': { state: 'on', attributes: {} } })).toEqual([
      expect.stringMatching(/needs one value source.*No shares to display/),
      expect.stringMatching(/positive capacity.*entity not found.*No shares to display/),
      expect.stringMatching(/negative capacity.*entity not found.*No fallback is used\.$/),
      expect.stringMatching(/Component attribute .*not found.*No shares to display/),
    ]);
    show({}, []);
    expect(area.textContent).toContain('No shares to display. Check missing Component values and capacity.');
    expect(show({ 'sensor.limit': { state: '100' }, 'sensor.other': { state: '0' },
      'sensor.meter': { state: 'on', attributes: { power: 20 } } })).toEqual([
      expect.stringMatching(/needs one value source.*No shares to display/),
    ]);
  });

  it('attaches missing shares only to applicable inputs in either order and through independent recovery', () => {
    const grid = { value: 'sensor.grid' };
    const solar = { value: 'sensor.solar' };
    const { area, show } = proportionalMessages([
      { name: 'Power', components: [grid, solar] },
      { name: 'Reversed', components: [solar, grid] },
      { name: 'Share', capacity: { positive: 'sensor.limit', negative: 'sensor.debt' },
        components: [{ value: { percent: -15 } }, { value: { percent: 25 } }] },
      { name: 'Negative only', components: [grid] },
      { name: 'Remaining', components: [grid, { available: true }] },
    ]);
    const update = (reading, limit, debt) => {
      show({ 'sensor.grid': { state: '-12' }, 'sensor.solar': { state: reading },
        'sensor.limit': { state: limit }, 'sensor.debt': { state: debt } });
      return [...area.querySelectorAll('.sbcp-message')].map(row => [
        row.querySelector('.sbcp-message-area').textContent.trim(),
        row.textContent.includes('No shares to display.'),
      ]);
    };
    const gridWarning = ['sensor.grid · Power · components[0] · value', false];
    const reversedWarning = ['sensor.grid · Reversed · components[1] · value', false];
    const controls = [
      ['sensor.grid · Negative only · components[0] · value', false],
      ['sensor.grid · Remaining · components[0] · value', true],
    ];
    const outage = [gridWarning, ['sensor.solar · Power · components[1] · value', true],
      ['sensor.solar · Reversed · components[0] · value', true], reversedWarning,
      ['sensor.limit · Share · capacity · positive', true]];
    const debtWarning = ['sensor.debt · Share · capacity · negative', false];
    const normal = [gridWarning, reversedWarning, ...controls];
    expect(update('45', '80', '0')).toEqual(normal);
    expect(update('unavailable', 'unavailable', 'unavailable')).toEqual([...outage, debtWarning, ...controls]);
    expect(update('unavailable', 'unavailable', '0')).toEqual([...outage, ...controls]);
    expect(update('45', '80', 'unavailable')).toEqual([gridWarning, reversedWarning, debtWarning, ...controls]);
    expect(update('45', '80', '0')).toEqual(normal);
  });

  it('provides reusable disclosure behavior with an expanded initial state', () => {
    const document = new JSDOM(`<body>${renderDisclosure({ id: 'legend', title: 'Legend', panel: '<div>Legend content</div>', expanded: true })}</body>`).window.document;
    const disclosure = document.querySelector('.sbcp-disclosure');
    initializeDisclosure(disclosure);
    const button = disclosure.querySelector('button');
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(disclosure.querySelector('.sbcp-disclosure-panel').hidden).toBe(false);
    button.click();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(disclosure.querySelector('.sbcp-disclosure-panel').hidden).toBe(true);
  });
});

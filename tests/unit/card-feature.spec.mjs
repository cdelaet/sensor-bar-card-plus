import { describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { loadCardClass } from '../support/load-card-class.cjs';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { historicalMarkerId } from '../../src/history/marker-consumers.js';
import { buildBarRenderModel } from '../../src/view-model/bar-render-model.js';
import { buildRowViewModel } from '../../src/view-model/row-view-model.js';

const entity = 'sensor.power';
const sensor = (value, attributes = {}, last_updated) => ({ state: String(value), attributes, last_updated });
const hass = (value, others = {}) => ({ states: { [entity]: sensor(value), ...others } });
function feature(config = { type: 'custom:sensor-bar-card-plus-feature' }) {
  const { feature: Feature } = loadCardClass();
  const element = new Feature();
  // Unit tests exercise reconciliation; the real shadow DOM is covered in Playwright.
  vi.spyOn(element, '_render').mockImplementation(() => {});
  if (config) element.setConfig(config);
  return element;
}
async function update(element, value, others = {}) {
  element.hass = hass(value, others);
  await element.updateComplete;
}

it('rejects prototype-like and malformed Feature entity IDs', () => {
  for (const entityId of ['__proto__', 'constructor', 'not.valid.id']) {
    expect(() => feature({ type: 'custom:sensor-bar-card-plus-feature', entity: entityId }))
      .toThrow(/valid entity id/);
  }
});

it('Feature reconciliation reports a conflicting preset with its normal default fallback and no authoring warning', async () => {
  const element = feature({ type: 'custom:sensor-bar-card-plus-feature', entity,
    bar: { paint: { preset: 'Thermal', opacity: 45 } } });
  element._paintPresetRegistry = {
    status: 'ready', presets: Object.create(null), conflicts: Object.assign(Object.create(null), { Thermal: 2 }),
  };
  element.context = { entity_id: entity };
  element.hass = hass(42);
  await element.updateComplete;

  expect.soft(element._paintPresetDiagnostics).toEqual([expect.objectContaining({
    code: 'paint_preset_conflict', reference: 'Thermal', fallback: 'inherited', path: 'bar.paint.preset', entity,
  })]);
  expect(element._diagnostics.warnings.some(warning => warning.code === 'paint_preset_duplicate_definition')).toBe(false);
  expect(element._resolvedAppearance.bar.paint.opacity).toBe(45);

  element._paintPresetRegistry = { status: 'ready', presets: {} };
  await update(element, 43);
  expect.soft(element._diagnostics.warnings.filter(issue => issue.code === 'paint_preset_missing'))
    .toEqual([expect.objectContaining({ reference: 'Thermal', path: 'bar.paint.preset', entity })]);
});

it.each(['Card', 'Tile Feature'])('%s applies preset opacity once to the base layer and refreshes registry values', async host => {
  const classes = loadCardClass();
  const paintPreset = Object.assign(Object.create(null), {
    fill_style: 'solid', color: 'rgb(18 52 86 / 50%)', opacity: 42,
  });
  const registry = () => ({ status: 'ready', presets: Object.assign(Object.create(null), { translucent: paintPreset }) });
  const raw = {
    baseline: { at: 20, color: '#123456' },
    target: { at: 80, color: '#abcdef' },
    ...(host === 'Card'
      ? { entities: [{ entity, bar: { paint: { preset: 'translucent' } } }] }
      : { type: 'custom:sensor-bar-card-plus-feature', bar: { paint: { preset: 'translucent' } } }),
  };
  const original = structuredClone(raw);
  const render = (appearance, row) => buildBarRenderModel(row, appearance, { height: 30 });
  const expectPresetModel = (appearance, row, opacity) => {
    const layers = render(appearance, row).fill.paintLayers;
    expect(layers[0].paintStyle).toMatch(new RegExp(`opacity:${opacity};$`));
    expect(layers[0].paintStyle.match(/opacity:/g)).toHaveLength(1);
    expect(layers[0].paintStyle).toContain('rgb(18 52 86 / 50%)');
    expect(layers.slice(1).every(layer => !layer.paintStyle.includes('opacity:'))).toBe(true);
  };

  let appearance;
  let row;
  let hostInstance;
  if (host === 'Card') {
    const card = new classes.card();
    card._render = () => {};
    card._logDiagnostics = () => {};
    card.setConfig(raw);
    card.hass = hass(42);
    card._paintPresetRegistry = registry();
    card._refreshPaintPresetResolutions();
    const resolved = card._resolve(card._config.entities[0]);
    appearance = resolved;
    row = buildRowViewModel({ entityConfig: resolved, entityState: sensor(42) });
    hostInstance = card;
  } else {
    const element = new classes.feature();
    element._render = () => {};
    element.setConfig(raw);
    element._paintPresetRegistry = registry();
    element.context = { entity_id: entity };
    element.hass = hass(42);
    await element.updateComplete;
    appearance = element._resolvedAppearance;
    row = element._row;
    hostInstance = element;
  }

  expectPresetModel(appearance, row, '0.42');
  paintPreset.opacity = 25;
  if (host === 'Card') {
    hostInstance._paintPresetRegistry = registry();
    hostInstance._refreshPaintPresetResolutions();
    appearance = hostInstance._resolve(hostInstance._config.entities[0]);
    row = buildRowViewModel({ entityConfig: appearance, entityState: sensor(42) });
  } else {
    hostInstance._paintPresetRegistry = registry();
    hostInstance._requestUpdate();
    await hostInstance.updateComplete;
    appearance = hostInstance._resolvedAppearance;
    row = hostInstance._row;
  }
  expectPresetModel(appearance, row, '0.25');
  expect(raw).toEqual(original);
});

it.each(['Card', 'Tile Feature'])('%s resolves Baseline presets without a Bar preset', async host => {
  const classes = loadCardClass();
  const raw = {
    baseline: { at: 50, above: { paint: { preset: 'warm' } } },
    ...(host === 'Card'
      ? { entities: [{ entity }] }
      : { type: 'custom:sensor-bar-card-plus-feature' }),
  };
  const registry = { status: 'ready', presets: Object.assign(Object.create(null), { warm: Object.assign(Object.create(null), {
    fill_style: 'solid', color: '#ff5500', opacity: 35,
  }) }) };
  let appearance;
  if (host === 'Card') {
    const card = new classes.card();
    card._render = () => {};
    card._logDiagnostics = () => {};
    card.setConfig(raw);
    card.hass = hass(42);
    card._paintPresetRegistry = registry;
    card._refreshPaintPresetResolutions();
    appearance = card._resolve(card._config.entities[0]);
  } else {
    const element = new classes.feature();
    element._render = () => {};
    element.setConfig(raw);
    element._paintPresetRegistry = registry;
    element.context = { entity_id: entity };
    element.hass = hass(42);
    await element.updateComplete;
    appearance = element._resolvedAppearance;
  }
  expect(appearance.baseline.above.paint).toMatchObject({
    fill_style: 'solid', color: '#ff5500', opacity: 35,
  });
});

describe('Card preset authoring diagnostics', () => {
  const createCard = config => {
    const { card: Card } = loadCardClass();
    const element = new Card();
    element._render = () => {};
    element._logDiagnostics = () => {};
    element.setConfig({ entity, ...config });
    return element;
  };

  const refresh = (element, registry) => {
    element._paintPresetRegistry = registry;
    element._refreshPaintPresetResolutions();
    return element._diagnostics.warnings;
  };

  it('warns only cards that define shared names, including owners that do not consume them', () => {
    const registry = {
      status: 'ready',
      presets: Object.assign(Object.create(null), {
        Energy: Object.assign(Object.create(null), { fill_style: 'solid', color: 'green' }),
        Sunset: Object.assign(Object.create(null), { fill_style: 'solid', color: 'orange' }),
      }),
      conflicts: Object.assign(Object.create(null), { Thermal: 3 }),
    };
    const cards = [
      createCard({ preset_library: { paint: { Thermal: {}, Energy: {} } } }),
      createCard({ preset_library: { paint: { Thermal: {}, Sunset: {} } } }),
      createCard({ preset_library: { paint: { Thermal: {} } } }),
      createCard({ bar: { paint: { preset: 'Thermal' } } }),
      createCard({ bar: { paint: { preset: 'Energy' } } }),
    ];
    const warnings = cards.map(card => refresh(card, registry).filter(issue => issue.code === 'paint_preset_duplicate_definition'));

    expect(warnings.slice(0, 3).map(items => items.map(issue => issue.reference))).toEqual([
      ['Thermal'], ['Thermal'], ['Thermal'],
    ]);
    expect(warnings.slice(0, 3).flat().map(issue => issue.ownerCount)).toEqual([3, 3, 3]);
    expect(warnings[0][0].message).toBe('Paint preset "Thermal" is defined by 3 Cards in this dashboard. Rename or remove this definition so only one Card defines it.');
    expect(warnings[3]).toEqual([]);
    expect(warnings[4]).toEqual([]);
    expect(cards[0]._paintPresetDiagnostics.map(issue => issue.code)).toEqual(['paint_preset_duplicate_definition']);
    expect(cards[3]._paintPresetDiagnostics.map(issue => issue.code)).toContain('paint_preset_conflict');
    expect(cards[4]._paintPresetDiagnostics).toEqual([]);
    expect(cards[4]._paintState.scopes.get(cards[4]._config.entities[0]).records.get('bar').paint.color).toBe('green');
  });

  it('reports separate duplicate names and counts even for identical library definitions', () => {
    const library = { paint: { Thermal: { color: 'red' }, Energy: { color: 'green' } } };
    const registry = { status: 'ready', presets: {}, conflicts: { Thermal: 2, Energy: 2 } };
    const first = createCard({ preset_library: structuredClone(library) });
    const second = createCard({ preset_library: structuredClone(library) });

    for (const card of [first, second]) {
      const warnings = refresh(card, registry).filter(issue => issue.code === 'paint_preset_duplicate_definition');
      expect(warnings.map(issue => issue.reference)).toEqual(['Thermal', 'Energy']);
      expect(warnings.map(issue => issue.ownerCount)).toEqual([2, 2]);
      expect(warnings.map(issue => issue.area)).toEqual(['Shared Paint Presets', 'Shared Paint Presets']);
    }
  });

  it('does not warn for empty libraries', () => {
    const card = createCard({ preset_library: {} });
    const warnings = refresh(card, { status: 'ready', presets: {}, conflicts: {} });
    expect(warnings).toEqual([]);
  });

  it('uses own-property lookup for reserved names and tracks saved conflict changes without accumulation', () => {
    const library = JSON.parse('{"paint":{"__proto__":{},"Thermal":{}}}');
    const card = createCard({ preset_library: library });
    const conflicts = JSON.parse('{"__proto__":2,"Thermal":2}');
    const first = refresh(card, { status: 'ready', presets: {}, conflicts });
    expect(first.filter(issue => issue.code === 'paint_preset_duplicate_definition').map(issue => issue.reference))
      .toEqual(['__proto__', 'Thermal']);
    expect(Object.getPrototypeOf(conflicts)).toBe(Object.prototype);

    const changed = JSON.parse('{"__proto__":3,"Thermal":3}');
    const updated = refresh(card, { status: 'ready', presets: {}, conflicts: changed });
    expect(updated.filter(issue => issue.code === 'paint_preset_duplicate_definition').map(issue => issue.ownerCount))
      .toEqual([3, 3]);
    const repeated = refresh(card, { status: 'ready', presets: {}, conflicts: changed });
    expect(repeated.filter(issue => issue.code === 'paint_preset_duplicate_definition')).toHaveLength(2);
    const recovered = refresh(card, { status: 'ready', presets: { __proto__: {}, Thermal: {} }, conflicts: {} });
    expect(recovered.filter(issue => issue.code === 'paint_preset_duplicate_definition')).toEqual([]);
  });
});

describe('native feature registration', () => {
  it('warns and ignores unsupported extrema aliases in both runtime hosts', async () => {
    const { card: Card, feature: Feature } = loadCardClass();
    const config = { entity, peak_marker: { enabled: true, color: 'red', reset: 'daily' },
      floor_marker: { enabled: true, color: 'blue', reset: 'hourly' } };
    const card = new Card(); card._render = () => {}; card._logDiagnostics = () => {}; card.setConfig(config);
    const element = new Feature(); element._render = () => {}; element.setConfig(config);
    element.hass = hass(42); await element.updateComplete;
    for (const host of [card, element]) {
      const normalized = host === card ? host._config : host._normalized;
      expect(normalized.entities[0].peak_marker.show).toBe(false);
      expect(normalized.entities[0].floor_marker.show).toBe(false);
      expect(host._historicalRuntime.entries.size).toBe(0);
      expect(host._diagnostics.warnings.filter(item => item.code === 'markers.unsupported_extremum_alias').map(item => item.path))
        .toEqual(['card.peak_marker', 'card.floor_marker']);
    }
  });
  it('registers runtimes and discovery entries, with an inherited stub and async editor', async () => {
    const classes = loadCardClass();
    expect(classes.card).toBeTypeOf('function');
    expect(classes.editor).toBeTypeOf('function');
    expect(classes.feature).toBeTypeOf('function');
    expect(classes.feature.getStubConfig()).toEqual({ type: 'custom:sensor-bar-card-plus-feature' });
    expect(await classes.feature.getConfigElement()).toBeInstanceOf(classes.featureEditor);
    expect(classes.customCardFeatures).toHaveLength(1);
    expect(classes.customCardFeatures[0]).toMatchObject({ type: 'sensor-bar-card-plus-feature', name: 'Sensor Bar Card Plus' });
    expect(classes.customCardFeatures[0].configurable).toBe(true);
  });
  it('allows numeric or nonnumeric parents and area context without validating the eventual entity', () => {
    const supported = loadCardClass().customCardFeatures[0].isSupported;
    expect(supported(hass(42), { entity_id: entity })).toBe(true);
    expect(supported({ states: { 'switch.pump': sensor('on') } }, { entity_id: 'switch.pump' })).toBe(true);
    expect(supported({}, { area_id: 'kitchen' })).toBe(true);
    expect(supported({}, {})).toBe(false);
    expect(supported({}, undefined)).toBe(false);
  });
  it('can evaluate source and dist twice without replacing elements or duplicating discovery', () => {
    execFileSync('node', ['tools/build-dist.cjs'], { stdio: 'pipe' });
    for (const source of ['src', 'dist']) {
      const classes = loadCardClass({ source });
      expect(() => classes.reload()).not.toThrow();
      expect(classes.customCards).toHaveLength(1);
      expect(classes.customCardFeatures).toHaveLength(1);
    }
  });
});

describe('independent input reconciliation', () => {
  it('uses the shared reverse Scale and reverse Bar runtime projection', async () => {
    const config = {
      entity,
      scale: { min: 0, max: 100, direction: 'reverse' },
      bar: {
        direction: 'reverse',
        fill_style: 'bands',
        segments: [
          { from: '0%', to: '50%', color: '#00ff00' },
          { from: '50%', to: '100%', color: '#ff0000' },
        ],
      },
      target: { at: 25 },
    };
    const element = feature(config);
    element.context = { entity_id: entity };
    await update(element, 30);

    const row = element._row;
    const model = buildBarRenderModel(row, element._normalized.entities[0], { height: 30 });
    expect(row).toMatchObject({ percent: 30, positionPercent: 70, targetPositionPercent: 75 });
    expect(row.markers.find(marker => marker.type === 'target').position).toBe(75);
    expect(model.fill.geometry).toMatchObject({ start: 70, end: 100 });
    expect(model.fill.paintLayers[0].paintStyle)
      .toContain('#ff0000 0%, #ff0000 50%, #00ff00 50%, #00ff00 100%');

    element.setConfig({ ...config, baseline: { at: 100 } });
    await element.updateComplete;
    const baselineModel = buildBarRenderModel(element._row, element._normalized.entities[0], { height: 30 });
    expect(element._row.baselinePositionPercent).toBe(0);
    expect(baselineModel.fill.geometry).toMatchObject({ usesBaseline: true, start: 0, end: 70 });
  });

  for (const order of [
    ['config', 'hass', 'context'], ['config', 'context', 'hass'],
    ['hass', 'config', 'context'], ['hass', 'context', 'config'],
    ['context', 'config', 'hass'], ['context', 'hass', 'config'],
  ]) {
    it(`accepts inputs in order ${order.join(' → ')}`, async () => {
      const element = feature(null);
      for (const input of order) {
        if (input === 'config') element.setConfig({ type: 'custom:sensor-bar-card-plus-feature' });
        if (input === 'hass') element.hass = hass(42);
        if (input === 'context') element.context = { entity_id: entity };
        await element.updateComplete;
      }
      expect(element._status).toBeNull();
      expect(element._row).toMatchObject({ entityId: entity, numericValue: 42, percent: 42 });
      expect(element._config.entity).toBeUndefined();
    });
  }
  it('coalesces all independent setters and tolerates repeated assignments', async () => {
    const element = feature();
    element.context = { entity_id: entity };
    element.hass = hass(42);
    element.color = '#ff0000';
    element.position = 'inline';
    await element.updateComplete;
    expect(element._render).toHaveBeenCalledTimes(1);
    expect(element.color).toBe('#ff0000');
    expect(element.position).toBe('inline');
    element.hass = element.hass;
    element.context = element.context;
    element.color = element.color;
    element.position = element.position;
    await element.updateComplete;
    expect(element._render).toHaveBeenCalledTimes(2);
    expect(element._row.percent).toBe(42);
  });
  it('waits for config, context, and hass without inventing area aggregation', async () => {
    const element = feature(null);
    element.hass = hass(42);
    await element.updateComplete;
    expect(element._status).toBe('Not configured');
    element.setConfig({});
    element.context = { area_id: 'kitchen' };
    await element.updateComplete;
    expect(element._status).toBe('Configure an entity');
    element.setConfig({ entity });
    await element.updateComplete;
    expect(element._row.numericValue).toBe(42);
    element.hass = undefined;
    await element.updateComplete;
    expect(element._status).toBe('Waiting for Home Assistant');
  });
  it('uses an explicit override on a nonnumeric parent and keeps it independent of context', async () => {
    const element = feature({ entity });
    element.context = { entity_id: 'switch.pump' };
    await update(element, 42, { 'switch.pump': sensor('on') });
    expect(element._row.entityId).toBe(entity);
    element.context = { entity_id: 'sensor.other' };
    await element.updateComplete;
    expect(element._row.entityId).toBe(entity);
  });
  it('uses the selected attribute consistently for inherited and explicit Feature entities', async () => {
    const inherited = feature({ attribute: 'temperature', peak: { enabled: true }, floor: { enabled: true } });
    inherited.context = { entity_id: 'sensor.weather' };
    inherited.hass = { states: { 'sensor.weather': {
      state: 'sunny', attributes: { temperature: '22.5', unit_of_measurement: '°C' },
    } } };
    await inherited.updateComplete;
    expect(inherited._status).toBeNull();
    expect(inherited._row).toMatchObject({ entityId: 'sensor.weather', numericValue: 22.5, displayUnit: '°C' });
    expect([...inherited._historicalRuntime.entries.values()].map(item => item.spec.source.attribute)).toEqual(['temperature', 'temperature']);
    expect(inherited._row.peak).toBeNull(); expect(inherited._row.floor).toBeNull();

    const explicit = feature({ entity: 'sensor.explicit', attribute: 'watts' });
    explicit.context = { entity_id: 'sensor.parent' };
    explicit.hass = { states: {
      'sensor.parent': sensor(90),
      'sensor.explicit': { state: 'unavailable', attributes: { watts: 50 } },
    } };
    await explicit.updateComplete;
    expect(explicit._row.entityId).toBe('sensor.explicit');
    expect(explicit._status).toBe('?');
    explicit.hass = { states: {
      'sensor.parent': sensor(90),
      'sensor.explicit': { state: 'not numeric', attributes: { watts: '51' } },
    } };
    await explicit.updateComplete;
    expect(explicit._status).toBeNull();
    expect(explicit._row.numericValue).toBe(51);
  });
  it('does not fall back to primary state when a Feature attribute is missing', async () => {
    const element = feature({ entity, attribute: 'missing', peak: { enabled: true } });
    element.hass = { states: { [entity]: { state: '42', attributes: {} } } };
    await element.updateComplete;
    expect(element._status).toBe('Not numeric');
    expect(element._row.numericValue).toBeNull();
    expect(element._row.peak).toBeNull();
    expect([...element._historicalRuntime.entries.values()][0].spec.source.attribute).toBe('missing');
  });
  it('rejects malformed configs and multiple entities', () => {
    const element = feature(null);
    for (const config of [null, false, [], { entity: 3 }, { entity: 'bad' }, { entities: [entity] }]) {
      expect(() => element.setConfig(config)).toThrow();
    }
  });
  it('diagnoses unsupported stack, legend and range capabilities instead of ignoring them', async () => {
    const element = feature({
      entity,
      stacks: [{ mode: 'actual' }],
      legend: { mode: 'compact' },
      ranges: [{ start: 10, end: 20 }],
    });
    await update(element, 42);
    const codes = element._diagnostics.warnings.map((warning) => warning.code);
    expect(codes).toEqual(expect.arrayContaining([
      'feature.unsupported.stacks',
      'feature.unsupported.legend',
      'feature.unsupported.ranges',
    ]));
    // Unsupported capability keys are not normalised into the Feature's card model.
    expect(element._normalized.stacks).toHaveLength(0);
    expect(element._normalized.ranges).toBeNull();
  });
  it('reuses normalized canonical and legacy config without mutating the input', async () => {
    const raw = {
      scale: { min: { fixed: -20 }, max: { fixed: 20 } },
      bar: { fill_style: 'soft_bands', segments: [{ from: -20, to: 20, color: '#abcdef' }] },
      baseline: { at: { fixed: 0 } }, target: { at: '75%' },
      peak: { enabled: true, reset: '1h' }, floor: { enabled: true },
      markers: [{ at: '25%', shape: 'pin' }], formatting: { decimal: 1, unit: 'W' },
    };
    for (const config of [raw, { min: -20, max: 20, color_mode: 'single', color: '#abcdef', show_peak: true, target: 15 }]) {
      const before = JSON.stringify(config);
      const element = feature(config);
      element.context = { entity_id: entity };
      await update(element, 10);
      const expected = normalizeCardConfig({ ...config, type: 'custom:sensor-bar-card-plus', entities: [{ entity }] });
      expect(JSON.parse(JSON.stringify(element._normalized.entities[0]))).toEqual(JSON.parse(JSON.stringify(expected.entities[0])));
      expect(JSON.stringify(config)).toBe(before);
    }
  });
  it('retains shared diagnostics for configuration fallbacks', async () => {
    const element = feature({ entity, scale: { min: 50, max: 10 }, peak: { enabled: true, reset: 'invalid' } });
    await update(element, 42);
    expect(element._diagnostics.warnings.map(warning => warning.code)).toContain('scale.min_gt_max');
    expect(element._diagnostics.errors.map(error => error.code)).toContain('peak_marker.invalid_window');
  });
});

describe('textual Feature primary presentation', () => {
  for (const source of ['src', 'dist']) {
    it(`${source}: displays textual primary values and keeps numeric/unavailable presentation`, async () => {
      const { feature: Feature } = loadCardClass({ source });
      const element = new Feature();
      element.style = { setProperty() {}, removeProperty() {} };
      element.setConfig({ entity: 'weather.forecast_home' });
      element.context = {};
      element.hass = { states: { 'weather.forecast_home': { state: 'partlycloudy', attributes: { temperature: 20 } } } };
      await element.updateComplete;
      expect(element._status).toBeNull();
      expect(element._textValue).toBe('partlycloudy');
      expect(element._row.numericValue).toBeNull();
      expect(element._statusEl.textContent).toBe('partlycloudy');
      expect(element._bar.hidden).toBe(true);
      expect(element._surface.dataset.state).toBe('text');
      expect(element._surface.getAttribute('aria-label')).toContain('partlycloudy');

      element.setConfig({ entity: 'weather.forecast_home', attribute: 'temperature' });
      element.hass = { states: { 'weather.forecast_home': { state: 'partlycloudy', attributes: { temperature: 20 } } } };
      await element.updateComplete;
      expect(element._textValue).toBeNull();
      expect(element._row.numericValue).toBe(20);
      expect(element._bar.hidden).toBe(false);
      expect(element._surface.dataset.state).toBe('numeric');

      element.hass = { states: { 'weather.forecast_home': { state: 'unavailable', attributes: { temperature: 20 } } } };
      await element.updateComplete;
      expect(element._status).toBe('?');
      expect(element._textValue).toBeNull();
      expect(element._statusEl.textContent).toBe('?');
      expect(element._surface.dataset.state).toBe('unavailable');
    });
  }
});

describe('historical Feature accessibility', () => {
  for (const source of ['src', 'dist']) {
    it(`${source}: excludes legacy history status from the feature label`, async () => {
      const { feature: Feature } = loadCardClass({ source });
      const element = new Feature();
      element.style = { setProperty() {}, removeProperty() {} };
      element.setConfig({ entity, peak: { enabled: true }, floor: { enabled: true } });
      element.hass = { states: { [entity]: { state: '42', attributes: {} } } };
      await element.updateComplete;
      const row = { ...element._row, markers: [
        { type: 'peak', visible: true, showMarker: true, value: 80, historyStatus: 'partial' },
        { type: 'floor', visible: true, showMarker: true, value: 10, historyStatus: 'stale' },
      ] };
      element._render(row, null);
      expect(element._surface.getAttribute('aria-label')).not.toContain('partial history');
      expect(element._surface.getAttribute('aria-label')).not.toContain('stale history');
      expect(element.shadowRoot.querySelectorAll('.history-status-badge, .history-indicator')).toHaveLength(0);
      expect(element._surface.getAttribute('tabindex')).toBeNull();
    });
  }
});

describe('unavailable states and recovery', () => {
  it.each(['unknown', 'unavailable', '', 'NaN', 'Infinity'])('does not render %s as zero', async value => {
    const element = feature({ entity });
    await update(element, value);
    expect(element._status).not.toBeNull();
    expect(element._previousRow).toBeNull();
    await update(element, 0);
    expect(element._status).toBeNull();
    expect(element._row.numericValue).toBe(0);
    await update(element, 42);
    expect(element._row.percent).toBe(42);
  });
  it('handles missing overrides and context replacement, then recovers', async () => {
    const element = feature({ entity });
    element.hass = { states: {} };
    await element.updateComplete;
    expect(element._status).toBe('Entity not found');
    await update(element, 42);
    expect(element._status).toBeNull();
    element.setConfig({});
    element.context = { entity_id: 'sensor.other' };
    await element.updateComplete;
    expect(element._status).toBe('Entity not found');
    element.hass = hass(42, { 'sensor.other': sensor(70) });
    await element.updateComplete;
    expect(element._row).toMatchObject({ entityId: 'sensor.other', percent: 70 });

    const reconcile = vi.spyOn(element, '_reconcile');
    const retained = element.hass.states['sensor.other'];
    element.hass = hass(43, { 'sensor.other': retained });
    await element.updateComplete;
    expect(reconcile).not.toHaveBeenCalled();

    element.hass = hass(43, { 'sensor.other': sensor(71) });
    const latest = hass(43, { 'sensor.other': sensor(72) });
    element.hass = latest;
    await element.updateComplete;
    expect(reconcile).toHaveBeenCalledTimes(1);
    expect(element.hass).toBe(latest);
    expect(element._row).toMatchObject({ entityId: 'sensor.other', percent: 72 });
  });
});

describe('per-instance history', () => {
  const extremaConfig = { entity, peak: { enabled: true }, floor: { enabled: true } };
  it('does not invent Peak/Floor values from per-instance samples', async () => {
    const a = feature(extremaConfig); const b = feature(extremaConfig);
    await update(a, 80); await update(a, 20); await update(b, 30);
    a.setConfig({ ...extremaConfig }); await update(a, 'unavailable'); await update(a, 50);
    expect(a._row).toMatchObject({ peak: null, floor: null });
    expect(b._row).toMatchObject({ peak: null, floor: null });
    expect([...a._historicalRuntime.entries.keys()]).toEqual([...b._historicalRuntime.entries.keys()]);
  });
  it.each(['duration', 'calendar'])('maps %s reset policies to historical windows', async kind => {
    const element = feature({ entity, peak: { enabled: true, reset: kind === 'duration' ? '1h' : 'daily' } });
    await update(element, 80);
    const entry = [...element._historicalRuntime.entries.values()][0];
    expect(entry.spec.window).toMatchObject(kind === 'duration'
      ? { kind: 'rolling', duration: { amount: 1, unit: 'hour' } } : { kind: 'calendar', period: 'day' });
    await update(element, 20);
    expect(element._row.peak).toBeNull();
  });
  it('replaces historical consumers when the effective entity changes and keeps scale behavior', async () => {
    const element = feature({ peak: { enabled: true }, floor: { enabled: true } });
    element.context = { entity_id: entity };
    await update(element, 80, { 'sensor.other': sensor(30) });
    const old = [...element._historicalRuntime.entries.values()];
    element.context = { entity_id: 'sensor.other' }; await element.updateComplete;
    expect([...element._historicalRuntime.entries.values()].every(item => item.spec.source.entityId === 'sensor.other')).toBe(true);
    expect([...element._historicalRuntime.entries.values()][0]).not.toBe(old[0]);
    element.setConfig({ entity, ...extremaConfig, scale: { max: 200 } }); await update(element, 10);
    expect(element._row.max).toBe(200);
    expect(element._row.peak).toBeNull();
    const peak = historicalMarkerId(element._normalized.entities[0], 'peak');
    element._historicalRuntime.results.set(peak, { value: 90, status: 'partial' });
    element._requestUpdate(); await element.updateComplete;
    expect(element._row.peak).toBe(90);
    element.setConfig({ ...extremaConfig, entity: 'sensor.other' });
    await update(element, 80, { 'sensor.other': sensor(20) });
    expect(element._row.peak).toBeNull();
  });
  it('isolates transient dynamic-scale history and uses shared missing-source fallbacks', async () => {
    const config = { entity, scale: { min: { entity: 'sensor.min' }, max: { entity: 'sensor.max' } } };
    const a = feature(config);
    const b = feature(config);
    await update(a, 40, { 'sensor.min': sensor(20), 'sensor.max': sensor(80) });
    await update(b, 40, { 'sensor.min': sensor(-20), 'sensor.max': sensor(60) });
    const inverted = { 'sensor.min': sensor(90), 'sensor.max': sensor(10) };
    await update(a, 40, inverted);
    await update(b, 40, inverted);
    expect(a._row).toMatchObject({ min: 20, max: 80 });
    expect(b._row).toMatchObject({ min: -20, max: 60 });
    await update(a, 40);
    expect(a._row).toMatchObject({ min: 0, max: 100 });
    expect(b._scaleHistory).toEqual({ min: -20, max: 60 });
    a.setConfig({ ...config, bar: { animated: false } });
    await update(a, 40, inverted);
    expect(a._row).toMatchObject({ min: 0, max: 100 });
  });
});

import { describe, expect, it, vi } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { buildBarDescriptors } from '../../src/view-model/bar-descriptor.js';
import { ALL_BARS, compileBarDependencies, dirtyBarKeys } from '../../src/view-model/dependency-set.js';
import { createCard } from '../support/load-card-class.cjs';

const compile = (raw) => {
  const config = normalizeCardConfig(raw);
  return { config, compiled: compileBarDependencies(buildBarDescriptors(config, raw)) };
};

const state = (value, attributes = {}) => ({ state: String(value), attributes });

describe('compiled dependency set (M3)', () => {
  it('reproduces the entity watch set without walking configuration', () => {
    const { compiled } = compile({
      entities: [{
        entity: 'sensor.a',
        attribute: 'value',
        min: 0,
        max_entity: 'sensor.max',
        baseline: { at: { entity: 'sensor.baseline' } },
        target: { at: { entity: 'sensor.target' } },
        peak: { window_entity: 'input_select.window' },
        markers: [{ at: { entity: 'sensor.marker' }, label: { show: true, entity: 'sensor.label' } }],
      }],
    });
    expect([...compiled.stateIds.keys()].sort()).toEqual([
      'input_select.window',
      'sensor.a',
      'sensor.baseline',
      'sensor.label',
      'sensor.marker',
      'sensor.max',
      'sensor.target',
    ]);
    expect(compiled.usesDynamicScale).toBe(true);
    expect([...compiled.attributeIds.get('sensor.a').keys()]).toEqual(['value']);
  });

  it('inherits dynamic scale so an entity-only card keeps its previous behaviour', () => {
    const { compiled } = compile({
      min_entity: 'sensor.min',
      max: 100,
      entities: [{ entity: 'sensor.a' }],
    });
    expect(compiled.stateIds.has('sensor.min')).toBe(true);
    expect(compiled.usesDynamicScale).toBe(true);
  });

  it('compares state references and ignores unrelated snapshots', () => {
    const { compiled } = compile({ entities: [{ entity: 'sensor.a' }] });
    const snapshot = { states: { 'sensor.a': state(10) } };
    const unrelated = { states: { 'sensor.a': snapshot.states['sensor.a'], 'sensor.other': state(1) } };
    expect(dirtyBarKeys(compiled, snapshot, snapshot)).toBeNull();
    expect(dirtyBarKeys(compiled, snapshot, unrelated)).toBeNull();
    expect(dirtyBarKeys(compiled, snapshot, { states: { 'sensor.a': state(11) } })).toEqual(new Set(['entity:0']));
    expect(dirtyBarKeys(compiled, snapshot, { states: {} })).toEqual(new Set(['entity:0']));
    expect(dirtyBarKeys(compiled, snapshot, { ...snapshot, locale: { language: 'nl' } })).toBe(ALL_BARS);
  });

  it('captures stack component, capacity, generic marker and unit metadata sources', () => {
    const { compiled } = compile({
      markers: [{ at: 10 }, { at: 20 }, {
        at: { entity: { id: 'sensor.marker', attribute: 'limit' } },
        label: { show: true, entity: { id: 'sensor.marker_label', attribute: 'label' } },
      }, {
        at: { entity: 'sensor.rejected_marker' },
        label: { show: true, entity: 'sensor.rejected_label' },
      }],
      stacks: [{
        mode: 'actual',
        target: { at: 50 },
        min_entity: 'sensor.stack_min',
        max: 100,
        components: [
          { name: 'App', value: { entity: { id: 'sensor.app', attribute: 'power' } } },
          { name: 'Wired', value: { entity: 'sensor.wired' } },
        ],
        capacity: {
          positive: { entity: 'sensor.budget' },
          negative: { fixed: 0 },
        },
      }],
    });
    expect(compiled.stateIds.has('sensor.stack_min')).toBe(true);
    expect(compiled.stateIds.has('sensor.app')).toBe(true);
    expect(compiled.stateIds.has('sensor.wired')).toBe(true);
    expect(compiled.stateIds.has('sensor.budget')).toBe(true);
    expect(compiled.unitIds.has('sensor.app')).toBe(true);
    expect(compiled.unitIds.has('sensor.wired')).toBe(true);
    expect(compiled.unitIds.has('sensor.budget')).toBe(true);
    expect([...compiled.attributeIds.get('sensor.marker').keys()]).toEqual(['limit', 'unit_of_measurement']);
    expect([...compiled.attributeIds.get('sensor.marker_label').keys()]).toEqual(['label']);
    expect(compiled.stateIds.has('sensor.rejected_marker')).toBe(false);
    expect(compiled.stateIds.has('sensor.rejected_label')).toBe(false);
    expect([...compiled.attributeIds.get('sensor.app').keys()].sort())
      .toEqual(['power', 'unit_of_measurement']);
    expect(compiled.usesDynamicScale).toBe(true);
  });

  it('watches effective stack Target sources, including directional attributes and inheritance', () => {
    const raw = {
      stacks: [{
        mode: 'actual',
        target: {
          at: { entity: 'sensor.shared' },
          when_above: { at: { entity: { id: 'sensor.above', attribute: 'limit' } } },
          when_below: { at: { entity: 'sensor.below' } },
        },
        components: [{ name: 'App', value: { fixed: 10 } }],
      }],
    };
    const { compiled } = compile(raw);
    expect(compiled.stateIds.has('sensor.shared')).toBe(false);
    expect(compiled.stateIds.has('sensor.above')).toBe(true);
    expect(compiled.stateIds.has('sensor.below')).toBe(true);
    expect([...compiled.attributeIds.get('sensor.above').keys()]).toEqual(['limit']);

    const { compiled: inheritedCompiled } = compile({
      target: { at: { entity: 'sensor.card_target' } },
      stacks: [{ mode: 'actual', components: [{ name: 'App', value: { fixed: 10 } }] }],
    });
    expect(inheritedCompiled.stateIds.has('sensor.card_target')).toBe(true);
  });

  it('maps a changed state or attribute to only the bars that read it', () => {
    const { compiled } = compile({
      entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b', attribute: 'value' }],
      stacks: [{
        mode: 'actual',
        components: [{ name: 'App', value: { entity: 'sensor.stack' } }],
      }],
    });
    const oldHass = { states: {
      'sensor.a': state(1),
      'sensor.b': state(2, { value: 10 }),
      'sensor.stack': state(30),
    } };

    expect(dirtyBarKeys(compiled, oldHass, oldHass)).toBeNull();
    expect(dirtyBarKeys(compiled, oldHass, {
      states: { ...oldHass.states, 'sensor.unrelated': state(9) },
    })).toBeNull();

    const stackChanged = dirtyBarKeys(compiled, oldHass, {
      states: { ...oldHass.states, 'sensor.stack': state(31) },
    });
    expect([...stackChanged]).toHaveLength(1);
    expect([...stackChanged][0]).toMatch(/^stack:/);

    const attributeChanged = dirtyBarKeys(compiled, oldHass, {
      states: { ...oldHass.states, 'sensor.b': state(2, { value: 11 }) },
    });
    expect([...attributeChanged]).toHaveLength(1);
    expect([...attributeChanged][0]).toMatch(/^entity:/);
    expect(dirtyBarKeys(compiled, oldHass, {
      states: { ...oldHass.states, 'sensor.b': state(3, { value: 10 }) },
    }).size).toBe(1);
  });

  it('invalidates on a unit-metadata-only change with no configuration edit (Q27)', () => {
    const { compiled } = compile({
      stacks: [{ mode: 'actual', components: [{ name: 'App', value: { entity: 'sensor.app' } }] }],
    });
    const oldHass = { states: { 'sensor.app': state(10, { unit_of_measurement: 'kWh' }) } };
    const newHass = { states: { 'sensor.app': state(10, { unit_of_measurement: 'kW' }) } };
    expect(dirtyBarKeys(compiled, oldHass, oldHass)).toBeNull();
    expect(dirtyBarKeys(compiled, oldHass, newHass)).toEqual(new Set(['stack:0']));
  });
});

describe('Card update gating', () => {
  const mount = (raw) => {
    const card = createCard();
    card.setConfig(raw);
    card._hass = { states: { 'sensor.a': state(10) } };
    return card;
  };

  it('compiles one watch set per configuration generation and uses it through the public setter', () => {
    const card = mount({
      entities: [{ entity: 'sensor.a' }],
      stacks: [{ mode: 'actual', components: [{ name: 'App', value: { entity: 'sensor.app' } }] }],
    });
    expect(card._dependencySet).toBeTruthy();
    expect(card._dependencySet.stateIds.has('sensor.app')).toBe(true);

    let configReads = 0;
    for (const key of ['entities', 'stacks']) {
      const value = card._config[key];
      Object.defineProperty(card._config, key, {
        configurable: true,
        get() {
          configReads += 1;
          return value;
        },
      });
    }

    const snapshot = { states: { 'sensor.a': state(10), 'sensor.app': state(5) } };
    card._hass = snapshot;
    card._update = vi.fn();
    card.hass = snapshot;
    expect(card._update).not.toHaveBeenCalled();
    const unrelated = { states: { ...snapshot.states, 'sensor.other': state(1) } };
    card.hass = unrelated;
    expect(card._update).not.toHaveBeenCalled();
    const relevant = { states: { ...snapshot.states, 'sensor.app': state(6) } };
    card.hass = relevant;
    expect(card._update).toHaveBeenCalledTimes(1);
    expect([...card._update.mock.calls[0][1]]).toEqual(['stack:0']);
    expect(configReads).toBe(0);
  });

  it('replaces the compiled set when the configuration generation changes', () => {
    const card = mount({ entities: [{ entity: 'sensor.a' }] });
    const first = card._dependencySet;
    card.setConfig({ entities: [{ entity: 'sensor.b' }] });
    expect(card._dependencySet).not.toBe(first);
    expect(card._dependencySet.stateIds.has('sensor.b')).toBe(true);
    expect(card._dependencySet.stateIds.has('sensor.a')).toBe(false);
  });

  it('updates for a unit-metadata-only change without a config edit', () => {
    const card = mount({
      stacks: [{ mode: 'actual', components: [{ name: 'App', value: { entity: 'sensor.app' } }] }],
    });
    const before = { states: { 'sensor.app': state(5, { unit_of_measurement: 'kWh' }) } };
    const after = { states: { 'sensor.app': state(5, { unit_of_measurement: 'kW' }) } };
    card._hass = before;
    card._update = vi.fn();
    card.hass = after;
    expect(card._update).toHaveBeenCalledTimes(1);
  });

  it('records Paint preset demand for a stack-only card without rendering stack Paint', () => {
    const preset = mount({ stacks: [{ mode: 'actual', paint: { preset: 'shared' } }] });
    expect(preset._configDependencies?.usesPaintPreset).toBe(true);
    const plain = mount({ stacks: [{ mode: 'actual', paint: { color: '#123456' } }] });
    expect(plain._configDependencies?.usesPaintPreset).toBe(false);
    const unsupported = mount({ stacks: [{ mode: 'actual', target: { when_above: { paint: { preset: 'unused' } } } }] });
    expect(unsupported._configDependencies?.usesPaintPreset).toBe(false);
  });

  it('registers a dashboard preset consumer for stack-only demand when seasonal discovery is disabled', () => {
    const connected = (raw) => {
      const card = createCard();
      Object.defineProperty(card, 'isConnected', { configurable: true, value: true });
      card._hass = { connection: {}, states: {} };
      card.setConfig({ easter_eggs: 'never', ...raw });
      return card;
    };
    const preset = connected({ stacks: [{ mode: 'actual', paint: { preset: 'shared' } }] });
    expect(preset._paintPresetHandle).toBeTruthy();
    const plain = connected({ stacks: [{ mode: 'actual', paint: { color: '#123456' } }] });
    expect(plain._paintPresetHandle).toBeNull();
  });

  it('selects dirty keys once through the public hass setter without reading configuration', () => {
    const card = createCard();
    card.setConfig({
      entities: [{ entity: 'sensor.a' }],
      stacks: [{ mode: 'actual', components: [{ name: 'App', value: { entity: 'sensor.app' } }] }],
    });
    const initialStates = { 'sensor.a': state(10), 'sensor.app': state(5) };
    card._hass = { states: initialStates };

    let configReads = 0;
    const track = (object) => new Proxy(object, {
      get(target, property, receiver) {
        if (typeof property === 'string') configReads += 1;
        return Reflect.get(target, property, receiver);
      },
    });
    card._config = track(card._config);
    card._actionConfig = track(card._actionConfig);
    card._barsConfig = card._config;
    card._dependencySet = compileBarDependencies(
      buildBarDescriptors(card._config, card._actionConfig)
    );

    // Let the real update reach row selection in the DOM-free fixture.
    card.shadowRoot.querySelector = selector => selector === '.rows' ? { querySelectorAll: () => [] } : null;
    card._runPostLayoutPasses = () => {};
    const update = card._update.bind(card);
    card._update = vi.fn((...args) => {
      expect(configReads).toBe(0);
      update(...args);
    });
    const watches = card._dependencySet.stateIds;
    const scans = vi.fn(() => watches);
    Object.defineProperty(card._dependencySet, 'stateIds', { get: scans });
    configReads = 0;

    card.hass = { states: { ...initialStates, 'sensor.unrelated': state(1) } };
    expect(card._update).not.toHaveBeenCalled();
    expect(configReads).toBe(0);
    expect(scans).toHaveBeenCalledTimes(1);

    scans.mockClear();
    card.hass = { states: { ...initialStates, 'sensor.app': state(11) } };
    expect(card._update).toHaveBeenCalledTimes(1);
    expect(scans).toHaveBeenCalledTimes(1);
  });

  it('does not compile marker sources for proportional stacks', () => {
    const { config, compiled } = compile({
      target: { at: { entity: 'sensor.card_target' } },
      markers: [{ at: { entity: 'sensor.card_marker' } }],
      stacks: [{
        mode: 'proportional',
        target: { at: { entity: 'sensor.stack_target' } },
        markers: [{ at: { entity: 'sensor.stack_marker' } }],
        capacity: { positive: { entity: 'sensor.capacity' }, negative: { fixed: 0 } },
        components: [{ value: { entity: 'sensor.component' } }],
      }],
    });
    expect([...compiled.stateIds.keys()].sort()).toEqual(['sensor.capacity', 'sensor.component']);
    const capacityState = state(100);
    const componentState = state(10);
    const before = { states: {
      'sensor.capacity': capacityState, 'sensor.component': componentState, 'sensor.stack_marker': state(1),
    } };
    const after = { states: {
      'sensor.capacity': capacityState, 'sensor.component': componentState, 'sensor.stack_marker': state(2),
    } };
    expect(dirtyBarKeys(compiled, before, after)).toBeNull();
    const changedComponent = { states: {
      'sensor.capacity': capacityState, 'sensor.component': state(11), 'sensor.stack_marker': state(2),
    } };
    expect([...dirtyBarKeys(compiled, before, changedComponent)]).toEqual(['stack:0']);
    expect(config.stacks[0].mode).toBe('proportional');
  });

  it('rebuilds Recorder consumers only when the window-helper selection changes', () => {
    const card = createCard();
    card.setConfig({
      entities: [{
        entity: 'sensor.a',
        peak: { enabled: true, window: 'today', window_entity: 'input_select.window' },
      }],
    });
    const helper = (value) => ({ state: value, attributes: {} });
    const setHass = vi.spyOn(card._historicalRuntime, 'setHass');
    card.hass = { states: { 'sensor.a': state(10), 'input_select.window': helper('today') } };
    expect(setHass.mock.lastCall[1]).toEqual([expect.objectContaining({
      spec: expect.objectContaining({ window: { kind: 'calendar', period: 'day' } }),
    })]);

    card.hass = { states: { 'sensor.a': state(11), 'input_select.window': helper('today') } };
    expect(setHass.mock.lastCall[1]).toBeNull();

    card.hass = { states: { 'sensor.a': state(11), 'input_select.window': helper('this_week') } };
    expect(setHass.mock.lastCall[1]).toEqual([expect.objectContaining({
      spec: expect.objectContaining({ window: { kind: 'calendar', period: 'week' } }),
    })]);
  });
});

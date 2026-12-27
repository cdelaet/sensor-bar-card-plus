import { describe, expect, it, vi } from 'vitest';
import { readLegendPreferences, saveLegendPreferences } from '../../src/card/legend-preferences.js';
import {
  LIVE_BAR_ROW_SELECTOR,
  buildBarDescriptors,
  entityBarKey,
  updateEntitySortValue,
} from '../../src/view-model/bar-descriptor.js';
import { sortBarSlots } from '../../src/view-model/display-order.js';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { createCard } from '../support/load-card-class.cjs';

const normalized = (raw) => normalizeCardConfig(raw);

describe('bar descriptors', () => {
  it('derives one descriptor per normalized entity in declaration order', () => {
    const raw = { entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }] };
    const bars = buildBarDescriptors(normalized(raw), raw);
    expect(bars.map(bar => bar.key)).toEqual(['entity:0', 'entity:1']);
    expect(bars.map(bar => bar.declarationIndex)).toEqual([0, 1]);
    expect(bars.map(bar => bar.effectiveOrder)).toEqual([100, 200]);
    expect(bars.every(bar => bar.kind === 'entity' && bar.requiresState)).toBe(true);
    expect(bars[1].config.entity).toBe('sensor.b');
  });

  it('keeps duplicate entity definitions independently addressable', () => {
    const raw = { entities: [{ entity: 'sensor.a' }, { entity: 'sensor.a' }] };
    const bars = buildBarDescriptors(normalized(raw), raw);
    expect(bars).toHaveLength(2);
    expect(bars[0].key).not.toBe(bars[1].key);
    expect(bars[1].config.entity).toBe('sensor.a');
  });

  it('resolves Card activation and each bar’s participation once per generation', () => {
    const card = createCard();
    const entity = { entity: 'sensor.a', markers: [{ at: 40 }] };
    const stack = { mode: 'actual', components: [{ value: 10 }] };
    const resolve = raw => {
      card._config = normalized(raw);
      card._syncBarDescriptors(raw);
      return [card._legendMode, ...card._renderBars.filter(bar => bar.showLegend).map(bar => bar.key)];
    };
    const options = [undefined, true, false];
    for (const mode of [undefined, 'off', 'collapsed', 'compact', 'expanded']) {
      const legend = mode && { mode };
      for (const first of options) {
        const entities = [{ ...entity, legend: first }];
        const active = mode !== 'off' && (mode || first === true);
        expect(resolve({ legend, entities })).toEqual(active && first !== false ? [mode ?? 'compact', 'entity:0'] : ['off']);
        for (const second of options) {
          const participants = [first !== false && 'entity:0', second !== false && 'stack:0'].filter(Boolean);
          expect(resolve({ legend, entities, stacks: [{ ...stack, legend: second }] })).toEqual(
            mode !== 'off' && participants.length && (active || second !== false) ? [mode ?? 'compact', ...participants] : ['off']);
        }
      }
      expect(resolve({ legend, entities: [{ entity: 'sensor.a', legend: true }] })).toEqual(['off']);
    }
    const range = { entity: 'sensor.b', ranges: [{ start: 5, end: 15 }] };
    expect(resolve({ entities: [entity, range] })).toEqual(['compact', 'entity:0', 'entity:1']);
    expect(resolve({ entities: [entity, { ...range, legend: false }] })).toEqual(['off']);
    expect(resolve({ entities: [entity, { entity: 'sensor.b', legend: true }] })).toEqual(['compact', 'entity:0']);
    expect(resolve({ legend: { mode: 'expanded' }, entities: [{ entity: 'sensor.b', target: { at: 20, enabled: false } }] }))
      .toEqual(['off']);
    expect(resolve({ legend: true, entities: [entity] })).toEqual(['off']);
    expect(validateNormalizedConfig(card._config).warnings.map(w => w.code)).toContain('legend.invalid_structure');
    expect(resolve({ legend: { mode: 'auto' }, entities: [{ ...entity, legend: 'off' }], stacks: [{ ...stack, legend: 0 }] }))
      .toEqual(['compact', 'entity:0', 'stack:0']);
    expect(validateNormalizedConfig(card._config).warnings.filter(w => w.code.startsWith('legend.')).map(w => w.path))
      .toEqual(['card.legend.mode', 'entities[0].legend', 'stacks[0].legend']);
  });

  it('retains the raw authoring entry for action resolution', () => {
    const raw = { entities: [{ entity: 'sensor.a', tap_action: { action: 'none' } }] };
    const bars = buildBarDescriptors(normalized(raw), raw);
    expect(bars[0].raw.tap_action).toEqual({ action: 'none' });
  });

  it('falls back to the normalized row when no raw list exists', () => {
    const bars = buildBarDescriptors(normalized({ entity: 'sensor.a' }), {});
    expect(bars).toHaveLength(1);
    expect(bars[0].raw.entity).toBe('sensor.a');
  });

  it('keeps generation-scoped keys behind an exact Legend declaration match', () => {
    expect(entityBarKey(3)).toBe('entity:3');
    const raw = {
      entities: ['sensor.a', 'sensor.a'], markers: [{ at: 15 }],
      ranges: [{ start: 5, end: 15 }],
      stacks: [{ mode: 'actual', components: [
        { name: 'Main', value: { entity: { id: 'sensor.a', attribute: 'watts' } } },
        { name: 'Other', value: 'sensor.a' }, { available: true },
      ] }],
    };
    const card = createCard();
    const configure = config => {
      card._config = normalized(config);
      card._syncBarDescriptors(config);
    };
    configure(raw);
    const row = key => card._barsByKey.get(key);
    row('entity:1').legendStates = new Map([['generic-0', 'hidden'], ['range:0', 'hidden']]);
    row('stack:0').legendStates = new Map([['component:0', 'excluded'], ['component:1', 'hidden']]);
    let data;
    vi.stubGlobal('localStorage', { getItem: () => data, setItem: (_, value) => { data = value; } });
    const read = () => readLegendPreferences(card, 'slot');
    try {
      saveLegendPreferences({ ...card, isConnected: true, _legendKey: 'slot', _legendOpen: false, _legendDetails: true });
      const saved = JSON.parse(data);
      configure(structuredClone(raw));
      const restored = read();
      expect(restored).toMatchObject({ open: false, details: true });
      expect(restored.states.has(row('entity:0'))).toBe(false);
      expect([...restored.states.get(row('entity:1'))]).toEqual([['generic-0', 'hidden'], ['range:0', 'hidden']]);
      expect([...restored.states.get(row('stack:0'))]).toEqual([['component:0', 'excluded'], ['component:1', 'hidden']]);
      configure({ ...raw, legend: { mode: 'compact' } });
      expect(read().open).toBeUndefined(); // Explicit Compact overrides Automatic even with the same resolved mode.
      for (const edit of [
        c => c.stacks[0].components.reverse(),
        c => c.stacks[0].components.shift(),
        c => c.stacks[0].components.push(c.stacks[0].components[0]),
        c => { c.stacks[0].components[0].value.entity.attribute = 'amps'; },
        c => { c.stacks[0].components[0].value = 'sensor.b'; },
        c => { c.stacks[0].components[0].value.fixed = 5; },
        c => { c.stacks[0].components[2].side = 'negative'; },
        c => { c.stacks[0].legend = false; },
        c => { c.markers[0].at = 25; },
        c => { c.ranges[0].end = 35; },
        c => { c.entities[1] = 'sensor.b'; },
      ]) {
        const next = structuredClone(raw);
        edit(next);
        configure(next);
        expect.soft(read() === null, String(edit)).toBe(true);
      }
      configure(raw);
      for (const bad of [
        { version: 2 }, { open: 'false' }, { details: 1 }, { mode: 'off' }, { states: {} },
        ...[['entity:1', 'generic-0', 'excluded'], ['entity:0', 'range:0', 'excluded'],
          ['stack:0', 'component:9', 'excluded'], ['stack:0', 'component:0', 'other'],
          ['stack:0', 'unknown', 'hidden'], ['stack:0', 'component:0', 'hidden']]
          .map(row => ({ states: [...saved.states, row] })),
      ]) {
        data = JSON.stringify({ ...saved, ...bad });
        expect.soft(read() === null, JSON.stringify(bad)).toBe(true);
      }
      data = '{';
      expect(read()).toBeNull();
      const denied = () => { throw new Error('Storage disabled'); };
      vi.stubGlobal('localStorage', { getItem: denied, setItem: denied });
      expect(read()).toBeNull();
      expect(() => saveLegendPreferences({ ...card, isConnected: true, _legendKey: 'slot' })).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('exposes the live-row selector without matching missing placeholders', () => {
    expect(LIVE_BAR_ROW_SELECTOR).toBe('.row[data-bar]');
  });
});

describe('released configuration outcomes (foundation contract)', () => {
  it('accepts an empty entity list silently', () => {
    const raw = { entities: [] };
    const config = normalized(raw);
    expect(config.entities).toHaveLength(0);
    expect(validateNormalizedConfig(config).warnings ?? []).toHaveLength(0);
  });

  it('ignores the legacy singular entity when an entities array is present', () => {
    const config = normalized({ entities: [], entity: 'sensor.a' });
    expect(config.entities).toHaveLength(0);
  });

  it('synthesises the legacy singular entity', () => {
    const config = normalized({ entity: 'sensor.a', attribute: 'value' });
    expect(config.entities).toHaveLength(1);
    expect(config.entities[0].entity).toBe('sensor.a');
    expect(config.entities[0].attribute).toBe('value');
  });

  it('accepts a string entity entry', () => {
    const config = normalized({ entities: ['sensor.a'] });
    expect(config.entities[0].entity).toBe('sensor.a');
  });

  it('reports an error for a malformed entity collection and renders no rows', () => {
    const config = normalized({ entities: {} });
    expect(config.entities).toHaveLength(0);
    expect((validateNormalizedConfig(config).errors ?? []).map(w => w.code))
      .toContain('entities.invalid_structure');
  });

  it('keeps a null entry as a diagnosed missing entity', () => {
    const config = normalized({ entities: [null] });
    expect(config.entities).toHaveLength(1);
    expect((validateNormalizedConfig(config).warnings ?? []).map(w => w.code))
      .toContain('entities.missing_entity');
  });
});

describe('authoritative row lookup', () => {
  const build = () => {
    const card = createCard();
    card._config = normalizeCardConfig({ entities: [{ entity: 'sensor.a' }] });
    card._syncBarDescriptors({});
    return card;
  };
  const row = (dataset, isConnected = true) => ({ dataset, isConnected });

  it('accepts the owned node for the current generation', () => {
    const card = build();
    const descriptor = card._barsByKey.get('entity:0');
    const node = row({ barKey: 'entity:0', barKind: 'entity', barGeneration: String(card._barGeneration) });
    card._bindRowNode(descriptor, node);
    expect(card._descriptorForRow(node)).toBe(descriptor);
  });

  it('rejects a stale node that carries a valid key', () => {
    const card = build();
    const descriptor = card._barsByKey.get('entity:0');
    const node = row({ barKey: 'entity:0', barKind: 'entity' });
    card._bindRowNode(descriptor, node);
    expect(card._descriptorForRow(row({ barKey: 'entity:0', barKind: 'entity' }))).toBeNull();
  });

  it('rejects detached, invalid, wrong-kind and wrong-generation rows', () => {
    const card = build();
    expect(card._descriptorForRow(row({ barKey: 'entity:0' }, false))).toBeNull();
    expect(card._descriptorForRow(row({ barKey: 'stack:0' }))).toBeNull();
    expect(card._descriptorForRow(row({ barKey: 'entity:0', barKind: 'stack' }))).toBeNull();
    expect(card._descriptorForRow(row({ barKey: 'entity:0', barKind: 'entity', barGeneration: '0' }))).toBeNull();
    expect(card._descriptorForRow(null)).toBeNull();
  });

  it('does not recover an unknown key through position', () => {
    const card = build();
    const legacy = row({ rowIndex: '0' });
    expect(card._descriptorForRow(legacy)).toBeNull();
  });

  it('changes generation when the configuration generation changes', () => {
    const card = build();
    const first = card._barGeneration;
    const descriptor = card._barsByKey.get('entity:0');
    const node = row({ barKey: 'entity:0', barKind: 'entity' });
    card._bindRowNode(descriptor, node);
    card._config = normalizeCardConfig({ entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }] });
    card._syncBarDescriptors({});
    expect(card._barGeneration).toBeGreaterThan(first);
    expect(card._descriptorForRow(node)).toBeNull();
  });
});

describe('automatic Entity sorting', () => {
  function ordered(definition, views, { language = 'nl-BE', positions = [], order = [] } = {}) {
    const raw = {
      entities: views.map((_, i) => ({ entity: 'sensor.e' + i, position: positions[i], order: order[i] })),
      sort: { entities: definition },
    };
    const original = structuredClone(raw);
    const config = normalized(raw);
    const manual = buildBarDescriptors(config, raw);
    for (const bar of manual) {
      const view = views[bar.declarationIndex];
      expect(updateEntitySortValue(bar, definition.by, view)).toBe(true);
      expect(updateEntitySortValue(bar, definition.by, view)).toBe(false);
    }
    const result = sortBarSlots(Object.freeze(manual), 'entity', config.sort.entities, language);
    expect(raw).toEqual(original);
    return result.map(bar => bar.declarationIndex);
  }

  it('uses unrounded signed or absolute readings, stable manual ties and unknowns last in both directions', () => {
    const views = [null, 1.002, -8, 0, 1.001, -1.002, null, 1.002].map(numericValue => ({ numericValue }));
    const options = { order: [800, 700, 300, 400, 500, 600, 200, 100] };
    for (const [by, asc, desc] of [
      ['value', [2, 5, 3, 4, 7, 1, 6, 0], [7, 1, 4, 3, 5, 2, 6, 0]],
      ['abs_value', [3, 4, 7, 5, 1, 2, 6, 0], [2, 7, 5, 1, 4, 3, 6, 0]],
    ]) {
      expect(ordered({ by }, views, options)).toEqual(desc);
      expect(ordered({ by, direction: 'desc' }, views, options)).toEqual(desc);
      expect(ordered({ by, direction: 'asc' }, views, options)).toEqual(asc);
    }
  });

  it('uses the HA language, natural numbers and stable case-insensitive ties with a deterministic fallback', () => {
    const views = ['Room 10', 'room 2', 'ROOM 2', 'Åland', 'Zulu'].map(name => ({ name }));
    const by = 'name';
    expect(ordered({ by }, views)).toEqual([3, 1, 2, 0, 4]);
    expect(ordered({ by, direction: 'asc' }, views, { language: 'sv' })).toEqual([1, 2, 0, 4, 3]);
    expect(ordered({ by, direction: 'desc' }, views, { language: 'sv' })).toEqual([3, 4, 0, 1, 2]);
    expect(ordered({ by }, views, { language: 'bad locale' })).toEqual([0, 1, 2, 4, 3]);
    expect(ordered({ by }, views, { language: 'nl' })).toEqual([3, 1, 2, 0, 4]);
  });

  it('reserves exact collection slots before filling gaps, including pinned unknowns', () => {
    const views = [null, 1, 3, 9, 2, 4].map(numericValue => ({ numericValue }));
    expect(ordered({ by: 'value' }, views, { positions: ['first', 3, undefined, 'last'] }))
      .toEqual([0, 5, 1, 2, 4, 3]);
    expect(ordered({ by: 'value' }, views, { positions: ['first', 1, 'last', 6, 7, 0] }))
      .toEqual([3, 5, 2, 4, 1, 0]);
  });

  it('diagnoses malformed definitions at their own scope and leaves them inactive', () => {
    for (const [sort, expected] of [
      [null, ['card.sort']],
      [[], ['card.sort']],
      [{ stacks: 'value' }, ['card.sort.stacks']],
      [{ stacks: {} }, ['card.sort.stacks.by']],
      [{ stacks: { by: 'capacity', direction: 'up' } }, ['card.sort.stacks.by', 'card.sort.stacks.direction']],
      [{ entities: null, stacks: { by: 'value', direction: null } }, ['card.sort.entities', 'card.sort.stacks.direction']],
      [{ entities: 'value' }, ['card.sort.entities']],
      [{ entities: {} }, ['card.sort.entities.by']],
      [{ entities: { by: 'magnitude', direction: 'down' } }, ['card.sort.entities.by', 'card.sort.entities.direction']],
      [{ entities: { by: 'name', direction: null } }, ['card.sort.entities.direction']],
    ]) {
      const config = normalized({ entities: ['sensor.a', 'sensor.b'], sort });
      expect(validateNormalizedConfig(config).warnings.filter(w => w.code.startsWith('sort.')).map(w => w.path))
        .toEqual(expected);
      expect(config.sort?.entities).toBeFalsy();
      expect(config.sort?.stacks).toBeFalsy();
    }
    const valid = { by: 'value' };
    expect(normalized({ sort: { entities: valid, stacks: [] } }).sort.entities).toMatchObject(valid);
    expect(normalized({ sort: { entities: [], stacks: valid } }).sort.stacks).toMatchObject(valid);
  });

  it('expands first and last before rejecting all duplicate claims and out-of-range slots', () => {
    const entities = ['first', 1, '1', 'last', 8, 9, 0, 3].map((position, i) => ({ entity: 'sensor.e' + i, position }));
    const warnings = config => validateNormalizedConfig(config).warnings
      .filter(w => w.code.startsWith('position.')).map(w => [w.code, w.path]);
    expect(warnings(normalized({ entities }))).toEqual([['position.invalid', 'entities[6].position']]);
    const config = normalized({ entities, sort: { entities: { by: 'value' } } });
    expect(warnings(config)).toEqual(['duplicate', 'duplicate', 'duplicate', 'duplicate', 'duplicate', 'out_of_range', 'invalid']
      .map((reason, i) => ['position.' + reason, 'entities[' + i + '].position']));
    expect(config.sort.entities.positions).toEqual([null, null, null, null, null, null, null, 3]);
  });
});

describe('automatic whole-Stack sorting', () => {
  function ranked(stacks, definition) {
    const card = createCard();
    card._render = card._logDiagnostics = () => {};
    card._hass = { locale: { language: 'nl-BE' }, states: {
      'sensor.w': { state: '12', attributes: { unit_of_measurement: 'W' } },
      'sensor.a': { state: '5', attributes: { unit_of_measurement: 'A' } },
    } };
    card.setConfig({ stacks, sort: { stacks: definition }, legend: { mode: 'off' } });
    for (const bar of card._renderBars) card._buildStackViewModel(bar);
    const order = card._nextDisplayOrder() ?? card._renderBars;
    return order.map(bar => bar.declarationIndex);
  }

  it('orders Q24 keys from the resolved model independently of display, preserving manual ties and unknowns', () => {
    const actual = (...values) => ({ mode: 'actual', scale: { min: -100, max: 100 },
      display: { quantity: 'capacity' }, components: values.map(value => ({ value })) });
    const stacks = [
      { ...actual(20, -60), name: 'Load 10' },
      { ...actual(45), mode: 'proportional', name: 'load 2', capacity: { positive: 100 } },
      { ...actual(60, -20), name: 'LOAD 2', order: 50 },
      { ...actual(12), name: 'Load 11', capacity: { positive: 0 } },
      { ...actual('sensor.missing'), name: 'Load 12' },
      { ...actual(-1), name: 'Load 13', mode: 'proportional' },
      { ...actual('sensor.w', 'sensor.a'), name: 'Load 14' },
      { ...actual(0), name: 'Load 15' },
    ];
    // Both bipolar loads use 60% on one side, but only 40% combined.
    // The 12-unit load has a known value and undefined utilization.
    for (const [by, asc, desc] of [
      ['name', [2, 1, 0, 3, 4, 5, 6, 7], [7, 6, 5, 4, 3, 0, 2, 1]],
      ['value', [0, 7, 3, 2, 1, 4, 5, 6], [1, 2, 3, 7, 0, 4, 5, 6]],
      ['abs_value', [7, 3, 2, 0, 1, 4, 5, 6], [1, 2, 0, 3, 7, 4, 5, 6]],
      ['magnitude', [7, 3, 1, 2, 0, 4, 5, 6], [2, 0, 1, 3, 7, 4, 5, 6]],
      ['utilization', [7, 1, 2, 0, 3, 4, 5, 6], [2, 0, 1, 7, 3, 4, 5, 6]],
    ]) {
      expect(ranked(stacks, { by }), by).toEqual(by === 'name' ? asc : desc);
      expect(ranked(stacks, { by, direction: 'asc' }), by).toEqual(asc);
      expect(ranked(stacks, { by, direction: 'desc' }), by).toEqual(desc);
    }
  });

  it('counts only rendered slots and diagnoses reservations at the original declaration paths', () => {
    const stack = (position, value) => ({ mode: 'actual', position, components: [{ value }] });
    const stacks = [null, stack('first', 1), { position: 3 }, stack(1, 2), stack('last', 3),
      stack(7, 4), stack(8, 5), stack(0, 6), stack(3, 'sensor.missing'), { mode: 'bad', position: 3 }];
    const definition = { by: 'value' };
    const warnings = sort => validateNormalizedConfig(normalized({ stacks, sort })).warnings
      .filter(w => w.code.startsWith('position.')).map(w => [w.code, w.path]);
    expect(warnings({ entities: definition })).toEqual([['position.invalid', 'stacks[7].position']]);
    expect(warnings({ stacks: definition })).toEqual([
      ...[1, 3, 4, 5].map(i => ['position.duplicate', 'stacks[' + i + '].position']),
      ['position.out_of_range', 'stacks[6].position'], ['position.invalid', 'stacks[7].position'],
    ]);
    expect(ranked(stacks, definition)).toEqual([7, 6, 8, 5, 4, 3, 1]);
    expect(ranked([false, stack('last', 10), stack('first', 0), stack(null, 5)], definition)).toEqual([2, 3, 1]);
    expect(ranked(stacks, undefined)).toEqual([1, 3, 4, 5, 6, 7, 8]);
  });
});

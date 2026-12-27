import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { resolveStackModel } from '../../src/view-model/stack-quantities.js';
import { buildActualStackGeometry, buildProportionalStackGeometry } from '../../src/view-model/stack-geometry.js';

const state = (value, attributes = {}) => ({ state: String(value), attributes });
const normalizedStack = (raw, card = {}) => normalizeCardConfig({ ...card, stacks: [raw] }).stacks[0];
const geometry = (raw, states = {}, options = {}) => {
  const model = resolveStackModel({
    hass: { states },
    config: normalizedStack(raw, options.card),
    scale: options.scale ?? null,
    componentStates: options.componentStates ?? null,
  });
  return { model, geometry: buildActualStackGeometry({ model, pathPrefix: 'stacks[0]' }) };
};
const proportionalGeometry = (raw, states = {}, options = {}) => {
  const model = resolveStackModel({
    hass: { states },
    config: normalizedStack(raw, options.card),
    scale: options.scale ?? null,
    componentStates: options.componentStates ?? null,
  });
  return { model, geometry: buildProportionalStackGeometry({ model, pathPrefix: 'stacks[0]' }) };
};
const byId = (result, id) => result.segments.find((segment) => segment.id === id);

describe('S3 actual stack geometry', () => {
  it('computes a finite midpoint for a large finite interval', () => {
    const { geometry: result } = geometry({
      mode: 'actual',
      scale: { min: { fixed: 0 }, max: { fixed: 1.6e308 } },
      capacity: { positive: { fixed: 1.6e308 }, negative: { fixed: 0 } },
      components: [
        { name: 'Low', value: { fixed: 1.2e308 } },
        { name: 'High', value: { fixed: 4e307 } },
      ],
    });
    const high = byId(result, 'component:1');
    expect(high).toMatchObject({ valueStart: 1.2e308, valueEnd: 1.6e308 });
    expect(Number.isFinite(high.midValue)).toBe(true);
    expect(high.midValue / 1.4e308).toBeCloseTo(1, 12);
  });

  it('accumulates signed intervals from semantic zero with Available at the outer ends (E1/E5)', () => {
    const { geometry: result } = geometry({
      mode: 'actual',
      scale: { min: -20, max: 80 },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
        { name: 'Available+', available: true },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expect(result.state).toBe('eligible');
    expect(result.segments.map((segment) => segment.id)).toEqual([
      'component:0', 'component:1', 'available:2', 'available:3',
    ]);
    expect(byId(result, 'component:0')).toMatchObject({ side: 'positive', startPct: 20, endPct: 50, painted: true });
    expect(byId(result, 'component:1')).toMatchObject({ side: 'negative', startPct: 10, endPct: 20, painted: true });
    expect(byId(result, 'available:2')).toMatchObject({ side: 'positive', startPct: 50, endPct: 100, clipped: true });
    expect(byId(result, 'available:3')).toMatchObject({ side: 'negative', startPct: 0, endPct: 10 });

    const bipolar = geometry({
      mode: 'actual',
      scale: { min: -20, max: 80 },
      capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Neg', value: { fixed: -5 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    }).geometry;
    expect(byId(bipolar, 'component:0')).toMatchObject({ startPct: 20, endPct: 60 });
    expect(byId(bipolar, 'component:1')).toMatchObject({ startPct: 15, endPct: 20 });
    expect(byId(bipolar, 'available:2')).toMatchObject({ startPct: 0, endPct: 15 });
    expect(bipolar.segments.some((segment) => segment.kind === 'available' && segment.side === 'positive')).toBe(false);
  });

  it('renders no interval for a known zero, an excluded or unknown component, or a wholly off-scale value (E3/E23)', () => {
    const zero = geometry({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'Zero', value: { fixed: 0 } }],
    }, {}, { card: { scale: { min: 0, max: 100 } } }).geometry;
    expect(zero.segments).toHaveLength(0);

    const excluded = geometry({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    }, {}, { componentStates: { 'component:1': 'excluded' } }).geometry;
    expect(excluded.segments).toHaveLength(1);
    expect(excluded.segments[0].id).toBe('component:0');

    const offScale = geometry({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      components: [{ name: 'App', value: { fixed: 10 } }],
    }).geometry;
    expect(offScale.segments).toHaveLength(0);
    expect(offScale.clipped.positive).toBe(true);
    expect(offScale.clipEdges).toEqual(['left']);
    expect(offScale.diagnostics.map((entry) => entry.code)).toContain('stacks.scale.off_scale');
    expect(offScale.diagnostics.find((entry) => entry.code === 'stacks.scale.off_scale'))
      .toMatchObject({ path: 'stacks[0].scale', side: 'positive',
        message: 'The positive composition is entirely outside the visible Scale.' });
  });

  it('keeps a hidden component as an advancing gap and clips only at the Scale (E11/E22)', () => {
    const hidden = geometry({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Hidden', value: { fixed: 40 } },
        { name: 'Shown', value: { fixed: 10 } },
      ],
    }, {}, { componentStates: { 'component:0': 'hidden' } }).geometry;
    expect(byId(hidden, 'component:0')).toMatchObject({ painted: false, hidden: true, startPct: 0, endPct: 40 });
    expect(byId(hidden, 'component:1')).toMatchObject({ painted: true, startPct: 40, endPct: 50 });

    const overflowNoClip = geometry({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 80 } }],
    }).geometry;
    expect(byId(overflowNoClip, 'component:0')).toMatchObject({ startPct: 0, endPct: 80, clipped: false });
    expect(overflowNoClip.overflow.positive).toBe(true);
    expect(overflowNoClip.diagnostics.map((entry) => entry.code)).toContain('stacks.capacity.overflow');
    expect(overflowNoClip.diagnostics.map((entry) => entry.code)).not.toContain('stacks.scale.clipped');

    const clipped = geometry({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }, { name: 'Off Scale', value: { fixed: 20 } }],
    }).geometry;
    expect(byId(clipped, 'component:0')).toMatchObject({ startPct: 0, endPct: 100, clipped: true });
    expect(clipped.clipped.positive).toBe(true);
    expect(clipped.clipEdges).toEqual(['right']);
    expect(clipped.overflow.positive).toBe(true);
    expect(clipped.diagnostics.map((entry) => entry.code)).toEqual([
      'stacks.scale.clipped', 'stacks.capacity.overflow',
    ]);
    expect(clipped.diagnostics[0].sharesCapacityLimit).toBeFalsy();
  });

  it('identifies clipping at a shared capacity edge without absorbing an independent Scale edge', () => {
    const raw = {
      mode: 'actual', scale: { min: -50, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 60 } },
      components: [{ value: { fixed: 150 } }, { value: { fixed: -55 } }],
    };
    expect(geometry(raw).geometry.diagnostics).toMatchObject([
      { code: 'stacks.scale.clipped', side: 'positive', sharesCapacityLimit: true },
      { code: 'stacks.scale.clipped', side: 'negative', sharesCapacityLimit: false },
      { code: 'stacks.capacity.overflow', sides: ['positive'] },
    ]);

    raw.scale.min = 20;
    expect(geometry(raw).geometry.diagnostics).toMatchObject([
      { code: 'stacks.scale.clipped', side: 'positive', sharesCapacityLimit: false },
      { code: 'stacks.scale.off_scale', side: 'negative' },
      { code: 'stacks.capacity.overflow', sides: ['positive'] },
    ]);
  });

  it('mirrors intervals under scale.direction reverse', () => {
    const { geometry: result } = geometry({
      mode: 'actual',
      scale: { min: -20, max: 80, direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expect(byId(result, 'component:0')).toMatchObject({ startPct: 50, endPct: 80 });
    expect(byId(result, 'component:1')).toMatchObject({ startPct: 80, endPct: 90 });
    expect(byId(result, 'available:2')).toMatchObject({ startPct: 90, endPct: 100 });
  });

  it('suppresses composition for incompatible units and numeric overflow (E17/Q22b/E29/E30)', () => {
    const units = geometry({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    }, {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    }).geometry;
    expect(units.state).toBe('suppressed');
    expect(units.reason).toBe('incompatible_units');
    expect(units.segments).toHaveLength(0);

    const span = geometry({
      mode: 'actual',
      scale: { min: -Number.MAX_VALUE, max: Number.MAX_VALUE },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 100 } },
      components: [{ name: 'App', value: { fixed: 1 } }],
    }).geometry;
    expect(span.state).toBe('suppressed');
    expect(span.reason).toBe('numeric_overflow');
    expect(span.diagnostics.find((entry) => entry.code === 'stacks.geometry.numeric_overflow'))
      .toMatchObject({ path: 'stacks[0].geometry' });

    const partial = geometry({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'MaxA', value: { fixed: Number.MAX_VALUE } },
        { name: 'MaxB', value: { fixed: Number.MAX_VALUE } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    }).geometry;
    expect(partial.state).toBe('suppressed');
    expect(partial.reason).toBe('numeric_overflow');
  });

  it('renders a negative-side Available in actual mode (E27 actual portion)', () => {
    const { model, geometry: result } = geometry({
      mode: 'actual',
      scale: { min: -20, max: 80 },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expect(model.components.find((component) => component.name === 'Available-')).toMatchObject({
      signedValue: -20,
      geometryApplicable: true,
    });
    expect(byId(result, 'available:1')).toMatchObject({
      side: 'negative', startPct: 0, endPct: 20, painted: true,
    });
  });
});

describe('S4 proportional stack geometry', () => {
  it('places Available at the outer composition end regardless of declaration order', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Available', available: true },
        { name: 'Load', value: { fixed: 30 } },
      ],
    });
    expect(result.denominator).toBe(100);
    expect(result.segments.map(({ id, startPct, endPct }) => [id, startPct, endPct])).toEqual([
      ['component:1', 0, 30],
      ['available:0', 30, 100],
    ]);
  });

  it('builds the composition shares and denominator (E12)', () => {
    const { model, geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Wired', value: { fixed: 20 } },
        { name: 'Available', available: true },
      ],
    });
    expect(result.state).toBe('eligible');
    expect(result.denominator).toBe(100);
    expect(result.segments.map(({ id, startPct, endPct }) => [id, startPct, endPct])).toEqual([
      ['component:0', 0, 30], ['component:1', 30, 50], ['available:2', 50, 100],
    ]);
    expect(model.quantities).toMatchObject({ value: 50, magnitude: 50, availablePositive: 50 });
    expect(result.incomplete).toBe(false);
    expect(result.invalid).toBe(false);
  });

  it('fills the track with Available while consumption is zero (E13/E14)', () => {
    const full = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'Available', available: true }],
    });
    expect(full.geometry.denominator).toBe(100);
    expect(full.geometry.segments).toHaveLength(1);
    expect(full.geometry.segments[0]).toMatchObject({
      id: 'available:0', startPct: 0, endPct: 100,
    });
    expect(full.model.quantities.value).toBe(0);

    const empty = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [],
    });
    expect(empty.geometry.state).toBe('empty');
    expect(empty.geometry.denominator).toBe(0);
    expect(empty.geometry.segments).toEqual([]);
    expect(empty.geometry.incomplete).toBe(false);
  });

  it('redistributes known shares and marks partial data (E15)', () => {
    const { model, geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Unknown', value: { entity: 'sensor.missing' } },
        { name: 'Available', available: true },
      ],
    }, { 'sensor.missing': state('unavailable') });
    expect(result.denominator).toBe(30);
    expect(result.incomplete).toBe(true);
    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]).toMatchObject({ id: 'component:0', startPct: 0, endPct: 100 });
    expect(model.quantities.value).toBeNull();
  });

  it('classifies known negatives as invalid and excludes them from the denominator (E16)', () => {
    const { model, geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Positive', value: { fixed: 60 } },
        { name: 'Negative', value: { fixed: -10 } },
      ],
    });
    expect(result.invalid).toBe(true);
    expect(result.incomplete).toBe(false);
    expect(result.denominator).toBe(60);
    expect(result.segments).toHaveLength(1);
    expect(result.segments[0]).toMatchObject({ id: 'component:0', startPct: 0, endPct: 100 });
    expect(model.quantities.value).toBeNull();
    expect(model.capacity.positive).toMatchObject({ known: true, value: 100 });
  });

  it('groups consecutive missing and invalid composition positions', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'Missing 1', value: { entity: 'sensor.missing_1' } },
        { name: 'Missing 2', value: { entity: 'sensor.missing_2' } },
        { name: 'Negative', value: { fixed: -10 } },
        { name: 'B', value: { fixed: 20 } },
      ],
    }, {
      'sensor.missing_1': state('unavailable'),
      'sensor.missing_2': state('unavailable'),
    });
    expect(result.denominator).toBe(50);
    expect(result.missingIndicators).toHaveLength(1);
    expect(result.missingIndicators[0]).toMatchObject({
      positionPercent: 60, kind: 'missing',
      componentIndices: [1, 2, 3],
    });
  });

  it('mirrors missing-indicator positions under reverse direction', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      scale: { min: 0, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
        { name: 'B', value: { fixed: 20 } },
      ],
    }, { 'sensor.missing': state('unavailable') });
    expect(result.missingIndicators).toEqual([
      expect.objectContaining({ positionPercent: 40, kind: 'missing' }),
    ]);
  });

  it('does not indicate hidden, excluded, zero, or non-applicable components', () => {
    const hidden = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Hidden', value: { entity: 'sensor.missing' } },
      ],
    }, { 'sensor.missing': state('unavailable') }, {
      componentStates: { 'component:1': 'hidden' },
    });
    expect(hidden.geometry.missingIndicators).toEqual([]);
    expect(hidden.geometry.incomplete).toBe(true);

    const excluded = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Excluded', value: { entity: 'sensor.missing' } },
      ],
    }, { 'sensor.missing': state('unavailable') }, {
      componentStates: { 'component:1': 'excluded' },
    });
    expect(excluded.geometry.missingIndicators).toEqual([]);
    expect(excluded.geometry.incomplete).toBe(false);

    const zero = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Zero', value: { fixed: 0 } },
      ],
    });
    expect(zero.geometry.missingIndicators).toEqual([]);

    const nonApplicable = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { entity: 'sensor.missing_capacity' } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    }, { 'sensor.missing_capacity': state('unavailable') });
    expect(nonApplicable.geometry.missingIndicators).toEqual([]);
    expect(nonApplicable.geometry.incomplete).toBe(false);
  });

  it('keeps an empty track and explains no-usable-composition data', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { entity: 'sensor.missing_capacity' }, negative: { fixed: 0 } },
      components: [{ name: 'Available', available: true }],
    }, {});
    expect(result.denominator).toBe(0);
    expect(result.missingIndicators).toEqual([]);
    expect(result.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: 'stacks.composition.no_usable_data',
        causePath: 'stacks[0].capacity.positive',
        message: 'No shares to display. Remaining capacity cannot be calculated.',
      }),
    ]));

    const negative = { value: { percent: -15 } };
    const positive = { value: { percent: 25 } };
    const capacity = { positive: { entity: 'sensor.limit' }, negative: { entity: 'sensor.debt' } };
    const shares = (components, states) => proportionalGeometry({ mode: 'proportional', capacity, components }, states).geometry;
    expect(shares([negative])).toMatchObject({ incomplete: false, diagnostics: [], segments: [] });
    for (const components of [[negative, positive], [positive, negative]]) {
      expect(shares(components)).toMatchObject({
        incomplete: true, denominator: 0, segments: [],
        diagnostics: [{ path: 'stacks[0].components', causePath: 'stacks[0].capacity.positive' }],
      });
      expect(shares(components, { 'sensor.limit': state(80) })).toMatchObject({
        incomplete: false, denominator: 20, diagnostics: [],
        segments: [{ componentIndex: components.indexOf(positive), startPct: 0, endPct: 100 }],
      });
    }
  });

  it('keeps hidden segments in the denominator as a gap', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Visible', value: { fixed: 30 } },
        { name: 'Hidden', value: { fixed: 20 } },
      ],
    }, {}, { componentStates: { 'component:1': 'hidden' } });
    expect(result.denominator).toBe(50);
    expect(result.incomplete).toBe(false);
    expect(result.segments.map(({ id, startPct, endPct, painted }) => [id, startPct, endPct, painted]))
      .toEqual([['component:0', 0, 60, true], ['component:1', 60, 100, false]]);
  });

  it('resolves capacity and component percentages exactly once (E19)', () => {
    const { model, geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { percent: 150 }, negative: { fixed: 0 } },
      components: [{ name: 'Share', value: { percent: 50 } }],
    });
    expect(model.capacity.positive.value).toBe(150);
    expect(model.components[0].signedValue).toBe(75);
    expect(result.denominator).toBe(75);
    expect(result.segments[0]).toMatchObject({ startPct: 0, endPct: 100 });
  });

  it('does not mark geometry partial for an unknown non-applicable negative-side Available (D27)', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { entity: 'sensor.negative_capacity' } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    }, { 'sensor.negative_capacity': state('unavailable') });
    expect(result.incomplete).toBe(false);
    expect(result.denominator).toBe(30);
  });

  it('excludes Available from the denominator when Excluded and keeps quantities unchanged (E28)', () => {
    const raw = {
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'B', value: { fixed: 20 } },
        { name: 'Available', available: true },
      ],
    };
    const included = proportionalGeometry(raw);
    const excluded = proportionalGeometry(raw, {}, {
      componentStates: { 'component:2': 'excluded' },
    });
    expect(included.geometry.denominator).toBe(100);
    expect(excluded.geometry.denominator).toBe(50);
    expect(excluded.geometry.segments.map(({ startPct, endPct }) => [startPct, endPct]))
      .toEqual([[0, 60], [60, 100]]);
    expect(excluded.model.quantities).toMatchObject({
      value: 50, availablePositive: 50, utilizationPositive: 50,
    });
  });

  it('omits negative-side Available from proportional geometry (E27)', () => {
    const { model, geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'B', value: { fixed: 20 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expect(result.denominator).toBe(50);
    expect(result.segments.every((segment) => segment.id !== 'available:2')).toBe(true);
    expect(model.quantities.availableNegative).toBe(20);
    expect(result.incomplete).toBe(false);
  });

  it('suppresses incompatible-unit composition and restores it with an explicit unit (E17/E18)', () => {
    const raw = {
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    };
    const states = {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    };
    const blocked = proportionalGeometry(raw, states);
    expect(blocked.geometry.state).toBe('suppressed');
    expect(blocked.geometry.reason).toBe('incompatible_units');
    expect(blocked.geometry.segments).toEqual([]);
    expect(blocked.model.components.every((component) => component.known)).toBe(true);

    const fixed = proportionalGeometry({ ...raw, formatting: { unit: 'kWh' } }, states);
    expect(fixed.geometry.state).toBe('eligible');
    expect(fixed.geometry.denominator).toBe(15);
    expect(fixed.geometry.segments).toHaveLength(2);
  });

  it('mirrors composition shares under reverse direction', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      scale: { min: 0, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'B', value: { fixed: 70 } },
      ],
    });
    expect(result.segments.map(({ startPct, endPct }) => [startPct, endPct]))
      .toEqual([[70, 100], [0, 70]]);
  });

  it('suppresses proportional arithmetic and keeps the model overflow state (Q29)', () => {
    const { geometry: result } = proportionalGeometry({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: Number.MAX_VALUE } },
        { name: 'B', value: { fixed: Number.MAX_VALUE } },
      ],
    });
    expect(result.state).toBe('suppressed');
    expect(result.reason).toBe('numeric_overflow');
    expect(result.segments).toEqual([]);
    expect(result.denominator).toBeNull();
  });
});

describe('automatic Component sorting from semantic zero', () => {
  const order = (result, side = 'positive') => result.segments.filter(s => s.side === side)
    .sort((a, b) => Math.abs(a.valueStart ?? a.shareStart) - Math.abs(b.valueStart ?? b.shareStart))
    .map(s => s.componentIndex);
  const bipolar = {
    mode: 'actual', scale: { min: -50, max: 50, direction: 'reverse' },
    components: [
      { name: 'Zone 10', value: 2 }, { name: 'Zone 2', value: -10 },
      { name: 'zone 2', value: 10 }, { name: 'Zone 10', value: -2 },
      { name: 'ZONE 2', value: 10 }, { name: 'ZONE 10', value: -2 },
      { available: true, side: 'negative' }, { available: true },
    ],
  };
  it.each([
    ['name', 'asc', [2, 4, 0], [1, 3, 5]],
    ['name', 'desc', [0, 2, 4], [3, 5, 1]],
    ['value', 'asc', [0, 2, 4], [1, 3, 5]],
    ['value', 'desc', [2, 4, 0], [3, 5, 1]],
    ['abs_value', 'asc', [0, 2, 4], [3, 5, 1]],
    ['abs_value', 'desc', [2, 4, 0], [1, 3, 5]],
  ])('uses %s %s with stable ties, mirrored projection and fixed Available', (by, direction, positive, negative) => {
    const manual = geometry(bipolar).model;
    const { model, geometry: result } = geometry({ ...bipolar, sort: { by, direction } });
    expect(order(result)).toEqual([...positive, 7]);
    expect(order(result, 'negative')).toEqual([...negative, 6]);
    expect(byId(result, 'component:' + positive[0]).endPct).toBe(50);
    expect(byId(result, 'component:' + negative[0]).startPct).toBe(50);
    expect(model.components).toEqual(manual.components);
    expect(model.quantities).toEqual(manual.quantities);
    expect(model.sortKeys).toEqual(manual.sortKeys);
  });

  it('resolves reservations against current membership and reports original indices on both sides', () => {
    const raw = { mode: 'actual', scale: { min: -50, max: 50 }, sort: { by: 'abs_value' },
      components: [null, { value: 'sensor.moving', position: 'first' }, { value: 4, position: 1 },
        { value: 7, position: 3 }, { value: -8, position: 'last' }, { value: -12 }, { available: true }] };
    const read = (v, componentStates, sort = raw.sort) =>
      geometry({ ...raw, sort }, { 'sensor.moving': state(v) }, { componentStates }).geometry;
    const warnings = result => result.diagnostics.map(({ code, path }) => [code, path]);
    const start = read(2);
    expect(order(start)).toEqual([2, 1, 3, 6]);
    expect(warnings(start)).toEqual([1, 2].map(i => ['position.duplicate', 'stacks[0].components[' + i + '].position']));
    const moved = read(-2);
    expect(order(moved)).toEqual([2, 3, 6]);
    expect(order(moved, 'negative')).toEqual([1, 5, 4]);
    expect(warnings(moved)).toEqual([['position.out_of_range', 'stacks[0].components[3].position']]);
    expect(order(read(-2, { 'component:1': 'hidden' }), 'negative')).toEqual([1, 5, 4]);
    expect(order(read(-2, { 'component:1': 'excluded' }), 'negative')).toEqual([5, 4]);
    for (const v of [0, 'unavailable']) {
      expect(order(read(v), 'negative')).toEqual([5, 4]);
      expect(warnings(read(v))).toEqual(warnings(moved));
    }
    const disabled = read(-2, {}, null);
    expect(order(disabled, 'negative')).toEqual([1, 4, 5]);
    expect(warnings(disabled)).toEqual([]);
  });

  it('frees last/number collisions and ignores Available claims outside the consumption slots', () => {
    const { geometry: result } = geometry({ mode: 'actual', sort: { by: 'value' }, components: [
      { available: true, position: 'first' }, { value: 3, position: 'last' },
      { value: 4, position: 3 }, { value: 2, position: 'first' },
    ] });
    expect(order(result)).toEqual([3, 2, 1, 0]);
    expect(result.diagnostics.map(d => d.code)).toEqual(['position.duplicate', 'position.duplicate']);
  });

  it.each(['asc', 'desc'])('places unknown proportional keys last %s without changing membership or shares', direction => {
    const raw = { mode: 'proportional', sort: { by: 'value', direction }, capacity: { positive: 100 },
      components: [{ value: -5 }, { value: 10 }, { value: 'sensor.missing' }, { value: 30 }, { value: 0 },
        { value: 90, position: 'first' }, { value: 20, position: 2 }] };
    const { geometry: result, model } = proportionalGeometry(raw, {}, {
      componentStates: { 'component:5': 'excluded', 'component:6': 'hidden' },
    });
    expect(order(result)).toEqual(direction === 'asc' ? [1, 6, 3] : [3, 6, 1]);
    expect(result).toMatchObject({ denominator: 60, incomplete: true, invalid: true });
    expect(byId(result, 'component:6')).toMatchObject({ painted: false, hidden: true });
    expect(result.missingIndicators).toMatchObject([{ componentIndices: [0, 2], scalePercent: 100 }]);
    expect(model.components.map(c => c.sortKeys.value)).toEqual([null, 10, null, 30, 0, null, 20]);
  });

  it('keeps a named status cue from consuming a reserved interval', () => {
    const raw = { mode: 'proportional', sort: { by: 'name' }, components: [
      { name: 'A', value: 'sensor.missing' }, { name: 'Z', value: 30, position: 'last' },
      { name: 'C', value: 20 }, { name: 'B', value: 10 },
    ] };
    const { geometry: result } = proportionalGeometry(raw);
    expect(order(result)).toEqual([3, 2, 1]);
    expect(result.missingIndicators).toMatchObject([{ componentIndices: [0], scalePercent: 0 }]);
  });

  it('orders unnamed Components by their Legend labels and respects HA locale changes', () => {
    const config = normalizedStack({ mode: 'actual', sort: { by: 'name' }, components: [
      { value: 'sensor.room10' }, { value: 'sensor.room2' }, { name: 'Zulu', value: 1 }, { name: 'Åland', value: 1 },
    ] });
    const read = language => {
      const hass = { locale: { language }, states: { 'sensor.room10': state(1), 'sensor.room2': state(1) } };
      return order(buildActualStackGeometry({ model: resolveStackModel({ config, hass }) }));
    };
    expect(read('en')).toEqual([3, 1, 0, 2]);
    expect(read('sv')).toEqual([1, 0, 2, 3]);
  });

  it('keeps proportional Available outermost, preserves input precision and suppresses mixed units', () => {
    const raw = { mode: 'proportional', sort: { by: 'value' }, capacity: { positive: 100 },
      components: [{ available: true }, { value: 'sensor.a' }, { value: 'sensor.b' }, { value: 1, position: 'last' }] };
    const run = unit => proportionalGeometry(raw, { 'sensor.a': state(4.001, { unit_of_measurement: 'W' }),
      'sensor.b': state(4.002, { unit_of_measurement: unit }) });
    const good = run('W');
    expect(order(good.geometry)).toEqual([2, 1, 3, 0]);
    expect(good.geometry.denominator).toBeCloseTo(100);
    const mixed = run('V');
    expect(mixed.geometry).toMatchObject({ state: 'suppressed', segments: [] });
    expect(mixed.model.components.map(c => c.sortKeys.value)).toEqual([null, 4.001, 4.002, 1]);
  });
});

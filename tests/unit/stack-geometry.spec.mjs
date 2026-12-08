import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { resolveStackModel } from '../../src/view-model/stack-quantities.js';
import { buildActualStackGeometry } from '../../src/view-model/stack-geometry.js';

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
      .toMatchObject({ path: 'stacks[0].scale', side: 'positive' });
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
      components: [{ name: 'App', value: { fixed: 120 } }],
    }).geometry;
    expect(byId(clipped, 'component:0')).toMatchObject({ startPct: 0, endPct: 100, clipped: true });
    expect(clipped.clipped.positive).toBe(true);
    expect(clipped.clipEdges).toEqual(['right']);
    expect(clipped.overflow.positive).toBe(true);
    expect(clipped.diagnostics.map((entry) => entry.code)).toEqual(expect.arrayContaining([
      'stacks.scale.clipped', 'stacks.capacity.overflow',
    ]));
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

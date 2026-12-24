import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import {
  UNDEFINED_OVERFLOW,
  resolveStackModel,
  selectStackQuantity,
  stackQuantityField,
} from '../../src/view-model/stack-quantities.js';
import { STACK_QUANTITIES } from '../../src/config/stack.js';

const state = (value, attributes = {}) => ({ state: String(value), attributes });
const hassOf = (states) => ({ states });

const normalizedStack = (raw, card = {}) => normalizeCardConfig({ ...card, stacks: [raw] }).stacks[0];

const resolve = (raw, states = {}, options = {}) => resolveStackModel({
  hass: hassOf(states),
  config: normalizedStack(raw),
  ...options,
});

const component = (model, name) => model.components.find((entry) => entry.name === name);
const diagnosticCodes = (model) => model.diagnostics.map((entry) => entry.code);

function expectQuantities(model, expected) {
  for (const [key, value] of Object.entries(expected)) {
    expect(model.quantities[key], key).toEqual(value);
  }
}

function expectNoNonFinite(model) {
  for (const [key, value] of Object.entries(model.quantities)) {
    if (typeof value === 'number') expect(Number.isFinite(value), `quantity ${key}`).toBe(true);
  }
  for (const [key, value] of Object.entries(model.sortKeys)) {
    if (typeof value === 'number') expect(Number.isFinite(value), `sort key ${key}`).toBe(true);
  }
  expect(model.partialSums.positive === null || Number.isFinite(model.partialSums.positive)).toBe(true);
  expect(model.partialSums.negative === null || Number.isFinite(model.partialSums.negative)).toBe(true);
}

describe('Q1–Q4: component sources, precedence, side and Available', () => {
  it('resolves fixed, entity, attribute and percent sources', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'Fixed', value: { fixed: 12 } },
        { name: 'Entity', value: { entity: 'sensor.b' } },
        { name: 'Attribute', value: { entity: { id: 'sensor.c', attribute: 'max' } } },
        { name: 'Percent', value: { percent: 50 } },
      ],
    }, {
      'sensor.b': state(10),
      'sensor.c': state(0, { max: 5 }),
    });
    expectQuantities(model, { value: 77, abs_value: 77, magnitude: 77 });
    expect(component(model, 'Entity').signedValue).toBe(10);
    expect(component(model, 'Attribute').signedValue).toBe(5);
    expect(component(model, 'Percent').signedValue).toBe(50);
  });

  it('keeps the strict parse and stops a failed parse before conversion', () => {
    const model = resolve({
      mode: 'actual',
      components: [
        { name: 'Text', value: { entity: 'sensor.text' } },
        { name: 'BadPercent', value: { percent: '50%' } },
        { name: 'Negative', value: { fixed: -5 } },
      ],
    }, { 'sensor.text': state('12 kWh') });
    expect(component(model, 'Text').known).toBe(false);
    expect(component(model, 'Text').signedValue).toBeNull();
    expect(component(model, 'BadPercent').known).toBe(false);
    expect(component(model, 'BadPercent').signedValue).toBeNull();
    expect(component(model, 'Negative').signedValue).toBe(-5);
    expect(model.quantities.value).toBeNull();
  });

  it('uses the authored source precedence from S1', () => {
    const model = resolve({
      mode: 'actual',
      components: [{ name: 'App', value: { entity: 'sensor.app', fixed: 99 } }],
    }, { 'sensor.app': state(10) });
    expect(component(model, 'App').sourceKind).toBe('entity');
    expect(component(model, 'App').signedValue).toBe(10);
  });

  it('derives side from the resolved value and ignores a configured side', () => {
    const model = resolve({
      mode: 'actual',
      components: [{ name: 'App', value: { fixed: -5 }, side: 'positive' }],
    });
    expect(component(model, 'App').side).toBe('negative');
    expect(component(model, 'App').signedValue).toBe(-5);
  });

  it('supports Available default and negative sides with one per side', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Neg', value: { fixed: -5 } },
        { name: 'Available+', available: true },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    const positive = component(model, 'Available+');
    const negative = component(model, 'Available-');
    expect(positive.side).toBe('positive');
    expect(positive.availableMagnitude).toBe(60);
    expect(negative.side).toBe('negative');
    expect(negative.availableMagnitude).toBe(15);
    expectQuantities(model, { availablePositive: 60, availableNegative: 15, available: 75 });
  });
});

describe('Q5–Q8: percentages and capacity overrides', () => {
  it('resolves a negative component percent against the negative capacity', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [{ name: 'Cache', value: { percent: -50 } }],
    });
    expect(component(model, 'Cache').signedValue).toBe(-10);
    expect(component(model, 'Cache').side).toBe('negative');
  });

  it('turns a nonzero percent against zero capacity into a known zero', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'Cache', value: { percent: -50 } }],
    });
    const cache = component(model, 'Cache');
    expect(cache.known).toBe(true);
    expect(cache.signedValue).toBe(0);
    expect(cache.side).toBe('none');
    expect(model.completeness.contribution).toBe(true);
    expect(model.overflow.negative).toBe(false);
    expectQuantities(model, { utilizationNegative: 0, value: 0 });
  });

  it('applies capacity and component percentages exactly once, including a scale change', () => {
    const first = resolveStackModel({
      hass: hassOf({}),
      scale: { min: 0, max: 100, direction: 'normal' },
      config: normalizedStack({
        mode: 'actual',
        capacity: { positive: { percent: 150 } },
        components: [{ name: 'Cache', value: { percent: 50 } }],
      }),
    });
    expect(first.capacity.positive.value).toBe(150);
    expect(component(first, 'Cache').signedValue).toBe(75);

    const second = resolveStackModel({
      hass: hassOf({}),
      scale: { min: 0, max: 200, direction: 'normal' },
      config: normalizedStack({
        mode: 'actual',
        capacity: { positive: { percent: 150 } },
        components: [{ name: 'Cache', value: { percent: 50 } }],
      }),
    });
    expect(second.capacity.positive.value).toBe(300);
    expect(component(second, 'Cache').signedValue).toBe(150);
  });

  it('falls back to the Scale-derived capacity for static-invalid overrides', () => {
    for (const positive of [{ fixed: 'abc' }, { fixed: -5 }, { fixed: Infinity }, { percent: -5 }]) {
      const model = resolve({
        mode: 'actual',
        capacity: { positive },
        components: [{ name: 'App', value: { fixed: 10 } }],
      });
      expect(model.capacity.positive.known).toBe(true);
      expect(model.capacity.positive.value).toBe(100);
    }
  });
});

describe('Q9–Q13: capacity recovery and per-quantity independence', () => {
  it('leaves a runtime capacity override unresolved without a fallback', () => {
    for (const budgetState of [undefined, state('unavailable'), state('abc'), state('-5'), state('1e999')]) {
      const states = budgetState === undefined ? {} : { 'sensor.budget': budgetState };
      const model = resolve({
        mode: 'actual',
        capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 20 } },
        components: [
          { name: 'App', value: { fixed: 10 } },
          { name: 'Cache', value: { percent: 50 } },
          { name: 'Neg', value: { fixed: -5 } },
        ],
      }, states);
      expect(model.capacity.positive.known).toBe(false);
      expect(model.capacity.positive.value).toBeNull();
      expect(model.capacity.aggregate).toBeNull();
      expect(component(model, 'Cache').known).toBe(false);
      expect(component(model, 'App').known).toBe(true);
      expectQuantities(model, {
        value: null,
        capacityPositive: null,
        capacityNegative: 20,
        availableNegative: null,
        utilizationNegative: null,
        utilization: null,
      });
      expect(diagnosticCodes(model)).toContain('stacks.capacity.unresolved');
    }
  });

  it('distinguishes a resolved zero capacity from an unresolved one', () => {
    const zero = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      components: [],
    });
    expect(zero.capacity.positive).toMatchObject({ known: true, value: 0 });
    expect(zero.quantities.capacity).toBe(0);
    expect(zero.quantities.utilization).toBe(0);

    const unresolved = resolve({
      mode: 'actual',
      capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 0 } },
      components: [],
    });
    expect(unresolved.capacity.positive.known).toBe(false);
    expect(unresolved.quantities.capacity).toBeNull();
    expect(unresolved.quantities.utilization).toBeNull();
  });

  it('keeps a resolved capacity known when an included component is unknown', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expectQuantities(model, {
      value: null,
      abs_value: null,
      magnitude: null,
      capacity: 120,
      available: null,
      utilization: null,
    });
    expect(model.completeness.contribution).toBe(false);
  });

  it('keeps known contributions when only the opposite capacity side is unresolved', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    });
    expectQuantities(model, {
      value: 35,
      abs_value: 35,
      magnitude: 45,
      capacity: null,
      capacityPositive: null,
      capacityNegative: 20,
      availablePositive: null,
      availableNegative: 15,
      available: null,
      utilizationPositive: null,
      utilizationNegative: 25,
      utilization: null,
    });
    expect(model.overflow).toEqual({ positive: null, negative: false, aggregate: null });
  });

  it('makes a percent component unknown when its capacity side is unresolved', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Cache', value: { percent: 50 } },
      ],
    });
    expect(component(model, 'Cache').known).toBe(false);
    expect(component(model, 'Cache').sourceState).toBe('capacity_unresolved');
    expect(model.completeness.contribution).toBe(false);
    expect(model.quantities.value).toBeNull();
  });
});

describe('Q14–Q15: Excluded and Hidden', () => {
  it('lets an excluded unknown component affect nothing', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    }, {}, { componentStates: { 'component:1': 'excluded' } });
    expect(model.completeness.contribution).toBe(true);
    expectQuantities(model, { value: 40, magnitude: 40, capacity: 100, availablePositive: 60, utilizationPositive: 40 });
    expect(component(model, 'Missing').included).toBe(false);
  });

  it('keeps a hidden component in the calculation but not painted', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Wired', value: { fixed: 10 } },
      ],
    }, {}, { componentStates: { 'component:0': 'hidden' } });
    const hidden = component(model, 'App');
    expect(hidden.visible).toBe(false);
    expect(hidden.included).toBe(true);
    expect(hidden.contributes).toBe(true);
    expect(hidden.paintable).toBe(false);
    expectQuantities(model, { value: 50, magnitude: 50, availablePositive: 50, utilizationPositive: 50 });
  });
});

describe('Q19–Q21: proportional negatives, zero capacity and mode-aware overflow', () => {
  it('treats a proportional known negative as an invalid contribution', () => {
    const raw = {
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
      ],
    };
    const model = resolve(raw);
    const negative = component(model, 'Neg');
    expect(negative.known).toBe(true);
    expect(negative.modeValid).toBe(false);
    expect(negative.contributes).toBe(false);
    expect(negative.signedValue).toBe(-10);
    expect(negative.sortKeys).toEqual({ name: 'Neg', value: null, abs_value: null });
    expect(model.completeness.contribution).toBe(false);
    expectQuantities(model, { value: null, magnitude: null, utilization: null, capacity: 120 });
    expect(model.overflow.positive).toBe(false);
    expect(diagnosticCodes(model)).toContain('stacks.component.negative_proportional');

    const excluded = resolve(raw, {}, { componentStates: { 'component:1': 'excluded' } });
    expect(excluded.completeness.contribution).toBe(true);
    expect(excluded.quantities.value).toBe(30);
  });

  it('recovers a proportional negative automatically when it becomes valid', () => {
    const recovered = resolve({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: 10 } },
      ],
    });
    expect(recovered.completeness.contribution).toBe(true);
    expect(recovered.quantities.value).toBe(40);
    expect(diagnosticCodes(recovered)).not.toContain('stacks.component.negative_proportional');
  });

  it('uses UNDEFINED_OVERFLOW only for a complete zero-capacity load', () => {
    const complete = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 12 } }],
    });
    expectQuantities(complete, {
      value: 12,
      magnitude: 12,
      availablePositive: 0,
      utilizationPositive: UNDEFINED_OVERFLOW,
      utilization: UNDEFINED_OVERFLOW,
    });
    expect(complete.overflow.positive).toBe(true);

    const incomplete = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 12 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expectQuantities(incomplete, {
      value: null,
      availablePositive: null,
      utilizationPositive: null,
      utilization: null,
    });
    expect(incomplete.overflow.positive).toBe(true);
  });

  it('lets UNDEFINED_OVERFLOW dominate an unknown opposite side', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { entity: 'sensor.budget' } },
      components: [{ name: 'App', value: { fixed: 12 } }],
    });
    expectQuantities(model, {
      utilizationPositive: UNDEFINED_OVERFLOW,
      utilizationNegative: null,
      utilization: UNDEFINED_OVERFLOW,
    });
    expect(model.overflow).toEqual({ positive: true, negative: null, aggregate: true });
  });

  it('proves overflow with unknown data in the mode-aware way (Q21)', () => {
    const trueCase = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 12 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expect(trueCase.overflow.positive).toBe(true);

    const proportionalFalse = resolve({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [{ name: 'Missing', value: { entity: 'sensor.missing' } }],
    });
    expect(proportionalFalse.overflow.negative).toBe(false);

    const unknownCase = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expect(unknownCase.overflow.positive).toBeNull();

    const negativeKnownSide = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { entity: 'sensor.budget' } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Cache', value: { percent: -50 } },
      ],
    });
    expect(negativeKnownSide.overflow.negative).toBeNull();
    expect(negativeKnownSide.overflow.positive).toBe(false);

    const availableProof = {
      mode: 'actual',
      scale: { min: 0, max: 1, direction: 'normal' },
      capacity: { positive: { fixed: 0.9 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 0.3 } },
        { name: 'Available', available: true },
      ],
    };
    const includedAvailable = resolve(availableProof);
    expect(includedAvailable.overflow.positive).toBe(false);
    expect(includedAvailable.quantities.utilizationPositive).toBeCloseTo(33.33333333333333, 10);
    const excludedAvailable = resolve(availableProof, {}, { componentStates: { 'component:1': 'excluded' } });
    expect(excludedAvailable.overflow.positive).toBe(false);
    expect(excludedAvailable.quantities.utilizationPositive).toBeCloseTo(33.33333333333333, 10);
  });
});

describe('Q22a: unit compatibility (quantity portion)', () => {
  it('suppresses aggregates, Available, utilization and overflow for incompatible units', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    }, {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    });
    expect(model.units.compatible).toBe(false);
    expect(model.geometryEligible).toBe(false);
    expect(model.geometry.state).toBe('suppressed');
    expectQuantities(model, {
      value: null,
      abs_value: null,
      magnitude: null,
      capacity: 100,
      available: null,
      utilization: null,
    });
    expect(model.overflow).toEqual({ positive: null, negative: null, aggregate: null });
    expect(component(model, 'Energy').signedValue).toBe(10);
    expect(component(model, 'Energy').unit).toBe('kWh');
    expect(component(model, 'Power').unit).toBe('kW');
    expect(diagnosticCodes(model)).toContain('stacks.units.incompatible');
  });

  it('restores aggregates with an explicit formatting unit without converting values', () => {
    const model = resolve({
      mode: 'actual',
      formatting: { unit: 'kWh' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    }, {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    });
    expect(model.units.compatible).toBe(true);
    expect(model.effectiveUnit).toBe('kWh');
    expectQuantities(model, { value: 15, magnitude: 15, capacity: 100, availablePositive: 85, utilizationPositive: 15 });
    expect(diagnosticCodes(model)).not.toContain('stacks.units.incompatible');

    // Reuse the same normalized Card source throughout loss and recovery.
    for (const mode of ['actual', 'proportional']) {
      const config = normalizedStack({ mode, components: [
        { name: 'Energy', value: 'sensor.energy' }, { name: 'Power', value: 'sensor.power' },
      ] }, { formatting: { unit: { entity: 'sensor.symbol' } } });
      for (const symbol of ['J', 'unavailable', 'mJ']) {
        const live = resolveStackModel({ config, hass: hassOf({
          'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
          'sensor.power': state(5, { unit_of_measurement: 'kW' }),
          'sensor.symbol': state(symbol),
        }) });
        const explicit = symbol !== 'unavailable';
        expect(live.geometryEligible).toBe(explicit);
        expect(live.declaredUnit).toBe(explicit ? symbol : null);
        expect(live.quantities.value).toBe(explicit ? 15 : null);
        expect(live.units.distinct).toEqual(['kWh', 'kW']);
      }
    }
  });

  it('includes Hidden but not Excluded components in compatibility', () => {
    const raw = {
      mode: 'actual',
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    };
    const states = {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    };
    const hidden = resolve(raw, states, { componentStates: { 'component:1': 'hidden' } });
    expect(hidden.units.compatible).toBe(false);
    const excluded = resolve(raw, states, { componentStates: { 'component:1': 'excluded' } });
    expect(excluded.units.compatible).toBe(true);
  });
});

describe('Q25: twelve quantities and selection', () => {
  const raw = {
    mode: 'actual',
    capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
    components: [
      { name: 'App', value: { fixed: 30 } },
      { name: 'Neg', value: { fixed: -10 } },
      { name: 'Available', available: true },
    ],
  };

  it('exposes all twelve quantities with the documented values', () => {
    const model = resolve(raw);
    expectQuantities(model, {
      value: 20,
      abs_value: 20,
      magnitude: 40,
      capacity: 120,
      capacityPositive: 100,
      capacityNegative: 20,
      available: 80,
      availablePositive: 70,
      availableNegative: 10,
      utilization: 50,
      utilizationPositive: 30,
      utilizationNegative: 50,
    });
    for (const quantity of STACK_QUANTITIES) {
      expect(stackQuantityField(quantity)).not.toBeUndefined();
      expect(selectStackQuantity(model, quantity)).toEqual(model.quantities[stackQuantityField(quantity)]);
    }
  });

  it('defaults to value and does not change calculations when selecting another quantity', () => {
    const bipolar = resolve({ ...raw, scale: { min: -20, max: 100 } });
    expect(bipolar.displayQuantity).toBe('value');
    expect(selectStackQuantity(bipolar)).toBe(20);
    expect(selectStackQuantity(bipolar, 'value_capacity')).toEqual([20, 120]);
    const model = resolve({ ...raw, display: { quantity: 'utilization.negative' } });
    expect(model.displayQuantity).toBe('utilization.negative');
    expect(selectStackQuantity(model)).toBe(50);
    const before = JSON.stringify(model.quantities);
    selectStackQuantity(model, 'capacity.positive');
    expect(JSON.stringify(model.quantities)).toBe(before);
  });

  it.each([
    ['explicit positive', { positive: { fixed: 100 } }, {}, [35, 100]],
    ['implicit positive', {}, {}, 35],
    ['implicit with explicit display', {}, { display: { quantity: 'value_capacity' } }, [35, 100]],
    ['explicit value', { positive: { fixed: 100 } }, { display: { quantity: 'value' } }, 35],
    ['invalid display', { positive: { fixed: 100 } }, { display: { quantity: 'invalid' } }, 35],
    ['inapplicable negative', { negative: { fixed: 100 } }, {}, 35],
    ['invalid override', { positive: { fixed: -100 } }, {}, 35],
    ['runtime unavailable', { positive: { entity: 'sensor.missing' } }, {}, [35, null]],
    ['explicit zero', { positive: { fixed: 0 } }, {}, [35, 0]],
    ['explicit percent', { positive: '50%' }, {}, [35, 50]],
    ['explicit negative', { negative: { fixed: 70 } }, { scale: { min: -100, max: 0 } }, [35, 70]],
    ['proportional on bipolar Scale', { positive: { fixed: 50 } }, { mode: 'proportional', scale: { min: -30, max: 100 } }, [35, 50]],
  ])('selects the adaptive presentation for %s', (_name, capacity, overrides, expected) => {
    const model = resolve({
      mode: 'actual', capacity, components: [{ value: { fixed: 35 } }], ...overrides,
    });
    expect(selectStackQuantity(model)).toEqual(expected);
  });

  it('never falls back when the selected quantity is unavailable', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'Missing', value: { entity: 'sensor.missing' } }],
      display: { quantity: 'magnitude' },
    });
    expect(selectStackQuantity(model, 'magnitude')).toBeNull();
    expect(selectStackQuantity(model, 'value')).toBeNull();
  });
});

describe('Q26: quantity finite arithmetic, isolation and recovery', () => {
  it('leaves a capacity percent whose current product is non-finite unresolved, then recovers', () => {
    const raw = {
      mode: 'actual',
      capacity: { positive: { percent: 200 }, negative: { fixed: 0 } },
      components: [{ name: 'Cache', value: { percent: 50 } }],
    };
    const overflow = resolveStackModel({
      hass: hassOf({}),
      scale: { min: 0, max: Number.MAX_VALUE, direction: 'normal' },
      config: normalizedStack(raw),
    });
    expect(overflow.capacity.positive.known).toBe(false);
    expect(overflow.capacity.positive.value).toBeNull();
    expect(component(overflow, 'Cache').known).toBe(false);
    expect(overflow.quantities.value).toBeNull();
    expect(diagnosticCodes(overflow)).toContain('stacks.capacity.numeric_overflow');

    const recovered = resolveStackModel({
      hass: hassOf({}),
      scale: { min: 0, max: 100, direction: 'normal' },
      config: normalizedStack(raw),
    });
    expect(recovered.capacity.positive.value).toBe(200);
    expect(component(recovered, 'Cache').signedValue).toBe(100);
  });

  it('isolates a positive partial-sum overflow from finite negative-side quantities', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'MaxA', value: { fixed: Number.MAX_VALUE } },
        { name: 'MaxB', value: { fixed: Number.MAX_VALUE } },
        { name: 'Neg', value: { fixed: -5 } },
        { name: 'Free', available: true },
      ],
    });
    expect(model.completeness.contribution).toBe(true);
    expectQuantities(model, {
      value: null,
      abs_value: null,
      magnitude: null,
      capacity: 120,
      capacityPositive: 100,
      capacityNegative: 20,
      availablePositive: null,
      availableNegative: 15,
      available: null,
      utilizationPositive: null,
      utilizationNegative: 25,
      utilization: null,
    });
    expect(model.overflow).toEqual({ positive: true, negative: false, aggregate: true });
    expect(model.geometry).toEqual({ state: 'suppressed', mode: 'actual', reason: 'numeric_overflow' });
    expect(model.partialSums).toEqual({ positive: null, negative: 5 });
    expect(component(model, 'Free').known).toBe(false);
    expect(model.diagnostics.map(issue => issue.field)).toEqual(['partial']);
    expect(model.partialOverflow).toEqual({ positive: true, negative: false });
    expect(diagnosticCodes(model)).toContain('stacks.quantity.numeric_overflow');
    expectNoNonFinite(model);

    const recovered = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'MaxA', value: { fixed: 10 } },
        { name: 'MaxB', value: { fixed: 5 } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    });
    expectQuantities(recovered, { value: 10, magnitude: 20, availableNegative: 15, utilizationNegative: 25 });
    expect(recovered.overflow).toEqual({ positive: false, negative: false, aggregate: false });
  });

  it('returns null rather than UNDEFINED_OVERFLOW for a non-finite utilization quotient', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: Number.MIN_VALUE }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 1 } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    });
    expectQuantities(model, {
      value: -4,
      abs_value: 4,
      magnitude: 6,
      availablePositive: 0,
      availableNegative: 15,
      available: 15,
      utilizationPositive: null,
      utilizationNegative: 25,
      utilization: null,
    });
    expect(model.quantities.utilizationPositive).not.toBe(UNDEFINED_OVERFLOW);
    expect(model.geometry).toEqual({ state: 'eligible', mode: 'actual', reason: null });
    expect(model.overflow.positive).toBe(true);
    expect(diagnosticCodes(model)).toContain('stacks.quantity.numeric_overflow');
    expectNoNonFinite(model);

    const recovered = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 1 } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    });
    expectQuantities(recovered, { utilizationPositive: 1, utilizationNegative: 25, utilization: 25 });
  });

  it('isolates a negative partial-sum overflow from finite positive-side quantities', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 5 } },
        { name: 'MaxA', value: { fixed: -Number.MAX_VALUE } },
        { name: 'MaxB', value: { fixed: -Number.MAX_VALUE } },
      ],
    });
    expect(model.completeness.contribution).toBe(true);
    expectQuantities(model, {
      value: null,
      abs_value: null,
      magnitude: null,
      availablePositive: 95,
      availableNegative: null,
      available: null,
      utilizationPositive: 5,
      utilizationNegative: null,
      utilization: null,
    });
    expect(model.overflow).toEqual({ positive: false, negative: true, aggregate: true });
    expect(model.geometry).toEqual({ state: 'suppressed', mode: 'actual', reason: 'numeric_overflow' });
    expect(model.partialOverflow).toEqual({ positive: false, negative: true });
    expectNoNonFinite(model);
  });

  it('stops a component percentage whose product is non-finite before it can become a value', () => {
    const overflow = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: Number.MAX_VALUE }, negative: { fixed: 0 } },
      components: [{ name: 'Cache', value: { percent: 1e308 } }],
    });
    expect(overflow.capacity.positive.known).toBe(true);
    expect(component(overflow, 'Cache').known).toBe(false);
    expect(component(overflow, 'Cache').sourceState).toBe('numeric_overflow');
    expect(overflow.completeness.contribution).toBe(false);
    expect(overflow.quantities.value).toBeNull();
    expect(diagnosticCodes(overflow)).toContain('stacks.component.numeric_overflow');
    expectNoNonFinite(overflow);

    const recovered = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'Cache', value: { percent: 50 } }],
    });
    expect(component(recovered, 'Cache').signedValue).toBe(50);
    expect(recovered.quantities.value).toBe(50);
  });

  it('lets UNDEFINED_OVERFLOW dominate null when a utilization division fails', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: Number.MIN_VALUE }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 1 } },
        { name: 'Neg', value: { fixed: -5 } },
      ],
    });
    expectQuantities(model, {
      value: -4,
      magnitude: 6,
      availablePositive: 0,
      availableNegative: 0,
      available: 0,
      utilizationPositive: null,
      utilizationNegative: UNDEFINED_OVERFLOW,
      utilization: UNDEFINED_OVERFLOW,
    });
    expect(model.overflow).toEqual({ positive: true, negative: true, aggregate: true });
    expectNoNonFinite(model);
  });

  it('keeps a finite signed total when only magnitude overflows', () => {
    const model = resolve({
      mode: 'actual',
      capacity: {
        positive: { fixed: Number.MAX_VALUE / 2 },
        negative: { fixed: Number.MAX_VALUE / 2 },
      },
      components: [
        { name: 'Pos', value: { fixed: Number.MAX_VALUE } },
        { name: 'Neg', value: { fixed: -Number.MAX_VALUE } },
      ],
    });
    expectQuantities(model, {
      value: 0,
      abs_value: 0,
      magnitude: null,
      availablePositive: 0,
      availableNegative: 0,
      available: 0,
      utilizationPositive: 200,
      utilizationNegative: 200,
      utilization: 200,
    });
    expect(model.partialSums).toEqual({ positive: Number.MAX_VALUE, negative: Number.MAX_VALUE });
    expect(model.partialOverflow).toEqual({ positive: false, negative: false });
    expect(model.overflow).toEqual({ positive: true, negative: true, aggregate: true });
    expect(model.geometry).toEqual({ state: 'eligible', mode: 'actual', reason: null });
    expect(diagnosticCodes(model)).toContain('stacks.quantity.numeric_overflow');
    expectNoNonFinite(model);
  });

  it('keeps capacity and available aggregates null when their sums overflow', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: Number.MAX_VALUE }, negative: { fixed: Number.MAX_VALUE } },
      components: [],
    });
    expectQuantities(model, {
      value: 0,
      capacityPositive: Number.MAX_VALUE,
      capacityNegative: Number.MAX_VALUE,
      capacity: null,
      availablePositive: Number.MAX_VALUE,
      availableNegative: Number.MAX_VALUE,
      available: null,
      utilizationPositive: 0,
      utilizationNegative: 0,
      utilization: 0,
    });
    expect(model.overflow).toEqual({ positive: false, negative: false, aggregate: false });
    expect(model.diagnostics).toMatchObject([{ code: 'stacks.quantity.numeric_overflow', field: 'capacity' }]);
    expectNoNonFinite(model);
  });
});

describe('Q27: capacity-source unit metadata and recovery', () => {
  const raw = {
    mode: 'actual',
    scale: { min: 0, max: 1000 },
    capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 0 } },
    components: [
      { name: 'Energy', value: { entity: 'sensor.energy' } },
      { name: 'Cache', value: { percent: 50 } },
    ],
  };
  const energy = () => state(100, { unit_of_measurement: 'kWh' });
  const budget = (unit) => state(500, { unit_of_measurement: unit });

  it('resolves unit-first, then capacity, then the dependent percentage', () => {
    const mismatched = resolve(raw, {
      'sensor.energy': energy(),
      'sensor.budget': budget('kW'),
    });
    expect(mismatched.effectiveUnit).toBe('kWh');
    expect(mismatched.capacity.positive.known).toBe(false);
    expect(component(mismatched, 'Cache').known).toBe(false);
    expect(mismatched.quantities.value).toBeNull();
    expect(diagnosticCodes(mismatched)).toContain('stacks.capacity.unit_incompatible');

    const matched = resolve(raw, {
      'sensor.energy': energy(),
      'sensor.budget': budget('kWh'),
    });
    expect(matched.capacity.positive.value).toBe(500);
    expect(component(matched, 'Cache').signedValue).toBe(250);
    expectQuantities(matched, { value: 350, magnitude: 350, availablePositive: 150, utilizationPositive: 70 });

    const invalidatedAgain = resolve(raw, {
      'sensor.energy': energy(),
      'sensor.budget': budget('kW'),
    });
    expect(invalidatedAgain.capacity.positive.known).toBe(false);
  });

  it('accepts an incompatible capacity source under an explicit formatting unit', () => {
    const model = resolve({ ...raw, formatting: { unit: 'kWh' } }, {
      'sensor.energy': energy(),
      'sensor.budget': budget('kW'),
    });
    expect(model.capacity.positive.value).toBe(500);
    expect(component(model, 'Cache').signedValue).toBe(250);
    expect(model.quantities.value).toBe(350);
    expect(diagnosticCodes(model)).not.toContain('stacks.capacity.unit_incompatible');

    const source = { entity: { id: 'sensor.meter', attribute: 'symbol' } };
    for (const [symbol, unit, expected] of [['Wh', source, 350], [false, source, null],
      [false, { ...source, fixed: 'Wh' }, 350]]) {
      const live = resolve({ ...raw, formatting: { unit } }, {
        'sensor.energy': energy(), 'sensor.budget': budget('kW'), 'sensor.meter': state(10, { symbol }),
      });
      expect(live.capacity.positive.known).toBe(expected !== null);
      expect(component(live, 'Cache').known).toBe(expected !== null);
      expect(live.quantities.value).toBe(expected);
    }
  });
});

describe('Worked quantity examples', () => {
  it('matches E1 (bipolar quantities)', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
        { name: 'Available+', available: true },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expectQuantities(model, {
      value: 20,
      abs_value: 20,
      magnitude: 40,
      capacity: 120,
      availablePositive: 70,
      availableNegative: 10,
      available: 80,
      utilizationPositive: 30,
      utilizationNegative: 50,
      utilization: 50,
    });
    expect(model.overflow).toEqual({ positive: false, negative: false, aggregate: false });
  });

  it('matches E4 (unknown included component keeps capacity known)', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 100 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expectQuantities(model, {
      value: null,
      capacity: 200,
      available: null,
      utilization: null,
    });
    expect(model.overflow).toEqual({ positive: null, negative: null, aggregate: null });
  });

  it('matches E9 and E22a quantities', () => {
    const empty = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 100 } },
      components: [],
    });
    expectQuantities(empty, { value: 0, availablePositive: 0, utilizationPositive: 0 });
    expect(empty.overflow.positive).toBe(false);

    const overCapacity = resolve({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 80 } }],
    });
    expectQuantities(overCapacity, {
      value: 80,
      magnitude: 80,
      availablePositive: 0,
      utilizationPositive: 160,
    });
    expect(overCapacity.overflow.positive).toBe(true);
  });
});

describe('Additional S2 contract boundaries', () => {
  it('does not emit a runtime missing-source diagnostic for a config-invalid entity source', () => {
    const model = resolve({
      mode: 'actual',
      components: [{ name: 'Bad', value: { entity: 'not an id' } }],
    });
    expect(component(model, 'Bad').sourceState).toBe('invalid_entity');
    expect(component(model, 'Bad').known).toBe(false);
    expect(diagnosticCodes(model)).not.toContain('stacks.component.missing_entity');
  });

  it('keeps a negative-side Available calculable but not applicable in proportional mode (D27)', () => {
    const model = resolve({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    const available = component(model, 'Available-');
    expect(available.availableMagnitude).toBe(20);
    expect(available.geometryApplicable).toBe(false);
    expect(available.contributes).toBe(false);
    expectQuantities(model, { availableNegative: 20, value: 30 });
    expect(diagnosticCodes(model)).toContain('stacks.component.available_negative_not_applicable');
  });

  it('changes only representation and denominator participation when Available is excluded (D28)', () => {
    const raw = {
      mode: 'actual',
      scale: { min: 0, max: 1 },
      capacity: { positive: { fixed: 0.9 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 0.3 } },
        { name: 'Available', available: true },
      ],
    };
    const included = resolve(raw);
    const excluded = resolve(raw, {}, { componentStates: { 'component:1': 'excluded' } });
    expect(excluded.quantities.availablePositive).toBe(included.quantities.availablePositive);
    expect(excluded.quantities.utilizationPositive).toBe(included.quantities.utilizationPositive);
    expect(excluded.quantities.capacity).toBe(included.quantities.capacity);
    expect(component(excluded, 'Available').included).toBe(false);
    expect(component(excluded, 'Available').availableMagnitude)
      .toBe(component(included, 'Available').availableMagnitude);
  });

  it('computes aggregates when no unit metadata is known at all', () => {
    const model = resolve({
      mode: 'actual',
      components: [
        { name: 'Fixed', value: { fixed: 10 } },
        { name: 'Entity', value: { entity: 'sensor.no_unit' } },
      ],
    }, { 'sensor.no_unit': state(5) });
    expect(model.declaredUnit).toBeNull();
    expect(model.inferredUnit).toBeNull();
    expect(model.effectiveUnit).toBeNull();
    expect(model.units.compatible).toBe(true);
    expectQuantities(model, { value: 15, magnitude: 15, utilizationPositive: 15 });
    expect(component(model, 'Fixed').unit).toBeNull();
    expect(component(model, 'Entity').unit).toBeNull();
  });

  it('does not make an entity component borrow the inferred stack unit', () => {
    const model = resolve({
      mode: 'actual',
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Count', value: { entity: 'sensor.count' } },
      ],
    }, {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.count': state(5),
    });
    expect(model.inferredUnit).toBe('kWh');
    expect(model.effectiveUnit).toBe('kWh');
    expect(component(model, 'Energy').unit).toBe('kWh');
    expect(component(model, 'Count').unit).toBeNull();
  });

  it('counts unit metadata from an unavailable entity for stability', () => {
    const model = resolve({
      mode: 'actual',
      components: [{ name: 'Energy', value: { entity: 'sensor.energy' } }],
    }, {
      'sensor.energy': state('unavailable', { unit_of_measurement: 'kWh' }),
    });
    expect(model.effectiveUnit).toBe('kWh');
    expect(model.units.compatible).toBe(true);
    expect(component(model, 'Energy').known).toBe(false);
    expect(component(model, 'Energy').sourceState).toBe('unavailable');
  });

  it('accepts a capacity source with missing unit metadata', () => {
    const model = resolve({
      mode: 'actual',
      scale: { min: 0, max: 1000 },
      capacity: { positive: { entity: 'sensor.budget' }, negative: { fixed: 0 } },
      components: [{ name: 'Energy', value: { entity: 'sensor.energy' } }],
    }, {
      'sensor.energy': state(100, { unit_of_measurement: 'kWh' }),
      'sensor.budget': state(500),
    });
    expect(model.capacity.positive.known).toBe(true);
    expect(model.capacity.positive.value).toBe(500);
    expect(model.capacity.positive.unit).toBe('kWh');
  });

  it('keeps signed total, absolute value and magnitude distinct for a negative-only stack', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [{ name: 'Neg', value: { fixed: -10 } }],
    });
    expectQuantities(model, {
      value: -10,
      abs_value: 10,
      magnitude: 10,
      availableNegative: 10,
      utilizationNegative: 50,
      utilization: 50,
    });
  });

  it('keeps component sort keys when incompatible units null the aggregate keys', () => {
    const model = resolve({
      mode: 'actual',
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    }, {
      'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
      'sensor.power': state(5, { unit_of_measurement: 'kW' }),
    });
    expect(model.sortKeys).toMatchObject({ value: null, abs_value: null, magnitude: null, utilization: null });
    expect(component(model, 'Energy').sortKeys).toEqual({ name: 'Energy', value: 10, abs_value: 10 });
    expect(component(model, 'Power').sortKeys).toEqual({ name: 'Power', value: 5, abs_value: 5 });
  });

  it('selects the UNDEFINED_OVERFLOW state for utilization presentation', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 12 } }],
    });
    expect(selectStackQuantity(model, 'utilization')).toBe(UNDEFINED_OVERFLOW);
    expect(selectStackQuantity(model, 'utilization.positive')).toBe(UNDEFINED_OVERFLOW);
    expect(selectStackQuantity(model, 'capacity')).toBe(0);
  });

  it('returns no quantity model for an invalid mode', () => {
    const config = normalizedStack({ mode: 'relative' });
    expect(resolveStackModel({ hass: hassOf({}), config })).toBeNull();
  });

  it('keeps a D24 invalid negative out of overflow proof while valid components still prove overflow', () => {
    const model = resolve({
      mode: 'proportional',
      capacity: { positive: { fixed: 20 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
      ],
    });
    expect(model.completeness.contribution).toBe(false);
    expect(model.overflow.positive).toBe(true);
    expect(model.overflow.negative).toBe(false);
  });
});

describe('S2 review corrections', () => {
  it('preserves the resolved Scale direction, including inherited reverse', () => {
    const card = {
      scale: { min: 0, max: 100, direction: 'reverse' },
      stacks: [{
        mode: 'actual',
        components: [{ name: 'App', value: { fixed: 10 } }],
      }],
    };
    const model = resolveStackModel({
      hass: hassOf({}),
      config: normalizeCardConfig(card).stacks[0],
    });
    expect(model.scale).toEqual({ min: 0, max: 100, direction: 'reverse' });
  });

  it('uses an injected pre-resolved direction and otherwise keeps the configured one', () => {
    const config = normalizedStack({
      mode: 'actual',
      scale: { min: 0, max: 100, direction: 'normal' },
    });
    const injected = resolveStackModel({
      hass: hassOf({}),
      config,
      scale: { min: 0, max: 50, direction: 'reverse' },
    });
    expect(injected.scale).toEqual({ min: 0, max: 50, direction: 'reverse' });
    const withoutDirection = resolveStackModel({
      hass: hassOf({}),
      config,
      scale: { min: 0, max: 50 },
    });
    expect(withoutDirection.scale).toEqual({ min: 0, max: 50, direction: 'normal' });
  });

  it('rejects a pre-resolved Scale with non-finite bounds and falls back', () => {
    for (const scale of [
      { min: 0, max: Infinity },
      { min: -Infinity, max: 100 },
      { min: 100, max: 0 },
      { min: 0, max: NaN },
    ]) {
      const model = resolveStackModel({
        hass: hassOf({}),
        config: normalizedStack({ mode: 'actual', components: [{ name: 'App', value: { fixed: 10 } }] }),
        scale,
      });
      expect(model.scale.min).toBe(0);
      expect(model.scale.max).toBe(100);
      expectNoNonFinite(model);
    }
  });

  it('gives a known negative Available a signed value and mode validity', () => {
    const actual = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Neg', value: { fixed: -5 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    const available = component(actual, 'Available-');
    expect(available.availableMagnitude).toBe(15);
    expect(available.signedValue).toBe(-15);
    expect(available.known).toBe(true);
    expect(available.modeValid).toBe(true);
    expect(available.contributes).toBe(true);
    expect(available.geometryApplicable).toBe(true);

    const proportional = resolve({
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    const negative = component(proportional, 'Available-');
    expect(negative.availableMagnitude).toBe(20);
    expect(negative.signedValue).toBe(-20);
    expect(negative.known).toBe(true);
    expect(negative.modeValid).toBe(false);
    expect(negative.geometryApplicable).toBe(false);
    expect(negative.contributes).toBe(false);
    expectQuantities(proportional, { availableNegative: 20 });
  });

  it('gives a positive Available its signed magnitude', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 40 } },
        { name: 'Available', available: true },
      ],
    });
    const available = component(model, 'Available');
    expect(available.signedValue).toBe(60);
    expect(available.modeValid).toBe(true);
    expect(available.contributes).toBe(true);
  });

  it('warns when semantic zero lies outside the resolved Scale', () => {
    const above = resolve({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      components: [],
    });
    expect(above.capacity.negative.value).toBe(0);
    const aboveWarning = above.diagnostics.find((entry) => entry.code === 'stacks.scale.origin_outside');
    expect(aboveWarning).toMatchObject({ side: 'negative' });
    expect(aboveWarning.message).toMatch(/Scale-derived default/);

    // An explicit override resolves the side normally; the warning still
    // describes the Scale-derived default rather than the resolved capacity.
    const overridden = resolve({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      capacity: { negative: { fixed: 30 } },
      components: [{ name: 'Missing', value: { entity: 'sensor.missing' } }],
    });
    expect(overridden.capacity.negative).toMatchObject({ known: true, value: 30 });
    expect(overridden.completeness.contribution).toBe(false);
    const overriddenWarning = overridden.diagnostics.find((entry) => entry.code === 'stacks.scale.origin_outside');
    expect(overriddenWarning).toMatchObject({ side: 'negative' });
    expect(overriddenWarning.message).toMatch(/Scale-derived default/);

    const below = resolve({
      mode: 'actual',
      scale: { min: -100, max: -20 },
      components: [],
    });
    expect(below.capacity.positive.value).toBe(0);
    const belowWarning = below.diagnostics.find((entry) => entry.code === 'stacks.scale.origin_outside');
    expect(belowWarning).toMatchObject({ side: 'positive' });
    expect(belowWarning.message).toMatch(/Scale-derived default/);

    const belowOverride = resolve({
      mode: 'actual',
      scale: { min: -100, max: -20 },
      capacity: { positive: { fixed: 30 } },
      components: [],
    });
    expect(belowOverride.capacity.positive).toMatchObject({ known: true, value: 30 });
    const belowOverrideWarning = belowOverride.diagnostics.find((entry) => entry.code === 'stacks.scale.origin_outside');
    expect(belowOverrideWarning).toMatchObject({ side: 'positive' });
    expect(belowOverrideWarning.message).toMatch(/Scale-derived default/);

    const crossing = resolve({ mode: 'actual', scale: { min: -20, max: 100 }, components: [] });
    expect(diagnosticCodes(crossing)).not.toContain('stacks.scale.origin_outside');
  });

  it('diagnoses a partial-sum overflow even when contribution completeness is false', () => {
    const model = resolve({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'MaxA', value: { fixed: Number.MAX_VALUE } },
        { name: 'MaxB', value: { fixed: Number.MAX_VALUE } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    });
    expect(model.completeness.contribution).toBe(false);
    expect(model.partialOverflow.positive).toBe(true);
    expect(model.partialSums.positive).toBeNull();
    expect(model.geometry).toEqual({ state: 'suppressed', mode: 'actual', reason: 'numeric_overflow' });
    expect(diagnosticCodes(model)).toContain('stacks.quantity.numeric_overflow');
    expect(diagnosticCodes(model)).toContain('stacks.component.missing_entity');
    expectNoNonFinite(model);
  });
});

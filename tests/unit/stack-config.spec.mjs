import { describe, expect, it } from 'vitest';
import {
  STACK_QUANTITIES,
  normalizeStackSource,
  stackFiniteNumber,
} from '../../src/config/stack.js';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { compileBarDependencies, dirtyBarKeys } from '../../src/view-model/dependency-set.js';
import { createPaintInventory, preparePaintState } from '../../src/view-model/paint-destinations.js';
import { buildBarDescriptors } from '../../src/view-model/bar-descriptor.js';
import { isPaintPresetCompatible } from '../../src/view-model/paint-preset-resolver.js';
import { getEntityNumericValue } from '../../src/config/resolve.js';
import { getFiniteNumber } from '../../src/config/values.js';
import { createCard } from '../support/load-card-class.cjs';

const warnings = (config) => validateNormalizedConfig(config).warnings ?? [];
const errorCodes = config => validateNormalizedConfig(config).errors.map(issue => issue.code);
const codes = (config) => warnings(config).map((warning) => warning.code);

const stackCard = (stack, extra = {}) => normalizeCardConfig({ stacks: [stack], ...extra });

describe('stack strict numeric parsing (CONTRACT §1.4)', () => {
  it('accepts finite numbers and numeric strings only', () => {
    expect(stackFiniteNumber(12)).toBe(12);
    expect(stackFiniteNumber('12')).toBe(12);
    expect(stackFiniteNumber(' 12.5 ')).toBe(12.5);
    expect(stackFiniteNumber('1e3')).toBe(1000);
    expect(stackFiniteNumber('12 kWh')).toBeNull();
    expect(stackFiniteNumber('12,5')).toBeNull();
    expect(stackFiniteNumber('')).toBeNull();
    expect(stackFiniteNumber(Infinity)).toBeNull();
    expect(stackFiniteNumber(null)).toBeNull();
  });

  it('leaves ordinary entity-bar parsing on parseFloat', () => {
    const hass = { states: { 'sensor.a': { state: '12 kWh', attributes: {} } } };
    expect(getEntityNumericValue(hass, 'sensor.a')).toBe(12);
    expect(stackFiniteNumber(hass.states['sensor.a'].state)).toBeNull();
  });

  it('reuses the shared strict helper', () => {
    expect(stackFiniteNumber).toBe(getFiniteNumber);
  });
});

describe('stack source normalisation (CONTRACT §1.3, §2.1–§2.4)', () => {
  it('uses entity → fixed → percent precedence without cross-kind values', () => {
    const source = normalizeStackSource({ entity: 'sensor.a', fixed: 5, percent: 50 });
    expect(source.kind).toBe('entity');
    expect(source.entity).toBe('sensor.a');
    expect(source.ambiguous).toBe(true);
    expect(source.fixed).toBeNull();
    expect(source.percent).toBeNull();
  });

  it('accepts fixed, attribute, percent and bare shorthand forms', () => {
    expect(normalizeStackSource({ fixed: 12 }).kind).toBe('fixed');
    expect(normalizeStackSource({ value: '12' }).fixed).toBe(12);
    expect(normalizeStackSource('sensor.a').kind).toBe('entity');
    expect(normalizeStackSource('25%').percent).toBe(25);
    expect(normalizeStackSource({ percent: '25' }).percent).toBe(25);
    const attribute = normalizeStackSource({ entity: { id: 'sensor.a', attribute: 'max' } });
    expect(attribute.entity).toBe('sensor.a');
    expect(attribute.attribute).toBe('max');
  });

  it('treats a bare decimal numeric string as fixed, not an entity ID', () => {
    const source = normalizeStackSource('12.5');
    expect(source.kind).toBe('fixed');
    expect(source.fixed).toBe(12.5);
    expect(source.entity).toBeNull();
  });

  it('decides precedence from authored source keys before validating values', () => {
    const entityNull = normalizeStackSource({ entity: null, fixed: 12 });
    expect(entityNull.kind).toBe('entity');
    expect(entityNull.entity_invalid).toBe(true);
    expect(entityNull.fixed).toBeNull();
    const fixedNull = normalizeStackSource({ fixed: null, percent: 25 });
    expect(fixedNull.kind).toBe('fixed');
    expect(fixedNull.fixed_invalid).toBe(true);
    expect(fixedNull.percent).toBeNull();
    const source = { fixed: 4, percent: 60 };
    const mixed = stackCard({ mode: 'actual', capacity: { positive: source }, components: [{ value: source }] });
    expect(warnings(mixed).map(issue => issue.message)).toEqual([
      'Choose one Component source. Priority is entity, then fixed, then percent. The others are ignored.',
      'Choose one capacity source. Priority is entity, then fixed, then percent. The others are ignored.',
    ]);
  });

  it('stops a failed parse instead of coercing it to zero', () => {
    const fixed = normalizeStackSource('12 kWh');
    expect(fixed.kind).toBe('fixed');
    expect(fixed.fixed).toBeNull();
    expect(fixed.fixed_invalid).toBe(true);
    const percent = normalizeStackSource({ percent: '50%' });
    expect(percent.percent).toBeNull();
    expect(percent.percent_invalid).toBe(true);
  });

  it('keeps numeric-looking non-finite strings on the static fixed path', () => {
    const source = normalizeStackSource('1.0e999');
    expect(source.kind).toBe('fixed');
    expect(source.entity).toBeNull();
    expect(source.fixed).toBeNull();
    expect(source.fixed_invalid).toBe(true);
    expect(normalizeStackSource('1.0e999', { capacity: true }).static_fallback).toBe(true);
    const config = stackCard({ mode: 'actual', capacity: { positive: '1.0e999' } });
    expect(config.stacks[0].capacity.positive.source.static_fallback).toBe(true);
    expect(codes(config)).toContain('stacks.capacity.invalid_static');
  });

  it('treats explicit empty and whitespace-only strings as invalid static values', () => {
    for (const value of ['', '   ']) {
      const source = normalizeStackSource(value, { capacity: true });
      expect(source.configured).toBe(true);
      expect(source.kind).toBe('fixed');
      expect(source.fixed_invalid).toBe(true);
      expect(source.static_fallback).toBe(true);
    }
    expect(normalizeStackSource('').fixed_invalid).toBe(true);
    const config = stackCard({ mode: 'actual', capacity: { positive: '' } });
    expect(config.stacks[0].capacity.positive.configured).toBe(true);
    expect(codes(config)).toContain('stacks.capacity.invalid_static');
  });

  it('keeps negative fixed and percent component literals signed', () => {
    expect(normalizeStackSource({ fixed: -5 }).fixed).toBe(-5);
    expect(normalizeStackSource('-25%').percent).toBe(-25);
  });

  it('rejects the unreleased sibling attribute form', () => {
    const source = normalizeStackSource({ entity: 'sensor.a', attribute: 'max' });
    expect(source.entity_invalid).toBe(true);
    expect(source.entity).toBeNull();
  });

  it('marks a capacity override static-invalid only for capacity', () => {
    const component = normalizeStackSource({ percent: -50 });
    expect(component.static_fallback).toBe(false);
    const capacity = normalizeStackSource({ percent: -50 }, { capacity: true });
    expect(capacity.static_fallback).toBe(true);
    expect(normalizeStackSource({ fixed: 'abc' }, { capacity: true }).static_fallback).toBe(true);
    expect(normalizeStackSource('sensor.budget', { capacity: true }).static_fallback).toBe(false);
  });
});

describe('stack components, Available and display', () => {
  it('applies Available default side, invalid side and one-per-side cardinality', () => {
    const config = stackCard({
      mode: 'actual',
      components: [
        { name: 'Available', available: true },
        { name: 'Other available', available: true },
        { name: 'Ignored', available: true, side: 'negative' },
        { name: 'Second negative', available: true, side: 'negative' },
        { name: 'Bad side', available: true, side: 'up' },
      ],
    });
    const stack = config.stacks[0];
    expect(stack.components.map((component) => component.name)).toEqual(['Available', 'Ignored']);
    expect(stack.components.map((component) => component.side)).toEqual(['positive', 'negative']);
    expect(stack.components_duplicate_available).toEqual([
      { index: 1, side: 'positive', side_invalid: false },
      { index: 3, side: 'negative', side_invalid: false },
      { index: 4, side: 'positive', side_invalid: true },
    ]);
    expect(codes(config)).toEqual(expect.arrayContaining([
      'stacks.component.duplicate_available',
      'stacks.component.invalid_available_side',
    ]));
  });

  it('warns for an invalid Available side that does not collide', () => {
    const config = stackCard({
      mode: 'actual',
      components: [{ name: 'Available', available: true, side: 'up' }],
    });
    expect(config.stacks[0].components[0].side).toBe('positive');
    expect(config.stacks[0].components[0].side_invalid).toBe(true);
    expect(codes(config)).toContain('stacks.component.invalid_available_side');
  });

  it('diagnoses a value component without a usable source', () => {
    const config = stackCard({
      mode: 'actual',
      components: [{ name: 'Missing' }, { name: 'Null', value: null }],
    });
    expect(config.stacks[0].components.map((component) => component.source.invalid_source))
      .toEqual([true, true]);
    expect(codes(config).filter((code) => code === 'stacks.component.invalid_source')).toHaveLength(2);
  });

  it('ignores side on a non-Available component and value on Available', () => {
    const config = stackCard({
      mode: 'actual',
      components: [
        { name: 'App', value: { fixed: 5 }, side: 'negative' },
        { name: 'Available', available: true, value: 12 },
      ],
    });
    const [app, available] = config.stacks[0].components;
    expect(app.side_not_applicable).toBe(true);
    expect(app.side).toBeNull();
    expect(available.available_ignores_value).toBe(true);
    expect(codes(config)).toEqual(expect.arrayContaining([
      'stacks.component.side_not_applicable',
      'stacks.component.available_ignores_value',
    ]));
  });

  it('parses all display choices and distinguishes omitted from invalid', () => {
    expect(stackCard({ mode: 'actual' }).stacks[0].display).toEqual({ quantity: null, quantity_invalid: false });
    for (const quantity of [...STACK_QUANTITIES, 'value_capacity']) {
      const config = stackCard({ mode: 'actual', display: { quantity } });
      expect(config.stacks[0].display).toEqual({ quantity, quantity_invalid: false });
      expect(codes(config)).not.toContain('stacks.display.invalid_quantity');
    }
    const invalid = stackCard({ mode: 'actual', display: { quantity: 'average' } });
    expect(invalid.stacks[0].display).toEqual({ quantity: 'value', quantity_invalid: true });
    expect(codes(invalid)).toContain('stacks.display.invalid_quantity');
  });

  it('requires an explicit valid mode', () => {
    const missing = stackCard({ components: [] });
    expect(missing.stacks[0].mode).toBeNull();
    expect(errorCodes(missing)).toContain('stacks.mode.missing');
    const invalid = stackCard({ mode: 'relative' });
    expect(errorCodes(invalid)).toContain('stacks.mode.invalid');
    const valid = stackCard({ mode: 'proportional' });
    expect(valid.stacks[0].mode).toBe('proportional');
  });

  it('replaces the inherited marker list wholly', () => {
    const markers = [10, 20, 30, 40].flatMap(at => [{ at, lane: 'above' }, { at }]);
    const raw = {
      peak: { enabled: true }, floor: { enabled: true }, markers,
      stacks: [
        { mode: 'actual' },
        { mode: 'actual', target: { when_above: { at: 80 }, when_below: { at: 5 } } },
        { mode: 'actual', markers: [{ at: 25 }] },
        { mode: 'actual', markers: [] },
      ],
    };
    const rawBefore = structuredClone(raw);
    const config = normalizeCardConfig(raw);
    const accepted = list => list.filter(marker => marker.accepted).map(marker => marker.index);
    expect(accepted(config.generic_markers)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(accepted(config.stacks[0].generic_markers)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(accepted(config.stacks[1].generic_markers)).toEqual([0, 1, 2, 3, 4, 6]);
    expect(config.stacks[2].generic_markers).toMatchObject([{ source: { fixed: 25 }, accepted: true }]);
    expect(config.stacks[3].generic_markers).toHaveLength(0);
    expect(raw).toEqual(rawBefore);
    const overflowPaths = config => validateNormalizedConfig(config).warnings
      .filter(warning => warning.code === 'markers.excess_capacity').map(warning => warning.path);
    expect(overflowPaths(config)).toEqual(['stacks[1].markers[5]', 'stacks[1].markers[7]']);
    expect(overflowPaths(normalizeCardConfig({ ...raw, entities: ['sensor.power'] })))
      .toEqual(['markers[6]', 'markers[7]', 'stacks[1].markers[5]', 'stacks[1].markers[7]']);
  });
});

describe('stack capacity overrides', () => {
  it('normalises independent sides and reports static fallbacks', () => {
    const config = stackCard({
      mode: 'actual',
      capacity: {
        positive: { percent: -5 },
        negative: { entity: { id: 'sensor.limit', attribute: 'max' } },
      },
    });
    const capacity = config.stacks[0].capacity;
    expect(capacity.positive.source.percent).toBe(-5);
    expect(capacity.positive.source.static_fallback).toBe(true);
    expect(capacity.negative.source.kind).toBe('entity');
    expect(capacity.negative.source.entity).toBe('sensor.limit');
    expect(codes(config)).toContain('stacks.capacity.invalid_static');
    expect(codes(config)).not.toContain('stacks.capacity.invalid_entity');
  });

  it('flags a malformed structure and an invalid entity override', () => {
    const structure = stackCard({ mode: 'actual', capacity: [] });
    expect(structure.stacks[0].capacity.invalid_structure).toBe(true);
    expect(codes(structure)).toContain('stacks.capacity.invalid_structure');
    const entity = stackCard({ mode: 'actual', capacity: {
      positive: { entity: 'not an id', fixed: 5 }, negative: { fixed: -1 },
    } });
    expect(entity.stacks[0].capacity.positive.source.entity_invalid).toBe(true);
    expect(entity.stacks[0].capacity.positive.source.static_fallback).toBe(true);
    expect(warnings(entity).map(({ code, path }) => [code, path])).toEqual([
      ['stacks.capacity.ambiguous_source', 'stacks[0].capacity.positive'],
      ['stacks.capacity.invalid_entity', 'stacks[0].capacity.positive'],
      ['stacks.capacity.invalid_static', 'stacks[0].capacity.negative'],
    ]);
  });

  it('treats an empty capacity side as a silent Scale default', () => {
    const config = stackCard({
      mode: 'actual',
      capacity: { positive: {}, negative: { fixed: 5 } },
    });
    const capacity = config.stacks[0].capacity;
    expect(capacity.positive.configured).toBe(false);
    expect(capacity.positive.source.kind).toBeNull();
    expect(capacity.negative.configured).toBe(true);
    expect(codes(config)).not.toContain('stacks.capacity.invalid_static');
  });
});

describe('stack formatting units', () => {
  it('warns and clears a non-string formatting unit', () => {
    const config = stackCard({ mode: 'actual', formatting: { unit: 42 } });
    expect(config.stacks[0].formatting.unit).toBeNull();
    expect(codes(config)).toContain('stacks.formatting.invalid_unit');
  });

  it('trims a valid stack unit without affecting entity rows', () => {
    const config = normalizeCardConfig({
      entities: [{ entity: 'sensor.a', formatting: { unit: ' W ' } }],
      stacks: [{ mode: 'actual', formatting: { unit: ' kWh ' } }],
    });
    expect(config.stacks[0].formatting.unit).toBe('kWh');
    expect(config.entities[0].formatting.unit).toBe(' W ');
  });

  it('watches only consumers of a dynamic unit, including missing sources and inherited Attributes', () => {
    const config = normalizeCardConfig({
      formatting: { unit: { entity: { id: 'sensor.meter', attribute: 'energy_unit' }, fixed: 'Wh' } },
      entities: ['sensor.a', { entity: 'sensor.b', unit: 'sensor.literal' }],
      stacks: [{ mode: 'actual' }, { mode: 'proportional', formatting: { unit: { entity: 'sensor.units' } } }],
    });
    const deps = compileBarDependencies(buildBarDescriptors(config));
    const consumers = new Set(['entity:0', 'stack:0']);
    expect(deps.attributeIds.get('sensor.meter')?.get('energy_unit')).toEqual(consumers);
    expect(deps.stateIds.get('sensor.units')).toEqual(new Set(['stack:1']));
    expect(deps.stateIds.has('sensor.literal')).toBe(false);
    const snapshot = energy_unit => ({ states: { 'sensor.meter': { state: 'on', attributes: { energy_unit } } } });
    expect(dirtyBarKeys(deps, snapshot('kWh'), snapshot('MWh'))).toEqual(consumers);
    expect(dirtyBarKeys(deps, {}, snapshot('Wh'))).toEqual(consumers);
    expect(dirtyBarKeys(deps, {}, { states: { 'sensor.literal': { state: 'W' } } })).toBeNull();
    expect(codes(config)).not.toContain('stacks.formatting.invalid_unit');
  });
});

describe('stack shape retention (DESIGN §3.3)', () => {
  it('retains every approved key for the owning stages', () => {
    const raw = {
      stacks: [{
        name: ' System ',
        icon: 'mdi:memory',
        mode: 'actual',
        order: 120,
        position: 'first',
        sort: { by: 'value' },
        paint: { color: '#123456' },
        target: { at: { fixed: 60 } },
        peak: { entity: 'sensor.peak' },
        floor: { entity: 'sensor.floor' },
        ranges: [{ name: 'band', start: { percent: 10 }, end: { percent: 20 } }],
        markers: [],
        display: { quantity: 'magnitude' },
        tap_action: { action: 'none' },
        hold_action: { action: 'more-info' },
        double_tap_action: { action: 'none' },
      }],
    };
    const stack = normalizeCardConfig(raw).stacks[0];
    expect(stack.name).toBe('System');
    expect(stack.icon).toBe('mdi:memory');
    expect(stack.mode).toBe('actual');
    expect(stack.order).toBe(120);
    expect(stack.position).toBe('first');
    expect(stack.sort).toEqual({ by: 'value', direction: 'desc' });
    expect(stack.paint).toMatchObject({ color: '#123456', fill_style: 'solid', opacity: 100 });
    expect(stack.target).toEqual({ at: { fixed: 60 } });
    expect(stack.peak).toEqual({ entity: 'sensor.peak' });
    expect(stack.floor).toEqual({ entity: 'sensor.floor' });
    expect(stack.ranges).toEqual([{ name: 'band', start: { percent: 10 }, end: { percent: 20 } }]);
    expect(stack.ranges_inherited).toBe(false);
    expect(stack.generic_markers).toHaveLength(0);
    expect(stack.display.quantity).toBe('magnitude');
    expect(stack.tap_action).toEqual({ action: 'none' });
    expect(stack.hold_action).toEqual({ action: 'more-info' });
    expect(stack.double_tap_action).toEqual({ action: 'none' });
  });

  it('compiles Card Ranges only for consuming bars, sharing inherited Paint and retaining declaration indices', () => {
    const ranges = [{ start: 'input_number.low', end: { entity: { id: 'sensor.room', attribute: 'high' } },
      paint: { preset: 'comfort', opacity: 0 } }];
    const config = normalizeCardConfig({ ranges,
      entities: ['sensor.a', { entity: 'sensor.b', ranges: [] }, { entity: 'sensor.c', ranges: null },
        { entity: 'sensor.d', ranges: [{ start: '10%', end: { fixed: 42 } }] }],
      stacks: [null, { mode: 'actual' }, { mode: 'proportional' }],
    });
    const dependencies = compileBarDependencies(buildBarDescriptors(config));
    const consumers = new Set(['entity:0', 'stack:1']);
    expect(dependencies.unitIds.get('input_number.low')).toEqual(consumers);
    expect(dependencies.attributeIds.get('sensor.room').get('high')).toEqual(consumers);
    expect(dirtyBarKeys(dependencies, { states: {} }, { states: { 'sensor.room': { state: 'on' } } })).toEqual(consumers);
    expect(warnings(config).map(w => w.path)).toEqual(expect.arrayContaining(['entities[2].ranges', 'stacks[2].ranges']));
    const inventory = createPaintInventory(config);
    expect(inventory.usesPreset).toBe(true);
    const scopes = inventory.scopes.filter(scope => scope.type === 'range');
    expect(scopes.map(scope => scope.destinations[0].validationPath)).toEqual(['card.ranges[0]', 'entities[3].ranges[0]']);
    const prepared = preparePaintState(inventory, { status: 'ready',
      presets: { comfort: { fill_style: 'solid', color: '#123456', opacity: 65 } } });
    expect(prepared.scopes.get(scopes[0].config).records.get('range').paint).toMatchObject({ color: '#123456', opacity: 0 });
    expect(createPaintInventory(stackCard({ mode: 'proportional' }, { ranges })).usesPreset).toBe(false);
  });

  it('rejects ambiguous or malformed Range sources without activating a fallback', () => {
    const invalid = [{ fixed: 1, percent: 5 }, { entity: 'sensor.a', fixed: 0, percent: 20 }, { entity: 'sensor.a', attribute: 'low' },
      { entity: 'sensor.a', percent: 110 }, { entity: 'sensor.a', fixed: '12 W' }, { entity: 'sensor.a', future: 1 },
      { entity: { id: 'sensor.a', attribute: '' } }, '101%', { percent: -1 }, null, true, '12 W', { value: 3, fixed: 4 }];
    const config = normalizeCardConfig({ entities: ['sensor.a'], ranges: invalid.map(start => ({ start, end: 9 })) });
    expect(warnings(config).filter(w => w.code === 'ranges.invalid_endpoint').map(w => w.path))
      .toEqual(invalid.map((_, i) => `card.ranges[${i}].start`));
  });

  it('marks omitted ranges as inherited and retains a legacy scalar target', () => {
    const stack = normalizeCardConfig({ stacks: [{ mode: 'actual', target: 60 }] }).stacks[0];
    expect(stack.ranges).toBeNull();
    expect(stack.ranges_inherited).toBe(true);
    expect(stack.target).toBe(60);
  });

  it('does not require a card-scope ranges list', () => {
    const config = normalizeCardConfig({ stacks: [{ mode: 'actual' }] });
    expect(config.ranges).toBeNull();
    expect(validateNormalizedConfig(config).warnings ?? []).toHaveLength(0);
  });

  it('retains positive-integer position slots for entities, stacks and components', () => {
    const config = normalizeCardConfig({
      entities: [{ entity: 'sensor.a', position: 2 }],
      stacks: [{
        mode: 'actual',
        position: 3,
        components: [{ name: 'App', value: { fixed: 1 }, position: 4 }],
      }],
    });
    expect(config.entities[0].position).toBe(2);
    expect(config.stacks[0].position).toBe(3);
    expect(config.stacks[0].components[0].position).toBe(4);
    expect(codes(config)).not.toContain('position.invalid');
  });

  it('rejects a non-positive position slot', () => {
    const config = stackCard({ mode: 'actual', position: 0 });
    expect(config.stacks[0].position).toBeNull();
    expect(config.stacks[0].position_invalid).toBe(true);
    expect(codes(config)).toContain('position.invalid');
  });
});

describe('stack bar descriptors and display order', () => {
  it('builds one stack descriptor with a stable key and no entity requirement', () => {
    const raw = {
      stacks: [{
        name: 'Memory',
        mode: 'actual',
        components: [{ name: 'App', value: { entity: 'sensor.app' } }],
      }],
    };
    const config = normalizeCardConfig(raw);
    const bars = buildBarDescriptors(config, raw);
    expect(bars).toHaveLength(1);
    expect(bars[0].kind).toBe('stack');
    expect(bars[0].key).toBe('stack:0');
    expect(bars[0].requiresState).toBe(false);
    expect(bars[0].renderable).toBe(true);
    expect(bars[0].effectiveOrder).toBe(100);

    const proportional = buildBarDescriptors(
      normalizeCardConfig({ stacks: [{ mode: 'proportional' }] }),
      {},
    );
    expect(proportional[0].renderable).toBe(true);
  });

  it('orders entities before stacks by default and honours explicit order gaps', () => {
    const base = normalizeCardConfig({
      entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }],
      stacks: [{ mode: 'actual' }],
    });
    expect(buildBarDescriptors(base, {}).map((bar) => bar.key))
      .toEqual(['entity:0', 'entity:1', 'stack:0']);

    const interleaved = normalizeCardConfig({
      entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }],
      stacks: [{ mode: 'actual', order: 150 }],
    });
    expect(buildBarDescriptors(interleaved, {}).map((bar) => bar.key))
      .toEqual(['entity:0', 'stack:0', 'entity:1']);
  });

  it('keeps keys independent of visual position', () => {
    const config = normalizeCardConfig({
      entities: [{ entity: 'sensor.a' }],
      stacks: [{ mode: 'actual', order: 50 }],
    });
    const bars = buildBarDescriptors(config, {});
    expect(bars.map((bar) => bar.key)).toEqual(['stack:0', 'entity:0']);
    expect(bars.map((bar) => bar.declarationIndex)).toEqual([0, 0]);
  });

  it('derives implicit stack order from the original declaration index', () => {
    const config = normalizeCardConfig({
      entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }],
      stacks: [null, { mode: 'actual' }],
    });
    const bars = buildBarDescriptors(config, {});
    expect(bars.map((bar) => bar.key)).toEqual(['entity:0', 'entity:1', 'stack:1']);
    expect(bars.find((bar) => bar.kind === 'stack').effectiveOrder).toBe(400);
  });

  it('warns for invalid and duplicate order values', () => {
    const config = normalizeCardConfig({
      entities: [{ entity: 'sensor.a', order: 100 }, { entity: 'sensor.b', order: 'x' }],
      stacks: [{ mode: 'actual', order: 100 }],
    });
    const found = codes(config);
    expect(found).toContain('order.invalid');
    expect(found).toContain('order.duplicate');
  });

  it('defaults Stack label position to above while preserving explicit Card and Stack overrides', () => {
    const defaultCfg = normalizeCardConfig({
      entities: ['sensor.a'],
      stacks: [{ mode: 'actual', components: [] }],
    });
    expect(defaultCfg.entities[0].layout.label.position).toBe('left');
    expect(defaultCfg.stacks[0].layout.label.position).toBe('above');
    expect(defaultCfg.stacks[0].label_position).toBe('above');

    const cardExplicit = normalizeCardConfig({
      label_position: 'inside',
      entities: ['sensor.a'],
      stacks: [{ mode: 'actual', components: [] }, { mode: 'proportional', layout: { label: { position: 'left' } }, components: [] }],
    });
    expect(cardExplicit.entities[0].layout.label.position).toBe('inside');
    expect(cardExplicit.stacks[0].layout.label.position).toBe('inside');
    expect(cardExplicit.stacks[1].layout.label.position).toBe('left');
  });

  it('checks Paint preset compatibility with proportional composition anchor space through runtime helper', () => {
    const pctBands = {
      fill_style: 'bands',
      segments: [{ from: '0%', to: '50%', color: '#22c55e' }, { from: '50%', to: '100%', color: '#ef4444' }],
    };
    const absBands = {
      fill_style: 'bands',
      segments: [{ from: 0, to: 50, color: '#22c55e' }, { from: 50, to: 100, color: '#ef4444' }],
    };
    const solid = { fill_style: 'solid', color: '#3b82f6' };
    expect(isPaintPresetCompatible(pctBands, 'composition')).toBe(true);
    expect(isPaintPresetCompatible(solid, 'composition')).toBe(true);
    expect(isPaintPresetCompatible(absBands, 'composition')).toBe(false);
    expect(isPaintPresetCompatible(absBands, 'scale')).toBe(true);
  });
});

describe('configuration outcome matrix (DESIGN §3.2)', () => {
  it('throws only when no collection or legacy entity is present', () => {
    const card = createCard();
    expect(() => card.setConfig({})).toThrow();
    expect(() => card.setConfig({ entities: null })).toThrow();
    expect(() => card.setConfig({ entities: [] })).not.toThrow();
    expect(() => card.setConfig({ stacks: [] })).not.toThrow();
    expect(() => card.setConfig({ stacks: [{ mode: 'actual' }] })).not.toThrow();
    expect(() => card.setConfig({ entities: [], stacks: [{ mode: 'actual' }] })).not.toThrow();
    // A malformed stacks list is a present collection: diagnose, do not throw.
    expect(() => card.setConfig({ stacks: false })).not.toThrow();
    expect(() => card.setConfig({ stacks: null })).not.toThrow();
  });

  it('keeps empty collections silent', () => {
    const config = normalizeCardConfig({ entities: [], stacks: [] });
    expect(config.entities).toHaveLength(0);
    expect(config.stacks).toHaveLength(0);
    expect(warnings(config)).toHaveLength(0);
    expect(buildBarDescriptors(config, {})).toHaveLength(0);
  });

  it('diagnoses a malformed stacks collection and non-object entries only', () => {
    const malformed = normalizeCardConfig({ entities: [], stacks: {} });
    expect(malformed.stacks).toHaveLength(0);
    expect(errorCodes(malformed)).toContain('stacks.invalid_structure');

    for (const value of [false, null]) {
      const config = normalizeCardConfig({ entities: [], stacks: value });
      expect(config.stacks).toHaveLength(0);
      expect(errorCodes(config)).toContain('stacks.invalid_structure');
    }

    const entries = normalizeCardConfig({ entities: [], stacks: [null, { mode: 'actual' }] });
    expect(entries.stacks).toHaveLength(1);
    expect(entries.stacks[0].stack_index).toBe(1);
    expect(errorCodes(entries)).toContain('stacks.invalid_item');
    expect(errorCodes(stackCard({ mode: 'actual', components: {} }))).toEqual(['stacks.component.invalid_list']);
    expect(errorCodes(stackCard({ mode: 'actual', components: [1, { value: 5 }] }))).toEqual(['stacks.component.invalid_item']);
    expect(buildBarDescriptors(entries, {}).map((bar) => bar.key)).toEqual(['stack:1']);
  });
});

describe('S4 proportional annotation applicability', () => {
  it('warns once per inapplicable Stack setting and creates no marker work', () => {
    const config = normalizeCardConfig({
      target: { at: 50 },
      markers: [{ at: 25 }],
      ranges: [{ start: 10, end: 20 }],
      stacks: [{
        mode: 'proportional',
        target: { at: 60 },
        markers: [{ at: 40 }],
        ranges: [{ start: 30, end: 40 }],
        peak: { entity: 'sensor.peak' },
        floor: { entity: 'sensor.floor' },
        components: [{ name: 'A', value: { fixed: 10 } }],
      }],
    });
    const applicable = warnings(config).filter(w => w.path?.startsWith('stacks[0]'));
    expect(applicable.map(w => w.code)).toEqual(expect.arrayContaining([
      'stacks.proportional.target_not_applicable',
      'stacks.proportional.markers_not_applicable',
      'stacks.proportional.ranges_not_applicable',
      'stacks.proportional.peak_not_applicable',
      'stacks.proportional.floor_not_applicable',
    ]));
    expect(applicable.filter(w => w.code === 'stacks.proportional.target_not_applicable')).toHaveLength(1);
    expect(applicable.filter(w => w.code === 'stacks.proportional.markers_not_applicable')).toHaveLength(1);
    expect(applicable.filter(w => w.code === 'stacks.proportional.ranges_not_applicable')).toHaveLength(1);

    const fixed = { toString: 'example' };
    const malformed = stackCard({ mode: 'proportional', target: { at: { fixed } }, components: [{ value: 30 }] });
    expect(malformed.stacks[0].target.at.fixed).toEqual(fixed);
    expect(warnings(malformed)).toContainEqual(expect.objectContaining({
      code: 'stacks.proportional.target_not_applicable', path: 'stacks[0].target',
    }));
    const disabled = stackCard({ mode: 'proportional', target: { enabled: false, at: 50 },
      peak: { enabled: false, window: 'today' }, floor: { enabled: false } });
    expect(codes(disabled)).not.toContain('stacks.proportional.peak_not_applicable');
    expect(codes(disabled)).not.toContain('stacks.proportional.floor_not_applicable');
    expect(codes(disabled)).not.toContain('stacks.proportional.target_not_applicable');
    const custom = normalizeCardConfig({ target: { at: 40 }, stacks: [
      { mode: 'proportional', target: { color: 'blue' } }, { mode: 'proportional', target: { enabled: false } },
    ] });
    expect(warnings(custom).filter(issue => !issue.editorOnly)).toMatchObject([
      { code: 'stacks.proportional.target_not_applicable', path: 'stacks[0].target' },
    ]);
  });

  it('diagnoses inherited annotations and bar direction without affecting actual stacks', () => {
    const inherited = normalizeCardConfig({
      target: { at: 50 },
      markers: [{ at: 25 }],
      ranges: [{ start: 10, end: 20 }],
      bar: { direction: 'reverse' },
      stacks: [{ mode: 'proportional', components: [{ name: 'A', value: { fixed: 10 } }] }],
    });
    expect(codes(inherited)).toEqual(expect.arrayContaining([
      'stacks.proportional.target_not_applicable',
      'stacks.proportional.markers_not_applicable',
      'stacks.proportional.ranges_not_applicable',
      'stacks.bar_direction_not_applicable',
    ]));

    const actual = normalizeCardConfig({
      target: { at: 50 },
      markers: [{ at: 25 }],
      ranges: [{ start: 10, end: 20 }],
      stacks: [{ mode: 'actual', components: [{ name: 'A', value: { fixed: 10 } }] }],
    });
    expect(codes(actual)).not.toContain('stacks.proportional.target_not_applicable');
    expect(codes(actual)).not.toContain('stacks.proportional.markers_not_applicable');
    expect(codes(actual)).not.toContain('stacks.proportional.ranges_not_applicable');

    const cleared = normalizeCardConfig({
      markers: [{ at: 25 }],
      ranges: [{ start: 10, end: 20 }],
      stacks: [{
        mode: 'proportional', markers: [], ranges: [],
        components: [{ name: 'A', value: { fixed: 10 } }],
      }],
    });
    expect(codes(cleared)).not.toContain('stacks.proportional.markers_not_applicable');
    expect(codes(cleared)).not.toContain('stacks.proportional.ranges_not_applicable');
  });

  it('diagnoses explicitly authored card and Stack bar direction only', () => {
    const cardNormal = normalizeCardConfig({
      bar: { direction: 'normal' },
      stacks: [{ mode: 'proportional', components: [{ name: 'A', value: { fixed: 10 } }] }],
    });
    expect(codes(cardNormal)).toContain('stacks.bar_direction_not_applicable');

    const cardReverse = normalizeCardConfig({
      bar: { direction: 'reverse' },
      stacks: [{ mode: 'actual', components: [{ name: 'A', value: { fixed: 10 } }] }],
    });
    expect(codes(cardReverse)).toContain('stacks.bar_direction_not_applicable');

    const stackNormal = normalizeCardConfig({
      stacks: [{
        mode: 'proportional', bar: { direction: 'normal' },
        components: [{ name: 'A', value: { fixed: 10 } }],
      }],
    });
    expect(codes(stackNormal)).toContain('stacks.bar_direction_not_applicable');

    const stackReverse = normalizeCardConfig({
      stacks: [{
        mode: 'actual', bar: { direction: 'reverse' },
        components: [{ name: 'A', value: { fixed: 10 } }],
      }],
    });
    expect(codes(stackReverse)).toContain('stacks.bar_direction_not_applicable');

    const unauthored = normalizeCardConfig({
      stacks: [{ mode: 'proportional', components: [{ name: 'A', value: { fixed: 10 } }] }],
    });
    expect(codes(unauthored)).not.toContain('stacks.bar_direction_not_applicable');
  });
});

it('validates Component sorting independently of bar scopes at the authored Stack path', () => {
  const config = normalizeCardConfig({ sort: { stacks: { by: 'magnitude' } },
    stacks: [null, false, { by: 'utilization', direction: 'up' }, { by: 'magnitude' }, { by: 'name' }]
      .map(sort => sort === null ? null : { mode: 'actual', components: [{ value: 1 }], sort }) });
  expect(config.sort.stacks.by).toBe('magnitude');
  expect(config.stacks.at(-1).sort).toEqual({ by: 'name', direction: 'asc' });
  expect(warnings(config).filter(w => w.code.startsWith('sort.')).map(w => [w.code, w.path])).toEqual([
    ['sort.invalid_structure', 'stacks[1].sort'], ['sort.invalid_by', 'stacks[2].sort.by'],
    ['sort.invalid_direction', 'stacks[2].sort.direction'], ['sort.invalid_by', 'stacks[3].sort.by'],
  ]);
});

import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { TRACK_CORNER_RADIUS as radius } from '../../src/view-model/bar-render-model.js';
import { buildStackRenderModel, stackLegendSummary } from '../../src/view-model/stack-render-model.js';
import { buildStackPalette } from '../../src/view-model/stack-palette.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { createPaintInventory, preparePaintState } from '../../src/view-model/paint-destinations.js';

const state = (value, attributes = {}) => ({ state: String(value), attributes });

function build(raw, { card = {}, states = {}, host = null, paintRegistry = null, showLegend = false, legendStates, historicalExtrema } = {}) {
  const config = normalizeCardConfig({ ...card, stacks: [raw] });
  return buildStackRenderModel({
    hass: { states },
    stackConfig: config.stacks[0],
    cardConfig: config,
    host,
    showLegend, legendStates, historicalExtrema,
    paintState: preparePaintState(createPaintInventory(config), paintRegistry),
  });
}

const layerById = (view, id) => view.barModel.fill.paintLayers.find((layer) => layer.id === id);

describe('S3 actual stack render model', () => {
  it('projects independent Card Ranges on the actual Scale and suppresses only invalid or off-track intervals', () => {
    const raw = { mode: 'actual', scale: { min: -20, max: 80, direction: 'reverse' }, formatting: { unit: 'W' },
      components: [{ value: 0 }], ranges: [
        { start: -40, end: '25%' }, { start: '12.5', end: { percent: 75 } },
        { start: 80, end: 90 }, { start: -30, end: -20 }, { start: 7, end: 7 }, { start: 7, end: 6 },
        { start: 'sensor.low', end: { entity: { id: 'sensor.room', attribute: 'high' } } },
      ] };
    const limits = (value, unit, high = 25) => build(raw, { showLegend: true, states: {
      'sensor.low': state(value, { unit_of_measurement: unit }), 'sensor.room': state('on', { high }),
    } });
    const view = limits(0, ' W ');
    expect(view.barModel.ranges?.outlines.map(layer => layer.id)).toEqual(['range:0', 'range:1', 'range:6']);
    expect(view.barModel.ranges.outlines.map(layer => layer.revealStyle)).toMatchObject([
      expect.stringContaining('left:75%;width:25%'), expect.stringContaining('left:25%;width:42.5%'),
      expect.stringContaining('left:55%;width:25%'),
    ]);
    expect(view.diagnostics.filter(d => d.code === 'ranges.invalid_order')).toHaveLength(2);
    expect(view.legendEntries.slice(1).map(entry => entry.value)).toEqual([
      '-40–5 W', '12,5–55 W', '80–90 W', '-30–-20 W', 'Invalid order', 'Invalid order', '0–25 W',
    ]);
    expect(limits(0, 'kW').legendEntries.at(-1).value).toBe('Incompatible units');
    expect(build({ ...raw, ranges: [{ start: { fixed: 1, percent: 5 }, end: 30 }] },
      { showLegend: true }).legendEntries.at(-1)).toMatchObject({ id: 'range:0', value: 'Invalid endpoint' });
    expect(build(raw).legendEntries).toEqual([]);
    for (const [value, unit, high, code] of [[0, 'kW', 25, 'unit_incompatible'], ['unknown', 'W', 25, 'unavailable'],
      [0, null, '25 W', 'unavailable'], [0, null, null, 'unavailable']]) {
      const bad = limits(value, unit, high);
      expect(bad.barModel.ranges.fills).toHaveLength(2);
      expect(bad.diagnostics.find(issue => issue.code === `ranges.${code}`).message).toBe(code === 'unit_incompatible'
        ? 'Range 7 is hidden. Incompatible units (W, kW).'
        : `Range 7 is hidden. Check the ${value === 'unknown' ? 'start' : 'end'} reading or set a fallback.`);
      expect(bad.diagnostics).toContainEqual(expect.objectContaining({ code: `ranges.${code}`, path: 'stacks[0].ranges[6]' }));
    }
    expect(limits(-10).barModel.ranges.fills).toHaveLength(3);
    expect(build({ ...raw, mode: 'proportional' }).barModel.ranges).toBeFalsy();

    const ranges = [{ start: { entity: 'sensor.low', fixed: -5 },
      end: { entity: { id: 'sensor.room', attribute: 'high' }, percent: 75 } }];
    const fallback = (low, high, unit = 'W', formatting = raw.formatting) =>
      build({ ...raw, ranges, formatting }, { showLegend: true, states: {
        'sensor.low': state(low, { unit_of_measurement: unit }),
        'sensor.room': state('on', { high, unit_of_measurement: 'W' }),
      } });
    for (const [low, high, unit, expected] of [
      [0, 40, 'W', '0–40 W'], ['unknown', 'bad', 'W', '-5–55 W'], [5, null, 'kW', '-5–55 W'],
      [-50, 90, 'W', '-50–90 W'], [55, null, 'W', 'Invalid order'], [80, 60, 'W', 'Invalid order'],
    ]) expect(fallback(low, high, unit).legendEntries.at(-1).value).toBe(expected);
    expect(fallback(0, 40, 'kW', {}).legendEntries.at(-1).value).toBe('Incompatible units');
    const missing = build({ ...raw, ranges }, { showLegend: true });
    expect(missing.barModel.ranges.fills[0].revealStyle).toContain('left:25%;width:60%');
    expect(missing.diagnostics.filter(d => d.code.startsWith('ranges.'))).toEqual([]);
    const zero = { start: { entity: 'sensor.low', value: 0 }, end: ranges[0].end };
    for (const room of [state('on'), state('unavailable', { high: 12 })]) {
      const view = build({ ...raw, ranges: [zero] }, { showLegend: true, states: { 'sensor.room': room } });
      expect(view.legendEntries.at(-1).value).toBe('0–55 W');
    }
    expect(fallback(0, 40).legendEntries.at(-1).value).toBe('0–40 W');
  });

  it('shares signed readings and Paint between the Legend and inherited segment labels', () => {
    const raw = {
      mode: 'actual', scale: { min: -50, max: 50, direction: 'reverse' }, formatting: { unit: 'W' },
      segment_labels: { show_unit: true },
      components: [
        { name: 'Export', value: -20, paint: { color: '#121212' } },
        { name: 'Import', value: 30, paint: { color: '#eeeeee' } },
        { name: 'Standby', value: 0 },
        { name: 'Offline', value: { entity: 'sensor.offline' } },
      ],
    };
    const view = build(raw, { showLegend: true, card: { segment_labels: { show_name: true, show_unit: false } } });
    expect(view.legendEntries.map(({ name, value }) => [name, value])).toEqual([
      ['Export', '-20 W'], ['Import', '30 W'], ['Standby', '0 W'], ['Offline', 'Unavailable'],
    ]);
    expect(view.legendEntries[0].paintStyle).toBe(layerById(view, 'component:0').paintStyle);
    expect(view.segmentLabels).toMatchObject([
      { start: 50, end: 70, color: '#fff', backing: 'transparent', candidates: ['Export -20 W', '-20 W', '-20'] },
      { start: 20, end: 50, color: '#000', backing: 'transparent', candidates: ['Import 30 W', '30 W', '30'] },
    ]);
    const names = build({ ...raw, segment_labels: { show_name: true, show_value: false, show_unit: false } });
    expect(names.legendEntries).toEqual([]);
    expect(names.segmentLabels.map(label => label.candidates)).toEqual([['Export'], ['Import']]);

    // A unit inferred from another source belongs to the Stack. D27 applies
    // even while the independent negative-side capacity is unavailable.
    const mixed = build({ mode: 'proportional', capacity: { negative: 'sensor.limit' }, components: [
      { value: 'sensor.a' }, { value: 'sensor.b' }, { available: true, side: 'negative' },
    ] }, { showLegend: true, states: { 'sensor.a': state(10, { unit_of_measurement: 'W' }), 'sensor.b': state(5) } });
    expect(mixed.legendEntries.map(entry => entry.value)).toEqual(['10 W', '5', 'Unavailable · Not applicable']);
    const live = build({ ...raw, formatting: undefined }, { showLegend: true,
      card: { formatting: { unit: { entity: 'sensor.symbol' } } }, states: { 'sensor.symbol': state('kW') } });
    expect(live.legendEntries[0].value).toBe('-20 kW');
    expect(live.segmentLabels[0].candidates).toContain('-20 kW');
  });

  it('builds keyed component layers and the primary value', () => {
    const view = build({
      name: 'Memory',
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Wired', value: { fixed: 20 } },
      ],
    });
    expect(view.name).toBe('Memory');
    expect(view.primary.text).toBe('50 / 100');
    expect(view.barModel.fill.paintLayers.map((layer) => layer.id))
      .toEqual(['component:0', 'component:1']);
    expect(layerById(view, 'component:0').paintStyle).toContain('oklch(');
    expect(layerById(view, 'component:1').paintStyle).toContain('oklch(');
    expect(layerById(view, 'component:0').revealStyle).toMatch(/clip-path:inset\(0 70% 0 0%/);
    expect(view.geometry.state).toBe('eligible');
  });

  it('renders a zero separator only when zero is strictly inside the Scale', () => {
    const bipolar = build({
      mode: 'actual',
      scale: { min: -20, max: 80 },
      capacity: { positive: { fixed: 80 }, negative: { fixed: 20 } },
      components: [
        { name: 'Positive', value: { fixed: 30 }, paint: { color: '#ff0000' } },
        { name: 'Negative', value: { fixed: -10 }, paint: { color: '#0000ff' } },
      ],
    });
    expect(bipolar.barModel.baseline).toMatchObject({
      configured: true,
      kind: 'zero',
      positionPercent: 20,
      scalePercent: 20,
      lineColor: 'rgba(255,255,255,0.96)',
    });
    expect(bipolar.barModel.baseline.leftGlow).toContain('hsl(240 100% 90%)');
    expect(bipolar.barModel.baseline.rightGlow).toContain('hsl(0 100% 90%)');
    expect(layerById(bipolar, 'zero-separator')).toBeUndefined();

    const reverse = build({
      mode: 'actual',
      scale: { min: -20, max: 80, direction: 'reverse' },
      capacity: { positive: { fixed: 80 }, negative: { fixed: 20 } },
      components: [{ name: 'Positive', value: { fixed: 30 } }],
    });
    expect(reverse.barModel.baseline).toMatchObject({
      configured: true,
      kind: 'zero',
      positionPercent: 80,
    });

    for (const scale of [{ min: 0, max: 100 }, { min: -100, max: 0 }]) {
      const noZero = build({
        mode: 'actual',
        scale,
        capacity: { positive: { fixed: 100 }, negative: { fixed: 100 } },
        components: [{ name: 'Value', value: { fixed: 30 } }],
      });
      expect(noZero.barModel.baseline.configured).toBe(false);
    }
  });

  it('samples each side just inside a hard Stack zero edge', () => {
    const bands = {
      fill_style: 'bands',
      segments: [
        { from: -50, to: 0, color: '#000000' },
        { from: 0, to: 50, color: '#ffffff' },
      ],
    };
    const view = build({
      mode: 'actual',
      scale: { min: -50, max: 50 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 50 } },
      components: [
        { name: 'Positive', value: { fixed: 10 }, paint: bands },
        { name: 'Negative', value: { fixed: -10 }, paint: bands },
      ],
    });
    expect(view.barModel.baseline.leftGlow).toContain('hsl(0 40% 90%)');
    expect(view.barModel.baseline.rightGlow).toContain('hsl(0 40% 10%)');
  });

  it('reuses the resolved track colour when the Scale, Paint and theme are unchanged', () => {
    const config = normalizeCardConfig({
      stacks: [{
        mode: 'actual',
        scale: { min: -50, max: 50 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 50 } },
        components: [
          { name: 'Positive', value: { fixed: 10 }, paint: { color: '#ff0000' } },
          { name: 'Negative', value: { fixed: -10 }, paint: { color: '#0000ff' } },
        ],
      }],
    });
    const stackConfig = config.stacks[0];
    const paintState = preparePaintState(createPaintInventory(config));
    let trackProbes = 0;
    let conversionProbes = 0;
    const trackExpression = 'var(--secondary-background-color, #e8e8e8)';
    const document = {
      createElement: () => ({
        style: {
          cssText: '',
          _background: '',
          get backgroundColor() { return this._background; },
          set backgroundColor(value) {
            this._background = value;
            if (value === trackExpression) trackProbes += 1;
            else if (/color\(from|color-mix/.test(value)) conversionProbes += 1;
          },
        },
        remove() {},
      }),
      defaultView: {
        getComputedStyle: probe => ({
          backgroundColor: probe.style.backgroundColor === trackExpression
            ? 'oklch(0.5 0.1 200)'
            : 'color(srgb 0.2 0.4 0.6 / 1)',
        }),
      },
    };
    const host = {
      ownerDocument: document,
      shadowRoot: { querySelector: () => null },
      isConnected: true,
      appendChild() {},
    };
    const first = buildStackRenderModel({
      hass: { states: {} },
      stackConfig,
      cardConfig: config,
      host,
      paintState,
    });
    expect(trackProbes).toBe(1);
    expect(conversionProbes).toBe(1);
    expect(first.barModel.baseline.configured).toBe(true);

    buildStackRenderModel({
      hass: { states: {} },
      stackConfig,
      cardConfig: config,
      host,
      paintState,
      previousPalette: first.palette,
    });
    expect(trackProbes).toBe(1);
    expect(conversionProbes).toBe(1);
  });

  it('rounds exposed composition ends while leaving internal boundaries square', () => {
    expect(radius).toBe('var(--sbcp-bar-radius, 6px)');
    const normal = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'B', value: { fixed: 20 } },
      ],
    });
    expect(layerById(normal, 'component:0').revealStyle).toContain(`round ${radius} 0 0 ${radius}`);
    expect(layerById(normal, 'component:1').revealStyle).toContain(`round 0 ${radius} ${radius} 0`);

    const bipolar = build({
      mode: 'actual',
      scale: { min: -50, max: 50 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 50 } },
      components: [
        { name: 'Positive', value: { fixed: 20 } },
        { name: 'Negative', value: { fixed: -15 } },
      ],
    });
    expect(layerById(bipolar, 'component:0').revealStyle).toContain(`round 0 ${radius} ${radius} 0`);
    expect(layerById(bipolar, 'component:1').revealStyle).toContain(`round ${radius} 0 0 ${radius}`);

    const available = build({
      mode: 'actual',
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [
        { name: 'Used', value: { fixed: 20 } },
        { name: 'Available', available: true },
      ],
    });
    expect(layerById(available, 'component:0').revealStyle).toContain(`round ${radius} 0 0 ${radius}`);
    expect(layerById(available, 'available:1').revealStyle).toContain(`round 0 ${radius} ${radius} 0`);
  });

  it('uses explicit component Paint, opacity and separators only for similar colours', () => {
    const similar = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 20 }, paint: { color: '#ff0000' } },
        { name: 'B', value: { fixed: 20 }, paint: { color: '#ff0303', opacity: 50 } },
      ],
    });
    expect(layerById(similar, 'component:0').paintStyle).toContain('#ff0000');
    expect(layerById(similar, 'component:0').revealStyle).toMatch(/display:block;clip-path:inset\(0 80% 0 0%/);
    expect(layerById(similar, 'component:1').paintStyle).toContain('opacity:0.5');
    expect(layerById(similar, 'component:1').revealStyle).toMatch(/display:block;clip-path:inset\(0 60% 0 20%/);
    expect(similar.barModel.fill.paintLayers.some((layer) => layer.id.startsWith('separator:'))).toBe(true);

    const distinct = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 20 }, paint: { color: '#ff0000' } },
        { name: 'B', value: { fixed: 20 }, paint: { color: '#0000ff' } },
      ],
    });
    expect(distinct.barModel.fill.paintLayers.some((layer) => layer.id.startsWith('separator:'))).toBe(false);
  });

  it('inherits stack Paint opacity for generated component colours', () => {
    const view = build({
      mode: 'actual',
      paint: { opacity: 50 },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    });
    expect(layerById(view, 'component:0').paintStyle).toContain('opacity:0.5');
  });

  it('seeds the palette from declaration slot zero only', () => {
    const first = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 20 } },
        { name: 'B', value: { fixed: 20 }, paint: { color: '#ff0000' } },
      ],
    });
    const second = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 20 } },
        { name: 'B', value: { fixed: 20 }, paint: { color: '#00ff00' } },
      ],
    });
    expect(layerById(first, 'component:0').paintStyle)
      .toBe(layerById(second, 'component:0').paintStyle);

    const rejectedSlot = build({
      mode: 'actual', paint: { color: '#224466' },
      components: [null, { value: 20, paint: { color: '#ff0000' } }, { value: 20 }, null],
    });
    expect(layerById(rejectedSlot, 'component:2').paintStyle).toContain(buildStackPalette('#224466', 4)[2]);
  });

  it('inherits a Card Paint preset when the stack authors no Paint', () => {
    const registry = {
      status: 'ready',
      presets: { house: { fill_style: 'solid', color: '#00ff00' } },
    };
    const raw = {
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    };
    const withCardPreset = build(raw, {
      card: { bar: { paint: { preset: 'house' } } },
      paintRegistry: registry,
    });
    const withoutPreset = build(raw, { paintRegistry: registry });
    expect(layerById(withCardPreset, 'component:0').paintStyle)
      .toContain(buildStackPalette('#00ff00', 1)[0]);
    expect(layerById(withCardPreset, 'component:0').paintStyle)
      .not.toBe(layerById(withoutPreset, 'component:0').paintStyle);
  });

  it('suppresses inherited preset colour and opacity for a component preset:null', () => {
    const registry = {
      status: 'ready',
      presets: { house: { fill_style: 'solid', color: '#00ff00', opacity: 40 } },
    };
    const view = build({
      mode: 'actual',
      paint: { preset: 'house' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'OptOut', value: { fixed: 20 }, paint: { preset: null } },
        { name: 'Inherits', value: { fixed: 20 } },
      ],
    }, { paintRegistry: registry, card: { bar: { paint: { color: '#123456', fill_style: 'solid', opacity: 12 } } } });
    const optOut = layerById(view, 'component:0').paintStyle;
    const inherits = layerById(view, 'component:1').paintStyle;
    expect(optOut).toContain('#123456');
    expect(optOut).toContain('opacity:0.12');
    expect(inherits).toContain('opacity:0.4');
    expect(inherits).toContain('oklch(');
  });

  it('uses the Card manual layer when the Stack opts out of its preset', () => {
    const view = build({
      mode: 'actual', paint: { preset: null },
      components: [{ value: 20, paint: {} }, { value: 20 }],
    }, {
      card: { bar: { paint: { preset: 'house', color: '#123456', fill_style: 'solid' } } },
      paintRegistry: { status: 'ready', presets: { house: { fill_style: 'solid', color: 'green', opacity: 40 } } },
    });
    expect(layerById(view, 'component:0').paintStyle).toContain('#123456');
    expect(layerById(view, 'component:0').paintStyle).not.toContain('opacity:');
    expect(layerById(view, 'component:1').paintStyle).toContain(buildStackPalette('#123456', 2)[1]);
  });

  it('resamples the generated palette from the slot-zero component preset', () => {
    const raw = {
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Seed', value: { fixed: 20 }, paint: { preset: 'seed' } },
        { name: 'Generated', value: { fixed: 20 } },
      ],
    };
    const green = build(raw, {
      paintRegistry: { status: 'ready', presets: { seed: { fill_style: 'solid', color: '#00ff00' } } },
    });
    const magenta = build(raw, {
      paintRegistry: { status: 'ready', presets: { seed: { fill_style: 'solid', color: '#ff00ff' } } },
    });
    expect(layerById(green, 'component:1').paintStyle).toContain(buildStackPalette('#00ff00', 2)[1]);
    expect(layerById(magenta, 'component:1').paintStyle).toContain(buildStackPalette('#ff00ff', 2)[1]);

    raw.components[0].paint = { fill_style: 'gradient', gradient_stops: [
      { pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' },
    ] };
    const midpoint = build(raw);
    expect(layerById(midpoint, 'component:1').paintStyle).toContain(buildStackPalette('#808080', 2)[1]);

    raw.components[0].paint = { fill_style: 'solid', color: 'var(--unavailable)' };
    const recovered = build({ ...raw, paint: { fill_style: 'solid', color: '#224466' } });
    expect.soft(layerById(recovered, 'component:1').paintStyle).toContain(buildStackPalette('#224466', 2)[1]);
    expect.soft(recovered.diagnostics).toContainEqual(expect.objectContaining({
      code: 'paint_seed_unusable', path: 'stacks[0].components[0].paint',
    }));
    raw.components[0].paint.color = 'transparent';
    const transparent = build({ ...raw, paint: { fill_style: 'solid', color: '#224466' } });
    expect(layerById(transparent, 'component:0').paintStyle).toContain('transparent');
    expect(layerById(transparent, 'component:1').paintStyle).toContain(buildStackPalette('#224466', 2)[1]);
    const stackPaint = { fill_style: 'solid', color: 'var(--also-unavailable)',
      segments: [{ from: '0%', color: '#ff00ff' }] };
    const segmentSeed = build({ ...raw, paint: stackPaint });
    expect(layerById(segmentSeed, 'component:1').paintStyle).toContain(buildStackPalette('#ff00ff', 2)[1]);
    expect(segmentSeed.diagnostics.filter(({ code }) => code === 'paint_seed_unusable').map(({ path }) => path))
      .toEqual(['stacks[0].components[0].paint', 'stacks[0].paint']);
    stackPaint.segments[0].color = 'var(--unavailable-segment)';
    const themeSeed = build({ ...raw, paint: stackPaint });
    expect(layerById(themeSeed, 'component:1').paintStyle).toContain(buildStackPalette('#4a9eff', 2)[1]);
    expect(themeSeed.diagnostics.at(-1)).toMatchObject({
      code: 'paint_seed_unusable', path: 'stacks[0].paint.segments[0].color',
    });
  });

  it('samples solid_fill at the unclipped semantic midpoint', () => {
    const view = build({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
      components: [{
        name: 'Gradient',
        value: { fixed: 150 },
        paint: {
          color: '#123456',
          fill_style: 'gradient',
          solid_fill: true,
          gradient_stops: [
            { pos: 0, color: '#000000' },
            { pos: 100, color: '#ffffff' },
          ],
        },
      }],
    });
    const style = layerById(view, 'component:0').paintStyle;
    expect(style).toContain('191,191,191');
    expect(style).not.toContain('#123456');
    const large = build({
      mode: 'actual', scale: { min: 0, max: 1.6e308 },
      components: [{ value: 1.2e308 }, { value: 4e307, paint: {
        fill_style: 'gradient', solid_fill: true,
        gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }],
      } }],
    });
    expect(layerById(large, 'component:1').paintStyle).toContain('223,223,223');

    const bands = { fill_style: 'bands', color: '#ff0000', segments: [
      { from: '10%', to: '20%', color: '#000000' }, { from: '80%', to: '90%', color: '#ffffff' },
    ] };
    const gap = build({
      mode: 'actual', scale: { direction: 'reverse' }, paint: bands,
      components: [{ value: 100 }],
    });
    const flat = build({
      mode: 'actual',
      components: [{ value: 100, paint: { ...bands, solid_fill: true } }],
    });
    expect.soft(layerById(gap, 'component:0').paintStyle).toContain(buildStackPalette('#808080', 1)[0]);
    expect.soft(layerById(flat, 'component:0').paintStyle).toContain('rgb(128,128,128)');
  });

  it('resolves stack and component Paint presets through the registry', () => {
    const registry = {
      status: 'ready',
      presets: {
        accent: { fill_style: 'solid', color: '#00ff00', opacity: 44 },
        component: { fill_style: 'solid', color: '#ff0000', opacity: 30 },
      },
    };
    const view = build({
      mode: 'actual',
      paint: { preset: 'accent' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Generated', value: { fixed: 20 } },
        { name: 'Preset', value: { fixed: 20 }, paint: { preset: 'component' } },
        { name: 'Override', value: { fixed: 20 }, paint: { preset: 'component', color: '#0000ff', opacity: 0 } },
      ],
    }, { paintRegistry: registry });
    expect(layerById(view, 'component:0').paintStyle).toContain('opacity:0.44');
    expect(layerById(view, 'component:1').paintStyle).toMatch(/#ff0000|rgb\(255, 0, 0\)/);
    expect(layerById(view, 'component:1').paintStyle).toContain('opacity:0.3');
    expect(layerById(view, 'component:2').paintStyle).toContain('#0000ff');
    expect(layerById(view, 'component:2').paintStyle).toMatch(/opacity:0;/);
    expect(view.diagnostics.map((entry) => entry.code)).not.toContain('paint_preset_missing');
  });

  it('reports a missing stack Paint preset with its authoring path', () => {
    const config = normalizeCardConfig({ stacks: [{
      mode: 'actual',
      paint: { preset: 'missing' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    }] });
    const inventory = createPaintInventory(config);
    const [card, stack, component] = inventory.scopes;
    expect(inventory.scopes.map(scope => scope.type)).toEqual(['card', 'stack', 'component']);
    expect(stack.destinations[0].parent).toBe(card.destinations.find(entry => entry.destination.id === 'bar'));
    expect(component.destinations[0].parent).toBe(stack.destinations[0]);
    const prepared = preparePaintState(inventory, { status: 'ready', presets: {} });
    expect(prepared.diagnostics).toEqual([expect.objectContaining({
      code: 'paint_preset_missing', reference: 'missing', path: 'stacks[0].paint.preset',
    })]);

    const invalid = normalizeCardConfig({ stacks: [null, { mode: 'actual', paint: false,
      components: [null, { value: 20, paint: { opacity: -1 } }] }] });
    expect.soft(validateNormalizedConfig(invalid).warnings).toEqual(expect.arrayContaining([
      expect.objectContaining({ code: 'paint.invalid_value', path: 'stacks[1].paint' }),
      expect.objectContaining({ code: 'paint.invalid_value', path: 'stacks[1].components[1].paint.opacity' }),
    ]));
  });

  it('renders Available and respects reverse, clipping and off-scale geometry', () => {
    const view = build({
      mode: 'actual',
      scale: { min: -20, max: 80, direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
      components: [
        { name: 'App', value: { fixed: 30 } },
        { name: 'Neg', value: { fixed: -10 } },
        { name: 'Available-', available: true, side: 'negative' },
      ],
    });
    expect(layerById(view, 'component:0').revealStyle).toMatch(/inset\(0 20% 0 50%/);
    expect(layerById(view, 'available:2').revealStyle).toMatch(/inset\(0 0% 0 90%/);

    const offScale = build({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      components: [{ name: 'App', value: { fixed: 10 } }],
    });
    expect(offScale.barModel.fill.paintLayers.map((layer) => layer.id)).toEqual(['clip-cue:left']);
    expect(layerById(offScale, 'clip-cue:left').paintStyle).toBe('--sbcp-stripe-position:0%;');

    const scaleOnly = build({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(scaleOnly, 'clip-cue:right').paintStyle).toBe('--sbcp-stripe-position:100%;');
    expect(scaleOnly.model.overflow.positive).toBe(false);

    const reverseScaleOnly = build({
      mode: 'actual',
      scale: { min: 0, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(reverseScaleOnly, 'clip-cue:left').paintStyle).toBe('--sbcp-stripe-position:0%;');
    expect(reverseScaleOnly.model.overflow.positive).toBe(false);

    const clipped = build({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(clipped, 'component:0').revealStyle).toMatch(/inset\(0 0% 0 0%/);
    expect(clipped.barModel.fill.paintLayers.some((layer) => layer.id === 'clip-cue:right')).toBe(true);
    expect(layerById(clipped, 'clip-cue:right').paintStyle).toBe('--sbcp-stripe-position:100%;');
    expect(clipped.geometry.clipped.positive).toBe(true);
    expect(clipped.model.overflow.positive).toBe(true);

    const bothEdges = build({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(bothEdges, 'clip-cue:left').paintStyle).toBe('--sbcp-stripe-position:0%;');
    expect(layerById(bothEdges, 'clip-cue:right').paintStyle).toBe('--sbcp-stripe-position:100%;');

    const bothEdgesReverse = build({
      mode: 'actual',
      scale: { min: 20, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(bothEdgesReverse, 'clip-cue:left').paintStyle).toBe('--sbcp-stripe-position:0%;');
    expect(layerById(bothEdgesReverse, 'clip-cue:right').paintStyle).toBe('--sbcp-stripe-position:100%;');
  });

  it('builds applicable Target and generic markers with effective units and Card precision fallback', () => {
    const view = build({
      name: 'Memory',
      mode: 'actual',
      formatting: { unit: 'GB', decimal: 'invalid' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      target: { at: { fixed: 75 }, label: { show: true, text: 'Target' } },
      markers: [{ at: 25, label: { show: true, text: 'Low' } }],
      components: [{ name: 'App', value: { fixed: 30 } }],
    }, { card: { formatting: { decimal: 2 } } });
    const target = view.markers.find((marker) => marker.type === 'target');
    const generic = view.markers.find((marker) => marker.type === 'generic');
    expect(target).toMatchObject({ visible: true, position: 75 });
    expect(target.label.text).toContain('Target');
    expect(target.label.unit).toBe('GB');
    expect(target.label.number).toMatch(/^75[.,]00$/);
    expect(generic).toMatchObject({ visible: true, position: 25, lane: 'below' });
    expect(generic.label.text).toContain('Low');
    expect(generic.label.number).toMatch(/^25[.,]00$/);
  });

  it('uses a generic marker label entity value through ordinary-bar label resolution', () => {
    const view = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      markers: [{ at: 25, show_marker: false, label: { show: true, entity: 'sensor.label' } }],
      components: [{ name: 'App', value: { fixed: 30 } }],
    }, { card: { formatting: { unit: { entity: 'sensor.symbol' } } }, states: {
      'sensor.label': state(80, { unit_of_measurement: 'x' }), 'sensor.symbol': state('GB'),
    } });
    expect(view.primary.unit).toBe('GB');
    const generic = view.markers.find((marker) => marker.type === 'generic');
    expect(generic.label.text).toContain('80');
    expect(generic.label.text).not.toContain('25');
    expect(generic.label.unit).toBe('x');
    expect(generic).toMatchObject({ visible: true, showMarker: false, labelVisible: true });
    expect(view.markerLaneOccupancy).toEqual({ above: false, below: true });
    expect(view.markerLabelLaneOccupancy).toEqual({ above: false, below: true });
  });

  it('presents selected quantities and unavailable/overflow states', () => {
    const utilization = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      display: { quantity: 'utilization.positive' },
      components: [{ name: 'App', value: { fixed: 50 } }],
    });
    expect(utilization.primary).toMatchObject({ number: '50', unit: '%', text: '50%' });

    const unavailable = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      display: { quantity: 'magnitude' },
      components: [{ name: 'Missing', value: { entity: 'sensor.missing' } }],
    });
    expect(unavailable.primary.text).toBe('?');

    const overflow = build({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      display: { quantity: 'utilization' },
      components: [{ name: 'App', value: { fixed: 12 } }],
    });
    expect(overflow.primary.text).toBe('overflow');
    expect(stackLegendSummary(overflow.model)).toEqual([
      { id: 'capacity', value: '0' }, { id: 'available', value: '0' }, { id: 'utilization', value: 'overflow' },
    ]);

    const bipolar = (positive, negative, load) => build({
      mode: 'actual', scale: { min: -4500, max: 4500 }, capacity: { positive, negative },
      display: { quantity: 'utilization' }, formatting: { decimal: 0, unit: 'W' },
      components: [{ value: load }],
    });
    const grid = bipolar(4500, 4500, 1850);
    expect(grid.primary.text).toBe('41%');
    expect(grid.model.sortKeys.utilization).toBeCloseTo(41.111);
    expect.soft(stackLegendSummary(grid.model, 0, { number_format: 'comma_decimal' })).toEqual([
      { id: 'capacity', value: '9,000 W', positive: '4,500 W', negative: '4,500 W' },
      { id: 'available', value: '7,150 W', positive: '2,650 W', negative: '4,500 W' },
      { id: 'utilization', value: '21%', positive: '41%', negative: '0%' },
    ]);
    for (const [positive, negative, load, overall, pos, neg] of [
      [100, 50, -75, '50%', '0%', '150%'],
      [100, 50, 180, '120%', '180%', '0%'],
      [0, 100, 12, '12%', 'overflow', '0%'],
      [0, 0, 0, '0%', '0%', '0%'],
      [0, 0, 12, 'overflow', 'overflow', '0%'],
      ['sensor.missing', 100, -12, '? %', '? %', '12%'],
      [100, 100, 'sensor.missing', '? %', '? %', '? %'],
    ]) {
      const { model } = bipolar(positive, negative, load);
      expect.soft(stackLegendSummary(model, 0)[2]).toEqual({
        id: 'utilization', value: overall, positive: pos, negative: neg,
      });
    }
  });

  it('presents the model’s independent side quantities and keeps individual readings when composition is suppressed', () => {
    const raw = { mode: 'actual', scale: { min: -50, max: 100 }, components: [
      { value: 'sensor.a' }, { value: 'sensor.b' }, { value: 'sensor.missing' },
    ] };
    const view = (second, excluded = []) => build(raw, { showLegend: true, states: {
      'sensor.a': state(10, { unit_of_measurement: 'W' }), 'sensor.b': state(-20, { unit_of_measurement: second }),
    }, legendStates: new Map(excluded.map(index => [`component:${index}`, 'excluded'])) });
    const incomplete = view('W');
    expect(stackLegendSummary(incomplete.model).map(field => field.value)).toEqual(['150 W', '? W', '? %']);
    const incompatible = view('kW', [2]);
    expect(incompatible.legendEntries.map(entry => entry.value)).toEqual([
      '10 W · Incompatible units', '-20 kW · Incompatible units', 'Unavailable',
    ]);
    expect(stackLegendSummary(incompatible.model).map(field => field.value)).toEqual(['150', '?', '? %']);
    expect(stackLegendSummary(view('W', [2]).model)).toEqual([
      { id: 'capacity', value: '150 W', positive: '100 W', negative: '50 W' },
      { id: 'available', value: '120 W', positive: '90 W', negative: '30 W' },
      { id: 'utilization', value: '20%', positive: '10%', negative: '40%' },
    ]);
    const recovered = view('kW', [1, 2]);
    expect(recovered.legendEntries[1].value).toBe('-20 kW');
    expect(recovered.primary.text).toBe('10 W');
    const invalid = build({ ...raw, mode: 'proportional', components: [{ value: -5 }] }, { showLegend: true });
    expect(invalid.legendEntries[0].value).toBe('-5 · Invalid contribution');
  });

  it('returns a render model for proportional stacks and none for invalid modes', () => {
    const view = build({ mode: 'proportional', components: [] });
    expect(view).not.toBeNull();
    expect(view.compositionState).toBe('empty');
    expect(view.missingIndicators).toEqual([]);
    expect(build({ mode: 'relative', components: [] })).toBeNull();
  });
});

describe('S4 proportional stack render model', () => {
  const proportional = (overrides = {}, context = {}) => build({
    mode: 'proportional',
    capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
    ...overrides,
  }, context);

  it('renders composition shares on the 0-100 paint axis without actual-only layers', () => {
    const view = proportional({
      components: [
        { name: 'A', value: { fixed: 30 }, paint: { color: '#ff0000' } },
        { name: 'B', value: { fixed: 70 } },
      ],
    });
    expect(view.geometry.state).toBe('eligible');
    expect(view.compositionState).toBe('complete');
    expect(view.missingIndicators).toEqual([]);
    expect(layerById(view, 'component:0').revealStyle).toMatch(/inset\(0 70% 0 0%/);
    expect(layerById(view, 'component:1').revealStyle).toMatch(/inset\(0 0% 0 30%/);
    expect(view.markers).toEqual([]);
    expect(view.barModel.markers).toEqual([]);
    expect(view.barModel.baseline.configured).toBe(false);
    expect(view.barModel.fill.paintLayers.some(layer => layer.id.startsWith('clip-cue:'))).toBe(false);
  });

  it('marks missing and invalid composition positions without a status pill', () => {
    const trailing = proportional({
      display: { quantity: 'capacity' },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Unknown', value: { entity: 'sensor.missing' } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(trailing.primary.text).toContain('100');
    expect(trailing.compositionState).toBe('partial');
    expect(trailing.missingIndicators).toEqual([
      expect.objectContaining({ positionPercent: 100, kind: 'missing' }),
    ]);

    const middle = proportional({
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'Unknown', value: { entity: 'sensor.missing' } },
        { name: 'B', value: { fixed: 20 } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(middle.missingIndicators).toEqual([
      expect.objectContaining({ positionPercent: 60, kind: 'missing' }),
    ]);

    const leading = proportional({
      components: [
        { name: 'Unknown', value: { entity: 'sensor.missing' } },
        { name: 'Known', value: { fixed: 30 } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(leading.missingIndicators).toEqual([
      expect.objectContaining({ positionPercent: 0, kind: 'missing' }),
    ]);

    const invalid = proportional({
      display: { quantity: 'capacity' },
      components: [
        { name: 'Positive', value: { fixed: 60 } },
        { name: 'Negative', value: { fixed: -10 } },
      ],
    });
    expect(invalid.primary.text).toContain('100');
    expect(invalid.compositionState).toBe('invalid');
    expect(invalid.missingIndicators).toEqual([
      expect.objectContaining({ positionPercent: 100, kind: 'invalid' }),
    ]);

    const empty = proportional({ components: [] });
    expect(empty.compositionState).toBe('empty');
    expect(empty.missingIndicators).toEqual([]);

    const invalidAndPartial = proportional({
      components: [
        { name: 'Negative', value: { fixed: -10 } },
        { name: 'Unknown', value: { entity: 'sensor.missing' } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(invalidAndPartial.compositionState).toBe('invalid');
    expect(invalidAndPartial.missingIndicators).toEqual([]);
    expect(invalidAndPartial.diagnostics.map(entry => entry.code))
      .toContain('stacks.component.unavailable');
  });

  it('reports suppression without composition layers', () => {
    const view = proportional({
      components: [
        { name: 'Energy', value: { entity: 'sensor.energy' } },
        { name: 'Power', value: { entity: 'sensor.power' } },
      ],
    }, {
      states: {
        'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
        'sensor.power': state(5, { unit_of_measurement: 'kW' }),
      },
    });
    expect(view.compositionState).toBe('suppressed');
    expect(view.missingIndicators).toEqual([]);
    expect(view.geometry.state).toBe('suppressed');
    expect(view.barModel.fill.paintLayers).toEqual([]);
  });

  it('formats the authoritative value and applicable capacity independently of the composition', () => {
    const view = proportional({
      formatting: { unit: 'GB' },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 30 } },
      components: [{ name: 'Load', value: { fixed: 80 } }],
    });
    expect(view.primary.text).toBe('80 / 50 GB');
    expect(view.geometry.segments[0].endPct).toBe(100);
    expect(view.model.overflow.positive).toBe(true);
  });

  it('supplies physical missing-data stripe anchors in both directions regardless of overflow', () => {
    const normal = proportional({
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [
        { name: 'Load', value: { fixed: 80 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(layerById(normal, 'missing:1').paintStyle).toBe('--sbcp-stripe-position:100%;');

    const reverse = proportional({
      scale: { min: 0, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [
        { name: 'Load', value: { fixed: 80 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(layerById(reverse, 'missing:1').paintStyle).toBe('--sbcp-stripe-position:0%;');

    const control = proportional({
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Load', value: { fixed: 30 } },
        { name: 'Missing', value: { entity: 'sensor.missing' } },
      ],
    }, { states: { 'sensor.missing': state('unavailable') } });
    expect(layerById(control, 'missing:1').paintStyle).toBe('--sbcp-stripe-position:100%;');
  });

  it('falls back a proportional Paint with an absolute anchor and preserves geometry', () => {
    const registry = {
      status: 'ready',
      presets: {
        absolute: {
          fill_style: 'bands',
          segments: [{ from: { fixed: 10 }, to: { fixed: 90 }, color: '#ff0000' }],
        },
        percentage: {
          fill_style: 'bands',
          segments: [{ from: '10%', to: '90%', color: '#00ff00' }],
        },
      },
    };
    const absoluteConfig = normalizeCardConfig({ stacks: [{
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 50 }, paint: { preset: 'absolute' } }],
    }] });
    const absolutePrepared = preparePaintState(createPaintInventory(absoluteConfig), registry);
    expect(absolutePrepared.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: 'paint_anchors_absolute_proportional',
        path: 'stacks[0].components[0].paint.segments',
        message: 'Use percentages for color band limits on proportional Stacks.',
      }),
    ]));
    const absoluteView = buildStackRenderModel({
      hass: { states: {} },
      stackConfig: absoluteConfig.stacks[0],
      cardConfig: absoluteConfig,
      paintState: absolutePrepared,
    });
    expect(absoluteView.geometry.state).toBe('eligible');
    expect(absoluteView.geometry.segments).toHaveLength(1);
    expect(layerById(absoluteView, 'component:0').paintStyle).not.toContain('#ff0000');

    const percentageConfig = normalizeCardConfig({ stacks: [{
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 50 }, paint: { preset: 'percentage' } }],
    }] });
    const percentagePrepared = preparePaintState(createPaintInventory(percentageConfig), registry);
    expect(percentagePrepared.diagnostics.some(entry =>
      entry.code === 'paint_anchors_absolute_proportional')).toBe(false);
    const percentageView = buildStackRenderModel({
      hass: { states: {} },
      stackConfig: percentageConfig.stacks[0],
      cardConfig: percentageConfig,
      paintState: percentagePrepared,
    });
    expect(layerById(percentageView, 'component:0').paintStyle).toContain('#00ff00');
  });

  it('keeps a compatible manual Paint for a preset opt-out after whole-Paint fallback', () => {
    const registry = {
      status: 'ready',
      presets: {
        absolute: {
          fill_style: 'bands',
          segments: [{ from: { fixed: 10 }, to: { fixed: 90 }, color: '#ff0000' }],
        },
      },
    };
    const config = normalizeCardConfig({ stacks: [{
      mode: 'proportional',
      paint: { preset: 'absolute', fill_style: 'solid', color: '#123456' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 50 }, paint: { preset: null } }],
    }] });
    const prepared = preparePaintState(createPaintInventory(config), registry);
    expect(prepared.diagnostics).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: 'paint_anchors_absolute_proportional',
        path: 'stacks[0].paint.segments',
      }),
    ]));
    const view = buildStackRenderModel({
      hass: { states: {} },
      stackConfig: config.stacks[0],
      cardConfig: config,
      paintState: prepared,
    });
    expect(view.geometry.state).toBe('eligible');
    expect(layerById(view, 'component:0').paintStyle).toMatch(/#123456|rgb\(18, 52, 86\)/);
  });
});

it('projects Actual Stack reference extrema independently with D23 and reserved lanes', () => {
  const raw = { mode: 'actual', name: 'Grid', scale: { min: -100, max: 100, direction: 'reverse' },
    components: [{ value: 'sensor.phase' }], peak: { entity: 'sensor.net' },
    floor: { enabled: true, entity: 'sensor.ref', attribute: 'power', label: { show: true } },
    markers: [1, 2, 3, 4].flatMap(at => [{ at }, { at, lane: 'above' }]) };
  const card = { peak: { enabled: true, label: { text: 'High', show: true }, direction: 'outward' } };
  const read = (unit, formatting, status = 'available') => build({ ...raw, formatting }, {
    card, showLegend: true, states: {
      'sensor.phase': state(3, { unit_of_measurement: 'W' }),
      'sensor.net': state(11, { unit_of_measurement: unit }),
      'sensor.ref': state('unavailable', { unit_of_measurement: 'W' }),
    }, historicalExtrema: { peak: { status, value: 60 }, floor: { status: 'available', value: -50 } },
  });
  for (const unit of [' W ', null, '']) {
    const view = read(unit);
    expect(view.markers.filter(m => m.type === 'generic')).toHaveLength(6);
    expect(view.markers.find(m => m.id === 'peak')).toMatchObject({
      visible: true, position: 20, direction: 'outward', label: { text: 'High 60 W' },
    });
    expect(view.markers.find(m => m.id === 'floor')).toMatchObject({ visible: true, position: 75 });
    expect(view.legendEntries.slice(1, 3).map(e => e.id)).toEqual(['peak', 'floor']);
  }
  for (const formatting of [undefined, { unit: 'W' }]) {
    const mismatch = read('kW', formatting);
    expect(mismatch.diagnostics).toContainEqual(expect.objectContaining({
      code: 'stacks.extrema.unit_incompatible', path: 'stacks[0].peak', entity: 'sensor.net',
    }));
    expect(mismatch.markers.find(m => m.id === 'peak')).toMatchObject({ visible: false, value: null });
    expect(mismatch.markers.find(m => m.id === 'floor').visible).toBe(true);
    expect(mismatch.legendEntries[1].value).toBe('Unavailable');
  }
  const override = read('kW', { unit: 'kW' });
  expect(override.markers.find(m => m.id === 'peak').visible).toBe(true);
  expect(override.markers.find(m => m.id === 'floor').visible).toBe(false);
  expect(read('W', undefined, 'unavailable').diagnostics).toContainEqual(expect.objectContaining({
    code: 'history.marker.unavailable', path: 'stacks[0].peak', entity: 'sensor.net',
  }));

  // A unitless Stack can use an Attribute with known units. A longer window
  // can still have a valid raw sample even though statistics are unavailable.
  const partial = build({ ...raw, components: [{ value: 3 }], floor: { ...raw.floor, window: '7d' } }, {
    states: { 'sensor.ref': state(99, { unit_of_measurement: 'W', power: 12 }) },
    historicalExtrema: { floor: { status: 'partial', value: 0, provenance: {
      coverage: { reason: 'Long-term statistics are not available for entity attributes' },
    } } },
  });
  expect(partial.markers.find(m => m.id === 'floor')).toMatchObject({ visible: true, value: 0, historyStatus: 'partial' });
  expect(partial.diagnostics).toContainEqual(expect.objectContaining({
    code: 'history.marker.partial', path: 'stacks[0].floor', severity: 'warning',
    entity: 'sensor.ref', area: expect.stringContaining('power'), window: '7d',
  }));
});

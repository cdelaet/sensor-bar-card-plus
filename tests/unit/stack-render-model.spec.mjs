import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { buildStackRenderModel } from '../../src/view-model/stack-render-model.js';
import { buildStackPalette } from '../../src/view-model/stack-palette.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { createPaintInventory, preparePaintState } from '../../src/view-model/paint-destinations.js';

const state = (value, attributes = {}) => ({ state: String(value), attributes });

function build(raw, { card = {}, states = {}, host = null, paintRegistry = null } = {}) {
  const config = normalizeCardConfig({ ...card, stacks: [raw] });
  return buildStackRenderModel({
    hass: { states },
    stackConfig: config.stacks[0],
    cardConfig: config,
    host,
    paintState: preparePaintState(createPaintInventory(config), paintRegistry),
  });
}

const layerById = (view, id) => view.barModel.fill.paintLayers.find((layer) => layer.id === id);

describe('S3 actual stack render model', () => {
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
    expect(view.primary.text).toBe('50');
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
    const normal = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'A', value: { fixed: 30 } },
        { name: 'B', value: { fixed: 20 } },
      ],
    });
    expect(layerById(normal, 'component:0').revealStyle).toContain('round 6px 0 0 6px');
    expect(layerById(normal, 'component:1').revealStyle).toContain('round 0 6px 6px 0');

    const bipolar = build({
      mode: 'actual',
      scale: { min: -50, max: 50 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 50 } },
      components: [
        { name: 'Positive', value: { fixed: 20 } },
        { name: 'Negative', value: { fixed: -15 } },
      ],
    });
    expect(layerById(bipolar, 'component:0').revealStyle).toContain('round 0 6px 6px 0');
    expect(layerById(bipolar, 'component:1').revealStyle).toContain('round 6px 0 0 6px');

    const available = build({
      mode: 'actual',
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [
        { name: 'Used', value: { fixed: 20 } },
        { name: 'Available', available: true },
      ],
    });
    expect(layerById(available, 'component:0').revealStyle).toContain('round 6px 0 0 6px');
    expect(layerById(available, 'available:1').revealStyle).toContain('round 0 6px 6px 0');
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
    expect(layerById(offScale, 'clip-cue:left').paintStyle).toContain('left:0px');

    const scaleOnly = build({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(scaleOnly, 'clip-cue:right').paintStyle).toContain('right:0px');
    expect(scaleOnly.model.overflow.positive).toBe(false);

    const reverseScaleOnly = build({
      mode: 'actual',
      scale: { min: 0, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(reverseScaleOnly, 'clip-cue:left').paintStyle).toContain('left:0px');
    expect(reverseScaleOnly.model.overflow.positive).toBe(false);

    const clipped = build({
      mode: 'actual',
      scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(clipped, 'component:0').revealStyle).toMatch(/inset\(0 0% 0 0%/);
    expect(clipped.barModel.fill.paintLayers.some((layer) => layer.id === 'clip-cue:right')).toBe(true);
    expect(layerById(clipped, 'clip-cue:right').paintStyle).toContain('right:3px');
    expect(clipped.geometry.clipped.positive).toBe(true);
    expect(clipped.model.overflow.positive).toBe(true);

    const bothEdges = build({
      mode: 'actual',
      scale: { min: 20, max: 100 },
      capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(bothEdges, 'clip-cue:left').paintStyle).toContain('left:3px');
    expect(layerById(bothEdges, 'clip-cue:right').paintStyle).toContain('right:3px');

    const bothEdgesReverse = build({
      mode: 'actual',
      scale: { min: 20, max: 100, direction: 'reverse' },
      capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 120 } }],
    });
    expect(layerById(bothEdgesReverse, 'clip-cue:left').paintStyle).toContain('left:3px');
    expect(layerById(bothEdgesReverse, 'clip-cue:right').paintStyle).toContain('right:3px');
  });

  it('builds applicable Target and generic markers with effective units', () => {
    const view = build({
      name: 'Memory',
      mode: 'actual',
      formatting: { unit: 'GB' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      target: { at: { fixed: 75 }, label: { show: true, text: 'Target' } },
      markers: [{ at: 25, label: { show: true, text: 'Low' } }],
      components: [{ name: 'App', value: { fixed: 30 } }],
    });
    const target = view.markers.find((marker) => marker.type === 'target');
    const generic = view.markers.find((marker) => marker.type === 'generic');
    expect(target).toMatchObject({ visible: true, position: 75 });
    expect(target.label.text).toContain('Target');
    expect(target.label.unit).toBe('GB');
    expect(generic).toMatchObject({ visible: true, position: 25, lane: 'below' });
    expect(generic.label.text).toContain('Low');
    expect(view.markerLaneOccupancy.below).toBe(true);
  });

  it('uses a generic marker label entity value through ordinary-bar label resolution', () => {
    const view = build({
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      markers: [{ at: 25, label: { show: true, entity: 'sensor.label' } }],
      components: [{ name: 'App', value: { fixed: 30 } }],
    }, { states: { 'sensor.label': state(80, { unit_of_measurement: 'x' }) } });
    const generic = view.markers.find((marker) => marker.type === 'generic');
    expect(generic.label.text).toContain('80');
    expect(generic.label.text).not.toContain('25');
    expect(generic.label.unit).toBe('x');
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
    expect(unavailable.primary.text).toBe('unavailable');

    const overflow = build({
      mode: 'actual',
      capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
      display: { quantity: 'utilization' },
      components: [{ name: 'App', value: { fixed: 12 } }],
    });
    expect(overflow.primary.text).toBe('overflow');
  });

  it('returns no render model for proportional or invalid stacks', () => {
    expect(build({ mode: 'proportional', components: [] })).toBeNull();
    expect(build({ mode: 'relative', components: [] })).toBeNull();
  });
});

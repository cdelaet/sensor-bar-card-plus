import { describe, expect, it } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { buildRowViewModel } from '../../src/view-model/row-view-model.js';
import { buildBarRenderModel, getBandsGradientCss, getColor, getRevealTransitionDuration } from '../../src/view-model/bar-render-model.js';
import { renderBar } from '../../src/render/bar-renderer.js';

const entity = 'sensor.power';
const state = value => ({ state: String(value), attributes: {} });

function resolvedRow(appearance, value, options = {}) {
  return buildRowViewModel({ entityConfig: appearance, entityState: state(value), ...options });
}

describe('shared bar presentation without a card instance', () => {
  it.each([
    ['single segment from zero', [{ from: 0, to: 50, color: '#123456' }], 'linear-gradient(to right, #123456 0%, #123456 50%)'],
    ['single segment with leading and trailing extension', [{ from: 20, to: 80, color: '#123456' }], 'linear-gradient(to right, #123456 20%, #123456 80%)'],
    ['separated segments with interpolated gaps', [{ from: 0, to: 20, color: '#123456' }, { from: 40, to: 60, color: '#abcdef' }], 'linear-gradient(to right, #123456 0%, #123456 20%, #abcdef 40%, #abcdef 60%)'],
    ['adjacent segments', [{ from: 0, to: 50, color: '#123456' }, { from: 50, to: 100, color: '#abcdef' }], 'linear-gradient(to right, #123456 0%, #123456 50%, #abcdef 50%, #abcdef 100%)'],
    ['full-range segment', [{ from: 0, to: 100, color: '#123456' }], 'linear-gradient(to right, #123456 0%, #123456 100%)'],
  ])('keeps released edge-extension and interpolation semantics for %s', (_name, bands, expected) => {
    expect(getBandsGradientCss(bands, '#4a9eff')).toBe(expected);
  });

  it('keeps CSS band Paint independent from the bar fallback color', () => {
    const appearance = normalizeCardConfig({
      entity,
      bar: {
        fill_style: 'bands',
        color: '#4a9eff',
        segments: [{ from: '0%', to: '50%', color: '#123456' }],
      },
    });
    const model = buildBarRenderModel(resolvedRow(appearance, 75), appearance, { height: 28 });

    expect(model.fill.paintLayers[0].paintStyle).toContain(
      'background-image:linear-gradient(to right, #123456 0%, #123456 50%);',
    );
  });

  it.each(['solid', 'gradient', 'bands', 'soft_bands', 'band_gradient'])('%s applies opacity to ordinary paint only', fillStyle => {
    const appearance = normalizeCardConfig({ entities: [{ entity, bar: {
      needle: true, paint: { fill_style: fillStyle, color: 'rgb(18 52 86 / 50%)', opacity: 40,
        segments: [{ from: 0, to: 100, color: 'rgb(18 52 86 / 50%)' }] },
    } }] }).entities[0];
    const row = resolvedRow(appearance, 75);
    const model = buildBarRenderModel(row, appearance, { height: 28 });
    const [base, baselineAbove, baselineBelow, aboveTarget] = model.fill.paintLayers;

    expect(base.paintStyle).toMatch(/opacity:0\.4;$/);
    expect(base.paintStyle.match(/opacity:/g)).toHaveLength(1);
    if (fillStyle === 'solid') expect(base.paintStyle).toContain('rgb(18 52 86 / 50%)');
    expect([baselineAbove, baselineBelow, aboveTarget].every(layer => !layer.paintStyle.includes('opacity:'))).toBe(true);
    expect(model.fill.revealStyle).toContain('clip-path:');
    expect(model.needle.show).toBe(true);
    expect(model.fill.geometry).toMatchObject({ start: 0, end: 100 });
    appearance.bar.needle.fill_extent = 'value';
    const tracking = buildBarRenderModel(row, appearance, { height: 28 });
    expect(tracking.fill.geometry).toMatchObject({ start: 0, end: 75 });
    expect(tracking.fill.paintLayers[0]).toEqual(base);
    expect(renderBar(model)).toContain('class="needle-marker"');
  });

  it('inherits Needle extent independently of visibility and uses conventional Target clips in all directions', () => {
    for (const direction of ['normal', 'reverse']) for (const barDirection of ['normal', 'reverse']) {
      const appearances = normalizeCardConfig({
        scale: { direction }, bar: { direction: barDirection, needle: { show: true, color: 'red', fill_extent: 'value' } },
        target: { when_above: { at: 60, paint: { color: 'blue' } }, when_below: { at: 40, paint: { color: 'green' } } },
        entities: [entity, ...[false, { color: 'blue' }, { fill_extent: 'full' }, true].map(needle => ({ entity, bar: { needle } }))],
      }).entities;
      for (const value of [25, 75]) {
        const [tracking, disabled, partial, full, shorthand] = appearances.map(a =>
          buildBarRenderModel(resolvedRow(a, value), a, { height: 24 }));
        expect(disabled.needle.configured).toBe(false);
        expect(tracking.needle).toMatchObject({ show: true, pct: direction === 'reverse' ? 100 - value : value, color: 'red' });
        expect(partial.needle.color).toBe('blue');
        expect(tracking.fill).toEqual(disabled.fill);
        expect(partial.fill).toEqual(tracking.fill);
        expect(full.fill.geometry).toMatchObject({ start: 0, end: 100 });
        expect(shorthand.fill).toEqual(full.fill);
        expect(tracking.fill.paintLayers.find(layer => layer.id === (value > 60 ? 'above-target' : 'below-target')).visible).toBe(true);
      }
    }
  });

  it.each([[0, 'opacity:0;'], [50, 'opacity:0.5;'], [100, '']])('uses opacity %s without changing the legacy default', opacity => {
    const appearance = normalizeCardConfig({ entities: [{ entity, bar: { paint: { fill_style: 'solid', opacity } } }] }).entities[0];
    const model = buildBarRenderModel(resolvedRow(appearance, 75), appearance, { height: 28 });
    if (opacity < 100) expect(model.fill.paintLayers[0].paintStyle).toMatch(new RegExp(`opacity:${opacity / 100};$`));
    else expect(model.fill.paintLayers[0].paintStyle).not.toContain('opacity:');
    expect(model.fill.paintLayers.slice(1).every(layer => !layer.paintStyle.includes('opacity:'))).toBe(true);
    const omitted = normalizeCardConfig({ entities: [{ entity, bar: { paint: { fill_style: 'solid' } } }] }).entities[0];
    expect(buildBarRenderModel(resolvedRow(omitted, 75), omitted, { height: 28 }).fill.paintLayers[0].paintStyle)
      .not.toContain('opacity:');
    if (opacity === 100) {
      expect(model.fill.paintLayers[0].paintStyle)
        .toBe(buildBarRenderModel(resolvedRow(omitted, 75), omitted, { height: 28 }).fill.paintLayers[0].paintStyle);
    }
  });

  it('renders inherited and invalid opacity through normalized paint values', () => {
    const inherited = normalizeCardConfig({
      bar: { paint: { opacity: 37 } },
      entities: [{ entity, bar: { paint: { fill_style: 'solid' } } }],
    }).entities[0];
    const invalid = normalizeCardConfig({
      entities: [{ entity, bar: { paint: { fill_style: 'solid', opacity: 'invalid' } } }],
    }).entities[0];

    expect(inherited.bar.paint.opacity).toBe(37);
    expect(buildBarRenderModel(resolvedRow(inherited, 75), inherited, { height: 28 }).fill.paintLayers[0].paintStyle)
      .toMatch(/opacity:0\.37;$/);
    expect(invalid.bar.paint.opacity).toBe(100);
    expect(buildBarRenderModel(resolvedRow(invalid, 75), invalid, { height: 28 }).fill.paintLayers[0].paintStyle)
      .not.toContain('opacity:');
  });

  it('restores historical gaps, multiple gaps, edge extension, and empty Segment behavior', () => {
    expect(getBandsGradientCss([
      { from: 10, to: 20, color: 'red' },
      { from: 30, to: 40, color: 'green' },
      { from: 60, to: 70, color: 'blue' },
    ])).toBe('linear-gradient(to right, red 10%, red 20%, green 30%, green 40%, blue 60%, blue 70%)');
    expect(getBandsGradientCss([])).toBeNull();
    expect(getColor(25, { bar: { fill_style: 'bands', color: '#4a9eff', segments: [{ from: 0, to: 20, color: '#123456' }] } }))
      .toBe('#4a9eff');
  });

  it('projects Baseline glows onto physical sides under reversed Scales', () => {
    const build = direction => {
      const appearance = normalizeCardConfig({ entities: [{
        entity,
        scale: { min: 0, max: 100, direction },
        baseline: { at: 50, below: '#ffffff', above: '#000000' },
      }] }).entities[0];
      return buildBarRenderModel(resolvedRow(appearance, 75), appearance, { height: 28 });
    };
    const normal = build('normal');
    const reverse = build('reverse');
    expect(reverse.baseline.leftGlow).toBe(normal.baseline.rightGlow);
    expect(reverse.baseline.rightGlow).toBe(normal.baseline.leftGlow);
    expect(normal.baseline.leftGlow).toContain('hsl(0 40% 10%)');
    expect(normal.baseline.rightGlow).toContain('hsl(0 40% 90%)');
  });

  it.each(['solid', 'bands', 'soft_bands', 'gradient', 'band_gradient'])('%s uses resolved rows without changing input or retaining previous values', fillStyle => {
    const appearance = normalizeCardConfig({ entities: [{
      entity,
      scale: { min: -20, max: 20 },
      baseline: { at: 0 },
      bar: { fill_style: fillStyle, segments: [
        { from: -20, to: 0, color: '#ff0000' },
        { from: 0, to: 20, color: '#0000ff' },
      ] },
    }] }).entities[0];
    const row = resolvedRow(appearance, 10);
    const before = JSON.stringify({ row, appearance });
    const model = buildBarRenderModel(row, appearance, { height: 28 });
    expect(model.baseline).toMatchObject({ configured: true, percent: 50, positionPercent: 50, scalePercent: 50 });
    expect(model.fill.geometry).toMatchObject({ start: 50, end: 75 });
    expect(model.fill.revealStyle).toContain('height:28px');
    const html = renderBar(model);
    expect(html).toContain('class="bar-track"');
    expect(html).toContain('class="baseline-indicator"');
    expect(html).not.toContain('value-label');
    expect(html).not.toContain('ha-card');
    buildBarRenderModel(resolvedRow(appearance, -10), appearance, { height: 42 });
    expect(buildBarRenderModel(row, appearance, { height: 28 })).toEqual(model);
    expect(JSON.stringify({ row, appearance })).toBe(before);
  });

  it('uses adapter-owned scale history and extrema without inventing a fallback history', () => {
    const appearance = normalizeCardConfig({ entities: [{
      entity,
      scale: { min: { entity: 'sensor.minimum' }, max: { entity: 'sensor.maximum' } },
      peak: { enabled: true }, floor: { enabled: true },
      bar: { needle: true },
    }] }).entities[0];
    const row = resolvedRow(appearance, 10, {
      hass: { states: { 'sensor.minimum': state(20), 'sensor.maximum': state(-20) } },
      previousScale: { min: -20, max: 20 },
      historicalExtrema: { peak: { status: 'available', value: 15 }, floor: { status: 'available', value: -15 } },
    });
    const model = buildBarRenderModel(row, appearance, { height: 'var(--sbcp-row-height)' });
    expect(row).toMatchObject({ min: -20, max: 20 });
    expect(model.needle).toMatchObject({ configured: true, show: true, pct: 75 });
    expect(model.markers.find(marker => marker.type === 'peak').position).toBe(87.5);
    expect(model.markers.find(marker => marker.type === 'floor').position).toBe(12.5);
    expect(resolvedRow(appearance, 10)).toMatchObject({ min: 0, max: 100 });
  });

  it.each([
    ['green', 'orange', 'red'],
    ['#008000', 'rgb(255, 165, 0)', 'var(--segment-high)'],
  ])('preserves CSS colors in band-gradient paint for %j', (...colors) => {
    const appearance = normalizeCardConfig({ entities: [{
      entity,
      scale: { min: { fixed: 0 }, max: { fixed: 100 } },
      bar: { fill_style: 'band_gradient', segments: [
        { from: 0, to: 30, color: colors[0] },
        { from: 30, to: 70, color: colors[1] },
        { from: 70, to: 100, color: colors[2] },
      ] },
    }] }).entities[0];
    const model = buildBarRenderModel(resolvedRow(appearance, 42.7), appearance, { height: 42 });
    const firstColor = colors[0] === '#008000' ? 'rgb(0,128,0)' : colors[0];
    expect(model.fill.paintLayers[0].paintStyle).toContain(
      `background-image:linear-gradient(to right,${firstColor} 0%,${colors[1]} 50%,${colors[2]} 100%);`,
    );
    expect(model.fill.geometry).toMatchObject({ start: 0, end: 42.7, hidden: false });
    expect(model.fill.revealStyle).toContain('57.3%');
    expect(renderBar(model)).toContain('background-image:linear-gradient');
  });

  it('calculates transition timing solely from adapter-supplied geometry', () => {
    expect(getRevealTransitionDuration({ valuePercent: 40, baselinePercent: 50 }, { valuePercent: 60, baselinePercent: 50 })).toBe(300);
    expect(getRevealTransitionDuration(null, { valuePercent: 60, baselinePercent: 50 })).toBe(600);
    expect(getRevealTransitionDuration({ valuePercent: 60, baselinePercent: 50 }, { valuePercent: 61, baselinePercent: 50 })).toBe(600);
  });
});

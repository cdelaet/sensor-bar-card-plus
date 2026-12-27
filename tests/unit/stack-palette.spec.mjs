import { describe, expect, it } from 'vitest';
import { buildStackPalette } from '../../src/view-model/stack-palette.js';

const lightnessOf = (color) => Number(color.match(/^oklch\(([\d.]+)/)[1]);
const hueOf = (color) => Number(color.match(/^oklch\([\d.]+ [\d.]+ ([\d.]+)\)/)[1]);

describe('S3 stack component palette', () => {
  it('returns one deterministic OKLCH colour per component slot', () => {
    const first = buildStackPalette('#4a9eff', 5);
    const second = buildStackPalette('#4a9eff', 5);
    expect(first).toEqual(second);
    expect(first).toHaveLength(5);
    expect(new Set(first).size).toBe(5);
    for (const color of first) expect(color).toMatch(/^oklch\(/);
    const lightness = first.map(lightnessOf);
    expect(lightness).toEqual([...lightness].sort((a, b) => a - b));
  });

  it('extends a dark seed toward light and a light seed toward dark', () => {
    const dark = buildStackPalette('#102030', 5).map(lightnessOf);
    expect(dark[0]).toBeGreaterThanOrEqual(0.22);
    expect(dark.at(-1)).toBeGreaterThan(0.45);

    const light = buildStackPalette('#f4efe6', 5).map(lightnessOf);
    expect(light.at(-1)).toBeLessThanOrEqual(0.92);
    expect(light[0]).toBeLessThan(0.7);
  });

  it('preserves hue when lightness separates, and shifts only when it cannot', () => {
    const separated = buildStackPalette('#4a9eff', 2);
    expect(hueOf(separated[0])).toBeCloseTo(hueOf(separated[1]), 5);

    const crowded = buildStackPalette('#4a9eff', 16);
    const hues = crowded.map(hueOf);
    expect(new Set(hues).size).toBeGreaterThan(1);
    expect(Math.max(...hues) - Math.min(...hues)).toBeLessThan(180);
  });

  it('requires a concrete colour from seed selection', () => {
    expect(buildStackPalette('var(--accent-color, #4a9eff)', 3)).toEqual([]);
  });
});

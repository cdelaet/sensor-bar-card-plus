// Deterministic stack component palette.
//
// The inherited stack/Card Paint is a seed, not a fill: components without an
// explicit Paint receive evenly separated OKLCH lightness steps derived from
// the seed. Dark seeds extend toward light, light seeds toward dark, and a mid
// seed extends both ways. Hue is preserved unless the lightness step is too
// small to separate neighbours, in which case a small alternating hue shift is
// added. Values are emitted as CSS `oklch()` colours and gamut-mapped by the
// browser; no sRGB conversion is attempted.
//
import { DEFAULT_PAINT_COLOR, DEFAULT_PAINT_FALLBACK_COLOR } from '../config/paint-defaults.js';
import { concreteColorToRgba, parseColorToRgba } from '../utils/css-values.js';
import { sampleCompiledPaint } from './paint-compiler.js';
const MIN_LIGHTNESS = 0.22;
const MAX_LIGHTNESS = 0.92;
const LIGHTNESS_SPREAD = 0.32;
const MIN_SEPARATION = 0.07;
const CACHE_LIMIT = 64;
const cache = new Map();

function srgbToLinear(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function rgbToOklch(rgb) {
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const axisB = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  const chroma = Math.hypot(a, axisB);
  let hue = Math.atan2(axisB, a) * (180 / Math.PI);
  if (hue < 0) hue += 360;
  return { lightness, chroma, hue };
}

function formatOklch(lightness, chroma, hue) {
  return `oklch(${lightness.toFixed(4)} ${chroma.toFixed(4)} ${hue.toFixed(1)})`;
}

/**
 * Build `count` palette colours from one concrete seed colour.
 * The result is deterministic for the same seed and count.
 */
export function buildStackPalette(seedColor, count) {
  const size = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const rgb = typeof seedColor === 'string' ? parseColorToRgba(seedColor) : seedColor;
  if (!size || !rgb?.alpha) return [];
  const key = `${rgb.r},${rgb.g},${rgb.b}|${size}`;
  if (cache.has(key)) return cache.get(key);
  const seed = rgbToOklch(rgb);
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
  if (size === 1) {
    const single = [formatOklch(seed.lightness, seed.chroma, seed.hue)];
    cache.set(key, single);
    return single;
  }

  const low = Math.max(MIN_LIGHTNESS, seed.lightness - LIGHTNESS_SPREAD);
  const high = Math.min(MAX_LIGHTNESS, seed.lightness + LIGHTNESS_SPREAD);
  const step = (high - low) / (size - 1);
  const hueShift = step < MIN_SEPARATION ? 6 : 0;
  const center = (size - 1) / 2;
  const palette = Array.from({ length: size }, (_, index) => {
    const lightness = low + step * index;
    const hue = hueShift
      ? (seed.hue + (index - center) * hueShift + 360) % 360
      : seed.hue;
    return formatOklch(lightness, seed.chroma, hue);
  });
  cache.set(key, palette);
  return palette;
}

/** D2 seed selection is a palette policy over effective Paint records. */
export function resolveStackPalette({ stack, components, slots, scale, resolveColor }) {
  const { min, max, direction } = scale;
  const diagnostics = [];
  if ([...components.values()].every(record => record.authored)) return { min, max, diagnostics, paints: [] };
  const usableSeed = (color, path) => {
    const rgba = concreteColorToRgba(color, resolveColor);
    if (rgba?.alpha) return rgba;
    if (path) diagnostics.push({
      code: 'paint_seed_unusable', severity: 'warning', path,
      message: 'Paint could not supply a palette seed. Using the next available seed.',
    });
    return null;
  };

  const slotZero = components.get(0);
  const usesStackPaint = stack.presetApplied || ['fill_style', 'color', 'solid_fill', 'segments', 'gradient_stops']
    .some(property => stack.provenance[property] !== 'Default');
  const candidates = [
    ...(slotZero?.authored ? [slotZero] : []),
    ...(usesStackPaint && (!slotZero?.authored || stack.paint !== slotZero.paint) ? [stack] : []),
  ];
  let seed;
  for (const candidate of candidates) {
    const color = sampleCompiledPaint(candidate.paint, {
      samplePercent: 50, minValue: min, maxValue: max, scaleDirection: direction, resolveColor,
    });
    seed = usableSeed(color, candidate.path);
    if (seed) break;
  }
  if (!seed && stack.provenance.segments !== 'Default' && stack.paint.segments?.length) {
    seed = usableSeed(resolveColor(stack.paint.segments[0].color), `${stack.path}.segments[0].color`);
  }
  seed ??= usableSeed(resolveColor(DEFAULT_PAINT_COLOR)) ?? DEFAULT_PAINT_FALLBACK_COLOR;
  const paints = buildStackPalette(seed, slots).map(color => ({
    fill_style: 'solid', color, opacity: stack.paint.opacity,
  }));
  return { min, max, diagnostics, paints };
}

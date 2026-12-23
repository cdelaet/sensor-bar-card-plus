// Configuration colors remain CSS strings (named colors, hex, rgb/hsl,
// var() and color-mix()). Reject only characters that could terminate an HTML
// attribute, open a new CSS declaration, hide the rest of a declaration in a
// comment, or trigger a resource load. Keep this independent of CSS.supports:
// normalization must stay deterministic and usable in Node.
const UNSAFE_CSS_COLOR = /[;&{}<>"'\\\u0000-\u001f]/;
const CSS_COMMENT = /\/\*|\*\//;
const CSS_URL = /url\s*\(/i;

export function isSafeCssColorValue(value) {
  if (typeof value !== 'string') return false;
  const text = value.trim();
  if (!text) return false;
  return !UNSAFE_CSS_COLOR.test(text) && !CSS_COMMENT.test(text) && !CSS_URL.test(text);
}

export function safeCssColor(value, fallback = '') {
  return isSafeCssColorValue(value) ? value.trim() : fallback;
}

export function hexToRgb(color) {
  if (!color || typeof color !== 'string') return null;
  const hex = color.replace('#', '').trim();
  const full = hex.length === 3
    ? hex.split('').map(c => c + c).join('')
    : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

export function parseColorToRgb(color) {
  if (typeof color !== 'string') return null;
  if (color.trim().startsWith('#')) return hexToRgb(color);
  const match = color.trim().match(/^rgba?\(([^)]+)\)$/i);
  if (!match) return null;
  const [r, g, b] = match[1].split(',').map(part => Math.max(0, Math.min(255, Number.parseFloat(part))));
  return [r, g, b].every(Number.isFinite) ? { r, g, b } : null;
}

/** Parse a concrete sRGB colour or the browser's legacy CSSOM serialization. */
export function parseColorToRgba(color) {
  if (typeof color !== 'string') return null;
  if (/^transparent$/i.test(color)) return { r: 0, g: 0, b: 0, alpha: 0 };
  if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(color)) {
    const hex = color.slice(1);
    const full = hex.length < 5 ? Array.from(hex, digit => digit + digit).join('') : hex;
    return { ...hexToRgb(full.slice(0, 6)), alpha: parseInt(full.slice(6) || 'ff', 16) / 255 };
  }
  const match = color.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (!match) return null;
  const [r, g, b, alpha] = match.slice(1).map(value => value === undefined ? 1 : Number(value));
  if (![r, g, b, alpha].every(Number.isFinite)) return null;
  return { r: Math.min(255, r), g: Math.min(255, g), b: Math.min(255, b), alpha: Math.min(1, alpha) };
}

export function rgbToCss(rgb) {
  if (!rgb) return null;
  if (rgb.alpha < 1) return `rgba(${rgb.r},${rgb.g},${rgb.b},${rgb.alpha})`;
  return `rgb(${rgb.r},${rgb.g},${rgb.b})`;
}

/** Resolve a CSS expression only for colour calculations. */
export function resolveConcreteColor(value, host) {
  const color = safeCssColor(value);
  if (!color) return null;
  if (parseColorToRgba(color)) return color;
  const document = host?.ownerDocument;
  const view = document?.defaultView;
  if (!view) return null;
  const probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;';
  probe.style.backgroundColor = color;
  if (!probe.style.backgroundColor) return null;
  const surface = host.shadowRoot?.querySelector('ha-card') ?? host;
  surface.appendChild(probe);
  const resolved = view.getComputedStyle(probe).backgroundColor;
  const rgba = parseColorToRgba(resolved);
  let usable = Boolean(resolved);
  if (rgba?.alpha === 0) {
    // Failed substitution computes to the same transparent background as a
    // valid transparent colour. Mixing in opaque black distinguishes them.
    probe.style.backgroundColor = `color-mix(in srgb, ${color}, black)`;
    usable = view.getComputedStyle(probe).backgroundColor !== resolved;
  }
  probe.remove();
  return usable ? resolved : null;
}

/** Convert a resolved colour only for consumers that need numerical sRGB. */
export function concreteColorToRgba(color, resolveColor) {
  const rgba = parseColorToRgba(color);
  if (rgba || !color) return rgba;
  const srgb = color.startsWith('color(srgb ') ? color
    : resolveColor(`color(from ${color} srgb r g b / alpha)`)
      ?? resolveColor(`color-mix(in srgb, ${color} 100%, transparent)`);
  const channels = srgb?.match(/^color\(srgb\s+([^\s/]+)\s+([^\s/]+)\s+([^\s/)]+)(?:\s*\/\s*([^\s)]+))?\s*\)$/);
  if (!channels) return parseColorToRgba(srgb);
  const [r, g, b, alpha] = channels.slice(1).map(channel => channel === 'none' ? 0 : Number(channel ?? 1));
  if (![r, g, b, alpha].every(Number.isFinite)) return null;
  const clamp = value => Math.min(1, Math.max(0, value));
  return { r: 255 * clamp(r), g: 255 * clamp(g), b: 255 * clamp(b), alpha: clamp(alpha) };
}

/** Share concrete samples within one bar build and retain only theme dependencies. */
export function createPaintColorResolver(host) {
  const themeReads = new Map();
  const colors = new Map();
  const resolveColor = value => {
    if (typeof value !== 'string') return null;
    if (!colors.has(value)) colors.set(value, resolveConcreteColor(value, host));
    const color = colors.get(value);
    if (/var\(|currentcolor/i.test(value) || (host?.isConnected === false && color == null)) {
      themeReads.set(value, color);
    }
    return color;
  };
  return { themeReads, resolveColor };
}

export function useLightForeground(background) {
  const channel = value => {
    const rgb = value / 255;
    return rgb <= 0.04045 ? rgb / 12.92 : ((rgb + 0.055) / 1.055) ** 2.4;
  };
  return !background || 0.2126 * channel(background.r) + 0.7152 * channel(background.g)
    + 0.0722 * channel(background.b) < 0.179;
}

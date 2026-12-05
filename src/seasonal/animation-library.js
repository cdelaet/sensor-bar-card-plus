import { randomBetween } from './random.js';

/** Reusable animation families shared by every seasonal collection. */
export const SEASONAL_ANIMATION_FAMILIES = Object.freeze(['peek', 'fall', 'travel', 'swing', 'pop', 'twinkle']);

const FAMILY_DURATIONS = Object.freeze({
  peek: [5000, 6500],
  snowfall: [10000, 15000],
  travel: [5000, 6700],
  swing: [4800, 6500],
  pop: [4400, 6100],
  twinkle: [3400, 5000],
});

export const SEASONAL_CORNERS = Object.freeze(['top-left', 'top-right', 'bottom-left', 'bottom-right']);

export const seasonalStyles = `
ha-card { position: relative; }
.sbcp-seasonal {
  position: absolute;
  inset: 0;
  z-index: 30;
  overflow: hidden;
  pointer-events: none;
  contain: layout paint style;
  isolation: isolate;
}
.sbcp-seasonal-item {
  position: absolute;
  display: block;
  max-width: none;
  max-height: none;
  margin: 0;
  padding: 0;
  border: 0;
  background: transparent;
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  -webkit-user-drag: none;
  transform-origin: 50% 50%;
  animation-fill-mode: both;
  animation-timing-function: cubic-bezier(0.22, 0.61, 0.36, 1);
  will-change: transform, opacity;
  backface-visibility: hidden;
}
.sbcp-seasonal-item[data-seasonal-family="peek"] { animation-name: sbcp-seasonal-peek; }
.sbcp-seasonal-item[data-seasonal-family="fall"] {
  animation-name: sbcp-seasonal-snowfall;
  animation-timing-function: linear;
}
.sbcp-seasonal-item[data-seasonal-family="travel"] { animation-name: sbcp-seasonal-travel; }
.sbcp-seasonal-item[data-seasonal-family="swing"] { animation-name: sbcp-seasonal-swing; }
.sbcp-seasonal-item[data-seasonal-family="pop"] { animation-name: sbcp-seasonal-pop; }
.sbcp-seasonal-item[data-seasonal-family="twinkle"] { animation-name: sbcp-seasonal-twinkle; }
.sbcp-seasonal-item[data-seasonal-animation="grow"] { animation-name: sbcp-seasonal-grow; }
.sbcp-seasonal-item[data-seasonal-animation="bounce"] { animation-name: sbcp-seasonal-bounce; }
/* White/icy flakes need a faint edge on pale card surfaces. Only snowflakes
   receive this treatment, and only after the card surface is measured. */
.sbcp-seasonal[data-surface="light"] .sbcp-seasonal-item[data-seasonal-family="fall"] {
  filter: drop-shadow(0 0 1px rgba(31, 58, 77, 0.55));
}
.sbcp-seasonal-item[data-seasonal-persistent="true"] {
  animation-name: sbcp-seasonal-sway;
  animation-iteration-count: infinite;
  animation-direction: alternate;
  animation-timing-function: ease-in-out;
}
.sbcp-seasonal[data-reduced-motion="true"] .sbcp-seasonal-item {
  animation-name: sbcp-seasonal-fade;
  animation-timing-function: ease-in-out;
  animation-iteration-count: 1;
  will-change: opacity;
}
.sbcp-seasonal[data-reduced-motion="true"] .sbcp-seasonal-item[data-seasonal-persistent="true"] {
  animation: none !important;
  opacity: 1;
}
@keyframes sbcp-seasonal-peek {
  0% { opacity: 0; transform: translate3d(var(--sbcp-from-x), var(--sbcp-from-y), 0) rotate(var(--sbcp-rotation-from)) scale(var(--sbcp-scale-from)); }
  14% { opacity: 1; }
  32% { opacity: 1; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation)) scale(1); }
  64% { opacity: 1; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation)) scale(1); }
  86% { opacity: 1; }
  100% { opacity: 0; transform: translate3d(var(--sbcp-from-x), var(--sbcp-from-y), 0) rotate(var(--sbcp-rotation-from)) scale(var(--sbcp-scale-from)); }
}
@keyframes sbcp-seasonal-snowfall {
  0% { opacity: 0; transform: translate3d(0, 0, 0) rotate(var(--sbcp-rotation-from)); }
  8% { opacity: var(--sbcp-opacity); }
  92% { opacity: var(--sbcp-opacity); }
  100% { opacity: 0; transform: translate3d(var(--sbcp-drift), var(--sbcp-distance), 0) rotate(var(--sbcp-rotation-to)); }
}
@keyframes sbcp-seasonal-travel {
  0% { opacity: 0; transform: translate3d(0, 0, 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  8% { opacity: 1; }
  25% { transform: translate3d(calc(var(--sbcp-distance) * 0.25), calc(var(--sbcp-bob) * -1), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  50% { transform: translate3d(calc(var(--sbcp-distance) * 0.5), calc(var(--sbcp-diagonal) * 0.55), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  75% { transform: translate3d(calc(var(--sbcp-distance) * 0.75), calc(var(--sbcp-bob) * -1 + var(--sbcp-diagonal) * 0.8), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
  92% { opacity: 1; }
  100% { opacity: 0; transform: translate3d(var(--sbcp-distance), var(--sbcp-diagonal), 0) scaleX(var(--sbcp-flip)) rotate(var(--sbcp-rotation)); }
}
@keyframes sbcp-seasonal-swing {
  0% { opacity: 0; transform: translate3d(0, calc(var(--sbcp-drop) * -1), 0) rotate(0deg); }
  14% { opacity: 1; transform: translate3d(0, 0, 0) rotate(0deg); }
  26% { transform: rotate(var(--sbcp-amplitude)); }
  44% { transform: rotate(calc(var(--sbcp-amplitude) * -0.72)); }
  62% { transform: rotate(calc(var(--sbcp-amplitude) * 0.44)); }
  78% { transform: rotate(calc(var(--sbcp-amplitude) * -0.22)); }
  92% { opacity: 1; transform: rotate(0deg); }
  100% { opacity: 0; transform: translate3d(0, calc(var(--sbcp-drop) * -0.6), 0) rotate(0deg); }
}
@keyframes sbcp-seasonal-pop {
  0% { opacity: 0; transform: scale(0.55) rotate(var(--sbcp-rotation)); }
  18% { opacity: 1; transform: scale(1.07) rotate(0deg); }
  30% { transform: scale(1) rotate(0deg); }
  74% { opacity: 1; transform: scale(1) rotate(0deg); }
  100% { opacity: 0; transform: scale(0.94) rotate(var(--sbcp-rotation-to)); }
}
@keyframes sbcp-seasonal-grow {
  0% { opacity: 0; transform: translate3d(0, 16%, 0) scaleY(0.12) scaleX(0.84); }
  18% { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1.05) scaleX(1); }
  32% { transform: translate3d(0, 0, 0) scaleY(1) scaleX(1); }
  78% { opacity: 1; transform: translate3d(0, 0, 0) scaleY(1) scaleX(1); }
  100% { opacity: 0; transform: translate3d(0, 0, 0) scaleY(0.96) scaleX(1); }
}
@keyframes sbcp-seasonal-bounce {
  0% { opacity: 0; transform: translate3d(0, 22%, 0) scale(0.72); }
  20% { opacity: 1; transform: translate3d(0, -4%, 0) scale(1.04); }
  34% { transform: translate3d(0, 0, 0) scale(1); }
  76% { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
  100% { opacity: 0; transform: translate3d(0, 2%, 0) scale(0.96); }
}
@keyframes sbcp-seasonal-twinkle {
  0% { opacity: 0; transform: scale(0.35) rotate(var(--sbcp-rotation)); }
  18% { opacity: var(--sbcp-opacity); transform: scale(1) rotate(var(--sbcp-rotation)); }
  40% { opacity: calc(var(--sbcp-opacity) * 0.5); transform: scale(0.82) rotate(var(--sbcp-rotation)); }
  60% { opacity: var(--sbcp-opacity); transform: scale(1.05) rotate(var(--sbcp-rotation)); }
  82% { opacity: calc(var(--sbcp-opacity) * 0.35); transform: scale(0.9) rotate(var(--sbcp-rotation)); }
  100% { opacity: 0; transform: scale(0.4) rotate(var(--sbcp-rotation)); }
}
@keyframes sbcp-seasonal-sway {
  0% { transform: rotate(calc(var(--sbcp-amplitude) * -1)) translate3d(0, 0, 0); }
  100% { transform: rotate(var(--sbcp-amplitude)) translate3d(0, 1px, 0); }
}
@keyframes sbcp-seasonal-fade {
  0% { opacity: 0; }
  14% { opacity: 1; }
  82% { opacity: 1; }
  100% { opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .sbcp-seasonal .sbcp-seasonal-item {
    animation-name: sbcp-seasonal-fade;
    animation-timing-function: ease-in-out;
    animation-iteration-count: 1;
    will-change: opacity;
  }
  .sbcp-seasonal .sbcp-seasonal-item[data-seasonal-persistent="true"] {
    animation: none !important;
    opacity: 1;
  }
}
`;

/** Signed pixel formatter. Negative offsets are required for travel and peeks. */
const px = value => `${Math.round(value * 100) / 100}px`;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Pick a rendered size for an asset while respecting the card and a caller's
 * slot width. Exposed for composition layout.
 */
export function selectAssetSize(asset, dimensions, random, options = {}) {
  const cardWidth = dimensions.width;
  const cardHeight = dimensions.height;
  const maxWidth = Math.min(options.maxWidth ?? asset.maxWidth, cardWidth * 0.62);
  const minWidth = options.minWidth ?? asset.minWidth;
  const maxHeight = options.maxHeight ?? cardHeight * 0.9;
  const widthCap = Math.min(maxWidth, cardWidth * 0.62, maxHeight * asset.aspect);
  const upper = Math.max(minWidth, widthCap);
  const lower = options.preferLarge ? Math.max(minWidth, upper * 0.78) : minWidth;
  let width = randomBetween(random, lower, upper);
  let height = width / asset.aspect;
  if (height > maxHeight) {
    height = maxHeight;
    width = height * asset.aspect;
  }
  width = Math.max(minWidth, width);
  height = width / asset.aspect;
  return { width, height };
}

function itemStyle() {
  return {};
}

function addVars(style, vars) {
  for (const [name, value] of Object.entries(vars)) style[`--sbcp-${name}`] = value;
  return style;
}

const CORNER_ROTATION = Object.freeze({
  'bottom-left': 45,
  'bottom-right': -45,
  'top-left': 135,
  'top-right': -135,
});

/** Corner peek: emerges diagonally from behind a selected corner. */
export function buildPeekItem(asset, dimensions, random, corner = null) {
  const selected = SEASONAL_CORNERS.includes(corner)
    ? corner
    : SEASONAL_CORNERS[Math.floor(random() * SEASONAL_CORNERS.length)];
  const { width, height } = selectAssetSize(asset, dimensions, random, { maxWidth: asset.maxWidth, preferLarge: true });
  const margin = clamp(Math.min(dimensions.width, dimensions.height) * 0.025, 1, 7);
  const leftSide = selected.includes('left');
  const topSide = selected.includes('top');
  const left = leftSide ? -width * 0.2 - margin : dimensions.width - width * 0.8 + margin;
  const top = topSide ? -height * 0.2 - margin : dimensions.height - height * 0.8 + margin;
  const fromX = (leftSide ? -1 : 1) * width * 1.02;
  const fromY = (topSide ? -1 : 1) * height * 1.02;
  const rotation = CORNER_ROTATION[selected];
  const style = itemStyle();
  Object.assign(style, {
    left: px(left),
    top: px(top),
    width: px(width),
    height: px(height),
    transformOrigin: '50% 50%',
    animationDuration: `${Math.round(randomBetween(random, ...FAMILY_DURATIONS.peek))}ms`,
    animationDelay: `${Math.round(randomBetween(random, 0, 450))}ms`,
  });
  return {
    style: addVars(style, {
      'from-x': px(fromX),
      'from-y': px(fromY),
      'rotation': `${rotation}deg`,
      'rotation-from': `${(rotation * 1.18).toFixed(2)}deg`,
      'rotation-to': `${rotation}deg`,
      'scale-from': '0.68',
    }),
    corner: selected,
  };
}

/** Bottom-edge tree, snowman or present. Trees grow upward from the edge. */
export function buildBottomItem(asset, dimensions, random, options = {}) {
  const size = options.width && options.height
    ? { width: options.width, height: options.height }
    : selectAssetSize(asset, dimensions, random, { maxWidth: options.maxWidth, preferLarge: true });
  const baseY = Number.isFinite(asset.baseY) ? asset.baseY : 1;
  const left = options.left ?? clamp((dimensions.width - size.width) / 2, 0, Math.max(0, dimensions.width - size.width));
  const top = dimensions.height - size.height * baseY + 1;
  const tree = asset.id === 'tree' || asset.id === 'tree-micro';
  const snowman = asset.id === 'snowman';
  const style = itemStyle();
  Object.assign(style, {
    left: px(left),
    top: px(top),
    width: px(size.width),
    height: px(size.height),
    transformOrigin: '50% 100%',
    animationDuration: `${Math.round(randomBetween(random, tree ? 5400 : 4800, tree ? 7000 : 6400))}ms`,
    animationDelay: `${Math.round(options.delay ?? randomBetween(random, 0, 1100))}ms`,
  });
  addVars(style, {
    'rotation': `${randomBetween(random, -3, 3).toFixed(2)}deg`,
    'rotation-to': `${randomBetween(random, -2, 2).toFixed(2)}deg`,
  });
  return {
    style,
    width: size.width,
    height: size.height,
    animation: tree ? 'grow' : snowman ? 'bounce' : 'pop',
  };
}

/** Top-edge bauble, bell or candy cane. */
export function buildTopItem(asset, dimensions, random, options = {}) {
  const size = options.width && options.height
    ? { width: options.width, height: options.height }
    : selectAssetSize(asset, dimensions, random, { maxWidth: options.maxWidth, preferLarge: true });
  const anchor = Number.isFinite(asset.anchorY) ? asset.anchorY : 0.05;
  const anchorX = Number.isFinite(asset.anchorX) ? asset.anchorX : 0.5;
  const left = options.left ?? clamp(randomBetween(random, 0, Math.max(0, dimensions.width - size.width)), 0,
    Math.max(0, dimensions.width - size.width));
  const top = Number.isFinite(asset.topOffset) ? asset.topOffset : -size.height * anchor - 2;
  const style = itemStyle();
  Object.assign(style, {
    left: px(left),
    top: px(top),
    width: px(size.width),
    height: px(size.height),
    transformOrigin: `${(anchorX * 100).toFixed(2)}% ${(anchor * 100).toFixed(2)}%`,
    animationDuration: `${Math.round(randomBetween(random, ...FAMILY_DURATIONS.swing))}ms`,
    animationDelay: `${Math.round(options.delay ?? randomBetween(random, 0, 1000))}ms`,
  });
  addVars(style, {
    'amplitude': `${(randomBetween(random, 6, 13) * (random() < 0.5 ? -1 : 1)).toFixed(2)}deg`,
    'drop': px(size.height * 0.7),
  });
  return { style, width: size.width, height: size.height };
}

/** One snowflake in the continuous miniature snowfall layer. */
export function buildSnowfallItem(asset, dimensions, random, options = {}) {
  const width = options.width ?? randomBetween(random, asset.minWidth, Math.min(asset.maxWidth, dimensions.width * 0.09));
  const height = width / asset.aspect;
  const duration = options.duration ?? randomBetween(random, ...FAMILY_DURATIONS.snowfall);
  const start = options.delay ?? randomBetween(random, -duration, 10000);
  const style = itemStyle();
  Object.assign(style, {
    left: px(options.left ?? randomBetween(random, 0, Math.max(0, dimensions.width - width))),
    top: px(-height),
    width: px(width),
    height: px(height),
    animationDuration: `${Math.round(duration)}ms`,
    animationDelay: `${Math.round(start)}ms`,
    animationIterationCount: '1',
    animationTimingFunction: 'linear',
    transformOrigin: '50% 50%',
  });
  const rotationFrom = randomBetween(random, -30, 30);
  return addVars(style, {
    'distance': px(dimensions.height + height * 2.2),
    'drift': px(randomBetween(random, -dimensions.width * 0.1, dimensions.width * 0.1)),
    'rotation-from': `${rotationFrom.toFixed(2)}deg`,
    'rotation-to': `${(rotationFrom + randomBetween(random, 35, 190) * (random() < 0.5 ? -1 : 1)).toFixed(2)}deg`,
    'opacity': randomBetween(random, 0.52, 0.9).toFixed(2),
  });
}

/** One member of a travelling group with an explicit lane and group offset. */
export function buildTravelItem(asset, dimensions, random, options = {}) {
  const width = options.width ?? selectAssetSize(asset, dimensions, random).width;
  const height = width / asset.aspect;
  const style = itemStyle();
  Object.assign(style, {
    left: px(options.left ?? 0),
    top: px(options.top ?? 0),
    width: px(width),
    height: px(height),
    animationDuration: `${Math.round(options.duration ?? randomBetween(random, ...FAMILY_DURATIONS.travel))}ms`,
    animationDelay: `${Math.round(options.delay ?? 0)}ms`,
  });
  return addVars(style, {
    'distance': px(options.distance ?? dimensions.width + width * 2),
    'bob': px(options.bob ?? randomBetween(random, 3, 8)),
    'rotation': `${(options.rotation ?? randomBetween(random, -2.2, 2.2)).toFixed(2)}deg`,
    'flip': options.direction === -1 ? '-1' : '1',
    'diagonal': px(options.diagonal ?? 0),
  });
}

/** Supplementary sparkle. */
export function buildTwinkleItem(asset, dimensions, random, options = {}) {
  const width = options.width ?? randomBetween(random, asset.minWidth, Math.min(asset.maxWidth, dimensions.width * 0.12));
  const height = width / asset.aspect;
  const rotation = randomBetween(random, -25, 25);
  const style = itemStyle();
  Object.assign(style, {
    left: px(options.left ?? randomBetween(random, 0, Math.max(0, dimensions.width - width))),
    top: px(options.top ?? randomBetween(random, 0, Math.max(0, dimensions.height - height))),
    width: px(width),
    height: px(height),
    animationDuration: `${Math.round(randomBetween(random, ...FAMILY_DURATIONS.twinkle))}ms`,
    animationDelay: `${Math.round(options.delay ?? randomBetween(random, 0, 900))}ms`,
    transformOrigin: '50% 50%',
  });
  return addVars(style, {
    'rotation': `${rotation.toFixed(2)}deg`,
    'opacity': randomBetween(random, 0.65, 0.95).toFixed(2),
  });
}

/** Generic centred pop used for lettering and single previews. */
export function buildPopItem(asset, dimensions, random, options = {}) {
  const size = options.width && options.height
    ? { width: options.width, height: options.height }
    : selectAssetSize(asset, dimensions, random, { maxWidth: options.maxWidth });
  const margin = clamp(Math.min(dimensions.width, dimensions.height) * 0.05, 2, 14);
  const maxLeft = Math.max(margin, dimensions.width - size.width - margin);
  const maxTop = Math.max(margin, dimensions.height - size.height - margin);
  const style = itemStyle();
  Object.assign(style, {
    left: px(options.left ?? clamp(randomBetween(random, margin, maxLeft), margin, maxLeft)),
    top: px(options.top ?? clamp(randomBetween(random, margin, maxTop), margin, maxTop)),
    width: px(size.width),
    height: px(size.height),
    animationDuration: `${Math.round(randomBetween(random, ...FAMILY_DURATIONS.pop))}ms`,
    animationDelay: `${Math.round(options.delay ?? randomBetween(random, 0, 700))}ms`,
  });
  addVars(style, {
    'rotation': `${randomBetween(random, -6, 6).toFixed(2)}deg`,
    'rotation-to': `${randomBetween(random, -3, 3).toFixed(2)}deg`,
  });
  return { style, width: size.width, height: size.height };
}

/**
 * Individual-effect plan used by the preview and compatibility tests. Scene
 * compositions use `buildScenePlan` instead.
 */
export function buildEffectPlan({ assets, dimensions, random }) {
  if (!Array.isArray(assets) || !assets.length) return { items: [], duration: 0 };
  const family = assets[0].family;
  const items = [];
  let duration = 0;

  if (family === 'fall') {
    let snowDuration = 0;
    for (const [index, asset] of assets.entries()) {
      const style = buildSnowfallItem(asset, dimensions, random, {
        left: (dimensions.width / (assets.length + 1)) * (index + 1),
        delay: randomBetween(random, -10000, 10000),
      });
      snowDuration = Math.max(snowDuration,
        parseFloat(style.animationDuration) + parseFloat(style.animationDelay));
      items.push({ asset, family, removeOnEnd: true, style });
    }
    return { items, duration: snowDuration };
  }

  if (family === 'twinkle') {
    const baseDelay = randomBetween(random, 0, 700);
    for (const [index, asset] of assets.entries()) {
      const style = buildTwinkleItem(asset, dimensions, random, { delay: index === 0 ? baseDelay : randomBetween(random, 0, 900) });
      duration = Math.max(duration, parseFloat(style.animationDuration) + parseFloat(style.animationDelay || '0'));
      items.push({ asset, family, style });
    }
    return { items, duration };
  }

  if (family === 'peek') {
    const { style } = buildPeekItem(assets[0], dimensions, random);
    return { items: [{ asset: assets[0], family, style }], duration: parseFloat(style.animationDuration) };
  }

  if (family === 'travel') {
    for (const [index, asset] of assets.entries()) {
      const direction = random() < 0.5 ? 1 : -1;
      const size = selectAssetSize(asset, dimensions, random);
      const top = randomBetween(random, dimensions.height * 0.08,
        Math.max(dimensions.height * 0.08, dimensions.height - size.height - dimensions.height * 0.08));
      const left = direction === 1 ? -size.width - index * 8 : dimensions.width + index * 8;
      const style = buildTravelItem(asset, dimensions, random, {
        left, top, width: size.width, direction,
        distance: direction * (dimensions.width + size.width * 2),
        diagonal: randomBetween(random, -dimensions.height * 0.06, dimensions.height * 0.06),
      });
      duration = Math.max(duration, parseFloat(style.animationDuration));
      items.push({ asset, family, style });
    }
    return { items, duration };
  }

  if (family === 'swing') {
    for (const asset of assets) {
      const { style } = buildTopItem(asset, dimensions, random);
      duration = Math.max(duration, parseFloat(style.animationDuration) + parseFloat(style.animationDelay || '0'));
      items.push({ asset, family, style });
    }
    return { items, duration };
  }

  for (const asset of assets) {
    const { style } = buildPopItem(asset, dimensions, random);
    duration = Math.max(duration, parseFloat(style.animationDuration) + parseFloat(style.animationDelay || '0'));
    items.push({ asset, family, style });
  }
  return { items, duration };
}

/**
 * Build the single restrained decoration used by `always` mode.
 */
export function buildPersistentPlan({ asset, dimensions, random }) {
  if (!asset) return null;
  const { width, height } = selectAssetSize(asset, dimensions, random, { maxWidth: Math.min(asset.maxWidth, 44) });
  const hangFromTop = asset.role === 'top' || asset.role === 'corner';
  const margin = clamp(Math.min(dimensions.width, dimensions.height) * 0.05, 3, 12);
  const leftAligned = random() < 0.5;
  const left = leftAligned ? margin : Math.max(margin, dimensions.width - width - margin);
  const top = hangFromTop ? -height * (asset.anchorY ?? 0.03) + 1 : dimensions.height - height * (asset.baseY ?? 1) + 1;
  const style = itemStyle();
  Object.assign(style, {
    left: px(left),
    top: px(top),
    width: px(width),
    height: px(height),
    opacity: '0.96',
    transformOrigin: hangFromTop ? `50% ${((asset.anchorY ?? 0.03) * 100).toFixed(2)}%` : '50% 100%',
    animationDuration: `${Math.round(randomBetween(random, 12000, 20000))}ms`,
  });
  addVars(style, {
    'amplitude': `${randomBetween(random, 2, 4.5).toFixed(2)}deg`,
  });
  return { asset, family: 'always', style };
}

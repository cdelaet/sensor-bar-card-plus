import {
  buildBottomItem,
  buildPeekItem,
  buildPopItem,
  buildSnowfallItem,
  buildTopItem,
  buildTravelItem,
  buildTwinkleItem,
  selectAssetSize,
} from './animation-library.js';
import { randomBetween, randomInteger, shuffle } from './random.js';
import { getEligibleAssets } from './selection.js';

const SCENE_WEIGHTS = Object.freeze([
  ['bottom', 18],
  ['top', 17],
  ['travel', 16],
  ['snowy-bottom', 20],
  ['peek', 12],
  ['single', 7],
]);

const PRINCIPAL_ROLES = Object.freeze(['corner', 'bottom', 'top', 'pop', 'reindeer', 'sleigh']);

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function maxPrincipals(dimensions) {
  if (dimensions.width < 230 || dimensions.height < 74) return 3;
  if (dimensions.width < 420 || dimensions.height < 120) return 4;
  return 6;
}

function weightedType(random, candidates) {
  const total = candidates.reduce((sum, [, weight]) => sum + weight, 0);
  let ticket = random() * total;
  for (const [type, weight] of candidates) {
    ticket -= weight;
    if (ticket <= 0) return type;
  }
  return candidates.at(-1)[0];
}

/**
 * Lightweight scene selector. It chooses compatible decoration groups for a
 * scene, then the scene plan builder handles simple slot layout. There is no
 * collision engine or general scene graph.
 */
export class SeasonalSceneSelector {
  constructor(collection, random) {
    this.collection = collection;
    this.random = random;
    this.decks = new Map();
  }

  eligible(dimensions) {
    return getEligibleAssets(this.collection, dimensions);
  }

  _pool(role, dimensions, forcedAsset = null) {
    const pool = this.eligible(dimensions).filter(asset => asset.role === role);
    if (forcedAsset && forcedAsset.role === role) return [forcedAsset];
    return pool;
  }

  _drawPool(pool, count, allowRepeat = false) {
    if (!pool.length || count <= 0) return [];
    const key = pool.map(asset => asset.id).sort().join('|');
    let deck = this.decks.get(key);
    if (!deck) {
      deck = shuffle(pool, this.random);
      this.decks.set(key, deck);
    }
    const result = [];
    const used = new Set();
    let guard = 0;
    while (result.length < count && guard < count * pool.length + 12) {
      guard += 1;
      let candidate = null;
      while (deck.length) {
        const next = deck.pop();
        if (allowRepeat || !used.has(next.id)) {
          candidate = next;
          break;
        }
      }
      if (!candidate) {
        deck = shuffle(pool, this.random);
        this.decks.set(key, deck);
        used.clear();
        candidate = deck.pop();
      }
      if (!candidate) break;
      result.push(candidate);
      used.add(candidate.id);
      if (used.size >= pool.length && result.length < count) {
        used.clear();
      }
    }
    return result;
  }

  _drawRole(role, dimensions, count, forcedAsset = null) {
    return this._drawPool(this._pool(role, dimensions, forcedAsset), count);
  }

  _snowTypes(dimensions, forcedAsset = null) {
    const pool = this._pool('snow', dimensions, forcedAsset);
    if (!pool.length) return [];
    // Alternate both approved snowflake illustrations rather than letting one
    // starve the other.
    return this._drawPool(pool, Math.min(2, pool.length));
  }

  _sparkles(dimensions, count) {
    return this._drawRole('sparkle', dimensions, count);
  }

  drawPersistent(dimensions) {
    const eligible = this.eligible(dimensions).filter(asset => (
      asset.role !== 'snow'
      && asset.role !== 'sparkle'
      && asset.maxWidth <= 56
      && asset.aspect <= 1.6
    ));
    if (!eligible.length) return null;
    return eligible[Math.floor(this.random() * eligible.length)];
  }

  _travel(dimensions, forcedAsset = null) {
    const sleigh = forcedAsset?.role === 'sleigh'
      ? forcedAsset
      : this._drawRole('sleigh', dimensions, 1)[0];
    if (!sleigh) return null;
    const deerCount = this.random() < 0.55 ? 1 : 2;
    const reindeer = this._drawRole('reindeer', dimensions, deerCount, forcedAsset?.role === 'reindeer' ? forcedAsset : null);
    if (!reindeer.length) return null;
    return {
      sleigh,
      reindeer,
      direction: this.random() < 0.5 ? 1 : -1,
    };
  }

  _bottomAssets(dimensions, count, preferSnowman = false) {
    const treePool = this.eligible(dimensions).filter(asset => asset.id === 'tree' || asset.id === 'tree-micro');
    const otherPool = this.eligible(dimensions).filter(asset => (
      asset.role === 'bottom' && asset.id !== 'tree' && asset.id !== 'tree-micro'
    ));
    const treeCount = Math.min(count, count >= 3 && this.random() < 0.5 ? 2 : 1);
    const trees = this._drawPool(treePool, treeCount);
    const others = this._drawPool(otherPool, count - trees.length);
    const result = [...trees, ...others];
    if (preferSnowman && result.length >= 2 && !result.some(asset => asset.id === 'snowman')) {
      const snowmanPool = this.eligible(dimensions).filter(asset => asset.id === 'snowman');
      const snowman = this._drawPool(snowmanPool, 1)[0];
      if (snowman) result[result.length - 1] = snowman;
    }
    return result.slice(0, count);
  }

  _single(dimensions, forcedAsset = null, family = null) {
    if (forcedAsset) {
      if (forcedAsset.role === 'snow') return this._sceneSnowfall(dimensions, forcedAsset);
      if (forcedAsset.role === 'sparkle') return this._sceneSparkles(dimensions, forcedAsset);
      if (forcedAsset.role === 'sleigh' || forcedAsset.role === 'reindeer') {
        return { type: 'single-travel', asset: forcedAsset, snow: false, sparkles: [] };
      }
      if (forcedAsset.role === 'bottom') {
        return { type: 'bottom', bottom: [forcedAsset], top: [], corner: null, snow: false, sparkles: [] };
      }
      if (forcedAsset.role === 'top') {
        return { type: 'top', bottom: [], top: [forcedAsset], corner: null, snow: false, sparkles: [] };
      }
      if (forcedAsset.role === 'corner') {
        return { type: 'peek', bottom: [], top: [], corner: forcedAsset, snow: false, sparkles: [] };
      }
      return { type: 'single', pop: forcedAsset, bottom: [], top: [], corner: null, snow: false, sparkles: [] };
    }

    const pool = this.eligible(dimensions).filter(asset => (
      PRINCIPAL_ROLES.includes(asset.role) && (!family || asset.family === family)
    ));
    if (!pool.length) return null;
    const asset = this._drawPool(pool, 1)[0];
    if (!asset) return null;
    if (asset.role === 'sleigh' || asset.role === 'reindeer') {
      // A standalone travel illustration remains available alongside the
      // combined reindeer + sleigh composition.
      return { type: 'single-travel', asset, snow: false, sparkles: [] };
    }
    return this._single(dimensions, asset);
  }

  _sceneBottom(dimensions, family = null) {
    const narrow = dimensions.width < 190 || dimensions.height < 76;
    const count = clamp(randomInteger(this.random, narrow ? 1 : 2, narrow ? 2 : 4), 1, maxPrincipals(dimensions));
    const bottom = family
      ? this._drawRole('bottom', dimensions, count).filter(asset => asset.family === family)
      : this._bottomAssets(dimensions, count);
    return { type: 'bottom', bottom, top: [], corner: null, snow: false, sparkles: [] };
  }

  _sceneTop(dimensions, family = null) {
    const narrow = dimensions.width < 190 || dimensions.height < 76;
    const count = clamp(randomInteger(this.random, 2, narrow ? 3 : 5), 1, maxPrincipals(dimensions));
    const top = this._drawRole('top', dimensions, count)
      .filter(asset => !family || asset.family === family);
    return { type: 'top', bottom: [], top, corner: null, snow: false, sparkles: [] };
  }

  _sceneSnowyBottom(dimensions) {
    const max = maxPrincipals(dimensions);
    const narrow = dimensions.width < 190 || dimensions.height < 76;
    const count = clamp(randomInteger(this.random, 1, Math.min(narrow ? 2 : 3, max)), 1, max);
    const bottom = this._bottomAssets(dimensions, count, true);
    const snowTypes = this._snowTypes(dimensions);
    return {
      type: 'snowy-bottom', bottom, top: [], corner: null,
      snow: snowTypes.length > 0, snowTypes, sparkles: [],
    };
  }

  _scenePeek(dimensions) {
    const corner = this._drawRole('corner', dimensions, 1)[0] ?? null;
    if (!corner) return null;
    const remaining = Math.max(0, Math.min(maxPrincipals(dimensions) - 1, randomInteger(this.random, 1, 2)));
    const top = this.random() < 0.5;
    const extras = top
      ? this._drawRole('top', dimensions, remaining)
      : this._drawRole('bottom', dimensions, remaining);
    return {
      type: 'peek',
      corner,
      bottom: top ? [] : extras,
      top: top ? extras : [],
      snow: false,
      sparkles: [],
    };
  }

  _sceneTravel(dimensions) {
    const travel = this._travel(dimensions);
    if (!travel) return null;
    const snowTypes = this.random() < 0.55 ? this._snowTypes(dimensions) : [];
    return { type: 'travel', travel, snow: snowTypes.length > 0, snowTypes, sparkles: [] };
  }

  _sceneSnowfall(dimensions, forcedAsset = null) {
    const snowTypes = this._snowTypes(dimensions, forcedAsset);
    if (!snowTypes.length) return null;
    return { type: 'snowfall', snowTypes, snow: true, sparkles: [] };
  }

  _sceneSparkles(dimensions, forcedAsset = null) {
    const sparkles = forcedAsset
      ? [forcedAsset]
      : this._sparkles(dimensions, randomInteger(this.random, 2, 5));
    if (!sparkles.length) return null;
    return { type: 'sparkles', sparkles };
  }

  create(dimensions, requestedType = null, options = {}) {
    const { forcedAsset = null, family = null } = options;
    let scene = null;
    const type = requestedType === 'random' ? null : requestedType;

    if (forcedAsset && !type) scene = this._single(dimensions, forcedAsset, family);
    else if (type === 'snowfall') scene = this._sceneSnowfall(dimensions, forcedAsset);
    else if (type === 'sparkles') scene = this._sceneSparkles(dimensions, forcedAsset);
    else if (type === 'bottom') scene = forcedAsset ? this._single(dimensions, forcedAsset) : this._sceneBottom(dimensions, family);
    else if (type === 'top') scene = forcedAsset ? this._single(dimensions, forcedAsset) : this._sceneTop(dimensions, family);
    else if (type === 'travel') {
      const travel = this._travel(dimensions, forcedAsset);
      const snowTypes = this.random() < 0.4 ? this._snowTypes(dimensions) : [];
      scene = travel ? { type: 'travel', travel, snow: snowTypes.length > 0, snowTypes, sparkles: [] } : null;
    } else if (type === 'peek') scene = this._scenePeek(dimensions);
    else if (type === 'single') scene = this._single(dimensions, forcedAsset, family);
    else if (type === 'snowy-bottom') scene = this._sceneSnowyBottom(dimensions);
    else if (type === 'mixed') scene = null;

    if (!scene) {
      const eligibleTravel = this.eligible(dimensions).some(asset => asset.role === 'sleigh')
        && this.eligible(dimensions).some(asset => asset.role === 'reindeer')
        && dimensions.width >= 280;
      const candidates = SCENE_WEIGHTS.filter(([candidate]) => (
        candidate !== 'travel' || eligibleTravel
      )).filter(([candidate]) => (
        candidate !== 'snowfall' || this.eligible(dimensions).some(asset => asset.role === 'snow')
      )).filter(([candidate]) => (
        candidate !== 'sparkles' || this.eligible(dimensions).some(asset => asset.role === 'sparkle')
      ));
      const typeName = weightedType(this.random, candidates);
      if (typeName === 'bottom') scene = this._sceneBottom(dimensions);
      else if (typeName === 'top') scene = this._sceneTop(dimensions);
      else if (typeName === 'travel') scene = this._sceneTravel(dimensions);
      else if (typeName === 'snowy-bottom') scene = this._sceneSnowyBottom(dimensions);
      else if (typeName === 'peek') scene = this._scenePeek(dimensions);
      else if (typeName === 'single') scene = this._single(dimensions, forcedAsset, family);
      else if (typeName === 'snowfall') scene = this._sceneSnowfall(dimensions);
      else if (typeName === 'sparkles') scene = this._sceneSparkles(dimensions);
    }

    if (!scene) return null;

    // Sparkles and a light snowfall complement many scenes, but their counts
    // stay independently bounded. Explicit preview scenes remain isolated.
    const principalCount = countPrincipals(scene);
    const isolated = Boolean(forcedAsset) || type === 'snowfall' || type === 'sparkles';
    if (!isolated && !scene.snow && this.random() < (scene.type === 'peek' ? 0.45 : 0.3)) {
      const snowTypes = this._snowTypes(dimensions);
      if (snowTypes.length) {
        scene.snow = true;
        scene.snowTypes = snowTypes;
      }
    }
    if (!isolated && scene.type !== 'sparkles' && !scene.sparkles?.length && this.random() < 0.35) {
      scene.sparkles = this._sparkles(dimensions, randomInteger(this.random, 2, 5));
    }
    scene.principalCount = principalCount;
    scene.maxPrincipals = maxPrincipals(dimensions);
    return scene;
  }
}

export function countPrincipals(scene) {
  return (scene?.corner ? 1 : 0)
    + (scene?.bottom?.length ?? 0)
    + (scene?.top?.length ?? 0)
    + (scene?.travel ? scene.travel.reindeer.length + 1 : 0)
    + (scene?.pop ? 1 : 0)
    + (scene?.asset ? 1 : 0);
}

function layoutBottom(assets, dimensions, random, options = {}) {
  if (!assets.length) return [];
  const margin = clamp(Math.min(dimensions.width, dimensions.height) * 0.045, 4, 18);
  const minLeft = Math.max(margin, options.minLeft ?? margin);
  const maxRight = Math.min(dimensions.width - margin, options.maxRight ?? dimensions.width - margin);
  const available = Math.max(40, maxRight - minLeft);
  const gap = randomBetween(random, 5, 11);
  const slot = available / assets.length;
  const sizes = assets.map(asset => selectAssetSize(asset, dimensions, random, {
    maxWidth: Math.min(asset.maxWidth, Math.max(asset.minWidth, slot - gap)),
    maxHeight: dimensions.height * 0.9,
    preferLarge: true,
  }));
  const rawTotal = sizes.reduce((sum, size) => sum + size.width, 0) + gap * (assets.length - 1);
  const scale = rawTotal > available ? Math.max(0.55, (available - gap * (assets.length - 1)) / (rawTotal - gap * (assets.length - 1))) : 1;
  const widths = sizes.map(size => size.width * scale);
  const heights = sizes.map(size => size.height * scale);
  const total = widths.reduce((sum, width) => sum + width, 0) + gap * (assets.length - 1);
  let cursor = minLeft + Math.max(0, (available - total) / 2);
  return assets.map((asset, index) => {
    const item = buildBottomItem(asset, dimensions, random, {
      left: cursor,
      width: widths[index],
      height: heights[index],
      delay: randomBetween(random, 120, 1100),
    });
    cursor += widths[index] + gap;
    return { asset, family: 'pop', animation: item.animation, style: item.style };
  });
}

function layoutTop(assets, dimensions, random, options = {}) {
  if (!assets.length) return [];
  const margin = clamp(Math.min(dimensions.width, dimensions.height) * 0.04, 4, 16);
  const minLeft = Math.max(margin, options.minLeft ?? margin);
  const maxRight = Math.min(dimensions.width - margin, options.maxRight ?? dimensions.width - margin);
  const available = Math.max(40, maxRight - minLeft);
  const gap = randomBetween(random, 5, 10);
  const slot = available / assets.length;
  const sizes = assets.map(asset => selectAssetSize(asset, dimensions, random, {
    maxWidth: Math.min(asset.maxWidth, Math.max(asset.minWidth, slot - gap)),
    maxHeight: dimensions.height * 0.42,
    preferLarge: true,
  }));
  return assets.map((asset, index) => {
    const size = sizes[index];
    const left = minLeft + index * slot + Math.max(0, (slot - size.width) / 2)
      + randomBetween(random, -2, 2);
    const item = buildTopItem(asset, dimensions, random, {
      left,
      width: size.width,
      height: size.height,
      delay: randomBetween(random, 100, 1200),
    });
    return { asset, family: 'swing', style: item.style };
  });
}

function layoutTravel(scene, dimensions, random) {
  const travel = scene.travel;
  if (!travel) return [];
  const maxWidth = Math.min(118, dimensions.width * 0.34);
  const sleighSize = selectAssetSize(travel.sleigh, dimensions, random, { maxWidth });
  const deerSize = selectAssetSize(travel.reindeer[0], dimensions, random, {
    maxWidth: Math.min(96, dimensions.width * 0.3),
  });
  // Keep the team tight so the reindeer read as pulling the sleigh. Shared
  // duration, delay, bob and diagonal values keep every member synchronized.
  const gap = clamp(dimensions.width * 0.014, 5, 12);
  const deerCount = travel.reindeer.length;
  const groupWidth = sleighSize.width + gap + deerCount * deerSize.width + (deerCount - 1) * 3;
  const groupHeight = Math.max(sleighSize.height, deerSize.height);
  const laneTop = randomBetween(
    dimensions.height * 0.1,
    Math.max(dimensions.height * 0.1, dimensions.height - groupHeight - dimensions.height * 0.1),
  );
  const direction = travel.direction;
  const duration = randomBetween(random, 7200, 8700);
  const delay = randomBetween(random, 200, 850);
  const bob = randomBetween(random, 3, 7);
  const rotation = randomBetween(random, -2.2, 2.2);
  const diagonal = random() < 0.5 ? randomBetween(random, -dimensions.height * 0.06, dimensions.height * 0.06) : 0;
  const startX = direction === 1 ? -groupWidth - 24 : dimensions.width + 24;
  const distance = direction * (dimensions.width + groupWidth + 48);
  const place = (logicalLeft, itemWidth) => (
    direction === 1
      ? startX + logicalLeft
      : startX + (groupWidth - logicalLeft - itemWidth)
  );

  const items = [];
  // Sleigh is behind; reindeer lead in front for both directions.
  items.push({
    asset: travel.sleigh,
    family: 'travel',
    style: buildTravelItem(travel.sleigh, dimensions, random, {
      left: place(0, sleighSize.width),
      top: laneTop + groupHeight - sleighSize.height,
      width: sleighSize.width,
      height: sleighSize.height,
      distance, direction, duration, delay, bob, diagonal, rotation,
    }),
  });
  let cursor = sleighSize.width + gap;
  travel.reindeer.forEach((deer, index) => {
    const top = laneTop + groupHeight - deerSize.height + (index % 2 === 0 ? 0 : 1);
    items.push({
      asset: deer,
      family: 'travel',
      style: buildTravelItem(deer, dimensions, random, {
        left: place(cursor, deerSize.width),
        top,
        width: deerSize.width,
        height: deerSize.height,
        distance, direction, duration, delay, bob, diagonal, rotation,
      }),
    });
    cursor += deerSize.width + 3;
  });
  return items;
}

function layoutSnowfall(scene, dimensions, random) {
  const snowTypes = scene.snowTypes ?? [];
  if (!snowTypes.length) return [];
  const compact = dimensions.width < 260 || dimensions.height < 90;
  const target = Math.round((dimensions.width * dimensions.height) / (compact ? 9000 : 7500));
  const count = clamp(target, compact ? 5 : 8, compact ? 9 : 16);
  const items = [];
  // Provide an already-falling initial field, then keep introducing flakes
  // only until the ten-second stop point. Existing flakes finish their fall.
  const prestarted = Math.min(count, Math.max(compact ? Math.min(count, 5) : 8,
    Math.round((count * 12000) / 22000)));
  for (let index = 0; index < count; index += 1) {
    const asset = snowTypes[index % snowTypes.length];
    const maxWidth = Math.min(asset.maxWidth, Math.max(asset.minWidth, dimensions.width * 0.055));
    const width = randomBetween(random, asset.minWidth, Math.max(asset.minWidth, maxWidth));
    const duration = randomBetween(random, 10000, 15000);
    const start = index < prestarted
      ? -((index + 1) / (prestarted + 1)) * duration
      : randomBetween(random, 250, 10000);
    items.push({
      asset,
      family: 'fall',
      removeOnEnd: true,
      style: buildSnowfallItem(asset, dimensions, random, {
        width,
        duration,
        delay: start,
      }),
    });
  }
  return items;
}

function layoutSparkles(scene, dimensions, random) {
  return (scene.sparkles ?? []).map((asset, index) => {
    const width = randomBetween(random, asset.minWidth, Math.min(asset.maxWidth, dimensions.width * 0.12));
    return {
      asset,
      family: 'twinkle',
      style: buildTwinkleItem(asset, dimensions, random, {
        width,
        left: randomBetween(random, 0, Math.max(0, dimensions.width - width)),
        top: randomBetween(random, 0, Math.max(0, dimensions.height - width)),
        delay: 150 + index * 220 + randomBetween(random, 0, 260),
      }),
    };
  });
}

/**
 * Build one scheduled scene. All principals share a single plan; supplementary
 * snow and sparkles have their own bounded element counts.
 */
export function buildScenePlan({ scene, dimensions, random }) {
  if (!scene) return { items: [], duration: 0, principalCount: 0 };
  const items = [];
  const peek = scene.corner ? buildPeekItem(scene.corner, dimensions, random) : null;
  if (peek) items.push({ asset: scene.corner, family: 'peek', style: peek.style });
  const avoidRightSide = peek && ['top-right', 'bottom-right'].includes(peek.corner);
  const avoidLeftSide = peek && ['top-left', 'bottom-left'].includes(peek.corner);
  const range = avoidRightSide
    ? { maxRight: dimensions.width * 0.62 }
    : avoidLeftSide
      ? { minLeft: dimensions.width * 0.38 }
      : {};

  items.push(...layoutBottom(scene.bottom ?? [], dimensions, random, range));
  items.push(...layoutTop(scene.top ?? [], dimensions, random, range));
  items.push(...layoutTravel(scene, dimensions, random));
  if (scene.pop) {
    const pop = buildPopItem(scene.pop, dimensions, random);
    items.push({ asset: scene.pop, family: 'pop', style: pop.style });
  }
  if (scene.asset) {
    const width = selectAssetSize(scene.asset, dimensions, random).width;
    const height = width / scene.asset.aspect;
    const direction = random() < 0.5 ? 1 : -1;
    const top = randomBetween(random, dimensions.height * 0.12,
      Math.max(dimensions.height * 0.12, dimensions.height - height - dimensions.height * 0.12));
    const left = direction === 1 ? -width : dimensions.width;
    items.push({
      asset: scene.asset,
      family: 'travel',
      style: buildTravelItem(scene.asset, dimensions, random, {
        left,
        top,
        width,
        height,
        direction,
        distance: direction * (dimensions.width + width * 2),
        diagonal: random() < 0.5 ? randomBetween(random, -dimensions.height * 0.06, dimensions.height * 0.06) : 0,
      }),
    });
  }
  items.push(...layoutSnowfall(scene, dimensions, random));
  items.push(...layoutSparkles(scene, dimensions, random));

  const duration = items.reduce((longest, item) => Math.max(
    longest,
    parseFloat(item.style.animationDuration || '0') + parseFloat(item.style.animationDelay || '0'),
  ), 0);

  return { items, duration: Math.max(duration, 3500), principalCount: countPrincipals(scene) };
}

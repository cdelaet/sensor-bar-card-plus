import { randomInteger, shuffle } from './random.js';

/**
 * Size-aware asset selection.
 *
 * A per-card shuffled deck guarantees that every illustration eligible for the
 * card's dimensions is reachable, while keeping consecutive effects varied.
 */
export function getEligibleAssets(collection, dimensions) {
  const width = Number(dimensions?.width) || 0;
  const height = Number(dimensions?.height) || 0;
  return (collection?.assets ?? []).filter(asset => (
    width >= asset.minCardWidth && height >= asset.minCardHeight
  ));
}

export function getEligibleAssetsForFamily(collection, dimensions, family) {
  return getEligibleAssets(collection, dimensions).filter(asset => asset.family === family);
}

export class SeasonalSelector {
  constructor(collection, random) {
    this.collection = collection;
    this.random = random;
    this.deck = [];
  }

  eligible(dimensions) {
    return getEligibleAssets(this.collection, dimensions);
  }

  draw(dimensions) {
    const eligible = this.eligible(dimensions);
    if (!eligible.length) return null;
    const eligibleIds = new Set(eligible.map(asset => asset.id));
    while (this.deck.length) {
      const candidate = this.deck.pop();
      if (eligibleIds.has(candidate.id)) return candidate;
    }
    this.deck = shuffle(eligible, this.random);
    return this.deck.pop() ?? null;
  }

  /**
   * Draw a complete effect. Most families use one illustration; `fall` and
   * `twinkle` intentionally use a small controlled group.
   */
  drawEffect(dimensions) {
    const primary = this.draw(dimensions);
    if (!primary) return [];
    const range = this.collection?.familyCounts?.[primary.family] ?? { min: 1, max: 1 };
    const count = randomInteger(this.random, range.min, range.max);
    const assets = [primary];
    if (count <= 1) return assets;

    const familyAssets = getEligibleAssetsForFamily(this.collection, dimensions, primary.family)
      .filter(asset => asset.id !== primary.id);
    while (assets.length < count && familyAssets.length) {
      const index = Math.floor(this.random() * familyAssets.length);
      assets.push(familyAssets.splice(index, 1)[0]);
    }
    return assets;
  }

  drawPersistent(dimensions) {
    const eligible = this.eligible(dimensions).filter(asset => asset.maxWidth <= 56 && asset.aspect <= 1.6);
    if (!eligible.length) return null;
    return eligible[Math.floor(this.random() * eligible.length)];
  }
}

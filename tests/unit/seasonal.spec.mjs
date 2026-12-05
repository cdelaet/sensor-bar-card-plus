import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import {
  __resetCalendarForTests,
  getCalendarListenerCount,
  isDateWithin,
  nextLocalMidnight,
  subscribeCalendarBoundary,
} from '../../src/seasonal/calendar.js';
import {
  CHRISTMAS_ASSETS,
  CHRISTMAS_COLLECTION,
} from '../../src/seasonal/collections/christmas/index.js';
import { christmasEndDate, isChristmasActive } from '../../src/seasonal/collections/christmas/calendar.js';
import {
  SEASONAL_ANIMATION_FAMILIES,
  buildEffectPlan,
  buildPersistentPlan,
  seasonalStyles,
} from '../../src/seasonal/animation-library.js';
import { SeasonalController } from '../../src/seasonal/controller.js';
import { SeasonalSession, SEASONAL_TIMING } from '../../src/seasonal/session.js';
import { SeasonalSceneSelector, buildScenePlan, countPrincipals } from '../../src/seasonal/composition.js';
import { buildPeekItem } from '../../src/seasonal/animation-library.js';
import { DEFAULT_SEASONAL_MODE, normalizeSeasonalMode, resolveSeasonalMode } from '../../src/seasonal/modes.js';
import { SeasonalOverlay, __resetSeasonalDataUrlCache } from '../../src/seasonal/overlay.js';
import { createRandom } from '../../src/seasonal/random.js';
import { SeasonalSelector, getEligibleAssets } from '../../src/seasonal/selection.js';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { createCard } from '../support/load-card-class.cjs';

const DAY = 24 * 60 * 60 * 1000;

function localDate(year, month, day, hours = 12, minutes = 0, seconds = 0) {
  return new Date(year, month, day, hours, minutes, seconds);
}

function createDomHarness({
  config = {},
  dashboard = { status: 'ready', settings: {}, settingConflicts: {} },
  dimensions = { width: 620, height: 200 },
  seed = 7,
  reducedMotion = false,
  mode = 'random',
  shown = false,
} = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="card"></div></body></html>', { pretendToBeVisual: true });
  const host = dom.window.document.getElementById('card');
  const session = new SeasonalSession({
    getHost: () => host,
    getDimensions: () => (typeof dimensions === 'function' ? dimensions() : dimensions),
    random: createRandom(seed),
    document: dom.window.document,
    window: dom.window,
    reducedMotion,
    mode,
    shown,
  });
  return { dom, host, session, config, dashboard, dimensions, seed };
}

function companionFor(harness) {
  return {
    createSeasonalSession: (options) => new SeasonalSession({
      ...options,
      getHost: () => harness.host,
      getDimensions: () => (typeof harness.dimensions === 'function' ? harness.dimensions() : harness.dimensions),
      random: createRandom(harness.seed ?? 7),
      document: harness.dom.window.document,
      window: harness.dom.window,
    }),
  };
}

async function settle() {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
}

function items(host) {
  return [...host.querySelectorAll('.sbcp-seasonal-item')];
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
});

afterEach(() => {
  vi.useRealTimers();
  __resetCalendarForTests();
  __resetSeasonalDataUrlCache();
});

describe('seasonal calendar', () => {
  it('activates exactly on December 24, 25 and 26 in local time', () => {
    const expected = { 23: false, 24: true, 25: true, 26: true, 27: false };
    for (const [day, active] of Object.entries(expected)) {
      expect(isChristmasActive(localDate(2026, 11, Number(day))), `2026-12-${day}`).toBe(active);
    }
    expect(isChristmasActive(localDate(2026, 11, 24, 0, 0, 0))).toBe(true);
    expect(isChristmasActive(localDate(2026, 11, 27, 0, 0, 0))).toBe(false);
    expect(isChristmasActive(localDate(2026, 10, 25))).toBe(false);
    expect(isChristmasActive(localDate(2026, 0, 25))).toBe(false);
  });

  it('recurs annually without a year-specific rule', () => {
    for (const year of [2027, 2028, 2030, 2042]) {
      expect(isChristmasActive(localDate(year, 11, 24))).toBe(true);
      expect(isChristmasActive(localDate(year, 11, 25))).toBe(true);
      expect(isChristmasActive(localDate(year, 11, 26))).toBe(true);
      expect(isChristmasActive(localDate(year, 11, 23))).toBe(false);
      expect(isChristmasActive(localDate(year, 11, 27))).toBe(false);
    }
  });

  it('uses the shared midnight scheduler for every subscriber', () => {
    vi.setSystemTime(localDate(2026, 11, 23, 23, 59, 30));
    const first = vi.fn();
    const second = vi.fn();
    const unsubscribeFirst = subscribeCalendarBoundary(first);
    const unsubscribeSecond = subscribeCalendarBoundary(second);
    expect(getCalendarListenerCount()).toBe(2);
    vi.advanceTimersByTime(31_000);
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(1);
    unsubscribeFirst();
    unsubscribeFirst();
    expect(getCalendarListenerCount()).toBe(1);
    unsubscribeSecond();
    expect(getCalendarListenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('detects the next local midnight and simple date ranges', () => {
    const boundary = nextLocalMidnight(localDate(2026, 11, 24, 23, 59));
    expect(boundary.getFullYear()).toBe(2026);
    expect(boundary.getMonth()).toBe(11);
    expect(boundary.getDate()).toBe(25);
    expect(boundary.getHours()).toBe(0);
    expect(isDateWithin(localDate(2026, 11, 24), { month: 11, days: [24, 25, 26] })).toBe(true);
  });

  it('derives the annual Christmas end date from the shared calendar rule', () => {
    for (const year of [2026, 2027, 2031, 2042]) {
      const end = christmasEndDate(localDate(year, 11, 24));
      expect(end.getFullYear()).toBe(year);
      expect(end.getMonth()).toBe(11);
      expect(end.getDate()).toBe(26);
      expect(end.getHours()).toBe(0);
    }
  });
});

describe('seasonal modes and config resolution', () => {
  it('defaults to random and accepts only the supported values', () => {
    expect(DEFAULT_SEASONAL_MODE).toBe('random');
    for (const mode of ['never', 'random', 'always', 'forced']) {
      expect(normalizeSeasonalMode(mode)).toBe(mode);
      expect(normalizeSeasonalMode(` ${mode.toUpperCase()} `)).toBe(mode);
    }
    expect(normalizeSeasonalMode('sometimes')).toBeNull();
    expect(normalizeSeasonalMode('onetime')).toBeNull();
    expect(normalizeSeasonalMode(42)).toBeNull();
  });

  it('resolves explicit card value over dashboard value over the built-in default', () => {
    expect(resolveSeasonalMode({ cardMode: 'always', dashboardMode: 'never' })).toBe('always');
    expect(resolveSeasonalMode({ dashboardMode: 'random' })).toBe('random');
    expect(resolveSeasonalMode({})).toBe('random');
    expect(resolveSeasonalMode({ dashboardMode: 'random', dashboardConflict: true })).toBe('random');
    expect(resolveSeasonalMode({ cardMode: 'forced', dashboardMode: 'never', dashboardConflict: true })).toBe('forced');
    expect(resolveSeasonalMode({ cardMode: 'invalid', dashboardMode: 'always' })).toBe('always');
  });
});

describe('Christmas collection', () => {
  it('contains all twenty-one approved illustrations across the six animation families', () => {
    expect(CHRISTMAS_ASSETS).toHaveLength(21);
    expect(new Set(CHRISTMAS_ASSETS.map(asset => asset.id)).size).toBe(21);
    const byFamily = {};
    for (const asset of CHRISTMAS_ASSETS) {
      byFamily[asset.family] = [...(byFamily[asset.family] ?? []), asset.id];
      expect(asset.svg).toContain('<svg');
      expect(asset.svg).toContain('viewBox');
      expect(asset.maxWidth).toBeGreaterThanOrEqual(asset.minWidth);
    }
    expect(Object.keys(byFamily).sort()).toEqual([...SEASONAL_ANIMATION_FAMILIES].sort());
    expect(byFamily.peek).toEqual(['santa-hat', 'santa-face']);
    expect(byFamily.fall).toEqual(['snowflake', 'snowflake-micro']);
    expect(byFamily.travel).toEqual(['reindeer', 'sleigh', 'sleigh-santa']);
    expect(byFamily.swing).toEqual(['bauble-ruby', 'bauble-emerald', 'bauble-violet', 'bell', 'candy-cane']);
    expect(byFamily.pop).toEqual(['tree', 'tree-micro', 'present-red', 'present-green', 'snowman', 'ho-ho-ho']);
    expect(byFamily.twinkle).toEqual(['sparkle-cluster', 'sparkle-gold', 'sparkle-ice']);
    expect(CHRISTMAS_COLLECTION.id).toBe('christmas');
  });

  it('makes all twenty-one illustrations reachable on a suitable card', () => {
    const selector = new SeasonalSelector(CHRISTMAS_COLLECTION, createRandom(1234));
    const drawn = new Set();
    for (let index = 0; index < 21; index += 1) drawn.add(selector.draw({ width: 900, height: 420 }).id);
    expect(drawn.size).toBe(21);
  });

  it('keeps very compact cards eligible and selects only fitting illustrations', () => {
    const compact = { width: 96, height: 58 };
    const eligible = getEligibleAssets(CHRISTMAS_COLLECTION, compact);
    expect(eligible.length).toBeGreaterThan(0);
    expect(eligible.every(asset => asset.minCardWidth <= compact.width && asset.minCardHeight <= compact.height)).toBe(true);
    expect(eligible.map(asset => asset.id)).toContain('sparkle-gold');
    expect(eligible.map(asset => asset.id)).not.toContain('ho-ho-ho');
    const selector = new SeasonalSelector(CHRISTMAS_COLLECTION, createRandom(9));
    for (let index = 0; index < 30; index += 1) {
      const asset = selector.draw(compact);
      expect(asset.minCardWidth).toBeLessThanOrEqual(compact.width);
      expect(asset.minCardHeight).toBeLessThanOrEqual(compact.height);
    }
  });

  it('randomizes independently per card', () => {
    const first = new SeasonalSelector(CHRISTMAS_COLLECTION, createRandom(11));
    const second = new SeasonalSelector(CHRISTMAS_COLLECTION, createRandom(12));
    const firstDeck = Array.from({ length: 8 }, () => first.draw({ width: 900, height: 420 }).id);
    const secondDeck = Array.from({ length: 8 }, () => second.draw({ width: 900, height: 420 }).id);
    expect(firstDeck).not.toEqual(secondDeck);
    expect(new Set(firstDeck).size).toBe(8);
    expect(new Set(secondDeck).size).toBe(8);
  });
});

describe('animation library', () => {
  const dimensions = { width: 640, height: 220 };

  for (const family of SEASONAL_ANIMATION_FAMILIES) {
    it(`builds a bounded ${family} effect using only transformed whole illustrations`, () => {
      const candidates = CHRISTMAS_ASSETS.filter(asset => asset.family === family);
      const assets = family === 'fall' || family === 'twinkle' ? candidates.slice(0, 3) : [candidates[0]];
      const plan = buildEffectPlan({ assets, dimensions, random: createRandom(21) });
      expect(plan.items.length).toBe(assets.length);
      expect(plan.duration).toBeGreaterThanOrEqual(3000);
      expect(plan.duration).toBeLessThanOrEqual(family === 'fall' ? 25000 : 9000);
      for (const item of plan.items) {
        expect(item.asset.family).toBe(family);
        expect(item.style.width.endsWith('px')).toBe(true);
        expect(item.style.height.endsWith('px')).toBe(true);
        expect(item.style.animationDuration.endsWith('ms')).toBe(true);
        expect(item.style.left).toBeDefined();
        expect(item.style.top).toBeDefined();
      }
      const planText = JSON.stringify(plan);
      expect(planText).not.toMatch(/filter:|blur\(|left:\s*50%/);
    });
  }

  it('mirrors travelling artwork to face its direction', () => {
    const asset = CHRISTMAS_ASSETS.find(candidate => candidate.id === 'reindeer');
    const directions = new Set();
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const plan = buildEffectPlan({ assets: [asset], dimensions, random: createRandom(seed) });
      directions.add(plan.items[0].style['--sbcp-flip']);
    }
    expect(directions).toEqual(new Set(['1', '-1']));
  });

  it('uses the documented suspension anchors for hanging artwork', () => {
    const bell = CHRISTMAS_ASSETS.find(asset => asset.id === 'bell');
    const cane = CHRISTMAS_ASSETS.find(asset => asset.id === 'candy-cane');
    const bellPlan = buildEffectPlan({ assets: [bell], dimensions, random: createRandom(2) });
    const canePlan = buildEffectPlan({ assets: [cane], dimensions, random: createRandom(2) });
    expect(bellPlan.items[0].style.transformOrigin).toBe('50.00% 4.69%');
    expect(canePlan.items[0].style.transformOrigin).toBe('56.25% 43.75%');
    expect(parseFloat(canePlan.items[0].style.top)).toBeGreaterThanOrEqual(0);
  });

  it('describes overlay clipping, stacking and pointer isolation in CSS', () => {
    const seasonalBlock = seasonalStyles.match(/\.sbcp-seasonal \{([\s\S]*?)\}/)[1];
    expect(seasonalBlock).toContain('position: absolute');
    expect(seasonalBlock).toContain('inset: 0');
    expect(seasonalBlock).toContain('z-index: 30');
    expect(seasonalBlock).toContain('overflow: hidden');
    expect(seasonalBlock).toContain('pointer-events: none');
    expect(seasonalBlock).toContain('contain: layout paint style');
    const itemBlock = seasonalStyles.match(/\.sbcp-seasonal-item \{([\s\S]*?)\}/)[1];
    expect(itemBlock).toContain('pointer-events: none');
    expect(seasonalStyles).toContain('prefers-reduced-motion');
    expect(seasonalStyles).toContain('@keyframes sbcp-seasonal-fade');
    expect(seasonalStyles).toContain('animation-name: sbcp-seasonal-fade');
  });

  it('builds a single restrained persistent decoration', () => {
    const asset = CHRISTMAS_ASSETS.find(candidate => candidate.id === 'bauble-ruby');
    const plan = buildPersistentPlan({ asset, dimensions: { width: 260, height: 120 }, random: createRandom(3) });
    expect(plan.family).toBe('always');
    expect(plan.style.animationDuration.endsWith('ms')).toBe(true);
    expect(Number.parseFloat(plan.style.animationDuration)).toBeGreaterThanOrEqual(12000);
    expect(plan.style.opacity).toBe('0.96');
  });
});

describe('seasonal configuration validation', () => {
  it('keeps an omitted property absent and normalizes explicit values', () => {
    const omitted = normalizeCardConfig({ entity: 'sensor.room' });
    expect(Object.hasOwn(omitted, 'easter_eggs')).toBe(false);

    const explicit = normalizeCardConfig({ entity: 'sensor.room', easter_eggs: ' RANDOM ' });
    expect(explicit.easter_eggs).toBe('random');
    expect(explicit.easter_eggs_invalid).toBeUndefined();

    const dashboard = normalizeCardConfig({
      entity: 'sensor.room',
      dashboard_settings: { easter_eggs: 'FORCED' },
    });
    expect(dashboard.dashboard_settings.easter_eggs).toBe('forced');
  });

  it('reports invalid card and dashboard setting values through diagnostics', () => {
    const cardInvalid = normalizeCardConfig({ entity: 'sensor.room', easter_eggs: 'snow' });
    expect(cardInvalid.easter_eggs_invalid).toBe(true);
    expect(validateNormalizedConfig(cardInvalid).warnings.map(item => item.code))
      .toContain('easter_eggs.invalid_value');

    const removedMode = normalizeCardConfig({ entity: 'sensor.room', easter_eggs: 'onetime' });
    expect(removedMode.easter_eggs_invalid).toBe(true);
    expect(validateNormalizedConfig(removedMode).warnings.map(item => item.code))
      .toContain('easter_eggs.invalid_value');

    const dashboardInvalid = normalizeCardConfig({
      entity: 'sensor.room',
      dashboard_settings: { easter_eggs: 'sometimes' },
    });
    expect(dashboardInvalid.dashboard_settings_easter_eggs_invalid).toBe(true);
    expect(validateNormalizedConfig(dashboardInvalid).warnings.map(item => item.code))
      .toContain('dashboard_settings.easter_eggs_invalid_value');

    const structureInvalid = normalizeCardConfig({ entity: 'sensor.room', dashboard_settings: 'random' });
    expect(structureInvalid.dashboard_settings_invalid).toBe(true);
    expect(validateNormalizedConfig(structureInvalid).warnings.map(item => item.code))
      .toContain('dashboard_settings.invalid_structure');
  });
});

describe('seasonal Card integration', () => {
  it('subscribes to dashboard discovery only when inheritance is possible', () => {
    const card = createCard();
    card._actionConfig = { entity: 'sensor.room' };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(true);

    card._actionConfig = { entity: 'sensor.room', easter_eggs: 'never' };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(false);

    card._actionConfig = { entity: 'sensor.room', easter_eggs: 'forced' };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(false);

    card._actionConfig = { entity: 'sensor.room', easter_eggs: 'always' };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(false);

    card._actionConfig = { entity: 'sensor.room', easter_eggs: 'never', dashboard_settings: { easter_eggs: 'random' } };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(true);

    card._actionConfig = { entity: 'sensor.room', easter_eggs: 'sometimes' };
    expect(card._seasonalNeedsDashboardRegistry()).toBe(true);
  });

  it('reports a duplicate dashboard setting only on a defining Card', () => {
    const card = createCard();
    card._paintPresetRegistry = { status: 'ready', dashboardSettingConflicts: { easter_eggs: 2 } };
    card._actionConfig = { entity: 'sensor.room', dashboard_settings: { easter_eggs: 'random' } };
    const diagnostics = card._seasonalDiagnostics();
    expect(diagnostics).toHaveLength(1);
    expect(diagnostics[0]).toMatchObject({
      code: 'dashboard_settings.easter_eggs_duplicate_definition',
      path: 'dashboard_settings.easter_eggs',
      ownerCount: 2,
      area: 'Seasonal decorations',
    });

    card._actionConfig = { entity: 'sensor.room' };
    expect(card._seasonalDiagnostics()).toEqual([]);
  });

  it('does not resynchronize the seasonal controller on ordinary hass updates', () => {
    const card = createCard();
    card._config = { entities: [] };
    card._actionConfig = { entities: [] };
    card._hass = { states: {}, connected: true };
    const sync = vi.spyOn(card, '_syncSeasonal');
    card.hass = { states: { 'sensor.room': { state: '1' } }, connected: true };
    card.hass = { states: { 'sensor.room': { state: '2' } }, connected: true };
    expect(sync).not.toHaveBeenCalled();
  });
});

describe('seasonal overlay', () => {
  it('creates an inaccessible, clipped, non-interactive layer above the card surface', () => {
    const dom = new JSDOM('<!doctype html><html><body><div id="surface"></div></body></html>');
    const host = dom.window.document.getElementById('surface');
    const overlay = new SeasonalOverlay(host, {
      document: dom.window.document,
      window: dom.window,
      collectionId: 'christmas',
      reducedMotion: false,
    });
    const root = overlay.mount();
    expect(root).not.toBeNull();
    expect(root.getAttribute('aria-hidden')).toBe('true');
    expect(root.getAttribute('role')).toBe('presentation');
    expect(root.hasAttribute('inert')).toBe(true);
    expect(root.dataset.seasonalCollection).toBe('christmas');
    expect(root.dataset.reducedMotion).toBe('false');
    expect(host.style.width).toBe('');
    expect(host.style.height).toBe('');

    const plan = buildEffectPlan({
      assets: [CHRISTMAS_ASSETS.find(asset => asset.id === 'santa-hat')],
      dimensions: { width: 300, height: 120 },
      random: createRandom(4),
    });
    overlay.showEffect(plan.items);
    const rendered = items(host);
    expect(rendered).toHaveLength(1);
    expect(rendered[0].tagName).toBe('IMG');
    expect(rendered[0].getAttribute('aria-hidden')).toBe('true');
    expect(rendered[0].getAttribute('draggable')).toBe('false');
    expect(rendered[0].src.startsWith('data:image/svg+xml,')).toBe(true);
    expect(rendered[0].dataset.seasonalAsset).toBe('santa-hat');
    expect(rendered[0].dataset.seasonalFamily).toBe('peek');
    expect(rendered[0].style.getPropertyValue('--sbcp-from-x')).not.toBe('');

    host.style.backgroundColor = '#ffffff';
    overlay.showEffect(plan.items);
    expect(root.dataset.surface).toBe('light');
    host.style.backgroundColor = '#101820';
    overlay.showEffect(plan.items);
    expect(root.dataset.surface).toBe('dark');

    overlay.setReducedMotion(true);
    expect(root.dataset.reducedMotion).toBe('true');

    overlay.showPersistent(buildPersistentPlan({
      asset: CHRISTMAS_ASSETS.find(asset => asset.id === 'bell'),
      dimensions: { width: 300, height: 120 },
      random: createRandom(5),
    }));
    expect(items(host).filter(item => item.dataset.seasonalPersistent === 'true')).toHaveLength(1);
    expect(items(host).filter(item => item.dataset.seasonalKind === 'effect')).toHaveLength(1);

    overlay.clearEffect();
    expect(items(host)).toHaveLength(1);
    overlay.destroy();
    expect(host.querySelector('.sbcp-seasonal')).toBeNull();
  });
});

describe('seasonal scene composition', () => {
  const large = { width: 820, height: 360 };
  const compact = { width: 180, height: 70 };

  function sceneAssets(scene) {
    if (!scene) return [];
    return [
      ...(scene.corner ? [scene.corner] : []),
      ...(scene.bottom ?? []),
      ...(scene.top ?? []),
      ...(scene.pop ? [scene.pop] : []),
      ...(scene.asset ? [scene.asset] : []),
      ...(scene.travel ? [scene.travel.sleigh, ...scene.travel.reindeer] : []),
      ...(scene.snowTypes ?? []),
      ...(scene.sparkles ?? []),
    ];
  }

  it('makes all artwork reachable through randomized scenes', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(2027));
    const seen = new Set();
    for (let index = 0; index < 1200; index += 1) {
      const scene = selector.create(large);
      for (const asset of sceneAssets(scene)) seen.add(asset.id);
    }
    expect(seen.size).toBe(21);
    expect([...seen]).toContain('snowman');
  });

  it('keeps principal and supplementary element counts bounded', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(11));
    for (let index = 0; index < 250; index += 1) {
      const scene = selector.create(large);
      expect(countPrincipals(scene)).toBeGreaterThanOrEqual(1);
      expect(countPrincipals(scene)).toBeLessThanOrEqual(6);
      const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(index + 1) });
      expect(plan.principalCount).toBeLessThanOrEqual(6);
      expect(plan.items.filter(item => item.family === 'fall').length).toBeLessThanOrEqual(16);
      expect(plan.items.filter(item => item.family === 'twinkle').length).toBeLessThanOrEqual(5);
      expect(plan.items.length).toBeLessThanOrEqual(30);
    }
  });

  it('adapts principal density for compact cards', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(12));
    for (let index = 0; index < 200; index += 1) {
      const scene = selector.create(compact);
      expect(countPrincipals(scene)).toBeLessThanOrEqual(3);
      if (scene) {
        const plan = buildScenePlan({ scene, dimensions: compact, random: createRandom(index + 2) });
        for (const item of plan.items) {
          if (!item.style.width || item.kind === 'rein') continue;
          expect(parseFloat(item.style.width)).toBeLessThanOrEqual(compact.width + 2);
        }
      }
    }
  });

  it('builds snowfall that stops introducing flakes after ten seconds and drains naturally', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(13));
    const scene = selector.create(large, 'snowfall');
    expect(scene.snowTypes).toHaveLength(2);
    const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(14) });
    const flakes = plan.items.filter(item => item.family === 'fall');
    expect(plan.duration).toBeGreaterThan(10000);
    expect(plan.duration).toBeLessThanOrEqual(25500);
    expect(flakes.length).toBeGreaterThanOrEqual(8);
    expect(flakes.length).toBeLessThanOrEqual(16);
    expect(new Set(flakes.map(item => item.asset.id))).toEqual(new Set(['snowflake', 'snowflake-micro']));
    const delays = flakes.map(item => parseFloat(item.style.animationDelay));
    expect(delays.filter(delay => delay < 0).length).toBeGreaterThanOrEqual(8);
    expect(delays.filter(delay => delay > 0).every(delay => delay <= 10000)).toBe(true);
    let lastExit = 0;
    for (const flake of flakes) {
      expect(flake.removeOnEnd).toBe(true);
      expect(flake.style.animationIterationCount).toBe('1');
      expect(parseFloat(flake.style.animationDuration)).toBeGreaterThanOrEqual(10000);
      expect(parseFloat(flake.style.animationDuration)).toBeLessThanOrEqual(15000);
      lastExit = Math.max(lastExit, parseFloat(flake.style.animationDuration) + parseFloat(flake.style.animationDelay));
    }
    expect(lastExit).toBeCloseTo(plan.duration, 0);

    const compactScene = selector.create({ width: 200, height: 80 }, 'snowfall');
    const compactPlan = buildScenePlan({ scene: compactScene, dimensions: { width: 200, height: 80 }, random: createRandom(15) });
    const compactFlakes = compactPlan.items.filter(item => item.family === 'fall');
    expect(compactFlakes.length).toBeGreaterThanOrEqual(5);
    expect(compactFlakes.length).toBeLessThanOrEqual(9);
    expect(compactFlakes.filter(item => parseFloat(item.style.animationDelay) < 0).length).toBeGreaterThanOrEqual(5);
  });

  it('places trees on the bottom edge, grows them, and permits several together', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(16));
    let widestTree = 0;
    let sawMultiple = false;
    for (let index = 0; index < 160; index += 1) {
      const scene = selector.create(large, 'bottom');
      const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(index + 20) });
      const trees = plan.items.filter(item => item.asset?.id === 'tree' || item.asset?.id === 'tree-micro');
      if (!trees.length) continue;
      if (trees.length >= 2) sawMultiple = true;
      for (const tree of trees) {
        expect(tree.animation).toBe('grow');
        const height = parseFloat(tree.style.height);
        const baseY = tree.asset.baseY ?? 1;
        expect(parseFloat(tree.style.top) + height * baseY).toBeCloseTo(large.height + 1, 0);
        widestTree = Math.max(widestTree, parseFloat(tree.style.width));
      }
    }
    expect(sawMultiple).toBe(true);
    expect(widestTree).toBeGreaterThan(56);
  });

  it('places the snowman on the bottom edge with a pop/bounce entrance', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(17));
    const snowman = CHRISTMAS_ASSETS.find(asset => asset.id === 'snowman');
    const scene = selector.create(large, 'single', { forcedAsset: snowman });
    const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(18) });
    const item = plan.items.find(candidate => candidate.asset?.id === 'snowman');
    expect(item).toBeDefined();
    expect(item.animation).toBe('bounce');
    expect(parseFloat(item.style.top) + parseFloat(item.style.height) * (60 / 64)).toBeCloseTo(large.height + 1, 0);
  });

  it('peeks from every corner with the correct inward 45-degree axis for both illustrations', () => {
    const rotations = {
      'bottom-left': '45deg',
      'bottom-right': '-45deg',
      'top-left': '135deg',
      'top-right': '-135deg',
    };
    for (const id of ['santa-face', 'santa-hat']) {
      const asset = CHRISTMAS_ASSETS.find(candidate => candidate.id === id);
      for (const [corner, rotation] of Object.entries(rotations)) {
        const { style } = buildPeekItem(asset, large, createRandom(19), corner);
        expect(style['--sbcp-rotation'], `${id} ${corner}`).toBe(rotation);
        expect(Math.abs(parseFloat(style['--sbcp-from-x']))).toBeGreaterThan(parseFloat(style.width));
        expect(Math.abs(parseFloat(style['--sbcp-from-y']))).toBeGreaterThan(parseFloat(style.height));
        const fromX = parseFloat(style['--sbcp-from-x']);
        const fromY = parseFloat(style['--sbcp-from-y']);
        expect(fromX < 0).toBe(corner.includes('left'));
        expect(fromY < 0).toBe(corner.includes('top'));
        const left = parseFloat(style.left);
        const outside = corner.includes('left') ? left < 0 : left + parseFloat(style.width) > large.width;
        expect(outside).toBe(true);
      }
    }
  });

  it('keeps the reindeer and sleigh synchronized, tight and correctly mirrored in both directions', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(21));
    const directions = new Set();
    const sleighVariants = new Set();
    let diagonalCount = 0;
    let multipleReindeer = false;
    for (let index = 0; index < 60; index += 1) {
      const scene = selector.create(large, 'travel');
      const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(index + 30) });
      const sleigh = plan.items.find(item => item.asset?.role === 'sleigh');
      const deer = plan.items.filter(item => item.asset?.role === 'reindeer');
      expect(sleigh).toBeDefined();
      expect(deer.length).toBeGreaterThanOrEqual(1);
      if (deer.length > 1) multipleReindeer = true;
      sleighVariants.add(sleigh.asset.id);
      const distance = parseFloat(sleigh.style['--sbcp-distance']);
      const direction = distance > 0 ? 1 : -1;
      directions.add(direction);
      for (const member of [sleigh, ...deer]) {
        expect(member.style['--sbcp-flip']).toBe(String(direction));
        expect(member.style.animationDuration).toBe(sleigh.style.animationDuration);
        expect(member.style.animationDelay).toBe(sleigh.style.animationDelay);
        expect(member.style['--sbcp-distance']).toBe(sleigh.style['--sbcp-distance']);
        expect(member.style['--sbcp-bob']).toBe(sleigh.style['--sbcp-bob']);
        expect(member.style['--sbcp-diagonal']).toBe(sleigh.style['--sbcp-diagonal']);
        expect(member.style['--sbcp-rotation']).toBe(sleigh.style['--sbcp-rotation']);
      }
      const sleighLeft = parseFloat(sleigh.style.left);
      const sleighRight = sleighLeft + parseFloat(sleigh.style.width);
      const gaps = deer.map(item => {
        const left = parseFloat(item.style.left);
        const right = left + parseFloat(item.style.width);
        return direction === 1 ? left - sleighRight : sleighLeft - right;
      });
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0);
      expect(Math.min(...gaps)).toBeLessThanOrEqual(18);
      expect(plan.items.some(item => item.kind === 'rein')).toBe(false);
      if (parseFloat(sleigh.style['--sbcp-diagonal']) !== 0) diagonalCount += 1;
    }
    expect(directions).toEqual(new Set([1, -1]));
    expect(sleighVariants).toEqual(new Set(['sleigh', 'sleigh-santa']));
    expect(multipleReindeer).toBe(true);
    expect(diagonalCount).toBeGreaterThan(0);
  });

  it('retains standalone reindeer and sleigh effects', () => {
    const selector = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(22));
    for (const id of ['reindeer', 'sleigh', 'sleigh-santa']) {
      const asset = CHRISTMAS_ASSETS.find(candidate => candidate.id === id);
      const scene = selector.create(large, 'single', { forcedAsset: asset });
      expect(scene.asset?.id).toBe(id);
      const plan = buildScenePlan({ scene, dimensions: large, random: createRandom(23) });
      expect(plan.items.some(item => item.asset?.id === id)).toBe(true);
    }
  });
});

function createControllerHarness({
  config = {},
  dashboard = { status: 'ready', settings: {}, settingConflicts: {} },
  dimensions = { width: 620, height: 200 },
  seed = 7,
  reducedMotion = false,
  now = () => new Date(),
  loadCompanion,
  subscribeBoundary,
} = {}) {
  const dom = new JSDOM('<!doctype html><html><body><div id="card"></div></body></html>', { pretendToBeVisual: true });
  const host = dom.window.document.getElementById('card');
  const calls = { load: 0 };
  const controller = new SeasonalController({
    getConfig: () => config,
    getDashboard: () => dashboard,
    getHost: () => host,
    getDimensions: () => (typeof dimensions === 'function' ? dimensions() : dimensions),
    now,
    loadCompanion: loadCompanion ?? (async () => {
      calls.load += 1;
      return companionFor({ dom, host, dimensions, seed, reducedMotion });
    }),
    subscribeBoundary,
    document: dom.window.document,
    window: dom.window,
  });
  return { dom, host, controller, calls, config, dashboard, dimensions, seed };
}

describe('seasonal session scheduling', () => {
  it('defaults to one initial effect, then randomized intervals without resume restarts', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createDomHarness({ mode: 'random' });
    const { session, host } = harness;
    session.start();
    expect(host.querySelector('.sbcp-seasonal')).not.toBeNull();
    expect(items(host)).toHaveLength(0);
    expect(session.mode).toBe('random');
    expect(session._timer).not.toBeNull();

    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(host).length).toBeGreaterThan(0);
    const played = items(host);

    // Ordinary Card rendering updates must neither restart nor duplicate the
    // effect while it is running.
    session.resume();
    session.resume();
    expect(items(host)).toHaveLength(played.length);
    expect(items(host)[0]).toBe(played[0]);

    vi.advanceTimersByTime(30000);
    expect(items(host)).toHaveLength(0);
    session.resume();
    session.resume();
    vi.advanceTimersByTime(60_000);
    expect(items(host)).toHaveLength(0);
    // The next independently randomized interval is already scheduled.
    expect(session._timer).not.toBeNull();
    expect(session._effectTimer).toBeNull();
    session.destroy();
  });

  it('keeps always mode decorated with one persistent, non-temporary item', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createDomHarness({ mode: 'always' });
    harness.session.start();
    const persistent = () => items(harness.host).filter(item => item.dataset.seasonalPersistent === 'true');
    expect(persistent()).toHaveLength(1);
    const element = persistent()[0];
    expect(items(harness.host)).toHaveLength(1);
    expect(harness.session._timer).toBeNull();
    vi.advanceTimersByTime(30 * 60 * 1000);
    expect(persistent()).toHaveLength(1);
    expect(persistent()[0]).toBe(element);
    harness.session.destroy();
  });

  it('schedules random effects at controlled intervals and avoids background accumulation', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createDomHarness({ mode: 'random' });
    const { session, host } = harness;
    session.start();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(host).length).toBeGreaterThan(0);
    expect(session._shown).toBe(true);

    const showEffect = vi.spyOn(session.overlay, 'showEffect');
    vi.advanceTimersByTime(30000);
    expect(session._timer).not.toBeNull();
    vi.advanceTimersByTime(SEASONAL_TIMING.randomInterval[1] + 1000);
    const afterInterval = showEffect.mock.calls.length;
    expect(afterInterval).toBeGreaterThanOrEqual(1);

    // Become hidden briefly; no missed animations accumulate.
    Object.defineProperty(harness.dom.window.document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    harness.dom.window.document.dispatchEvent(new harness.dom.window.Event('visibilitychange'));
    vi.advanceTimersByTime(60 * 60 * 1000);
    expect(showEffect.mock.calls.length).toBe(afterInterval);
    expect(session._timer).toBeNull();

    Object.defineProperty(harness.dom.window.document, 'visibilityState', { configurable: true, get: () => 'visible' });
    harness.dom.window.document.dispatchEvent(new harness.dom.window.Event('visibilitychange'));
    expect(session._timer).not.toBeNull();
    vi.advanceTimersByTime(SEASONAL_TIMING.randomInterval[1] + 1000);
    expect(showEffect.mock.calls.length).toBeGreaterThan(afterInterval);
    session.destroy();
  });

  it('repeats forced effects outside the Christmas period', () => {
    vi.setSystemTime(localDate(2026, 5, 15, 12));
    const harness = createDomHarness({ mode: 'forced' });
    const { session, host } = harness;
    session.start();
    expect(session.mode).toBe('forced');
    vi.advanceTimersByTime(SEASONAL_TIMING.forcedInitialDelay[1] + 300);
    expect(items(host).length).toBeGreaterThan(0);
    const showEffect = vi.spyOn(session.overlay, 'showEffect');
    vi.advanceTimersByTime(30000 + SEASONAL_TIMING.forcedInterval[1] + 1000);
    expect(showEffect.mock.calls.length).toBeGreaterThanOrEqual(1);
    session.destroy();
  });

  it('schedules one composition at a time in forced mode and cleans snowfall before the next', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createDomHarness({ mode: 'forced', seed: 77 });
    const dimensions = { width: 620, height: 220 };
    const scene = new SeasonalSceneSelector(CHRISTMAS_COLLECTION, createRandom(78))
      .create(dimensions, 'snowy-bottom');
    const expected = buildScenePlan({ scene, dimensions, random: createRandom(79) });
    vi.spyOn(harness.session.selector, 'create').mockReturnValue(scene);
    harness.session.start();
    vi.advanceTimersByTime(SEASONAL_TIMING.forcedInitialDelay[1] + 300);
    expect(items(harness.host)).toHaveLength(expected.items.length);

    const showEffect = vi.spyOn(harness.session.overlay, 'showEffect');
    harness.session._playEffect();
    expect(showEffect).not.toHaveBeenCalled();
    vi.advanceTimersByTime(5000);
    harness.session._playEffect();
    expect(showEffect).not.toHaveBeenCalled();

    vi.advanceTimersByTime(Math.max(0, expected.duration + 300 - 5000));
    expect(items(harness.host)).toHaveLength(0);
    vi.advanceTimersByTime(SEASONAL_TIMING.forcedInterval[1] + 1000);
    expect(showEffect).toHaveBeenCalledTimes(1);
    expect(items(harness.host).length).toBeLessThanOrEqual(expected.items.length);
    harness.session.destroy();
  });

  it('respects reduced motion with a brief fade-only effect and a static persistent decoration', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createDomHarness({ mode: 'random', reducedMotion: true });
    harness.session.start();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    const root = harness.host.querySelector('.sbcp-seasonal');
    expect(root.dataset.reducedMotion).toBe('true');
    expect(items(harness.host).length).toBeGreaterThan(0);
    harness.session.destroy();

    const always = createDomHarness({ mode: 'always', reducedMotion: true, seed: 51 });
    always.session.start();
    expect(always.host.querySelector('.sbcp-seasonal').dataset.reducedMotion).toBe('true');
    expect(items(always.host).filter(item => item.dataset.seasonalPersistent === 'true')).toHaveLength(1);
    always.session.destroy();
  });

  it('retries gracefully when the card has not been laid out yet', () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    let layoutAttempts = 0;
    const harness = createDomHarness({
      mode: 'random',
      dimensions: () => (++layoutAttempts === 1 ? { width: 0, height: 0 } : { width: 400, height: 120 }),
    });
    harness.session.start();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + SEASONAL_TIMING.layoutRetryDelay + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    expect(harness.session._shown).toBe(true);
    harness.session.destroy();
  });
});

describe('seasonal core activation controller', () => {
  it('never resolves the companion for an explicit never setting', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createControllerHarness({ config: { easter_eggs: 'never' } });
    harness.controller.sync();
    await settle();
    expect(harness.calls.load).toBe(0);
    expect(harness.controller.mode).toBe('never');
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();
    expect(harness.controller._calendarUnsubscribe).toBeNull();
    expect(getCalendarListenerCount()).toBe(0);
    vi.advanceTimersByTime(60_000);
    expect(items(harness.host)).toHaveLength(0);
  });

  it('does not request the companion outside the festive period', async () => {
    vi.setSystemTime(localDate(2026, 1, 15, 9));
    const harness = createControllerHarness({ config: { easter_eggs: 'random' } });
    harness.controller.sync();
    await settle();
    expect(harness.calls.load).toBe(0);
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();
    expect(harness.controller.active).toBe(false);
    expect(vi.getTimerCount()).toBe(1); // the single shared calendar wake-up
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(items(harness.host)).toHaveLength(0);
    harness.controller.destroy();
  });

  it('loads the companion when a permanent dashboard enters the festive period', async () => {
    vi.setSystemTime(localDate(2026, 11, 23, 23, 59, 30));
    const harness = createControllerHarness();
    harness.controller.sync();
    await settle();
    expect(harness.calls.load).toBe(0);
    expect(harness.controller.active).toBe(false);
    expect(items(harness.host)).toHaveLength(0);

    vi.advanceTimersByTime(31_000);
    await settle();
    expect(harness.calls.load).toBe(1);
    expect(harness.controller.active).toBe(true);
    expect(harness.host.querySelector('.sbcp-seasonal')).not.toBeNull();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    expect(harness.controller._shown).toBe(true);
    harness.controller.destroy();
  });

  it('inherits dashboard settings, honours a card override and falls back safely on duplicates', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));

    const inherited = createControllerHarness({
      config: {},
      dashboard: { status: 'ready', settings: { easter_eggs: 'always' }, settingConflicts: {} },
    });
    inherited.controller.sync();
    await settle();
    expect(inherited.controller.mode).toBe('always');
    expect(inherited.calls.load).toBe(1);
    expect(items(inherited.host)).toHaveLength(1);
    inherited.controller.destroy();

    const overridden = createControllerHarness({
      config: { easter_eggs: 'never' },
      dashboard: { status: 'ready', settings: { easter_eggs: 'always' }, settingConflicts: {} },
    });
    overridden.controller.sync();
    await settle();
    expect(overridden.controller.mode).toBe('never');
    expect(overridden.calls.load).toBe(0);
    expect(overridden.host.querySelector('.sbcp-seasonal')).toBeNull();
    overridden.controller.destroy();

    const duplicate = createControllerHarness({
      config: {},
      dashboard: { status: 'ready', settings: {}, settingConflicts: { easter_eggs: 2 } },
    });
    duplicate.controller.sync();
    await settle();
    expect(duplicate.controller.mode).toBe('random');
    expect(duplicate.calls.load).toBe(1);
    duplicate.controller.destroy();

    const duplicateWithCardOverride = createControllerHarness({
      config: { easter_eggs: 'forced' },
      dashboard: { status: 'ready', settings: {}, settingConflicts: { easter_eggs: 2 } },
    });
    duplicateWithCardOverride.controller.sync();
    await settle();
    expect(duplicateWithCardOverride.controller.mode).toBe('forced');
    duplicateWithCardOverride.controller.destroy();

    const invalidDashboard = createControllerHarness({
      config: {},
      dashboard: { status: 'ready', settings: { easter_eggs: 'sometimes' }, settingConflicts: {} },
    });
    invalidDashboard.controller.sync();
    await settle();
    expect(invalidDashboard.controller.mode).toBe('random');
    invalidDashboard.controller.destroy();
  });

  it('waits for dashboard discovery before deciding an inherited mode', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createControllerHarness({
      config: {},
      dashboard: { status: 'loading', settings: {}, settingConflicts: {} },
    });
    harness.controller.sync();
    await settle();
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();
    expect(harness.calls.load).toBe(0);

    harness.dashboard.status = 'ready';
    harness.dashboard.settings = { easter_eggs: 'never' };
    harness.controller.sync();
    await settle();
    expect(harness.controller.mode).toBe('never');
    expect(harness.calls.load).toBe(0);
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();

    harness.dashboard.settings = { easter_eggs: 'random' };
    harness.controller.sync();
    await settle();
    expect(harness.controller.mode).toBe('random');
    expect(harness.calls.load).toBe(1);
    expect(harness.controller._session).not.toBeNull();
    harness.controller.destroy();
  });

  it('uses a genuine forced mode from dashboard settings outside the calendar', async () => {
    vi.setSystemTime(localDate(2026, 3, 1, 9));
    const harness = createControllerHarness({
      config: {},
      dashboard: { status: 'ready', settings: { easter_eggs: 'forced' }, settingConflicts: {} },
    });
    harness.controller.sync();
    await settle();
    expect(harness.controller.mode).toBe('forced');
    expect(harness.calls.load).toBe(1);
    vi.advanceTimersByTime(SEASONAL_TIMING.forcedInitialDelay[1] + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    harness.controller.destroy();
  });

  it('preserves the established random interval across an ordinary reconnect', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createControllerHarness({ config: { easter_eggs: 'random' }, seed: 61 });
    harness.controller.sync();
    await settle();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    harness.controller.destroy();
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();

    harness.controller.sync();
    await settle();
    vi.advanceTimersByTime(60_000);
    expect(items(harness.host)).toHaveLength(0);
    expect(harness.controller._session._timer).not.toBeNull();
    harness.controller.destroy();

    const always = createControllerHarness({ config: { easter_eggs: 'always' }, seed: 62 });
    always.controller.sync();
    await settle();
    expect(items(always.host)).toHaveLength(1);
    always.controller.destroy();
    always.controller.sync();
    await settle();
    expect(items(always.host)).toHaveLength(1);
    always.controller.destroy();
  });

  it('restarts the default random initial delay on a later seasonal activation', async () => {
    vi.setSystemTime(localDate(2026, 11, 26, 23, 50, 0));
    const harness = createControllerHarness({ config: { easter_eggs: 'random' }, seed: 71 });
    harness.controller.sync();
    await settle();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(harness.controller._shown).toBe(true);
    expect(items(harness.host).length).toBeGreaterThan(0);

    vi.advanceTimersByTime(11 * 60 * 1000);
    expect(harness.controller.active).toBe(false);
    expect(harness.controller._shown).toBe(false);
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();

    vi.setSystemTime(localDate(2027, 11, 24, 12));
    harness.controller.sync();
    await settle();
    expect(harness.controller.mode).toBe('random');
    expect(harness.controller.active).toBe(true);
    expect(harness.controller._session._timer).not.toBeNull();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    harness.controller.destroy();
  });

  it('cleans up timers, DOM and shared listeners on disconnect', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    const harness = createControllerHarness({ config: { easter_eggs: 'random' } });
    harness.controller.sync();
    await settle();
    vi.advanceTimersByTime(SEASONAL_TIMING.initialDelay[1] + 300);
    expect(items(harness.host).length).toBeGreaterThan(0);
    expect(getCalendarListenerCount()).toBe(1);

    harness.controller.destroy();
    expect(items(harness.host)).toHaveLength(0);
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();
    expect(getCalendarListenerCount()).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(DAY);
    expect(items(harness.host)).toHaveLength(0);
  });

  it('fails independently with bounded attempts and no unhandled rejection', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    let attempts = 0;
    const harness = createControllerHarness({
      config: { easter_eggs: 'forced' },
      loadCompanion: async () => { attempts += 1; throw new Error('missing companion'); },
    });
    harness.controller.sync();
    await settle();
    expect(attempts).toBe(1);
    expect(harness.controller.active).toBe(true);
    expect(harness.controller._session).toBeNull();
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();

    harness.controller.sync();
    await settle();
    expect(attempts).toBe(2);
    harness.controller.sync();
    await settle();
    expect(attempts).toBe(2);
    expect(harness.controller._loadFailures).toBe(2);
  });

  it('does not create a session when a card disconnects while the companion is loading', async () => {
    vi.setSystemTime(localDate(2026, 11, 25, 12));
    let release;
    const companion = { createSeasonalSession: vi.fn() };
    const harness = createControllerHarness({
      config: { easter_eggs: 'forced' },
      loadCompanion: () => new Promise(resolve => { release = () => resolve(companion); }),
    });
    harness.controller.sync();
    await settle();
    harness.controller.destroy();
    release();
    await settle();
    expect(companion.createSeasonalSession).not.toHaveBeenCalled();
    expect(harness.host.querySelector('.sbcp-seasonal')).toBeNull();
  });
});

import { buildPersistentPlan } from './animation-library.js';
import { buildScenePlan, SeasonalSceneSelector } from './composition.js';
import { CHRISTMAS_COLLECTION } from './collections/christmas/index.js';
import { SeasonalOverlay } from './overlay.js';
import { createRandom, randomBetween } from './random.js';

export const SEASONAL_TIMING = Object.freeze({
  initialDelay: Object.freeze([1000, 5000]),
  randomInterval: Object.freeze([5 * 60 * 1000, 20 * 60 * 1000]),
  forcedInitialDelay: Object.freeze([600, 1400]),
  forcedInterval: Object.freeze([8000, 14000]),
  layoutRetryDelay: 180,
  layoutRetryLimit: 6,
});

/**
 * Active seasonal rendering session owned by the lazy seasonal companion.
 *
 * The core has already resolved the mode and calendar activation before this
 * session exists. The session never reads Card contents; it only receives the
 * Card's available width/height and appends a clipped decorative layer.
 */
export function createSeasonalSession(options = {}) {
  return new SeasonalSession(options);
}

export class SeasonalSession {
  constructor({
    getHost = () => null,
    getDimensions = () => null,
    mode = 'random',
    shown = false,
    onShown = () => {},
    collection = CHRISTMAS_COLLECTION,
    random = createRandom(),
    document: documentOption = null,
    window: windowOption = null,
    reducedMotion,
  } = {}) {
    this.getHost = getHost;
    this.getDimensions = getDimensions;
    this.mode = mode;
    this.onShown = onShown;
    this.collection = collection;
    this.random = random;
    this.document = documentOption;
    this.window = windowOption;
    this.reducedMotion = reducedMotion;

    this.selector = new SeasonalSceneSelector(collection, random);
    this.overlay = null;
    this._shown = Boolean(shown);
    this._started = false;
    this._destroyed = false;
    this._active = false;
    this._effectActive = false;
    this._persistentActive = false;
    this._timer = null;
    this._effectTimer = null;
    this._visibilityAttached = false;
    this._layoutRetries = 0;

    this._boundVisibility = () => this._handleVisibilityChange();
  }

  _doc() {
    return this.document ?? this.getHost()?.ownerDocument ?? globalThis.document ?? null;
  }

  _win() {
    return this.window ?? this._doc()?.defaultView ?? globalThis.window ?? null;
  }

  _dimensions() {
    const dimensions = this.getDimensions?.();
    const width = Number(dimensions?.width);
    const height = Number(dimensions?.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 24 || height < 24) return null;
    return { width, height };
  }

  _ensureOverlay() {
    if (this.overlay) return this.overlay;
    const host = this.getHost?.();
    if (!host) return null;
    this.overlay = new SeasonalOverlay(host, {
      document: this._doc(),
      window: this._win(),
      collectionId: this.collection?.id ?? 'seasonal',
      reducedMotion: this.reducedMotion,
    });
    if (!this.overlay.mount()) {
      this.overlay = null;
      return null;
    }
    return this.overlay;
  }

  start() {
    if (this._destroyed || this._started) return;
    this._started = true;
    this._active = true;
    this.resume();
  }

  resume() {
    if (this._destroyed || !this._active) return;
    if (this.mode === 'always') {
      this._ensurePersistent();
      return;
    }
    if (!this._ensureOverlay()) {
      this._scheduleLayoutRetry();
      return;
    }
    this._ensureVisibilityListener();
    if (this._effectActive || this._timer) return;
    if (this.mode === 'random') {
      if (this._shown) this._scheduleNext();
      else this._scheduleInitial();
      return;
    }
    if (this.mode === 'forced') this._scheduleInitial(true);
  }

  setMode(mode) {
    if (this._destroyed || mode === this.mode) return;
    this._cancelTimer();
    this._endEffect({ schedule: false });
    this._stopPersistent();
    this.mode = mode;
    if (!this._active) return;
    this.resume();
  }

  stop() {
    this._active = false;
    this._cancelTimer();
    this._endEffect({ schedule: false });
    this._stopPersistent();
    this._detachVisibilityListener();
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
  }

  _ensureVisibilityListener() {
    if (this._visibilityAttached) return;
    const doc = this._doc();
    if (!doc?.addEventListener) return;
    doc.addEventListener('visibilitychange', this._boundVisibility);
    this._visibilityAttached = true;
  }

  _detachVisibilityListener() {
    if (!this._visibilityAttached) return;
    this._doc()?.removeEventListener?.('visibilitychange', this._boundVisibility);
    this._visibilityAttached = false;
  }

  _handleVisibilityChange() {
    if (this._destroyed || !this._active) return;
    const hidden = this._doc()?.visibilityState === 'hidden';
    if (hidden) {
      // Missed effects are discarded rather than accumulated.
      this._cancelTimer();
      if (this._effectActive) this._endEffect({ schedule: false });
      return;
    }
    if (this._effectActive || this._timer) return;
    if (this.mode === 'random') {
      if (this._shown) this._scheduleNext();
      else this._scheduleInitial();
    } else if (this.mode === 'forced') {
      this._scheduleInitial(true);
    }
  }

  _cancelTimer() {
    if (this._timer !== null) {
      clearTimeout(this._timer);
      this._timer = null;
    }
  }

  _schedule(callback, delay) {
    this._cancelTimer();
    this._timer = setTimeout(() => {
      this._timer = null;
      if (this._destroyed || !this._active) return;
      callback();
    }, Math.max(0, delay));
  }

  _scheduleInitial(forced = false) {
    if (this._doc()?.visibilityState === 'hidden') return;
    const range = forced ? SEASONAL_TIMING.forcedInitialDelay : SEASONAL_TIMING.initialDelay;
    this._schedule(() => this._playEffect(), randomBetween(this.random, ...range));
  }

  _scheduleNext() {
    if (this._doc()?.visibilityState === 'hidden') return;
    const range = this.mode === 'forced' ? SEASONAL_TIMING.forcedInterval : SEASONAL_TIMING.randomInterval;
    this._schedule(() => this._playEffect(), randomBetween(this.random, ...range));
  }

  _scheduleLayoutRetry() {
    if (this._layoutRetries >= SEASONAL_TIMING.layoutRetryLimit) return;
    this._layoutRetries += 1;
    this._schedule(() => {
      if (this.mode === 'always') this._ensurePersistent();
      else this._playEffect();
    }, SEASONAL_TIMING.layoutRetryDelay);
  }

  _playEffect() {
    if (this._destroyed || !this._active || this._effectActive) return;
    const dimensions = this._dimensions();
    if (!dimensions) {
      this._scheduleLayoutRetry();
      return;
    }
    const scene = this.selector.create(dimensions);
    if (!scene) {
      this._scheduleLayoutRetry();
      return;
    }
    const plan = buildScenePlan({ scene, dimensions, random: this.random });
    if (!plan.items.length || !this._ensureOverlay()) {
      this._scheduleLayoutRetry();
      return;
    }
    this._layoutRetries = 0;
    this.overlay.showEffect(plan.items);
    this._effectActive = true;
    this._shown = true;
    this.onShown();
    this._effectTimer = setTimeout(() => {
      this._effectTimer = null;
      this._endEffect();
    }, Math.max(500, plan.duration + 220));
  }

  _endEffect({ schedule = true } = {}) {
    if (this._effectTimer !== null) {
      clearTimeout(this._effectTimer);
      this._effectTimer = null;
    }
    this.overlay?.clearEffect();
    this._effectActive = false;
    if (!schedule || this._destroyed || !this._active) return;
    if (this.mode === 'random' || this.mode === 'forced') this._scheduleNext();
  }

  _ensurePersistent() {
    if (this._persistentActive) return;
    const dimensions = this._dimensions();
    if (!dimensions) {
      this._scheduleLayoutRetry();
      return;
    }
    const asset = this.selector.drawPersistent(dimensions);
    const plan = asset ? buildPersistentPlan({ asset, dimensions, random: this.random }) : null;
    if (!plan || !this._ensureOverlay()) {
      this._scheduleLayoutRetry();
      return;
    }
    this._layoutRetries = 0;
    this.overlay.showPersistent(plan);
    this._persistentActive = true;
  }

  _stopPersistent() {
    this.overlay?.clearPersistent();
    this._persistentActive = false;
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this._layoutRetries = 0;
    this.stop();
  }
}

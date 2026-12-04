import { subscribeCalendarBoundary } from './calendar.js';
import { CHRISTMAS_COLLECTION } from './collections/christmas/index.js';
import { buildPersistentPlan } from './animation-library.js';
import { buildScenePlan, SeasonalSceneSelector } from './composition.js';
import { hasOwnSeasonalMode, normalizeSeasonalMode, resolveSeasonalMode, DEFAULT_SEASONAL_MODE } from './modes.js';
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
 * Lifecycle and scheduling controller for a seasonal collection.
 *
 * The engine never reads card contents. It only receives the card's available
 * width/height and appends a clipped decorative layer to the card surface.
 */
export class SeasonalEngine {
  constructor({
    getConfig = () => ({}),
    getDashboard = () => ({ status: 'empty', settings: {}, settingConflicts: {} }),
    getHost = () => null,
    getDimensions = () => null,
    collection = CHRISTMAS_COLLECTION,
    random = createRandom(),
    now = () => new Date(),
    document: documentOption = null,
    window: windowOption = null,
    reducedMotion,
    subscribeBoundary = subscribeCalendarBoundary,
  } = {}) {
    this.getConfig = getConfig;
    this.getDashboard = getDashboard;
    this.getHost = getHost;
    this.getDimensions = getDimensions;
    this.collection = collection;
    this.random = random;
    this.now = now;
    this.document = documentOption;
    this.window = windowOption;
    this.reducedMotion = reducedMotion;
    this.subscribeBoundary = subscribeBoundary;

    this.selector = new SeasonalSceneSelector(collection, random);
    this.overlay = null;
    this._mode = null;
    this._active = false;
    this._destroyed = false;
    this._shown = false;
    this._effectActive = false;
    this._persistentActive = false;
    this._timer = null;
    this._effectTimer = null;
    this._calendarUnsubscribe = null;
    this._visibilityAttached = false;
    this._layoutRetries = 0;

    this._boundVisibility = () => this._handleVisibilityChange();
  }

  get mode() {
    return this._mode;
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

  _ensureCalendar() {
    if (this._calendarUnsubscribe || this._destroyed) return;
    this._calendarUnsubscribe = this.subscribeBoundary(() => {
      if (this._destroyed) return;
      this.sync();
    });
  }

  _releaseCalendar() {
    this._calendarUnsubscribe?.();
    this._calendarUnsubscribe = null;
  }

  _isCalendarActive() {
    try {
      return Boolean(this.collection?.isActive?.(this.now()));
    } catch {
      return false;
    }
  }

  _resolveMode() {
    const config = this.getConfig?.() ?? {};
    const dashboard = this.getDashboard?.() ?? {};
    const explicitCardMode = hasOwnSeasonalMode(config) ? normalizeSeasonalMode(config.easter_eggs) : null;
    const dashboardMode = normalizeSeasonalMode(dashboard.settings?.easter_eggs);
    const conflict = Number(dashboard.settingConflicts?.easter_eggs) > 1;
    const inherits = !explicitCardMode;
    return {
      mode: resolveSeasonalMode({
        cardMode: explicitCardMode,
        dashboardMode,
        dashboardConflict: conflict,
        defaultMode: DEFAULT_SEASONAL_MODE,
      }),
      inherits,
      dashboardStatus: dashboard.status ?? 'empty',
    };
  }

  sync() {
    this._destroyed = false;
    const resolved = this._resolveMode();

    if (resolved.mode === 'never') {
      this._mode = 'never';
      this._shown = false;
      this._deactivate({ releaseCalendar: true });
      return;
    }

    // Do not make an inheritance decision while the shared dashboard registry
    // is still loading. A local explicit value is immediately authoritative.
    if (resolved.inherits && resolved.dashboardStatus === 'loading') {
      if (!this._calendarUnsubscribe) this._ensureCalendar();
      this._deactivate({ releaseCalendar: false });
      return;
    }

    const mode = resolved.mode;
    if (mode === 'forced') this._releaseCalendar();
    else this._ensureCalendar();
    const active = mode === 'forced' || this._isCalendarActive();
    if (!active) {
      // A future seasonal activation starts again with the 1-5 second initial
      // delay, even on a dashboard that stayed open since the previous year.
      this._shown = false;
      this._mode = mode;
      this._deactivate({ releaseCalendar: false });
      return;
    }

    const modeChanged = this._mode !== mode;
    if (modeChanged) {
      this._cancelTimer();
      this._endEffect({ schedule: false });
      this._stopPersistent();
    }

    this._mode = mode;
    this._active = true;
    if (!this._ensureOverlay()) {
      this._scheduleLayoutRetry();
      return;
    }

    if (mode === 'always') {
      this._ensurePersistent();
      return;
    }

    this._stopPersistent();
    this._ensureVisibilityListener();

    if (this._effectActive || this._timer) return;
    if (mode === 'random') {
      if (!this._shown) this._scheduleInitial();
      else this._scheduleNext();
      return;
    }
    if (mode === 'forced') {
      this._scheduleInitial(true);
    }
  }

  _deactivate({ releaseCalendar }) {
    this._active = false;
    this._cancelTimer();
    this._endEffect({ schedule: false });
    this._stopPersistent();
    this._detachVisibilityListener();
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
    if (releaseCalendar) this._releaseCalendar();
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
    if (this._mode === 'random') {
      if (this._shown) this._scheduleNext();
      else this._scheduleInitial();
    } else if (this._mode === 'forced') {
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
    const range = this._mode === 'forced' ? SEASONAL_TIMING.forcedInterval : SEASONAL_TIMING.randomInterval;
    this._schedule(() => this._playEffect(), randomBetween(this.random, ...range));
  }

  _scheduleLayoutRetry() {
    if (this._layoutRetries >= SEASONAL_TIMING.layoutRetryLimit) return;
    this._layoutRetries += 1;
    this._schedule(() => {
      if (this._mode === 'always') this._ensurePersistent();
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
    if (this._mode === 'random' || this._mode === 'forced') this._scheduleNext();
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
    this._destroyed = true;
    this._active = false;
    this._layoutRetries = 0;
    this._cancelTimer();
    this._endEffect({ schedule: false });
    this._stopPersistent();
    this._detachVisibilityListener();
    this._releaseCalendar();
    if (this.overlay) {
      this.overlay.destroy();
      this.overlay = null;
    }
    this._mode = null;
  }
}

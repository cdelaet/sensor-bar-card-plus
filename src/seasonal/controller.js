import { subscribeCalendarBoundary } from './calendar.js';
import { isChristmasActive } from './collections/christmas/calendar.js';
import { DEFAULT_SEASONAL_MODE, hasOwnSeasonalMode, normalizeSeasonalMode, resolveSeasonalMode } from './modes.js';
import { loadSeasonalCompanion } from '../seasonal-loader.js';

/**
 * Core-owned seasonal controller.
 *
 * This controller keeps calendar awareness, dashboard/card mode resolution and
 * activation decisions in the core bundle. It requests the lazy seasonal
 * companion only after a festive activation (or an explicit forced mode), then
 * hands active scheduling and rendering to the companion session.
 */
export class SeasonalController {
  constructor({
    getConfig = () => ({}),
    getDashboard = () => ({ status: 'empty', settings: {}, settingConflicts: {} }),
    getHost = () => null,
    getDimensions = () => null,
    now = () => new Date(),
    document: documentOption = null,
    window: windowOption = null,
    subscribeBoundary = subscribeCalendarBoundary,
    loadCompanion = loadSeasonalCompanion,
  } = {}) {
    this.getConfig = getConfig;
    this.getDashboard = getDashboard;
    this.getHost = getHost;
    this.getDimensions = getDimensions;
    this.now = now;
    this.document = documentOption;
    this.window = windowOption;
    this.subscribeBoundary = subscribeBoundary;
    this.loadCompanion = loadCompanion;

    this._mode = null;
    this._active = false;
    this._destroyed = false;
    // Deliberately retained across a Card disconnect so an ordinary reconnect
    // continues the established interval instead of replaying the initial delay.
    this._shown = false;
    this._session = null;
    this._loading = false;
    this._loadFailures = 0;
    this._lastError = null;
    this._calendarUnsubscribe = null;
  }

  get mode() {
    return this._mode;
  }

  get active() {
    return this._active;
  }

  _isCalendarActive() {
    try {
      return isChristmasActive(this.now());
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
      // A future seasonal activation starts again with the initial delay, even
      // on a dashboard that stayed open since the previous year.
      this._shown = false;
      this._mode = mode;
      this._deactivate({ releaseCalendar: false });
      return;
    }

    this._mode = mode;
    this._active = true;
    this._activate(mode);
  }

  _activate(mode) {
    if (this._session) {
      this._session.setMode(mode);
      this._session.resume();
      return;
    }
    if (this._loading) return;
    if (this._loadFailures >= 2) return;
    this._loading = true;
    Promise.resolve()
      .then(() => this.loadCompanion())
      .then((companion) => {
        this._loading = false;
        if (this._destroyed || !this._active) return;
        let session = null;
        try {
          session = companion.createSeasonalSession({
            getHost: this.getHost,
            getDimensions: this.getDimensions,
            mode: this._mode,
            shown: this._shown,
            onShown: () => { this._shown = true; },
            document: this.document,
            window: this.window,
          });
          session.start();
          this._session = session;
        } catch (error) {
          try { session?.destroy?.(); } catch { /* Failure isolation: normal Card rendering continues. */ }
          this._loadFailures += 1;
          this._lastError = error;
        }
      })
      .catch((error) => {
        // Missing, corrupt, stale or incompatible companions leave the Card and
        // the Visual Editor fully operational; only seasonal rendering is absent.
        this._loadFailures += 1;
        this._lastError = error;
        this._loading = false;
      });
  }

  _deactivate({ releaseCalendar }) {
    this._active = false;
    if (this._session) {
      this._session.destroy();
      this._session = null;
    }
    if (releaseCalendar) this._releaseCalendar();
  }

  destroy() {
    this._destroyed = true;
    this._active = false;
    this._deactivate({ releaseCalendar: true });
    this._mode = null;
  }
}

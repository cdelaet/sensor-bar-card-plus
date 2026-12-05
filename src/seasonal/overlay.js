import { seasonalStyles } from './animation-library.js';

let dataUrlCache = new WeakMap();

function svgDataUrl(asset) {
  if (!asset || typeof asset !== 'object') return 'data:image/svg+xml,';
  if (dataUrlCache.has(asset)) return dataUrlCache.get(asset);
  const url = `data:image/svg+xml,${encodeURIComponent(asset?.svg ?? '')}`;
  dataUrlCache.set(asset, url);
  return url;
}

export function __resetSeasonalDataUrlCache() {
  dataUrlCache = new WeakMap();
}

/**
 * Isolated decorative layer. It is a shadow-DOM child of `ha-card`, so it is
 * clipped to the card, participates in the card's local stacking context and
 * cannot affect neighbouring cards or Home Assistant dialogs.
 */
export class SeasonalOverlay {
  constructor(host, options = {}) {
    this.host = host;
    this.document = options.document ?? host?.ownerDocument ?? globalThis.document;
    this.window = options.window ?? this.document?.defaultView ?? globalThis.window;
    this.collectionId = options.collectionId ?? 'seasonal';
    this.root = null;
    this.reducedMotionOverride = typeof options.reducedMotion === 'boolean' ? options.reducedMotion : null;
    this.reducedMotion = Boolean(this.reducedMotionOverride);
    this.mediaQuery = null;
    this._boundMediaChange = event => {
      if (this.reducedMotionOverride !== null) return;
      this.setReducedMotion(Boolean(event?.matches));
    };
    this._boundAnimationEnd = event => {
      const target = event?.target;
      if (target?.dataset?.seasonalRemoveOnEnd === 'true') target.remove();
    };
  }

  mount() {
    if (this.root) return this.root;
    if (!this.host || !this.document || typeof this.host.append !== 'function') return null;
    const root = this.document.createElement('div');
    if (!root || typeof root.setAttribute !== 'function' || typeof root.append !== 'function') return null;
    root.className = 'sbcp-seasonal';
    root.setAttribute('aria-hidden', 'true');
    root.setAttribute('role', 'presentation');
    root.setAttribute('inert', '');
    root.dataset.seasonalCollection = this.collectionId;
    const style = this.document.createElement('style');
    style.textContent = seasonalStyles;
    style.dataset.sbcpSeasonalStyles = '';
    root.append(style);
    this.root = root;
    root.addEventListener('animationend', this._boundAnimationEnd);
    this.host.append(root);
    this._watchReducedMotion();
    this.setReducedMotion(this._readReducedMotion());
    return root;
  }

  _readReducedMotion() {
    if (this.reducedMotionOverride !== null) return this.reducedMotionOverride;
    try {
      return Boolean(this.window?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    } catch {
      return false;
    }
  }

  _watchReducedMotion() {
    if (this.mediaQuery || typeof this.window?.matchMedia !== 'function') return;
    try {
      this.mediaQuery = this.window.matchMedia('(prefers-reduced-motion: reduce)');
      if (typeof this.mediaQuery.addEventListener === 'function') {
        this.mediaQuery.addEventListener('change', this._boundMediaChange);
      } else {
        this.mediaQuery.addListener?.(this._boundMediaChange);
      }
    } catch {
      this.mediaQuery = null;
    }
  }

  setReducedMotion(reduced) {
    this.reducedMotion = Boolean(reduced);
    if (this.root) this.root.dataset.reducedMotion = String(this.reducedMotion);
  }

  _createItem(item, persistent) {
    const doc = this.document;
    if (!doc) return null;
    const element = doc.createElement('img');
    element.className = 'sbcp-seasonal-item';
    element.alt = '';
    element.setAttribute('aria-hidden', 'true');
    element.setAttribute('draggable', 'false');
    element.decoding = 'async';
    element.loading = 'eager';
    element.src = svgDataUrl(item.asset);
    element.dataset.seasonalAsset = item.asset.id;
    element.dataset.seasonalFamily = persistent ? 'always' : item.family;
    if (persistent) element.dataset.seasonalPersistent = 'true';
    else element.dataset.seasonalKind = 'effect';
    if (item.animation) element.dataset.seasonalAnimation = item.animation;
    if (item.removeOnEnd) element.dataset.seasonalRemoveOnEnd = 'true';

    for (const [property, value] of Object.entries(item.style ?? {})) {
      if (property.startsWith('--')) element.style.setProperty(property, String(value));
      else element.style[property] = String(value);
    }
    const width = Number.parseFloat(String(item.style?.width ?? ''));
    const height = Number.parseFloat(String(item.style?.height ?? ''));
    if (Number.isFinite(width)) element.width = Math.max(1, Math.round(width));
    if (Number.isFinite(height)) element.height = Math.max(1, Math.round(height));
    return element;
  }

  _updateSurfaceTone() {
    if (!this.root || !this.host) return;
    let tone = 'dark';
    try {
      const color = this.window?.getComputedStyle?.(this.host)?.backgroundColor
        ?? this.document?.defaultView?.getComputedStyle?.(this.host)?.backgroundColor;
      const match = String(color ?? '').match(/rgba?\(([^)]+)\)/);
      if (match) {
        const [red, green, blue, alpha = 1] = match[1].split(',').map(Number);
        if (Number.isFinite(alpha) && alpha > 0.05) {
          const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
          tone = luminance > 0.6 ? 'light' : 'dark';
        }
      }
    } catch {
      // Tone detection is a visual enhancement; a failure must not block play.
    }
    this.root.dataset.surface = tone;
  }

  showEffect(items) {
    const root = this.mount();
    if (!root) return;
    this._updateSurfaceTone();
    this.clearEffect();
    for (const item of items ?? []) {
      const image = this._createItem(item, false);
      if (image) root.append(image);
    }
  }

  clearEffect() {
    if (!this.root) return;
    for (const element of [...this.root.querySelectorAll('[data-seasonal-kind="effect"]')]) element.remove();
  }

  showPersistent(item) {
    const root = this.mount();
    if (!root) return;
    this._updateSurfaceTone();
    this.clearPersistent();
    const image = this._createItem(item, true);
    if (image) root.append(image);
  }

  clearPersistent() {
    if (!this.root) return;
    for (const element of [...this.root.querySelectorAll('[data-seasonal-persistent="true"]')]) element.remove();
  }

  clear() {
    this.clearEffect();
    this.clearPersistent();
  }

  destroy() {
    if (this.mediaQuery) {
      if (typeof this.mediaQuery.removeEventListener === 'function') {
        this.mediaQuery.removeEventListener('change', this._boundMediaChange);
      } else {
        this.mediaQuery.removeListener?.(this._boundMediaChange);
      }
    }
    this.mediaQuery = null;
    if (this.root) {
      this.root.removeEventListener('animationend', this._boundAnimationEnd);
      this.root.remove();
    }
    this.root = null;
  }
}

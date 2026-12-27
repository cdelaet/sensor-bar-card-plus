const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { buildSync } = require('esbuild');

const bundledSourceCache = new Map();

function parseAttributes(rawAttrs = '') {
  const attrs = {};
  const regex = /([:@.\w-]+)(?:="([^"]*)")?/g;
  let match;
  while ((match = regex.exec(rawAttrs))) {
    attrs[match[1]] = match[2] ?? '';
  }
  return attrs;
}

function createShadowRoot(host) {
  const listeners = new Map();
  const state = {
    _innerHTML: '',
    _elements: [],
  };

  function createElementNode(tagName, attrs) {
    const dataset = {};
    for (const [key, value] of Object.entries(attrs)) {
      if (key.startsWith('data-')) {
        const dataKey = key
          .slice(5)
          .replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
        dataset[dataKey] = value;
      }
    }

    return {
      tagName: String(tagName).toUpperCase(),
      attributes: { ...attrs },
      dataset,
      id: attrs.id ?? '',
      type: attrs.type ?? '',
      min: attrs.min ?? '',
      max: attrs.max ?? '',
      step: attrs.step ?? '',
      placeholder: attrs.placeholder ?? '',
      value: attrs.value ?? '',
      checked: Object.prototype.hasOwnProperty.call(attrs, 'checked'),
      disabled: Object.prototype.hasOwnProperty.call(attrs, 'disabled'),
      contains(node) {
        for (let parent = node; parent; parent = parent.parentElement) if (parent === this) return true;
        return false;
      },
      querySelector(selector) {
        return this.querySelectorAll(selector)[0] ?? null;
      },
      querySelectorAll(selector) {
        return shadowRoot.querySelectorAll(selector).filter(node => node !== this && this.contains(node));
      },
      getRootNode() { return shadowRoot; },
      get options() { return this.querySelectorAll('option'); },
      _listeners: new Map(),
      addEventListener(type, listener) {
        const bucket = this._listeners.get(type) ?? [];
        if (!bucket.includes(listener)) bucket.push(listener);
        this._listeners.set(type, bucket);
      },
      getAttribute(name) {
        return this.attributes[name] ?? null;
      },
      setAttribute(name, value) {
        this.attributes[name] = String(value);
      },
      dispatchEvent(event) {
        event.target = this;
        event.currentTarget = this;
        (this._listeners.get(event.type) ?? []).forEach((listener) => listener.call(this, event));
        return event.bubbles === false ? true : shadowRoot.dispatchEvent(event);
      },
    };
  }

  function parseElements(html) {
    const elements = [];
    const parents = [];
    const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
    const tagRegex = /<(\/?)([a-z0-9-]+)([^>]*)>/gi;
    let match;
    while ((match = tagRegex.exec(html))) {
      const [, closing, tagName, rawAttrs] = match;
      if (closing) {
        const index = parents.findLastIndex(node => node.tagName === tagName.toUpperCase());
        if (index !== -1) parents.length = index;
        continue;
      }
      const node = createElementNode(tagName, parseAttributes(rawAttrs));
      node.parentElement = parents.at(-1) ?? null;
      elements.push(node);
      if (!voidTags.has(tagName.toLowerCase())) parents.push(node);
    }
    return elements;
  }

  const shadowRoot = {
    host,
    get firstElementChild() { return state._elements[0] ?? null; },
    addEventListener(type, listener) {
      const bucket = listeners.get(type) ?? [];
      bucket.push(listener);
      listeners.set(type, bucket);
    },
    removeEventListener(type, listener) {
      const bucket = listeners.get(type) ?? [];
      listeners.set(type, bucket.filter((entry) => entry !== listener));
    },
    dispatchEvent(event) {
      const bucket = listeners.get(event.type) ?? [];
      bucket.forEach((listener) => listener.call(shadowRoot, event));
      return true;
    },
    querySelector(selector) {
      if (selector.startsWith('#')) {
        return state._elements.find((element) => element.id === selector.slice(1)) ?? null;
      }
      const dataFieldMatch = selector.match(/^\[data-field="([^"]+)"\]$/);
      if (dataFieldMatch) {
        return state._elements.find((element) => element.dataset.field === dataFieldMatch[1]) ?? null;
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector.startsWith('#')) return state._elements.filter(element => element.id === selector.slice(1));
      const field = selector.match(/^\[data-field="([^"]+)"\]$/);
      if (field) return state._elements.filter(element => element.dataset.field === field[1]);
      if (selector.includes(',')) {
        return [...new Set(selector.split(',').flatMap(part => shadowRoot.querySelectorAll(part.trim())))];
      }
      const kind = selector.match(/^\[data-kind="([^"]+)"\]$/);
      if (kind) return state._elements.filter(element => element.dataset.kind === kind[1]);
      if (selector === 'ha-selector' || selector === 'option') {
        return state._elements.filter(element => element.tagName === selector.toUpperCase());
      }
      if (selector === 'ha-entity-picker') {
        return state._elements.filter(element => element.tagName === 'HA-ENTITY-PICKER');
      }
      if (selector === 'ha-entity-picker[data-kind="entity-picker"]') {
        return state._elements.filter((element) => (
          element.tagName === 'HA-ENTITY-PICKER' && element.dataset.kind === 'entity-picker'
        ));
      }
      if (selector === 'ha-selector[data-kind="card-action"]' || selector === 'ha-selector[data-kind="entity-action"]') {
        const kind = selector.match(/data-kind="([^"]+)"/)?.[1];
        return state._elements.filter(element => element.tagName === 'HA-SELECTOR' && element.dataset.kind === kind);
      }
      const dataKindMatch = selector.match(/^([a-z0-9-]+)\[data-kind="([^"]+)"\]$/i);
      if (dataKindMatch) {
        const [, tagName, kind] = dataKindMatch;
        return state._elements.filter((element) => (
          element.tagName === String(tagName).toUpperCase() && element.dataset.kind === kind
        ));
      }
      const dataActionMatch = selector.match(/^([a-z0-9-]+)\[data-action="([^"]+)"\]$/i);
      if (dataActionMatch) {
        const [, tagName, action] = dataActionMatch;
        return state._elements.filter((element) => (
          element.tagName === String(tagName).toUpperCase() && element.dataset.action === action
        ));
      }
      const dataMatch = selector.match(/^([a-z0-9-]+)\[data-([a-z-]+)="([^"]+)"\]$/i);
      if (dataMatch) {
        const [, tagName, key, value] = dataMatch;
        return state._elements.filter(element => element.tagName === tagName.toUpperCase() && element.getAttribute(`data-${key}`) === value);
      }
      return [];
    },
  };

  Object.defineProperty(shadowRoot, 'innerHTML', {
    get() {
      return state._innerHTML;
    },
    set(value) {
      state._innerHTML = value;
      state._elements = parseElements(String(value));
    },
  });

  return shadowRoot;
}

function getCardClassBundles(options = {}) {
  const sourcePath = path.resolve(__dirname, '../../src/sensor-bar-card-plus.js');
  const distPath = path.resolve(__dirname, '../../dist/sensor-bar-card-plus.js');
  const filePath = options.source === 'dist' ? distPath : sourcePath;
  const cacheKey = options.source === 'dist' ? 'dist' : 'src';
  let bundles = bundledSourceCache.get(cacheKey);
  if (!bundles) {
    // VM fixtures isolate behavior tests from native ESM mechanics. The browser
    // suite exercises the actual unmodified production and source loaders.
    const bundle = (filename, globalName = null) => buildSync({
      ...(options.source === 'dist'
        ? { stdin: { contents: fs.readFileSync(filename, 'utf8'), resolveDir: path.dirname(filename) } }
        : { entryPoints: [filename] }),
      bundle: true, format: 'iife', platform: 'browser', target: ['es2018'],
      ...(globalName ? { globalName } : {}),
      define: {
        'import.meta.url': JSON.stringify('https://unit.test/sensor-bar-card-plus.js'),
        __SBCP_BUILD_ID__: JSON.stringify('unit-fixture'),
        __SBCP_EDITOR_DIGEST__: JSON.stringify('unit-fixture'),
        __SBCP_SEASONAL_DIGEST__: JSON.stringify('unit-fixture'),
      },
      write: false, logLevel: 'silent',
    }).outputFiles[0].text;
    bundles = {
      core: bundle(filePath).replace(/\bimport\(/g, '__loadCompanion('),
      editor: bundle(path.join(path.dirname(filePath), 'sensor-bar-card-plus-editor.js'), '__editorCompanion'),
      seasonal: bundle(path.join(path.dirname(filePath), 'sensor-bar-card-plus-seasonal.js'), '__seasonalCompanion'),
    };
    bundledSourceCache.set(cacheKey, bundles);
  }
  return { bundles, filePath };
}

function loadCardClass(options = {}) {
  const { bundles, filePath } = getCardClassBundles(options);
  const registry = new Map();
  const sandbox = {
    console,
    URL,
    CSS: options.CSS ?? { supports: () => true },
    setTimeout,
    clearTimeout,
    requestAnimationFrame: (cb) => {
      cb();
      return 1;
    },
    cancelAnimationFrame: () => {},
    ResizeObserver: class {
      observe() {}
      disconnect() {}
    },
    HTMLElement: class {
      attachShadow() {
        this.shadowRoot = createShadowRoot(this);
        return this.shadowRoot;
      }
      dispatchEvent() {
        return true;
      }
    },
    customElements: {
      define(name, ctor) {
        if (registry.has(name)) throw new Error(`Duplicate element: ${name}`);
        registry.set(name, ctor);
      },
      get(name) {
        return registry.get(name);
      },
      whenDefined() {
        return Promise.resolve();
      },
    },
    document: {
      createElement(name) {
        const ElementClass = registry.get(name);
        return ElementClass ? new ElementClass() : { tagName: String(name).toUpperCase() };
      },
    },
    window: {
      customCards: [],
      addEventListener() {},
      removeEventListener() {},
    },
    CustomEvent: class {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
        this.bubbles = !!init.bubbles;
        this.composed = !!init.composed;
      }
    },
  };

  vm.runInNewContext(bundles.editor, sandbox, { filename: 'editor-behavior-fixture.js' });
  vm.runInNewContext(bundles.seasonal, sandbox, { filename: 'seasonal-behavior-fixture.js' });
  sandbox.__loadCompanion = async (url) => String(url).includes('sensor-bar-card-plus-seasonal.js')
    ? sandbox.__seasonalCompanion
    : sandbox.__editorCompanion;
  vm.runInNewContext(bundles.core, sandbox, { filename: filePath });
  // Use the real core-owned compatibility and dependency handoff before a
  // lightweight test constructs editor classes directly from the companion.
  const editorReady = sandbox.customElements.get('sensor-bar-card-plus').getConfigElement();
  if (options.withEntityPicker) {
    registry.set('ha-entity-picker', class extends sandbox.HTMLElement {});
  }
  if (options.withIconPicker) {
    registry.set('ha-icon-picker', class extends sandbox.HTMLElement {});
  }
  return {
    card: sandbox.customElements.get('sensor-bar-card-plus'),
    editor: sandbox.__editorCompanion.SensorBarCardPlusEditor,
    feature: sandbox.customElements.get('sensor-bar-card-plus-feature'),
    featureEditor: sandbox.__editorCompanion.SensorBarCardPlusFeatureEditor,
    editorReady,
    customCards: sandbox.window.customCards,
    customCardFeatures: sandbox.window.customCardFeatures,
    reload: () => vm.runInNewContext(bundles.core, sandbox, { filename: filePath }),
  };
}

function loadElementClass(name) {
  const classes = loadCardClass();
  return classes[name];
}

function createCard() {
  const { card: CardClass } = loadCardClass();
  const card = new CardClass();
  card._hass = { states: {} };
  return card;
}

// Render a single fixture row through the same present/missing dispatch as the Card.
function renderEntityRow(card, config, state = card._hass.states[config.entity]) {
  return card._buildBarHtml({ kind: 'entity', key: 'entity:0', config }, 0, state);
}

async function createEditor(options = {}) {
  const classes = loadCardClass(options);
  await classes.editorReady;
  const EditorClass = classes.editor;
  return new EditorClass();
}

module.exports = {
  getCardClassBundles,
  loadCardClass,
  loadElementClass,
  createCard,
  renderEntityRow,
  createEditor,
};

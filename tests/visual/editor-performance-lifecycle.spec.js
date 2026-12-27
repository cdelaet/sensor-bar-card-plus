const fs = require('node:fs');
const path = require('node:path');
const { test, expect } = require('./visual-test.cjs');

const issue36 = JSON.parse(fs.readFileSync(path.join(__dirname, '../fixtures/issue-36.json'), 'utf8'));

async function mountIssue36(page, source, { profileSetup = false } = {}) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ config, profileSetup }) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    const setup = { paintStates: 0, sessionLookups: 0, sessionPaintStates: 0, entryReads: 0, entryCopies: 0 };
    if (profileSetup) {
      const readEntry = editor._getEntityRawEntry.bind(editor);
      editor._getEntityRawEntry = index => {
        const entry = readEntry(index);
        const raw = editor._draftConfig.entities?.[index];
        if (raw && typeof raw === 'object') {
          setup.entryReads++;
          if (entry !== raw) setup.entryCopies++;
        }
        return entry;
      };
      for (const sections of Object.values(editor._paintSections)) {
        for (const section of [sections.segments, sections.gradientStops]) {
          const resolvePaint = section.paintState.bind(section);
          const findSession = section._getPaletteSession.bind(section);
          let sessionLookup = false;
          section.paintState = (...args) => {
            setup.paintStates++;
            if (sessionLookup) setup.sessionPaintStates++;
            return resolvePaint(...args);
          };
          section._getPaletteSession = (...args) => {
            setup.sessionLookups++;
            sessionLookup = true;
            try {
              return findSession(...args);
            } finally {
              sessionLookup = false;
            }
          };
        }
      }
    }
    config.entities.forEach((entry, index) => { entry.entity = `sensor.issue36_${index}`; });
    const start = performance.now();
    editor.setConfig(config);
    document.querySelector('#mount').append(editor);
    editor.hass = { states: Object.fromEntries(config.entities.map((entry, index) => [entry.entity, { state: String(20 + index) }])) };
    window.__issue36Editor = editor;
    if (profileSetup) {
      await editor.updateComplete;
      delete editor._getEntityRawEntry;
      window.__issue36Setup = { ...setup, elapsed: performance.now() - start };
    }
  }, { config: structuredClone(issue36), profileSetup });
  return page.locator('sensor-bar-card-plus-editor');
}

async function mountFeature(page, source, config, hass) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ config, hass }) => {
    await customElements.whenDefined('sensor-bar-card-plus-feature');
    const editor = await customElements.get('sensor-bar-card-plus-feature').getConfigElement();
    editor.setConfig(config);
    editor.context = { entity_id: 'sensor.feature_parent' };
    editor.hass = hass;
    document.querySelector('#mount').append(editor);
    window.__featureEditor = editor;
    await editor.updateComplete;
  }, { config, hass });
  return page.locator('sensor-bar-card-plus-feature-editor');
}

async function observeUpdateWork(editor) {
  await editor.evaluate(el => {
    const root = el.shadowRoot;
    const html = Object.getOwnPropertyDescriptor(ShadowRoot.prototype, 'innerHTML');
    const counts = { serializations: 0, registrations: 0 };
    Object.defineProperty(root, 'innerHTML', {
      get() { counts.serializations++; return html.get.call(this); },
      set(value) { html.set.call(this, value); },
    });
    const whenDefined = customElements.whenDefined.bind(customElements);
    customElements.whenDefined = tag => {
      if (tag === 'ha-entity-picker') counts.registrations++;
      return whenDefined(tag);
    };
    el.updateWork = counts;
  });
}

for (const source of ['src', 'dist']) {
  test(`Feature unrelated hass updates skip configuration rendering (${source})`, async ({ page }) => {
    const config = { type: 'custom:sensor-bar-card-plus-feature', scale: {
      min: { entity: 'sensor.feature_min' }, max: { entity: 'sensor.feature_max' },
    }, bar: { fill_style: 'band_gradient', segments: Array.from({ length: 47 }, (_, index) => ({
      from: index, to: index + 1, color: '#4a9eff',
    })) } };
    const hass = { states: { 'sensor.feature_min': { state: '0' }, 'sensor.feature_max': { state: '100' } } };
    const editor = await mountFeature(page, source, config, hass);
    await observeUpdateWork(editor);
    const profile = await editor.evaluate(async el => {
      let renders = 0, controlSyncs = 0, paletteRenders = 0;
      const render = el._render.bind(el), sync = el._syncControls.bind(el);
      el._render = (...args) => { renders += 1; return render(...args); };
      el._syncControls = (...args) => { controlSyncs += 1; return sync(...args); };
      for (const sections of Object.values(el._paintSections)) for (const section of [sections.segments, sections.gradientStops]) {
        const renderRows = section.render.bind(section);
        section.render = (...args) => { paletteRenders += 1; return renderRows(...args); };
      }
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.scrollTo(0, document.body.scrollHeight);
      const scrollBefore = window.scrollY;
      const samples = [];
      for (let index = 0; index < 10; index += 1) el.hass = { states: { ...el.hass.states, 'sensor.unrelated': { state: String(index) } } };
      for (let index = 0; index < 60; index += 1) {
        const start = performance.now();
        el.hass = { states: { ...el.hass.states, 'sensor.unrelated': { state: String(index + 10) } } };
        samples.push(performance.now() - start);
      }
      let maximumEventLoopLag = 0, nextTick = performance.now() + 10;
      const interval = setInterval(() => {
        const now = performance.now(); maximumEventLoopLag = Math.max(maximumEventLoopLag, now - nextTick); nextTick = now + 10;
      }, 10);
      for (let index = 0; index < 12; index += 1) {
        el.hass = { states: { ...el.hass.states, 'sensor.unrelated': { state: String(index + 100) } } };
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      const channel = new MessageChannel(); let queuedUpdates = 0;
      await new Promise(resolve => {
        channel.port1.onmessage = event => {
          el.hass = { states: { ...el.hass.states, 'sensor.unrelated': { state: String(event.data + 1000) } } };
          if (++queuedUpdates === 100) { channel.port1.close(); channel.port2.close(); resolve(); }
        };
        for (let index = 0; index < 100; index += 1) channel.port2.postMessage(index);
      });
      clearInterval(interval);
      samples.sort((left, right) => left - right);
      return { median: samples[29], p95: samples[56], maximum: samples.at(-1), maximumEventLoopLag,
        renders, controlSyncs, paletteRenders, queuedUpdates, scrollBefore, scrollAfter: window.scrollY };
    });
    console.log(`Feature ${source} unrelated hass profile: ${JSON.stringify(profile)}`);
    expect(await editor.evaluate(el => el.updateWork)).toEqual({ serializations: 0, registrations: 0 });
    expect(profile.renders).toBe(0);
    expect(profile.controlSyncs).toBe(0);
    expect(profile.paletteRenders).toBe(0);
    expect(profile.queuedUpdates).toBe(100);
    expect(profile.scrollAfter).toBe(profile.scrollBefore);
    expect(profile.median).toBeLessThan(50);
    expect(profile.p95).toBeLessThan(75);
    expect(profile.maximumEventLoopLag).toBeLessThan(100);
  });

  test(`Feature dependencies refresh selectively and preserve focused helper and attribute controls (${source})`, async ({ page }) => {
    const config = { type: 'custom:sensor-bar-card-plus-feature', entity: 'sensor.feature_parent', attribute: 'power',
      color: 'var(--accent-color)', peak: { enabled: true, window_entity: 'input_select.period_0' },
      scale: { min: { entity: 'sensor.feature_min' }, max: { entity: 'sensor.feature_max' } } };
    const hass = { states: {
      'sensor.feature_parent': { state: '10', attributes: { power: 10, status: 'ready' } },
      'sensor.feature_min': { state: '0' }, 'sensor.feature_max': { state: '100' },
      'input_select.period_0': { state: 'today', attributes: { friendly_name: 'Period 0' } },
      'input_select.period_1': { state: 'today', attributes: { friendly_name: 'Period 1' } },
    } };
    const editor = await mountFeature(page, source, config, hass);
    const result = await editor.evaluate(async el => {
      el._expandedCardGroups.add('marker-peak');
      el._requestRender();
      await el.updateComplete;
      el.style.setProperty('--accent-color', '#123456');
      el.hass = { states: el.hass.states };
      const helper = el.shadowRoot.querySelector('#peak-window-entity');
      const attribute = el.shadowRoot.querySelector('[data-kind="feature-attribute"]');
      let renders = 0, syncs = 0, optionWrites = 0;
      const render = el._render.bind(el), sync = el._syncControls.bind(el);
      el._render = (...args) => { renders += 1; return render(...args); };
      el._syncControls = (...args) => { syncs += 1; return sync(...args); };
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      Object.defineProperty(Element.prototype, 'innerHTML', { ...descriptor,
        set(value) { if (this === helper) optionWrites += 1; return descriptor.set.call(this, value); },
      });
      helper.focus();
      for (let index = 0; index < 50; index += 1) {
        el.hass = { states: { ...el.hass.states, 'sensor.unrelated': { state: String(index) } } };
      }
      const unchanged = { renders, syncs, optionWrites, value: helper.value, focused: helper === el.shadowRoot.activeElement };
      const changed = { ...el.hass.states };
      delete changed['input_select.period_1'];
      changed['input_select.period_2'] = { state: 'today', attributes: { friendly_name: 'Period 2' } };
      changed['sensor.feature_parent'] = { state: '11', attributes: { power: 11, status: 'ready', quality: 'good' } };
      el.hass = { states: changed };
      const inventory = { optionWrites, labels: [...helper.options].map(option => option.textContent),
        value: helper.value, focused: helper === el.shadowRoot.activeElement };
      attribute.focus(); attribute.value = 'draft-attribute';
      const withDraft = { ...changed, 'sensor.feature_parent': { state: '12', attributes: { power: 12, extra: true } } };
      el.hass = { states: withDraft };
      const suggestions = [...el.shadowRoot.querySelectorAll(`#${attribute.list.id} option`)].map(option => option.value);
      const attributeState = { value: attribute.value, focused: attribute === el.shadowRoot.activeElement, suggestions };
      el.style.setProperty('--accent-color', '#abcdef');
      el.hass = { states: { ...withDraft, 'sensor.unrelated': { state: 'theme' } } };
      Object.defineProperty(Element.prototype, 'innerHTML', descriptor);
      return { unchanged, inventory, attributeState, renders, syncs,
        paintColor: el.shadowRoot.querySelector('#bar-color')?.value };
    });
    expect(result.unchanged).toEqual({ renders: 0, syncs: 0, optionWrites: 0, value: 'input_select.period_0', focused: true });
    expect(result.inventory).toMatchObject({ optionWrites: 1, value: 'input_select.period_0', focused: true });
    expect(result.inventory.labels).toContain('Period 2');
    expect(result.inventory.labels).not.toContain('Period 1');
    expect(result.attributeState).toMatchObject({ value: 'draft-attribute', focused: true });
    expect(result.attributeState.suggestions).toContain('extra');
    expect(result.syncs).toBe(1);
    expect(result.renders).toBe(0);
    expect(result.paintColor).toBe('#abcdef');
  });

  test(`Feature retains detached updates and cancels deferred work across reconnects (${source})`, async ({ page }) => {
    const config = { type: 'custom:sensor-bar-card-plus-feature', entity: 'sensor.initial',
      scale: { min: 0, max: 100 }, bar: { fill_style: 'band_gradient', segments: Array.from({ length: 47 }, (_, index) => ({
        from: index, to: index + 1, color: '#4a9eff',
      })) }, peak: { enabled: true } };
    const editor = await mountFeature(page, source, config, { states: { 'sensor.initial': { state: '10' } } });
    const result = await editor.evaluate(async el => {
      el._expandedCardGroups.add('marker-peak'); el._requestRender(); await el.updateComplete;
      let subscribeCount = 0, unsubscribeCount = 0, activeSubscriptions = 0;
      const registryListeners = new Set();
      const connection = {
        connected: true,
        async sendMessagePromise() { return { views: [] }; },
        async subscribeEvents() {
          subscribeCount += 1; activeSubscriptions += 1;
          return () => { unsubscribeCount += 1; activeSubscriptions -= 1; };
        },
        addEventListener(type, listener) { registryListeners.add(`${type}:${String(listener)}`); },
        removeEventListener(type, listener) { registryListeners.delete(`${type}:${String(listener)}`); },
      };
      el.hass = { ...el.hass, connection };
      await new Promise(resolve => setTimeout(resolve, 0));
      const addListener = el.shadowRoot.addEventListener.bind(el.shadowRoot);
      let listenerAdds = 0, renders = 0, syncs = 0, deferredRuns = 0;
      el.shadowRoot.addEventListener = (...args) => { listenerAdds += 1; return addListener(...args); };
      const render = el._render.bind(el), sync = el._syncControls.bind(el);
      el._render = (...args) => { renders += 1; return render(...args); };
      el._syncControls = (...args) => { syncs += 1; return sync(...args); };
      const { deferPaletteSyncUntilClick } = await import('/src/editor/shared/palette-section.js');
      const detachedSnapshots = [];
      for (let cycle = 0; cycle < 3; cycle += 1) {
        const pointerId = 701;
        if (cycle === 0) {
          document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId, isPrimary: true }));
          deferPaletteSyncUntilClick(null, () => { deferredRuns += 1; }, el.shadowRoot, el);
        }
        const markup = el.shadowRoot.innerHTML;
        const beforeDetach = { renders, syncs };
        el.remove();
        const next = structuredClone(el._config);
        next.entity = `sensor.detached_${cycle}`;
        next.scale.min = cycle;
        next.bar.segments[0].color = `#12345${cycle}`;
        el.setConfig(next);
        el.context = { entity_id: `sensor.parent_${cycle}` };
        el.hass = { states: { [next.entity]: { state: String(cycle + 20) }, 'sensor.unrelated': { state: 'x' } }, connection };
        await new Promise(resolve => setTimeout(resolve, 0));
        detachedSnapshots.push({ unchangedDom: el.shadowRoot.innerHTML === markup,
          renderCount: renders - beforeDetach.renders, syncCount: syncs - beforeDetach.syncs,
          scheduled: el._renderScheduled, handle: el._paintPresetHandle });
        if (cycle === 0) document.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId, isPrimary: true }));
        document.querySelector('#mount').append(el);
        await el.updateComplete;
        await new Promise(resolve => setTimeout(resolve, 0));
        if (el._config.entity !== next.entity || el._config.bar.segments[0].color !== `#12345${cycle}`) throw new Error('latest detached config was not restored');
        if (el.shadowRoot.querySelector('#card-group-marker-peak')?.getAttribute('aria-expanded') !== 'true') throw new Error('disclosure state was lost');
        el.remove();
      }
      return { detachedSnapshots, renders, syncs, listenerAdds, deferredRuns,
        entity: el._config.entity, segmentCount: el._config.bar.segments.length,
        disclosureExpanded: el._expandedCardGroups.has('marker-peak'), handle: el._paintPresetHandle,
        subscribeCount, unsubscribeCount, activeSubscriptions, registryListenerCount: registryListeners.size };
    });
    expect(result.detachedSnapshots).toEqual(Array.from({ length: 3 }, () => ({
      unchangedDom: true, renderCount: 0, syncCount: 0, scheduled: false, handle: null,
    })));
    expect(result.renders).toBeGreaterThanOrEqual(3);
    expect(result.syncs).toBeGreaterThanOrEqual(3);
    expect(result.listenerAdds).toBe(0);
    expect(result.deferredRuns).toBe(0);
    expect(result.entity).toBe('sensor.detached_2');
    expect(result.segmentCount).toBe(47);
    expect(result.disclosureExpanded).toBe(true);
    expect(result.handle).toBeNull();
    expect(result.subscribeCount).toBe(4);
    expect(result.unsubscribeCount).toBe(4);
    expect(result.activeSubscriptions).toBe(0);
    expect(result.registryListenerCount).toBe(0);
  });

  for (const host of ['Card', 'Feature']) test(`${host} dynamic Scale refreshes every Paint destination swatch (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    const result = await page.evaluate(async ({ host }) => {
      const tag = host === 'Card' ? 'sensor-bar-card-plus' : 'sensor-bar-card-plus-feature';
      await customElements.whenDefined(tag);
      const editor = await customElements.get(tag).getConfigElement();
      const paint = () => ({ fill_style: 'bands', solid_fill: true, color: '#777777', segments: [
        { from: 0, to: 75, color: '#123456' }, { from: 75, to: 200, color: '#abcdef' },
      ] });
      const config = { scale: { min: 0, max: { entity: 'sensor.dynamic_max' } }, bar: paint(),
        baseline: { at: 50, above: { paint: paint() }, below: { paint: paint() } },
        target: { at: 100, when_above: { paint: paint() }, when_below: { paint: paint() } } };
      if (host === 'Card') config.entities = ['sensor.power'];
      else config.type = 'custom:sensor-bar-card-plus-feature';
      if (host === 'Feature') editor.context = { entity_id: 'sensor.power' };
      editor.setConfig(config);
      editor.hass = { states: { 'sensor.dynamic_max': { state: '100' } } };
      document.querySelector('#mount').append(editor);
      await editor.updateComplete;
      const ids = ['card-paint-editor', 'baseline-above-paint-editor', 'baseline-below-paint-editor',
        'target-above-paint-editor', 'target-below-paint-editor'];
      const before = Object.fromEntries(ids.map(id => [id,
        editor.shadowRoot.querySelector(`#${id} .paint-editor-swatch`)?.style.cssText ?? null]));
      editor.hass = { states: { 'sensor.dynamic_max': { state: '200' } } };
      await editor.updateComplete;
      const after = Object.fromEntries(ids.map(id => [id,
        editor.shadowRoot.querySelector(`#${id} .paint-editor-swatch`)?.style.cssText ?? null]));
      return { before, after };
    }, { host });
    const ids = ['card-paint-editor', 'baseline-above-paint-editor', 'baseline-below-paint-editor',
      'target-above-paint-editor', 'target-below-paint-editor'];
    expect(Object.values(result.before).every(Boolean)).toBe(true);
    for (const id of ids) expect(result.after[id]).not.toBe(result.before[id]);
  });

  test(`issue #36 unrelated hass updates stay configuration independent (${source})`, async ({ page }) => {
    const editor = await mountIssue36(page, source, { profileSetup: true });
    const setup = await page.evaluate(() => window.__issue36Setup);
    console.log(`Issue #36 ${source} setup profile: ${JSON.stringify(setup)}`);
    expect(setup.entryReads).toBeGreaterThan(0);
    expect(setup.entryCopies).toBe(0);
    expect(setup.sessionLookups).toBeGreaterThan(0);
    // Each directional destination can resolve once per palette and scope
    // when it first reads the effective rows. Template lookups reuse the pass.
    const directionalPalettePasses = 4 * 2 * (1 + issue36.entities.length);
    expect(setup.sessionPaintStates).toBeLessThanOrEqual(directionalPalettePasses);
    await observeUpdateWork(editor);
    const metrics = await editor.evaluate(async el => {
      const counts = { renders: 0, paintSyncs: 0, paletteTemplates: 0, wholeEntityReads: 0 };
      const renderEditor = el._render.bind(el);
      el._render = (...args) => { counts.renders += 1; return renderEditor(...args); };
      const sync = el._syncPaintEditors.bind(el);
      el._syncPaintEditors = (...args) => { counts.paintSyncs += 1; return sync(...args); };
      for (const sections of Object.values(el._paintSections)) for (const section of [sections.segments, sections.gradientStops]) {
        const render = section.render.bind(section);
        section.render = (...args) => { counts.paletteTemplates += 1; return render(...args); };
      }
      const readAll = el._getEntityRawEntries.bind(el);
      el._getEntityRawEntries = (...args) => { counts.wholeEntityReads += 1; return readAll(...args); };
      for (let index = 0; index < el._draftConfig.entities.length; index += 1) {
        const scope = { type: 'entity', index };
        el._getScopedValue(scope, ['bar', 'segments']);
        el._getResolvableScopedValue(scope, 'min');
        el._getEffectiveResolvableScopedValue(scope, 'min');
      }
      const individualLookupWholeEntityReads = counts.wholeEntityReads;
      const inactiveTemplates = {};
      for (const [destination, sections] of Object.entries(el._paintSections)) {
        if (destination === 'bar') continue;
        inactiveTemplates[destination] = 0;
        for (const section of [sections.segments, sections.gradientStops]) {
          const render = section.render.bind(section);
          section.render = (...args) => { inactiveTemplates[destination] += 1; return render(...args); };
        }
      }
      el._syncPaintEditors();
      counts.paintSyncs = 0;
      counts.paletteTemplates = 0;
      counts.wholeEntityReads = 0;
      const samples = [];
      for (let index = 0; index < 10; index += 1) el.hass = { states: { 'sensor.unrelated': { state: String(index) } } };
      for (let index = 0; index < 60; index += 1) {
        const start = performance.now();
        el.hass = { states: { 'sensor.unrelated': { state: String(index + 10) } } };
        samples.push(performance.now() - start);
      }
      let maximumEventLoopLag = 0;
      let nextTick = performance.now() + 10;
      const interval = setInterval(() => {
        const now = performance.now();
        maximumEventLoopLag = Math.max(maximumEventLoopLag, now - nextTick);
        nextTick = now + 10;
      }, 10);
      for (let index = 0; index < 12; index += 1) {
        el.hass = { states: { 'sensor.unrelated': { state: String(index + 100) } } };
        await new Promise(resolve => setTimeout(resolve, 0));
      }
      const burstSize = 100;
      const channel = new MessageChannel();
      let burstProcessed = 0;
      await new Promise(resolve => {
        channel.port1.onmessage = event => {
          el.hass = { states: { 'sensor.unrelated': { state: String(event.data + 1000) } } };
          burstProcessed += 1;
          if (burstProcessed === burstSize) {
            channel.port1.close();
            channel.port2.close();
            resolve();
          }
        };
        for (let index = 0; index < burstSize; index += 1) channel.port2.postMessage(index);
      });
      clearInterval(interval);
      samples.sort((a, b) => a - b);
      const percentile = p => samples[Math.ceil(samples.length * p) - 1];
      const profile = { median: percentile(0.5), p95: percentile(0.95), maximum: samples.at(-1),
        maximumEventLoopLag, sustainedUpdates: 12, queuedBurstUpdates: burstProcessed,
        individualLookupWholeEntityReads, ...counts, inactiveTemplates };
      window.__issue36Profile = profile;
      return profile;
    });
    console.log(`Issue #36 ${source} warmed unrelated hass profile: ${JSON.stringify(metrics)}`);
    expect(await editor.evaluate(el => el.updateWork)).toEqual({ serializations: 0, registrations: 0 });
    expect(metrics.renders).toBe(0);
    expect(metrics.paintSyncs).toBe(0);
    expect(metrics.paletteTemplates).toBe(0);
    expect(metrics.wholeEntityReads).toBe(0);
    expect(metrics.individualLookupWholeEntityReads).toBe(0);
    expect(Object.values(metrics.inactiveTemplates).every(count => count === 0)).toBe(true);
    expect(metrics.median).toBeLessThan(30);
    expect(metrics.maximumEventLoopLag).toBeLessThan(100);
  });

  test(`issue #36 editor stops work while detached and restores current config (${source})`, async ({ page }) => {
    const editor = await mountIssue36(page, source);
    const result = await editor.evaluate(async el => {
      let renders = 0;
      let paintSyncs = 0;
      const render = el._render.bind(el);
      el._render = (...args) => { renders += 1; return render(...args); };
      const sync = el._syncPaintEditors.bind(el);
      el._syncPaintEditors = (...args) => { paintSyncs += 1; return sync(...args); };
      const detachedMarkup = el.shadowRoot.innerHTML;
      el._scheduleRender();
      el.remove();
      const config = structuredClone(el._config);
      config.title = 'Updated while detached';
      el.setConfig(config);
      el.hass = { states: { 'sensor.unrelated': { state: '42' } } };
      await new Promise(resolve => setTimeout(resolve, 10));
      const detached = { renders, paintSyncs, unchangedDom: el.shadowRoot.innerHTML === detachedMarkup,
        connected: el.isConnected, lifecycleManaged: el._lifecycleManaged,
        editorConnected: el._editorConnected, hasLifecycleGuard: typeof el._canPerformDomWork === 'function' };
      const expectedConfigs = [];
      for (let cycle = 0; cycle < 3; cycle += 1) {
        const next = structuredClone(el._config);
        next.title = `Updated while detached ${cycle}`;
        next.bar = { ...(next.bar ?? {}), paint: { color: `#12345${cycle}` } };
        next.entities[0].bar.segments[0].color = `#23456${cycle}`;
        expectedConfigs.push(structuredClone(next));
        el.setConfig(next);
        el.hass = { states: { 'sensor.unrelated': { state: String(cycle) } } };
        document.querySelector('#mount').append(el);
        if (JSON.stringify(el._draftConfig) !== JSON.stringify(next)) throw new Error('Draft config did not restore');
        if (el.shadowRoot.querySelector('#title')?.value !== next.title) throw new Error('Title did not restore');
        if (el._draftConfig.entities[0].bar.segments[0].color !== `#23456${cycle}`) throw new Error('Segment did not restore');
        if (el._draftConfig.bar.paint.color !== `#12345${cycle}`) throw new Error('Card Paint did not restore');
        el.remove();
        if (el._renderTimer !== null || el._focusTimer !== null) throw new Error('Scheduled callback survived disconnect');
      }
      document.querySelector('#mount').append(el);
      let deferredRuns = 0;
      el._syncPresetMasterWarnings = () => { deferredRuns += 1; };
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, pointerId: 991, isPrimary: true }));
      el._syncPresetMasterControls();
      el.remove();
      document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, button: 0, pointerId: 991, isPrimary: true }));
      document.querySelector('#mount').append(el);
      document.dispatchEvent(new PointerEvent('click', { bubbles: true, button: 0, pointerId: 991, isPrimary: true }));
      const pickerQueries = el.shadowRoot.querySelectorAll.bind(el.shadowRoot);
      let detachedQueries = 0;
      el.shadowRoot.querySelectorAll = selector => {
        if (!el.isConnected) detachedQueries++;
        return pickerQueries(selector);
      };
      el.remove();
      customElements.define('ha-entity-picker', class extends HTMLElement {});
      customElements.define('ha-entity-attribute-picker', class extends HTMLElement {});
      await Promise.resolve();
      document.querySelector('#mount').append(el);
      const primary = el.shadowRoot.querySelector('ha-entity-picker[data-kind="entity-picker"]');
      const restoredConfig = structuredClone(el._draftConfig);
      return { detached, detachedQueries, primary: primary?.value, restoredTitle: el.shadowRoot.querySelector('#title')?.value,
        restoredEntity: el._draftConfig.entities[0].entity,
        restoredSegmentCount: el._draftConfig.entities.reduce((sum, entity) => sum + (entity.bar?.segments?.length ?? 0), 0),
        restoredPaint: el._draftConfig.bar.paint.color, restoredConfig,
        rendersAfterReconnect: renders, listenersAttached: el._shadowListenersAttached,
        lifecycleCycles: expectedConfigs.length, deferredRuns };
    });
    expect(result.detached).toMatchObject({ renders: 0, paintSyncs: 0, unchangedDom: true,
      connected: false, lifecycleManaged: true, editorConnected: false, hasLifecycleGuard: true });
    expect(result.detachedQueries).toBe(0);
    expect(result.primary).toBe('sensor.issue36_0');
    expect(result.restoredTitle).toBe('Updated while detached 2');
    expect(result.restoredEntity).toBe('sensor.issue36_0');
    expect(result.restoredSegmentCount).toBe(47);
    expect(result.restoredPaint).toBe('#123452');
    expect(result.rendersAfterReconnect).toBeGreaterThan(0);
    expect(result.listenersAttached).toBe(true);
    expect(result.lifecycleCycles).toBe(3);
    expect(result.deferredRuns).toBe(0);
  });

  test(`unrelated state updates stay independent across entity counts (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    const profiles = await page.evaluate(async () => {
      await customElements.whenDefined('sensor-bar-card-plus');
      const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
      document.querySelector('#mount').append(editor);
      const counts = { paintSyncs: 0 };
      const sync = editor._syncPaintEditors.bind(editor);
      editor._syncPaintEditors = (...args) => { counts.paintSyncs += 1; return sync(...args); };
      const profiles = [];
      for (const entityCount of [1, 5, 10, 20]) {
        const segments = Array.from({ length: 47 }, (_, index) => ({
          from: index, to: index + 1, color: '#4a9eff',
        }));
        editor.setConfig({ entities: Array.from({ length: entityCount }, (_, index) => ({
          entity: `sensor.scale_${entityCount}_${index}`,
          ...(index === 0 ? { bar: { fill_style: 'band_gradient', segments } } : {}),
        })) });
        counts.paintSyncs = 0;
        for (let update = 0; update < 10; update += 1) {
          editor.hass = { states: { 'sensor.unrelated': { state: String(update) } } };
        }
        profiles.push({ entityCount, paintSyncs: counts.paintSyncs });
      }
      return profiles;
    });
    expect(profiles).toEqual([1, 5, 10, 20].map(entityCount => ({ entityCount, paintSyncs: 0 })));
  });

  test(`window helper inventory refreshes only when helper options change (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    const result = await page.evaluate(async () => {
      await customElements.whenDefined('sensor-bar-card-plus');
      const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
      editor.setConfig({ peak: { enabled: true, window_entity: 'input_select.period_0' },
        entities: [{ entity: 'sensor.power' }] });
      document.querySelector('#mount').append(editor);
      editor._expandedCardGroups.add('marker-peak');
      editor._render();
      const helpers = Object.fromEntries(Array.from({ length: 200 }, (_, index) => [`input_select.period_${index}`, {
        state: 'today', attributes: { friendly_name: `Period ${index}` },
      }]));
      editor.hass = { states: helpers };
      const select = editor.shadowRoot.querySelector('#peak-window-entity');
      const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      let writes = 0;
      Object.defineProperty(Element.prototype, 'innerHTML', { ...descriptor,
        set(value) { if (this === select) writes += 1; return descriptor.set.call(this, value); },
      });
      for (let update = 0; update < 50; update += 1) {
        editor.hass = { states: { ...helpers, 'sensor.unrelated': { state: String(update) } } };
      }
      const unchanged = { writes, optionCount: select.options.length, value: select.value,
        focused: select === editor.shadowRoot.activeElement };
      const changedHelpers = { ...helpers, 'input_select.period_0': {
        state: 'today', attributes: { friendly_name: 'Renamed period' },
      } };
      select.focus();
      const activeBeforeSync = select === editor.shadowRoot.activeElement;
      editor.hass = { states: changedHelpers };
      const changed = { writes, optionText: select.options[1]?.textContent, value: select.value,
        focused: select === editor.shadowRoot.activeElement, activeBeforeSync };
      Object.defineProperty(Element.prototype, 'innerHTML', descriptor);
      return { unchanged, changed };
    });
    expect(result.unchanged).toEqual({ writes: 0, optionCount: 201, value: 'input_select.period_0', focused: false });
    expect(result.changed).toEqual({ writes: 1, optionText: 'Renamed period', value: 'input_select.period_0', focused: true, activeBeforeSync: true });
  });

  test(`local edits synchronize only their affected Paint scope (${source})`, async ({ page }) => {
    const editor = await mountIssue36(page, source);
    const row = editor.locator('.entity-shell').first();
    const name = row.locator('[data-kind="entity-name"]');
    const handle = row.locator('[data-action="drag-bar"]');
    if (!await name.isVisible()) await row.locator('[data-action="toggle-bar"]').click();
    const original = await editor.evaluate(el => {
      el.textEdits = { refreshes: 0, events: [] };
      const refresh = el._refreshDerivedEditorUi.bind(el);
      el._refreshDerivedEditorUi = options => { el.textEdits.refreshes++; return refresh(options); };
      el.addEventListener('config-changed', event => {
        el.textEdits.events.push(event.detail.config);
        el.setConfig(event.detail.config);
      });
      return el._draftConfig;
    });
    const titled = { ...original, title: 'Grid' };
    const [first, ...others] = titled.entities;
    const { name: initialName, ...unnamed } = first;
    const cleared = { ...titled, entities: [unnamed, ...others] };
    await editor.locator('#title').fill('Grid');
    await expect(editor.locator('#title')).toBeFocused();
    await name.fill('  Room & Hall  ');
    await expect(name).toBeFocused();
    await expect(row.locator('.entity-title')).toHaveText('Room & Hall');
    expect.soft(await handle.getAttribute('aria-label')).toBe('Reorder Room & Hall');
    await name.fill('');
    await expect(row.locator('.entity-title')).toHaveText('Entity 1');
    expect.soft(await handle.getAttribute('aria-label')).toBe(`Reorder ${first.entity}`);
    const edits = await editor.evaluate(el => el.textEdits);
    expect(edits.events).toEqual([titled, { ...titled, entities: [{ ...first, name: 'Room & Hall' }, ...others] }, cleared]);
    expect.soft(edits.refreshes).toBe(0);
    await row.locator('[data-kind="entity-attribute"]').fill('watts');
    expect(await editor.evaluate(el => el.textEdits.refreshes)).toBe(edits.refreshes + 1);
    await name.fill(initialName);
    await expect(handle).toHaveAccessibleName(`Reorder ${initialName}`);

    const profile = await editor.evaluate(async el => {
      const scopes = [];
      let renderCount = 0;
      const sync = el._syncPaintEditors.bind(el);
      el._syncPaintEditors = options => { scopes.push(options?.paletteScope?.type === 'entity'
        ? `entity:${options.paletteScope.index}` : 'all'); return sync(options); };
      let rowReconciles = 0;
      const render = el._render.bind(el);
      el._render = (...args) => { renderCount += 1; return render(...args); };
      const reconcile = el._reconcileBarRows.bind(el);
      el._reconcileBarRows = (...args) => { rowReconciles += 1; return reconcile(...args); };
      const segmentScope = el._draftConfig.entities.reduce((best, entity, index, entities) =>
        (entity.bar?.segments?.length ?? 0) > (entities[best]?.bar?.segments?.length ?? 0) ? index : best, 0);
      const segmentRows = structuredClone(el._draftConfig.entities[segmentScope].bar.segments);
      const segmentCount = segmentRows.length;
      const segmentStart = performance.now();
      segmentRows[0].color = '#345678';
      el._setScopedSegments({ type: 'entity', index: segmentScope }, segmentRows, { paletteEdit: true });
      const segmentEditMs = performance.now() - segmentStart;
      const gradientStart = performance.now();
      el._setScopedGradientStops({ type: 'entity', index: segmentScope }, [
        { pos: 0, color: '#123456' }, { pos: 100, color: '#654321' },
      ], { paletteEdit: true });
      const gradientEditMs = performance.now() - gradientStart;
      const disclosureStart = performance.now();
      el._toggleCardGroupExpanded('marker-peak');
      const disclosureMs = performance.now() - disclosureStart;
      const overrideStart = performance.now();
      el._handleFieldEvent({ type: 'change', target: { type: 'checkbox', checked: true,
        dataset: { kind: 'entity-bar-inherit', index: String(segmentScope === 0 ? 1 : 0) } } });
      const overrideMs = performance.now() - overrideStart;
      const beforeSelection = scopes.length;
      const selectionStart = performance.now();
      el._handleFieldEvent({ type: 'value-changed', detail: { value: 'sensor.issue36_reselected' },
        target: { dataset: { kind: 'entity-picker', index: '0' }, value: 'sensor.issue36_reselected' } });
      const entitySelectionMs = performance.now() - selectionStart;
      const selectionSyncs = scopes.length - beforeSelection;
      const beforeRender = renderCount;
      const structuralStart = performance.now();
      el._duplicateEntityRow(0);
      await new Promise(resolve => setTimeout(resolve, 0));
      const addEntityMs = performance.now() - structuralStart;
      const addEntityRenders = renderCount - beforeRender;
      const beforeRemove = renderCount;
      const removeStart = performance.now();
      el._removeEntityRow(1);
      await new Promise(resolve => setTimeout(resolve, 0));
      const removeEntityMs = performance.now() - removeStart;
      const removeEntityRenders = renderCount - beforeRemove;
      return { scopes, segmentScope, segmentEditMs, gradientEditMs, entitySelectionMs,
        disclosureMs, overrideMs, selectionSyncs, addEntityMs, addEntityRenders,
        removeEntityMs, removeEntityRenders, rowReconciles,
        entityCount: el._draftConfig.entities.length, segmentCount };
    });
    console.log(`Issue #36 local edit profile ${source}: ${JSON.stringify(profile)}`);
    expect(profile.scopes.slice(0, 2)).toEqual([`entity:${profile.segmentScope}`, `entity:${profile.segmentScope}`]);
    expect(profile.selectionSyncs).toBe(0);
    expect(profile.addEntityRenders).toBe(0);
    expect(profile.removeEntityRenders).toBe(0);
    expect(profile.rowReconciles).toBeGreaterThanOrEqual(2);
    expect(profile.entityCount).toBe(6);
    expect(profile.segmentCount).toBeGreaterThan(0);
  });
}

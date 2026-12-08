const { test, expect } = require('./visual-test.cjs');

const harness = source => `/tests/visual/fixtures/harness.html?source=${source}`;
const state = (value, attributes = {}) => ({ state: String(value), attributes });

function scenario(name, fn) {
  for (const source of ['src', 'dist']) {
    test(`${name} (${source})`, async ({ page }) => fn({ page, source }));
  }
}

async function mountCard(page, source, config, states) {
  await page.goto(harness(source));
  return page.evaluate(async ({ config, states }) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig(config);
    card.hass = { states };
    mount.append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.__card = card;
    return true;
  }, { config, states });
}

const frame = async (page) => page.evaluate(() =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

const stackConfig = (overrides = {}) => ({
  entities: [{ entity: 'sensor.row' }],
  stacks: [{
    name: 'Memory',
    mode: 'actual',
    capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
    components: [
      { name: 'App', value: { entity: 'sensor.app' } },
      { name: 'Wired', value: { entity: 'sensor.wired' } },
    ],
    ...overrides,
  }],
});

scenario('actual stack renders keyed component layers and patches them without rebuilding', async ({ page, source }) => {
  await mountCard(page, source, stackConfig(), {
    'sensor.row': state(50),
    'sensor.app': state(30),
    'sensor.wired': state(20),
  });
  const before = await page.evaluate(() => {
    const card = window.__card;
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layers = [...row.querySelectorAll('.bar-paint-layer')];
    return {
      kind: row.dataset.barKind,
      rowIndex: row.dataset.rowIndex,
      overflow: row.dataset.stackOverflow,
      clipped: row.dataset.stackClipped,
      primary: row.querySelector('.value-right')?.textContent.trim(),
      layers: layers.map(layer => layer.dataset.layer),
      styles: layers.map(layer => layer.getAttribute('style')),
      rowSame: true,
    };
  });
  expect(before.kind).toBe('stack');
  expect(before.overflow).toBe('none');
  expect(before.clipped).toBe('none');
  expect(before.primary).toContain('50');
  expect(before.layers).toEqual(['component:0', 'component:1']);
  expect(before.styles[0]).toMatch(/clip-path:inset\(0 70% 0 0%/);
  expect(before.styles[1]).toMatch(/clip-path:inset\(0 50% 0 30%/);

  const after = await page.evaluate(async () => {
    const card = window.__card;
    const rowBefore = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersBefore = [...rowBefore.querySelectorAll('.bar-paint-layer')];
    card.hass = {
      states: {
        'sensor.row': { state: '50', attributes: {} },
        'sensor.app': { state: '40', attributes: {} },
        'sensor.wired': { state: '20', attributes: {} },
      },
    };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rowAfter = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersAfter = [...rowAfter.querySelectorAll('.bar-paint-layer')];
    return {
      rowSame: rowBefore === rowAfter,
      layersSame: layersBefore.every((layer, index) => layer === layersAfter[index]),
      primary: rowAfter.querySelector('.value-right')?.textContent.trim(),
      firstStyle: layersAfter[0]?.getAttribute('style'),
    };
  });
  expect(after.rowSame).toBe(true);
  expect(after.layersSame).toBe(true);
  expect(after.primary).toContain('60');
  expect(after.firstStyle).toMatch(/clip-path:inset\(0 60% 0 0%/);
});

scenario('actual stack geometry respects reverse, clipping, overflow, off-zero and origin diagnostics', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      {
        name: 'Reverse',
        mode: 'actual',
        scale: { min: -20, max: 80, direction: 'reverse' },
        capacity: { positive: { fixed: 20 }, negative: { fixed: 20 } },
        components: [
          { name: 'App', value: { fixed: 30 } },
          { name: 'Neg', value: { fixed: -10 } },
          { name: 'Available-', available: true, side: 'negative' },
        ],
      },
      {
        name: 'Clip',
        mode: 'actual',
        scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Offset',
        mode: 'actual',
        scale: { min: 20, max: 100 },
        components: [{ name: 'Below', value: { fixed: 10 } }],
      },
    ],
  }, {
    'sensor.row': state(50),
  });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const reverse = row('stack:0');
    const clip = row('stack:1');
    const offset = row('stack:2');
    return {
      reverseOverflow: reverse.dataset.stackOverflow,
      reverseLayers: [...reverse.querySelectorAll('.bar-paint-layer')].map(layer => layer.dataset.layer),
      reverseStyles: [...reverse.querySelectorAll('.bar-paint-layer')].map(layer => layer.getAttribute('style')),
      clipped: clip.dataset.stackClipped,
      clipOverflow: clip.dataset.stackOverflow,
      clipStyle: clip.querySelector('[data-layer="component:0"]')?.getAttribute('style'),
      clipCue: !!clip.querySelector('[data-layer="clip-cue:right"]'),
      clipShadow: getComputedStyle(clip.querySelector('.bar-track'), '::after').boxShadow,
      offsetComponents: offset.querySelectorAll('[data-layer^="component:"]').length,
      offsetCue: !!offset.querySelector('[data-layer="clip-cue:left"]'),
      messages: card.shadowRoot.querySelector('.sbcp-messages')?.textContent ?? '',
    };
  });
  expect(result.reverseOverflow).toBe('positive');
  expect(result.reverseLayers).toEqual(['component:0', 'component:1', 'available:2']);
  expect(result.reverseStyles[0]).toMatch(/inset\(0 20% 0 50%/);
  expect(result.reverseStyles[1]).toMatch(/inset\(0 10% 0 80%/);
  expect(result.reverseStyles[2]).toMatch(/inset\(0 0% 0 90%/);
  expect(result.clipped).toBe('positive');
  expect(result.clipOverflow).toBe('positive');
  expect(result.clipStyle).toMatch(/inset\(0 0% 0 0%/);
  expect(result.clipCue).toBe(true);
  expect(result.clipShadow).not.toBe('none');
  expect(result.offsetComponents).toBe(0);
  expect(result.offsetCue).toBe(true);
  expect(result.messages).toContain('Scale-derived default');
});

scenario('actual stack Paint, palette, separators and markers are applied', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      {
        name: 'Palette',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'A', value: { fixed: 25 } },
          { name: 'B', value: { fixed: 25 } },
        ],
      },
      {
        name: 'Painted',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'A', value: { fixed: 20 }, paint: { color: '#ff0000' } },
          { name: 'B', value: { fixed: 20 }, paint: { color: '#ff0303', opacity: 50 } },
        ],
      },
      {
        name: 'Markers',
        mode: 'actual',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        target: { at: { fixed: 75 }, label: { show: true, text: 'Target' } },
        markers: [{ at: 25, label: { show: true, text: 'Low', entity: 'sensor.label' } }],
        components: [{ name: 'A', value: { fixed: 30 } }],
      },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.label': state(80, { unit_of_measurement: 'u' }),
  });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const palette = row('stack:0');
    const painted = row('stack:1');
    const markers = row('stack:2');
    return {
      palette: [...palette.querySelectorAll('.bar-paint-layer')].map(layer => layer.getAttribute('style')),
      painted: [...painted.querySelectorAll('.bar-paint-layer')].map(layer => ({
        id: layer.dataset.layer, style: layer.getAttribute('style'),
      })),
      target: markers.querySelector('.target-marker')?.getAttribute('style'),
      generic: markers.querySelector('.generic-marker')?.getAttribute('style'),
      targetLabel: markers.querySelector('.target-value-label')?.textContent.trim(),
      genericLabel: markers.querySelector('.generic-value-label')?.textContent.trim(),
    };
  });
  expect(result.palette[0]).toContain('oklch(');
  expect(result.palette[1]).toContain('oklch(');
  expect(result.palette[0]).not.toBe(result.palette[1]);
  expect(result.painted.some(layer => layer.id.startsWith('separator:'))).toBe(true);
  expect(result.painted.find(layer => layer.id === 'component:1').style).toContain('opacity:0.5');
  expect(result.target).toContain('left:75%');
  expect(result.generic).toContain('left:25%');
  expect(result.targetLabel).toContain('Target');
  expect(result.genericLabel).toContain('Low');
  expect(result.genericLabel).toContain('80');
  expect(result.genericLabel).not.toContain('25');
});

scenario('Stack Paint samples modern colours synchronously during sensor updates', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const card = document.createElement('sensor-bar-card-plus');
    document.getElementById('mount').append(card);
    const start = 'color(srgb 1 0 0 / 0.25)';
    const end = '#0000ff';
    const mix = percent => `color-mix(in oklab, ${start}, ${end} ${percent}%)`;
    card.style.setProperty('--sample-stop', start);
    const paint = {
      fill_style: 'gradient', opacity: 40,
      gradient_stops: [{ pos: 0, color: 'var(--sample-stop)' }, { pos: 100, color: end }],
    };
    const components = firstPaint => [{ value: 60, paint: firstPaint }, { value: 25 }];
    card.setConfig({ stacks: [
      { mode: 'actual', scale: { min: 0, max: { entity: 'sensor.limit' }, direction: 'reverse' },
        components: components({ ...paint, solid_fill: true }) },
      { mode: 'actual', components: components({ fill_style: 'solid', color: mix(50) }) },
      { mode: 'actual', components: [{ value: 100, paint }] },
    ] });
    const setLimit = value => {
      card.hass = { states: { 'sensor.limit': { state: String(value), attributes: {} } } };
    };
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    setLimit(100);
    await frames();

    const layer = (row, slot) => card.shadowRoot.querySelector(
      `[data-bar-key="stack:${row}"] [data-layer="component:${slot}"]`,
    );
    const probe = document.createElement('div');
    document.body.append(probe);
    const read = percent => {
      const expected = mix(percent);
      probe.style.backgroundImage = `linear-gradient(to right, ${expected} 0%, ${expected} 100%)`;
      return {
        flat: getComputedStyle(layer(0, 0)).backgroundImage,
        expected: getComputedStyle(probe).backgroundImage,
        opacity: layer(0, 0).style.opacity,
        palette: layer(0, 1).style.backgroundImage,
        seedAtFifty: layer(1, 1).style.backgroundImage,
      };
    };
    const counts = { decodes: 0, readbacks: 0, patches: 0 };
    const imageProto = HTMLImageElement.prototype;
    const canvasProto = CanvasRenderingContext2D.prototype;
    const decode = imageProto.decode;
    const readPixels = canvasProto.getImageData;
    const patch = card._patchStackRow;
    imageProto.decode = function (...args) {
      counts.decodes += 1;
      return decode.apply(this, args);
    };
    canvasProto.getImageData = function (...args) {
      counts.readbacks += 1;
      return readPixels.apply(this, args);
    };
    card._patchStackRow = function (...args) {
      counts.patches += 1;
      return patch.apply(this, args);
    };
    try {
      const before = read(30);
      setLimit(120);
      const firstUpdate = read(25);
      setLimit(200);
      const secondUpdate = read(15);
      const synchronousPatches = counts.patches;
      await frames();
      return { before, firstUpdate, secondUpdate, settled: read(15), counts, synchronousPatches,
        liveGradient: layer(2, 0).style.backgroundImage };
    } finally {
      imageProto.decode = decode;
      canvasProto.getImageData = readPixels;
      card._patchStackRow = patch;
      probe.remove();
    }
  });
  expect.soft(result.counts).toEqual({ decodes: 0, readbacks: 0, patches: 2 });
  expect.soft(result.synchronousPatches).toBe(2);
  expect.soft(result.settled).toEqual(result.secondUpdate);
  expect.soft(result.liveGradient).toContain('var(--sample-stop)');
  for (const sample of [result.before, result.firstUpdate, result.secondUpdate]) {
    expect.soft(sample.flat).toBe(sample.expected);
    expect.soft(sample.opacity).toBe('0.4');
    expect.soft(sample.palette).toBe(sample.seedAtFifty);
  }
});

scenario('mixed card keeps entity bars and interleaves actual stacks in declaration order', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [{
      name: 'Only stack',
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 30 } }],
    }],
  }, { 'sensor.row': state(50) });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return rows.map(row => ({
      key: row.dataset.barKey,
      kind: row.dataset.barKind,
      entity: row.dataset.entity ?? null,
    }));
  });
  expect(result).toEqual([
    { key: 'entity:0', kind: 'entity', entity: 'sensor.row' },
    { key: 'stack:0', kind: 'stack', entity: null },
  ]);
});

scenario('actual stack Paint presets resolve and update through the dashboard registry', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    let color = '#00ff00';
    let eventCallback = null;
    const connection = {
      connected: true,
      addEventListener() {},
      removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: { house: { fill_style: 'solid', color, opacity: 44 } } },
      }),
      subscribeEvents: async (callback) => { eventCallback = callback; return async () => { eventCallback = null; }; },
      update(nextColor) { color = nextColor; eventCallback?.({ event_type: 'lovelace_updated' }); },
    };
    const config = {
      stacks: [{
        name: 'Preset', mode: 'actual', paint: { preset: 'house' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Generated', value: { fixed: 20 } },
          { name: 'Preset', value: { fixed: 20 }, paint: { preset: 'house' } },
        ],
      }],
    };
    const hass = { states: { 'sensor.mixed': { state: '42', attributes: {} } }, connected: true, connection };
    const card = await window.__sbcpRenderCard({ hass, config });
    const mixed = document.createElement('sensor-bar-card-plus');
    mixed.setConfig({ ...config, bar: { paint: { preset: 'house' } }, entities: ['sensor.mixed'] });
    mixed.hass = hass;
    document.getElementById('mount').appendChild(mixed);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const layer = (host, index) => host.shadowRoot.querySelector(`[data-bar-key="stack:0"] [data-layer="component:${index}"]`);
    const existing = layer(mixed, 1);
    const style = node => node?.getAttribute('style');
    const mixedBar = () => mixed.shadowRoot.querySelector('[data-bar-key="entity:0"] [data-layer="base"]');
    const first = { generated: style(layer(card, 0)), preset: style(layer(card, 1)), mixed: style(existing), base: style(mixedBar()) };
    connection.update('#ff00ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const second = { generated: style(layer(card, 0)), preset: style(layer(card, 1)),
      mixed: style(layer(mixed, 1)), base: style(mixedBar()) };
    return { first, second, reused: existing === layer(mixed, 1) };
  });
  expect(result.first.generated).toContain('oklch(');
  expect(result.first.generated).toContain('opacity:0.44');
  expect(result.first.preset).toMatch(/#00ff00|rgb\(0, 255, 0\)/);
  expect(result.first.preset).toContain('opacity:0.44');
  expect(result.second.generated).not.toBe(result.first.generated);
  expect(result.second.preset).toMatch(/#ff00ff|rgb\(255, 0, 255\)/);
  expect(result.second.preset).toContain('opacity:0.44');
  for (const host of ['mixed', 'base']) {
    expect(result.first[host]).toMatch(/#00ff00|rgb\(0, 255, 0\)/);
    expect(result.second[host]).toMatch(/#ff00ff|rgb\(255, 0, 255\)/);
  }
  expect(result.reused).toBe(true);
});

scenario('generated stack palettes refresh when theme variables change', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    const config = {
      bar: { paint: { color: 'var(--accent-color, #4a9eff)' } },
      stacks: [{
        name: 'Theme', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 40 } }],
      }, {
        name: 'Live CSS', mode: 'actual',
        components: [{ name: 'A', value: { fixed: 40 },
          paint: { fill_style: 'gradient', opacity: 0, gradient_stops: [
            { pos: 0, color: 'var(--accent-color, #4a9eff)' }, { pos: 100, color: '#ffffff' },
          ] } }, { name: 'Generated from gradient', value: { fixed: 20 } }],
      }, {
        name: 'Changing Paint reads', mode: 'actual',
        components: [{ value: { entity: 'sensor.paint_position' }, paint: {
          fill_style: 'bands', solid_fill: true, segments: [
            { from: '0%', to: '50%', color: '#334455' },
            { from: '50%', to: '100%', color: 'var(--paint-position-color, #884422)' },
          ],
        } }],
      }, {
        name: 'Translucent midpoint', mode: 'actual', scale: { min: 0, max: 200 },
        components: [{ value: { fixed: 100 }, paint: {
          fill_style: 'gradient', solid_fill: true, opacity: 40, gradient_stops: [
            { pos: 0, color: 'var(--transparent-stop, transparent)' }, { pos: 50, color: '#0000ffcc' },
          ],
        } }, { value: { fixed: 100 }, paint: {
          fill_style: 'gradient', solid_fill: true, gradient_stops: [
            { pos: 50, color: 'transparent' }, { pos: 100, color: 'rgba(0,0,255,0.7)' },
          ],
        } }],
      }],
    };
    const card = await window.__sbcpRenderCard({
      hass: { states: { 'sensor.paint_position': { state: '20', attributes: {} } } }, config,
    });
    const layer = () => card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]')?.getAttribute('style');
    const live = card.shadowRoot.querySelector('[data-bar-key="stack:1"] [data-layer="component:0"]');
    const liveStyle = live.getAttribute('style');
    const liveBefore = getComputedStyle(live).backgroundImage;
    const gradientSeed = () => card.shadowRoot
      .querySelector('[data-bar-key="stack:1"] [data-layer="component:1"]').getAttribute('style');
    const seedBefore = gradientSeed();
    const translucent = card.shadowRoot.querySelector('[data-bar-key="stack:3"] [data-layer="component:0"]');
    const alphaRamp = card.shadowRoot.querySelector('[data-bar-key="stack:3"] [data-layer="component:1"]');
    const before = layer();
    let patches = 0;
    const patchStack = card._patchStackRow.bind(card);
    card._patchStackRow = (...args) => { patches += 1; return patchStack(...args); };
    document.body.classList.add('sbcp-unrelated-theme-probe');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const unrelatedPatches = patches;
    patches = 0;
    document.documentElement.style.setProperty('--accent-color', '#ff00ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = layer();
    const liveAfter = getComputedStyle(live).backgroundImage;
    const seedAfter = gradientSeed();
    const themePatches = patches;
    card.style.setProperty('--accent-color', '#00bb22');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const cardLocal = layer();
    const surface = card.shadowRoot.querySelector('ha-card');
    surface.style.setProperty('--accent-color', '#0033ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const surfaceLocal = layer();
    surface.style.setProperty('--accent-color', '#cc3300');
    await Promise.resolve();
    card.hass = { states: { 'sensor.paint_position': { state: '160', attributes: {} } } };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const afterReading = layer();
    card._patchStackRow = patchStack;
    document.body.classList.remove('sbcp-unrelated-theme-probe');
    document.documentElement.style.removeProperty('--accent-color');
    return { before, after, unrelatedPatches, themePatches, observer: !!card._themeObserver,
      liveStyle, liveBefore, liveAfter, seedBefore, seedAfter, cardLocal, surfaceLocal, afterReading,
      translucentBackground: translucent.style.backgroundImage, translucentOpacity: translucent.style.opacity,
      alphaRampBackground: alphaRamp.style.backgroundImage };
  });
  expect(result.before).toContain('oklch(');
  expect(result.after).toContain('oklch(');
  expect(result.after).not.toBe(result.before);
  expect(result.liveStyle).toContain('var(--accent-color, #4a9eff)');
  expect(result.liveStyle).toContain('opacity:0');
  expect(result.liveAfter).not.toBe(result.liveBefore);
  expect(result.seedAfter).not.toBe(result.seedBefore);
  expect.soft(result.cardLocal).not.toBe(result.after);
  expect.soft(result.surfaceLocal).not.toBe(result.cardLocal);
  expect.soft(result.afterReading).not.toBe(result.surfaceLocal);
  expect.soft(result.translucentBackground).toMatch(/rgba\(0,\s*0,\s*255,\s*0\.4\)/);
  expect(result.translucentOpacity).toBe('0.4');
  expect(result.alphaRampBackground).toMatch(/rgba\(0,\s*0,\s*255,\s*0\.35\)/);
  expect(result.observer).toBe(true);
  expect(result.unrelatedPatches).toBe(0);
  expect(result.themePatches).toBeGreaterThan(0);
});

scenario('clip and capacity-overflow cues stay visible over full fills', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [
      {
        name: 'Offset', mode: 'actual', scale: { min: 20, max: 100 },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'Below', value: { fixed: 10 } }],
      },
      {
        name: 'Clipped', mode: 'actual', scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
    ],
  }, {});
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const offset = row('stack:0');
    const clipped = row('stack:1');
    const shadow = (rowEl) => getComputedStyle(rowEl.querySelector('.bar-track'), '::after').boxShadow;
    return {
      offsetClipped: offset.dataset.stackClipped,
      offsetCue: !!offset.querySelector('[data-layer="clip-cue:left"]'),
      offsetOverflow: offset.dataset.stackOverflow,
      clippedCue: !!clipped.querySelector('[data-layer="clip-cue:right"]'),
      clippedShadow: shadow(clipped),
      clippedOverflow: clipped.dataset.stackOverflow,
    };
  });
  expect(result.offsetClipped).toBe('positive');
  expect(result.offsetCue).toBe(true);
  expect(result.clippedCue).toBe(true);
  expect(result.clippedShadow).not.toBe('none');
  expect(result.clippedOverflow).toBe('positive');
});

scenario('explicit stack actions dispatch while implicit more-info stays disabled', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      { name: 'Navigate', mode: 'actual', tap_action: { action: 'navigate', navigation_path: '/x' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
      { name: 'More info', mode: 'actual', tap_action: { action: 'more-info', entity: 'sensor.row' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
      { name: 'Inert', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
    ],
  }, { 'sensor.row': state(50) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const press = async (key) => {
      window.__lastHassAction = null;
      const target = row(key);
      target.focus();
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
      await new Promise(resolve => requestAnimationFrame(resolve));
      return window.__lastHassAction;
    };
    const navigate = await press('stack:0');
    const moreInfo = await press('stack:1');
    const inertRole = row('stack:2').getAttribute('role');
    const inert = await press('stack:2');
    return { navigate, moreInfo, inertRole, inert };
  });
  expect(result.navigate?.detail?.action).toBe('tap');
  expect(result.navigate?.detail?.config?.tap_action).toMatchObject({ action: 'navigate', navigation_path: '/x' });
  expect(result.moreInfo?.detail?.config?.tap_action).toMatchObject({ action: 'more-info', entity: 'sensor.row' });
  expect(result.inertRole).toBeNull();
  expect(result.inert).toBeNull();
});

scenario('stack Target and generic label entity changes patch immediately', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [{
      name: 'Markers', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      target: { when_above: { at: { entity: 'sensor.target' } } },
      markers: [{ at: 25, label: { show: true, text: 'Low', entity: 'sensor.label' } }],
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, {
    'sensor.target': state(60),
    'sensor.label': state(10),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const target = () => card.shadowRoot.querySelector('[data-bar-key="stack:0"] .target-marker')?.getAttribute('style');
    const label = () => card.shadowRoot.querySelector('[data-bar-key="stack:0"] .generic-value-label')?.textContent.trim();
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const targetState = card._hass.states['sensor.target'];
    const labelState = card._hass.states['sensor.label'];
    const first = { target: target(), label: label() };
    card.hass = { states: {
      'sensor.target': { state: '80', attributes: {} },
      'sensor.label': labelState,
    } };
    await frame();
    const afterTarget = { target: target(), label: label() };
    card.hass = { states: {
      'sensor.target': { state: '80', attributes: {} },
      'sensor.label': { state: '30', attributes: { unit_of_measurement: 'u' } },
    } };
    await frame();
    void targetState;
    return { first, afterTarget, afterLabel: { target: target(), label: label() } };
  });
  expect(result.first.target).toMatch(/left:\s*60%/);
  expect(result.first.label).toContain('10');
  expect(result.afterTarget.target).toMatch(/left:\s*80%/);
  expect(result.afterTarget.label).toContain('10');
  expect(result.afterLabel.label).toContain('30');
});

scenario('a one-source change patches only the affected bars', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      { name: 'Watched', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { entity: 'sensor.a' } }] },
      { name: 'Fixed', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'B', value: { fixed: 20 } }] },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.a': state(30),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const rowState = card._hass.states['sensor.row'];
    const counts = { stack: {}, entity: 0 };
    const patchStack = card._patchStackRow.bind(card);
    const patchRow = card._patchRow.bind(card);
    card._patchStackRow = (row, bar, ...rest) => {
      counts.stack[bar.key] = (counts.stack[bar.key] ?? 0) + 1;
      return patchStack(row, bar, ...rest);
    };
    card._patchRow = (row, config, ...rest) => {
      counts.entity += 1;
      return patchRow(row, config, ...rest);
    };
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const aStateUpdated = { state: '40', attributes: {} };
    card.hass = { states: {
      'sensor.row': rowState,
      'sensor.a': aStateUpdated,
    } };
    await frame();
    const afterStack = { ...counts.stack };
    const entityAfterStack = counts.entity;
    counts.stack = {};
    counts.entity = 0;
    card.hass = { states: {
      'sensor.row': { state: '60', attributes: {} },
      'sensor.a': aStateUpdated,
    } };
    await frame();
    return { afterStack, entityAfterStack, afterEntity: { ...counts.stack }, entityAfterEntity: counts.entity };
  });
  expect(result.afterStack).toEqual({ 'stack:0': 1 });
  expect(result.entityAfterStack).toBe(0);
  expect(result.afterEntity).toEqual({});
  expect(result.entityAfterEntity).toBe(1);
});

scenario('runtime geometry diagnostics are path-scoped, replaced and cleared on recovery', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [{
      name: 'Scale', mode: 'actual', scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, {});
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const stack = card._config.stacks[0];
    const layers = () => card.shadowRoot.querySelectorAll('[data-bar-key="stack:0"] [data-layer^="component:"]').length;
    const geometryWarnings = () => card._diagnostics.warnings.filter((warning) => (
      warning.code === 'stacks.geometry.numeric_overflow'
    ));
    const original = stack.scale;
    stack.scale = {
      min: { fixed: -Number.MAX_VALUE }, max: { fixed: Number.MAX_VALUE }, direction: 'normal',
    };
    card._stackViewCache = new WeakMap();
    card._update();
    card._stackViewCache = new WeakMap();
    card._update();
    const failing = geometryWarnings().map((warning) => ({ code: warning.code, path: warning.path }));
    const failingLayers = layers();
    stack.scale = original;
    card._stackViewCache = new WeakMap();
    card._update();
    return {
      failing,
      failingLayers,
      recovered: geometryWarnings().length,
      recoveredLayers: layers(),
    };
  });
  expect(result.failing).toEqual([{ code: 'stacks.geometry.numeric_overflow', path: 'stacks[0].geometry' }]);
  expect(result.failingLayers).toBe(0);
  expect(result.recovered).toBe(0);
  expect(result.recoveredLayers).toBeGreaterThan(0);
});

scenario('dirty-row patches preserve unrelated runtime diagnostics', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [
      { entity: 'sensor.a', peak: { enabled: true, window: '24h', window_entity: 'input_select.period_a' } },
      { entity: 'sensor.b', peak: { enabled: true, window: '24h', window_entity: 'input_select.period_b' } },
    ],
    stacks: [{
      name: 'Target', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
      target: { when_above: { at: { fixed: 10 } }, when_below: { at: { fixed: 20 } } },
    }],
  }, {
    'sensor.a': state(10),
    'sensor.b': state(20),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const snapshot = () => ({
      history: [...card._historyDiagnostics.values()].flat().map(item => item.code),
      stackTargets: card._diagnostics.warnings
        .filter(item => item.path === 'stacks[0].target').map(item => item.code),
      messages: [...card.shadowRoot.querySelectorAll('.sbcp-message')].map(item => item.textContent.trim()),
    });
    const initial = snapshot();
    // Change only the second ordinary bar.
    card.hass = { states: { ...card._hass.states, 'sensor.b': { state: '25', attributes: {} } } };
    await frame();
    const afterDirtyPatch = snapshot();
    // sensor.a disappears: its diagnostics leave with the row, others stay.
    const withoutA = { ...card._hass.states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await frame();
    const afterPresenceLoss = snapshot();
    // sensor.a returns: its own warning is rebuilt on arrival.
    card.hass = { states: { ...card._hass.states, 'sensor.a': { state: '10', attributes: {} } } };
    await frame();
    const afterArrival = snapshot();
    // Only sensor.a's helper becomes valid.
    card.hass = { states: { ...card._hass.states, 'input_select.period_a': { state: '24h', attributes: {} } } };
    await frame();
    const afterRecovery = snapshot();
    return { initial, afterDirtyPatch, afterPresenceLoss, afterArrival, afterRecovery };
  });
  const helperWarnings = snapshot => snapshot.history
    .filter(code => code === 'history.window_helper.unavailable').length;
  expect(helperWarnings(result.initial)).toBe(2);
  expect(result.initial.stackTargets).toEqual(['target.invalid_ordering']);
  expect(helperWarnings(result.afterDirtyPatch)).toBe(2);
  expect(result.afterDirtyPatch.stackTargets).toEqual(['target.invalid_ordering']);
  expect(result.afterDirtyPatch.messages.some(text => text.includes('Dropdown Helper'))).toBe(true);
  expect(helperWarnings(result.afterPresenceLoss)).toBe(1);
  expect(result.afterPresenceLoss.stackTargets).toEqual(['target.invalid_ordering']);
  expect(result.afterPresenceLoss.messages.some(text => text.includes('sensor.a'))).toBe(false);
  expect(helperWarnings(result.afterArrival)).toBe(2);
  expect(result.afterArrival.stackTargets).toEqual(['target.invalid_ordering']);
  expect(helperWarnings(result.afterRecovery)).toBe(1);
  expect(result.afterRecovery.stackTargets).toEqual(['target.invalid_ordering']);
});

scenario('presence changes patch each needed row exactly once', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }],
    stacks: [{
      name: 'Stack', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, { 'sensor.a': state(10) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const counts = { entity: {}, stack: {} };
    const patchRow = card._patchRow.bind(card);
    const patchStack = card._patchStackRow.bind(card);
    card._patchRow = (row, config, ...rest) => {
      const key = `entity:${card._config.entities.indexOf(config)}`;
      counts.entity[key] = (counts.entity[key] ?? 0) + 1;
      return patchRow(row, config, ...rest);
    };
    card._patchStackRow = (row, bar, ...rest) => {
      counts.stack[bar.key] = (counts.stack[bar.key] ?? 0) + 1;
      return patchStack(row, bar, ...rest);
    };
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // sensor.b arrives while sensor.a is also dirty.
    card.hass = { states: { 'sensor.a': { state: '11', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } } };
    await frame();
    const arrival = { entity: { ...counts.entity }, stack: { ...counts.stack } };
    counts.entity = {};
    counts.stack = {};
    // sensor.a disappears; sensor.b keeps its current state object.
    card.hass = { states: { 'sensor.b': card._hass.states['sensor.b'] } };
    await frame();
    const removal = { entity: { ...counts.entity }, stack: { ...counts.stack } };
    return { arrival, removal };
  });
  expect(result.arrival).toEqual({ entity: { 'entity:0': 1, 'entity:1': 1 }, stack: {} });
  expect(result.removal).toEqual({ entity: {}, stack: {} });
});

scenario('ordinary-only Cards install no theme observer', async ({ page, source }) => {
  await mountCard(page, source, { entities: [{ entity: 'sensor.row' }] }, { 'sensor.row': state(50) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    let patches = 0;
    const patchRow = card._patchRow.bind(card);
    card._patchRow = (...args) => { patches += 1; return patchRow(...args); };
    document.body.classList.add('sbcp-theme-probe');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const observed = { observer: !!card._themeObserver, frame: !!card._themeFrame, patches };
    document.body.classList.remove('sbcp-theme-probe');
    return observed;
  });
  expect(result.observer).toBe(false);
  expect(result.frame).toBe(false);
  expect(result.patches).toBe(0);
});

scenario('Card presets and component preset:null resolve before palette sampling', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const connection = {
      connected: true,
      addEventListener() {}, removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: { house: { fill_style: 'solid', color: '#00ff00', opacity: 40 } } },
      }),
      subscribeEvents: async () => async () => {},
    };
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      bar: { paint: { preset: 'house' } },
      stacks: [
        {
          name: 'Inherited', mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [{ name: 'Generated', value: { fixed: 40 } }],
        },
        {
          name: 'OptOut', mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [
            { name: 'Manual', value: { fixed: 20 }, paint: { preset: null, color: '#123456' } },
            { name: 'Generated', value: { fixed: 20 } },
          ],
        },
      ],
    });
    card.hass = { states: {}, connected: true, connection };
    mount.append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const layer = (key, index) => card.shadowRoot
      .querySelector(`[data-bar-key="${key}"] [data-layer="component:${index}"]`)?.getAttribute('style') ?? '';
    const hue = (style) => {
      const match = /oklch\([^)]*\s([\d.]+)\)/.exec(style);
      return match ? Number(match[1]) : null;
    };
    const inherited = layer('stack:0', 0);
    const manual = layer('stack:1', 0);
    const generated = layer('stack:1', 1);
    return { inherited, inheritedHue: hue(inherited), manual, generated };
  });
  expect(result.inheritedHue).toBeGreaterThan(100);
  expect(result.inheritedHue).toBeLessThan(180);
  expect(result.inherited).toContain('opacity:0.4');
  expect(result.manual).toContain('#123456');
  expect(result.manual).not.toContain('opacity:0.4');
  expect(result.generated).toContain('opacity:0.4');
});

scenario('a stack palette refreshes on reconnect after a detached theme change', async ({ page, source }) => {
  await page.goto(harness(source));
  const config = {
    bar: { paint: { color: 'var(--accent-color, #4a9eff)' } },
    stacks: [{
      name: 'Theme', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 40 } }],
    }, {
      name: 'Named colours', mode: 'actual', scale: { min: 0, max: 100 },
      components: [{ value: { fixed: 100 }, paint: {
        fill_style: 'gradient', solid_fill: true, gradient_stops: [
          { pos: 0, color: 'red' }, { pos: 100, color: 'blue' },
        ],
      } }],
    }],
  };
  const result = await page.evaluate(async config => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const card = document.createElement('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const wrapper = document.createElement('div');
    wrapper.attachShadow({ mode: 'open' });
    const slot = document.createElement('slot');
    wrapper.shadowRoot.append(slot);
    wrapper.append(card);
    card.setConfig(config);
    card.hass = { states: {} };
    const layer = card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]');
    const detached = layer.getAttribute('style');
    mount.append(wrapper);
    // Theme styles can become available in the composed tree after the
    // connected callback runs, without changing an observed attribute.
    const localTheme = document.createElement('style');
    localTheme.textContent = '::slotted(*) { --accent-color: #00bb22; }';
    wrapper.shadowRoot.prepend(localTheme);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = layer.getAttribute('style');
    const namedBackground = card.shadowRoot
      .querySelector('[data-bar-key="stack:1"] [data-layer="component:0"]').style.backgroundImage;
    wrapper.style.setProperty('--accent-color', '#f0d010');
    await Promise.resolve();
    const framePending = card._themeFrame !== null;
    wrapper.remove();
    const stopped = card._themeFrame === null && card._themeObserver === null;
    localTheme.textContent = '::slotted(*) { --accent-color: #ff00ff; }';
    card.hass = { states: {} };
    mount.append(wrapper);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = layer.getAttribute('style');
    const sameLayer = layer === card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]');
    const observer = !!card._themeObserver;
    return { detached, before, after, observer, framePending, stopped, sameLayer, namedBackground };
  }, config);
  expect.soft(result.before).not.toBe(result.detached);
  expect(result.before).toContain('oklch(');
  expect(result.after).toContain('oklch(');
  expect(result.after).not.toBe(result.before);
  expect(result.observer).toBe(true);
  expect(result.framePending).toBe(true);
  expect(result.stopped).toBe(true);
  expect(result.sameLayer).toBe(true);
  expect(result.namedBackground).toMatch(/rgb\(128,\s*0,\s*128\)/);
});

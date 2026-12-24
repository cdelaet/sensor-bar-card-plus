const { test, expect } = require('./visual-test.cjs');

const state = (value, attributes = {}) => ({ state: String(value), attributes });
const entity = 'sensor.power';
async function mount(page, options = {}) {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(options => window.__sbcpRenderFeature({
    context: { entity_id: 'sensor.power' }, states: { 'sensor.power': { state: '70', attributes: { friendly_name: 'Power', unit_of_measurement: 'W' } } },
    ...options,
  }), options);
}
const feature = page => page.locator('sensor-bar-card-plus-feature').first();

for (const source of ['src', 'dist']) {
  test(`Unit Attributes update both hosts independently of the numeric reading (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    const readings = await page.evaluate(async () => {
      const config = {
        formatting: { unit: { entity: { id: 'sensor.meter', attribute: 'symbol' }, fixed: 'Wh' } },
        target: { at: 55, label: { show: true } }, bar: { animated: false },
      };
      const states = { 'sensor.power': window.__sbcpCreateState(30, { unit_of_measurement: 'W' }) };
      await window.__sbcpRenderCard({ config: { ...config, entity: 'sensor.power' }, states });
      await window.__sbcpRenderFeature({ config, states, context: { entity_id: 'sensor.power' } });
      const card = document.querySelector('sensor-bar-card-plus');
      const tile = document.querySelector('sensor-bar-card-plus-feature');
      const results = [];
      for (const [state, symbol] of [['on', 'kWh'], ['on', 'MWh'], ['unavailable', 'kWh'], ['on', 'J']]) {
        card.hass = tile.hass = { states: { ...states, 'sensor.meter': { state, attributes: { symbol } } } };
        await tile.updateComplete;
        const label = tile.shadowRoot.querySelector('[data-state="numeric"]').getAttribute('aria-label');
        results.push([card.shadowRoot.querySelector('.row .unit').textContent.trim(), label]);
      }
      return results;
    });
    expect(readings).toEqual(['kWh', 'MWh', 'Wh', 'J'].map(unit => [
      unit, expect.stringContaining(`30 ${unit}. Range 0 to 100 ${unit}. Target at 55 ${unit}`),
    ]));
  });

  test(`Card registry updates reconcile owner and consumer Messages without duplicates (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    await page.evaluate(async () => {
      window.history.replaceState({}, '', '/dashboard-paint/view');
      const configs = [
        { type: 'custom:sensor-bar-card-plus', entity: 'sensor.power',
          preset_library: { paint: { Thermal: { fill_style: 'solid', color: '#ff0000' }, Energy: { color: '#00ff00' } } },
          bar: { paint: { preset: 'Thermal' } } },
        { type: 'custom:sensor-bar-card-plus', entity: 'sensor.power',
          preset_library: { paint: { Thermal: { fill_style: 'solid', color: '#0000ff' }, Sunset: { color: '#ffaa00' } } } },
        { type: 'custom:sensor-bar-card-plus', entity: 'sensor.power' },
      ];
      window.__paintDashboard = { views: [{ cards: structuredClone(configs) }] };
      window.__paintRegistryFetches = 0;
      const connection = {
        connected: true,
        sendMessagePromise: async () => { window.__paintRegistryFetches += 1; return structuredClone(window.__paintDashboard); },
        subscribeEvents: async callback => { window.__paintRegistryListener = callback; return () => {}; },
        addEventListener() {}, removeEventListener() {},
      };
      const hass = { connected: true, connection, states: { 'sensor.power': window.__sbcpCreateState(42) } };
      const mount = document.querySelector('#mount');
      window.__paintCards = configs.map(config => {
        const card = document.createElement('sensor-bar-card-plus');
        card.setConfig(config);
        mount.append(card);
        card.hass = hass;
        return card;
      });
    });

    const card = index => page.locator('sensor-bar-card-plus').nth(index);
    const messages = index => card(index).locator('.sbcp-messages');
    const warningCount = index => messages(index).locator('.sbcp-message-count[data-severity="warning"] span:last-child');
    await expect(messages(0).locator('.sbcp-message')).toHaveCount(2);
    await expect(messages(1).locator('.sbcp-message')).toHaveCount(1);
    await expect(messages(2)).toBeHidden();
    await expect(messages(0)).toContainText('defined by 2 Cards');
    await expect(messages(0)).toContainText('defined more than once in this dashboard and cannot be used');
    await expect(messages(1)).toContainText('defined by 2 Cards');
    await expect(warningCount(0)).toHaveText('2');
    await expect(warningCount(1)).toHaveText('1');
    await expect(messages(0).locator('.sbcp-disclosure-panel')).toBeHidden();

    for (let update = 0; update < 2; update += 1) {
      const fetchCount = await page.evaluate(() => window.__paintRegistryFetches);
      await page.evaluate(() => window.__paintRegistryListener?.({ event_type: 'lovelace_updated' }));
      await expect.poll(() => page.evaluate(() => window.__paintRegistryFetches)).toBeGreaterThan(fetchCount);
      await expect(messages(0).locator('.sbcp-message')).toHaveCount(2);
      await expect(messages(1).locator('.sbcp-message')).toHaveCount(1);
      await expect(warningCount(0)).toHaveText('2');
    }

    const fetchCount = await page.evaluate(() => window.__paintRegistryFetches);
    await page.evaluate(() => {
      const cardB = window.__paintCards[1];
      cardB.setConfig({ type: 'custom:sensor-bar-card-plus', entity: 'sensor.power' });
      window.__paintDashboard = { views: [{ cards: [
        structuredClone(window.__paintCards[0]._actionConfig),
        structuredClone(window.__paintCards[1]._actionConfig),
        structuredClone(window.__paintCards[2]._actionConfig),
      ] }] };
      window.__paintRegistryListener?.({ event_type: 'lovelace_updated' });
    });
    await expect.poll(() => page.evaluate(() => window.__paintRegistryFetches)).toBeGreaterThan(fetchCount);
    await expect.poll(() => card(0).evaluate(element => element._paintPresetRegistry.conflicts)).toEqual({});
    await expect.poll(() => card(0).evaluate(element => element._paintPresetDiagnostics)).toEqual([]);
    await expect(messages(0).locator('.sbcp-message')).toHaveCount(0);
    await expect(messages(1).locator('.sbcp-message')).toHaveCount(0);
    await expect(messages(0)).toBeHidden();

    // The settings-only Card must keep its own runtime warning across registry release and rejoin.
    await card(2).evaluate(element => element.setConfig({
      entity: 'sensor.power',
      target: { when_above: { at: 'sensor.power' }, when_below: { at: 50 } },
    }));
    await expect(messages(2)).toContainText('Lower Target threshold is greater');
    await card(2).evaluate(element => {
      const parent = element.parentNode;
      element.remove();
      parent.append(element);
    });
    await expect(messages(2)).toContainText('Lower Target threshold is greater');
    await card(2).evaluate(element => {
      element.hass = { ...element._hass, states: { 'sensor.power': window.__sbcpCreateState(70) } };
    });
    await expect(messages(2).locator('.sbcp-message')).toHaveCount(0);
  });
}

test('Direction visual: standalone and Card Feature rendering stay in parity', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  const config = {
    scale: { min: 0, max: 100, direction: 'reverse' },
    bar: { fill_style: 'bands', direction: 'reverse', animated: false, segments: [
      { from: 0, to: 50, color: '#16a34a' }, { from: 50, to: 100, color: '#dc2626' },
    ] },
    target: { at: 55 },
    markers: [{ at: 15, lane: 'above', shape: 'diamond' }],
  };
  await page.evaluate(async config => {
    const states = { 'sensor.power': window.__sbcpCreateState(30, { friendly_name: 'Power', unit_of_measurement: 'W' }) };
    await window.__sbcpRenderCard({ width: 640, config: { ...config, entities: [{ entity: 'sensor.power' }] }, states });
    await window.__sbcpRenderFeature({ config, states, context: { entity_id: 'sensor.power' }, width: 390, height: 42, position: 'bottom' });
  }, config);
  await page.evaluate(() => {
    const mount = document.querySelector('#mount');
    const card = mount.querySelector('sensor-bar-card-plus');
    const host = mount.querySelector('.feature-host');
    host.style.width = '390px';
    for (const [element, label] of [[card, 'Standalone'], [host, 'Card Feature']]) {
      const heading = document.createElement('h3');
      heading.textContent = label;
      heading.style.cssText = 'margin:12px 0 4px 164px;font:600 14px system-ui;color:#cbd5e1';
      element.before(heading);
    }
    host.style.marginLeft = '164px';
  });
  const result = await page.evaluate(() => {
    const read = root => {
      return {
        clip: root.querySelector('.bar-fill-reveal').style.clipPath,
        paint: getComputedStyle(root.querySelector('[data-layer="base"]')).backgroundImage,
        target: root.querySelector('.target-marker').style.left,
        reference: root.querySelector('.generic-marker').style.left,
        trackWidth: root.querySelector('.bar-track').getBoundingClientRect().width,
      };
    };
    return {
      card: read(document.querySelector('sensor-bar-card-plus').shadowRoot),
      feature: read(document.querySelector('sensor-bar-card-plus-feature').shadowRoot),
    };
  });
  expect(result.card).toEqual(result.feature);
  expect(result.card.clip).toContain('70%');
  expect(result.card.target).toBe('45%');
  expect(result.card.reference).toBe('85%');
  await expect(page.locator('#mount')).toHaveScreenshot('direction-card-feature-parity.png');
});

for (const [width, height, position] of [[640, 42, 'bottom'], [96, 24, 'inline']]) {
  test(`band_gradient with named Segment colors paints the same as standalone in ${position} placement`, async ({ page }) => {
    await page.goto('/tests/visual/fixtures/harness.html');
    const config = {
      scale: { min: { fixed: 0 }, max: { fixed: 100 } },
      bar: { fill_style: 'band_gradient', animated: false, segments: [
        { from: 0, to: 30, color: 'green' },
        { from: 30, to: 70, color: 'orange' },
        { from: 70, to: 100, color: 'red' },
      ] },
    };
    await page.evaluate(async ({ config, width, height, position }) => {
      const states = { 'sensor.power': window.__sbcpCreateState(42.7) };
      await window.__sbcpRenderCard({ config: { ...config, entities: [{ entity: 'sensor.power' }] }, states });
      await window.__sbcpRenderFeature({ config, states, context: { entity_id: 'sensor.power' }, width, height, position });
    }, { config, width, height, position });

    const expectedPaint = 'linear-gradient(to right, rgb(0, 128, 0) 0%, rgb(255, 165, 0) 50%, rgb(255, 0, 0) 100%)';
    const card = page.locator('sensor-bar-card-plus');
    for (const element of [feature(page), card]) {
      const paint = element.locator('[data-layer="base"]');
      await expect(paint).toBeVisible();
      await expect(paint).toHaveCSS('background-image', expectedPaint);
      await expect(paint).toHaveCSS('opacity', '1');
      const clip = await element.locator('.bar-fill-reveal').evaluate(node => node.style.clipPath);
      expect(clip).toContain('57.3%');
    }
    const size = await feature(page).locator('[data-layer="base"]').evaluate(node => {
      const rect = node.getBoundingClientRect();
      return [rect.width, rect.height];
    });
    expect(size).toEqual([width, height]);

    // Exercise both adapters' patch paths as well as their initial rendering.
    await page.evaluate(async () => {
      const states = { 'sensor.power': window.__sbcpCreateState(65.2) };
      document.querySelector('sensor-bar-card-plus').hass = { states };
      const feature = document.querySelector('sensor-bar-card-plus-feature');
      feature.hass = { states };
      await feature.updateComplete;
    });
    for (const element of [feature(page), card]) {
      await expect(element.locator('[data-layer="base"]')).toHaveCSS('background-image', expectedPaint);
      const reveal = element.locator('.bar-fill-reveal');
      await expect.poll(() => reveal.evaluate(node => {
        const clip = /^inset\(0px ([\d.]+)% 0px 0% round 6px\)$/.exec(getComputedStyle(node).clipPath);
        return clip ? Number(clip[1]).toFixed(4) : getComputedStyle(node).clipPath;
      })).toBe('34.8000');
    }
  });
}

for (const fillStyle of ['solid', 'bands', 'soft_bands', 'gradient', 'band_gradient']) {
  test(`feature reuses ${fillStyle} paint and Segment coordinates without standalone content`, async ({ page }) => {
    await mount(page, { config: {
      bar: { fill_style: fillStyle, color: '#abcdef', animated: false,
        gradient_stops: [{ pos: 0, color: '#ff0000' }, { pos: 100, color: '#0000ff' }],
        segments: [{ from: 0, to: 40, color: '#ff0000' }, { from: 40, to: 100, color: '#0000ff' }] },
      target: { at: 75, label: { show: true } },
      markers: [{ at: '25%', shape: 'pin', label: { show: true } }],
      title: 'Excluded', layout: { label: { position: 'hero' } },
    } });
    const result = await feature(page).evaluate(element => {
      const root = element.shadowRoot;
      const track = root.querySelector('.bar-track');
      return {
        height: track.getBoundingClientRect().height,
        width: track.getBoundingClientRect().width,
        paint: getComputedStyle(root.querySelector('[data-layer="base"]')).backgroundImage,
        clip: root.querySelector('.bar-fill-reveal').style.clipPath,
        target: getComputedStyle(root.querySelector('.target-marker')).left,
        reference: getComputedStyle(root.querySelector('.generic-marker')).left,
        label: root.querySelector('#surface').getAttribute('aria-label'),
        excluded: root.querySelectorAll('ha-card, ha-icon, .row, .hero-header, .bar-inner-label, .target-value-label, .generic-value-label').length,
      };
    });
    expect(result.height).toBe(32); // Configured below-label lane reserves 10px.
    expect(result.width).toBe(640);
    expect(result.paint).toContain('linear-gradient');
    if (fillStyle === 'solid') expect(result.paint).toContain('rgb(171, 205, 239)');
    else expect(result.paint).toContain('rgb(255, 0, 0)');
    if (fillStyle === 'bands') expect(result.paint).toContain('40%');
    expect(result.clip).toContain('30%');
    expect(result.target).toBe('480px');
    expect(result.reference).toBe('160px');
    expect(result.label).toContain('Power (sensor.power): 70 W');
    expect(result.label).toContain('Range 0 to 100 W');
    expect(result.excluded).toBe(0);
  });
}

for (const order of [
  ['config', 'hass', 'context', 'color', 'position'],
  ['context', 'color', 'position', 'hass', 'config'],
  ['hass', 'config', 'position', 'context', 'color'],
]) {
  test(`public feature inputs reconcile in order ${order.join(' → ')}`, async ({ page }) => {
    await mount(page, { order, separateUpdates: true, color: '#ff00ff', position: 'inline' });
    await expect(feature(page).locator('#surface')).toHaveAttribute('data-state', 'numeric');
    await expect(feature(page).locator('#bar')).toBeVisible();
    expect(await feature(page).evaluate(element => [element.color, element.position])).toEqual(['#ff00ff', 'inline']);
  });
}

for (const [width, height, position] of [[640, 42, 'bottom'], [96, 24, 'inline'], [64, 16, 'inline'], [0, 24, 'inline']]) {
  test(`feature fits ${width}px × ${height}px ${position} placement and recovers after resize`, async ({ page }) => {
    await mount(page, { width, height, position, config: {
      bar: { needle: true, animated: false }, target: { at: 100 },
      peak: { enabled: true }, floor: { enabled: true }, markers: [{ at: '0%', shape: 'circle' }],
    } });
    const result = await feature(page).evaluate(async element => {
      const track = element.shadowRoot.querySelector('.bar-track');
      const needle = element.shadowRoot.querySelector('.needle-marker');
      const before = [track.getBoundingClientRect().width, track.getBoundingClientRect().height];
      element.parentElement.style.width = '240px';
      element.parentElement.style.setProperty('--feature-height', '32px');
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return {
        before, after: [track.getBoundingClientRect().width, track.getBoundingClientRect().height],
        persistent: track === element.shadowRoot.querySelector('.bar-track') && needle === element.shadowRoot.querySelector('.needle-marker'),
        overflow: getComputedStyle(track).overflow,
        scrollWidth: element.parentElement.scrollWidth,
        needle: parseFloat(getComputedStyle(needle).left),
      };
    });
    expect(result.before).toEqual([width, height]);
    expect(result.after).toEqual([240, 32]);
    expect(result.persistent).toBe(true);
    expect(result.overflow).toBe('hidden');
    expect(result.scrollWidth).toBe(240);
    expect(result.needle).toBeCloseTo(168);
  });
}

test('explicit numeric override works on a switch and in area context', async ({ page }) => {
  await mount(page, { context: { entity_id: 'switch.pump' }, config: { entity }, states: { [entity]: state(42), 'switch.pump': state('on') } });
  const result = await feature(page).evaluate(async element => {
    const track = element.shadowRoot.querySelector('.bar-track');
    element.context = { area_id: 'kitchen' };
    await element.updateComplete;
    const explicit = element._row.numericValue;
    const persistent = element.shadowRoot.querySelector('.bar-track') === track;
    element.setConfig({});
    await element.updateComplete;
    const unconfigured = element.shadowRoot.querySelector('#status').textContent;
    element.context = { entity_id: 'sensor.power' };
    await element.updateComplete;
    return { explicit, persistent, unconfigured, inherited: element._row.numericValue, savedEntity: element._config.entity };
  });
  expect(result).toEqual({ explicit: 42, persistent: true, unconfigured: 'Configure an entity', inherited: 42, savedEntity: undefined });
});

for (const value of ['unknown', 'unavailable', 'on', 'missing']) {
  test(`feature hides misleading paint for ${value} and recovers with stable nodes`, async ({ page }) => {
    await mount(page, { config: { bar: { needle: true }, peak: { enabled: true } } });
    const result = await feature(page).evaluate(async (element, value) => {
      const track = element.shadowRoot.querySelector('.bar-track');
      element.hass = { states: value === 'missing' ? {} : { 'sensor.power': { state: value, attributes: { unit_of_measurement: 'W' } } } };
      await element.updateComplete;
      const invalid = {
        hidden: element.shadowRoot.querySelector('#bar').hidden,
        status: element.shadowRoot.querySelector('#status').textContent,
        label: element.shadowRoot.querySelector('#surface').getAttribute('aria-label'),
      };
      element.hass = { states: { 'sensor.power': { state: '25', attributes: {} } } };
      await element.updateComplete;
      return {
        invalid, numeric: element._row.numericValue,
        visible: !element.shadowRoot.querySelector('#bar').hidden,
        persistent: track === element.shadowRoot.querySelector('.bar-track'),
        initialMotion: getComputedStyle(element.shadowRoot.querySelector('.needle-marker')).transitionDuration,
      };
    }, value);
    expect(result.invalid.hidden).toBe(true);
    expect(result.invalid.status).toBe(value === 'missing' ? 'Entity not found' : value === 'on' ? 'on' : '? W');
    expect(result.invalid.label).toContain(entity);
    expect(result.invalid.label).toContain(result.invalid.status);
    expect(result.numeric).toBe(25);
    expect(result.visible).toBe(true);
    expect(result.persistent).toBe(true);
    expect(result.initialMotion).toBe('0s');
  });
}

test('Baseline, Target overlay, Needle suppression and source recovery use shared geometry', async ({ page }) => {
  await mount(page, { config: {
    scale: { min: -20, max: 20 }, baseline: { at: { entity: 'sensor.baseline' }, below: { color: '#ff0000' } },
    bar: { needle: true, animated: false }, target: { at: 5, when_exceeded: { fill_color: '#00ff00' } },
  }, states: { [entity]: state(10), 'sensor.baseline': state(0) } });
  const result = await feature(page).evaluate(async element => {
    const root = element.shadowRoot;
    const before = {
      clip: getComputedStyle(root.querySelector('.bar-fill-reveal')).clipPath,
      baseline: getComputedStyle(root.querySelector('.baseline-indicator')).left,
      needle: root.querySelector('.needle-marker') !== null,
      overlay: root.querySelector('[data-layer="above-target"]').style.clipPath,
    };
    element.hass = { states: { 'sensor.power': { state: '-10', attributes: {} }, 'sensor.baseline': { state: 'unknown', attributes: {} } } };
    await element.updateComplete;
    const unresolvedNeedle = getComputedStyle(root.querySelector('.needle-marker')).display;
    element.hass = { states: { 'sensor.power': { state: '-10', attributes: {} }, 'sensor.baseline': { state: '0', attributes: {} } } };
    await element.updateComplete;
    return { before, unresolvedNeedle, after: getComputedStyle(root.querySelector('.bar-fill-reveal')).clipPath, needleSuppressed: !root.querySelector('.needle-marker') };
  });
  expect(result.before.clip).toContain('25% 0px 50%');
  expect(result.before.baseline).toBe('320px');
  expect(result.before.needle).toBe(false);
  expect(result.before.overlay).toContain('62.5%');
  expect(result.unresolvedNeedle).toBe('block');
  expect(result.after).toContain('50% 0px 25%');
  expect(result.needleSuppressed).toBe(true);
});

test('coexisting hosts share history while keeping feature scale state independent', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    const fixture = window.__sbcpHistoryFixture({ 'sensor.power': window.__sbcpCreateState(80), 'sensor.min': window.__sbcpCreateState(0), 'sensor.max': window.__sbcpCreateState(100) });
    window.historyFixture = fixture;
    await window.__sbcpRenderCard({ config: { entity: 'sensor.power', peak: { enabled: true }, floor: { enabled: true } }, hass: fixture.hass });
    const config = { entity: 'sensor.power', bar: { animated: false }, peak: { enabled: true }, floor: { enabled: true },
      scale: { min: { entity: 'sensor.min' }, max: { entity: 'sensor.max' } } };
    await window.__sbcpRenderFeature({ config, hass: fixture.hass });
    await window.__sbcpRenderFeature({ config, hass: { ...fixture.hass, states: { ...fixture.hass.states, 'sensor.min': window.__sbcpCreateState(-20), 'sensor.max': window.__sbcpCreateState(60) } } });
  });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('sensor-bar-card-plus-feature')].every(el => el.shadowRoot.querySelector('#surface')?.getAttribute('aria-label')?.includes('Peak at 80')))).toBe(true);
  expect(await page.evaluate(() => window.historyFixture.subscriptions)).toBe(1);
  expect(await page.evaluate(() => window.historyFixture.requests.length)).toBeGreaterThan(0);
  await page.evaluate(async () => {
    window.historyFixture.update('sensor.power', 40);
    const next = { ...window.historyFixture.hass, states: { ...window.historyFixture.hass.states, 'sensor.min': window.__sbcpCreateState(90), 'sensor.max': window.__sbcpCreateState(10) } };
    for (const el of document.querySelectorAll('sensor-bar-card-plus-feature')) el.hass = next;
  });
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('sensor-bar-card-plus-feature')].every(el => {
    const label = el.shadowRoot.querySelector('#surface')?.getAttribute('aria-label');
    return label?.includes('Peak at 80') && label.includes('Floor at 40');
  }))).toBe(true);
  const features = page.locator('sensor-bar-card-plus-feature');
  await expect(features.nth(0).locator('.peak-marker')).toHaveCSS('left', '512px');
  await expect(features.nth(0).locator('.floor-marker')).toHaveCSS('left', '256px');
  await expect(features.nth(1).locator('.peak-marker')).toHaveCSS('left', '640px');
  await expect(features.nth(1).locator('.floor-marker')).toHaveCSS('left', '480px');
});

test('config and inherited entity replacements reconcile scale, glyph structure and accessibility', async ({ page }) => {
  await mount(page, { config: { peak: { enabled: true }, bar: { needle: true } } });
  const result = await feature(page).evaluate(async element => {
    const oldTrack = element.shadowRoot.querySelector('.bar-track');
    element.setConfig({ scale: { min: -50, max: 50 }, baseline: { at: 0 }, bar: { animated: false } });
    element.context = { entity_id: 'sensor.other' };
    element.hass = { states: { 'sensor.other': { state: '-25', attributes: { friendly_name: 'Other', unit_of_measurement: 'W' } } } };
    await element.updateComplete;
    return {
      replaced: oldTrack !== element.shadowRoot.querySelector('.bar-track'),
      label: element.shadowRoot.querySelector('#surface').getAttribute('aria-label'),
      clip: getComputedStyle(element.shadowRoot.querySelector('.bar-fill-reveal')).clipPath,
      needle: element.shadowRoot.querySelector('.needle-marker'),
      peak: getComputedStyle(element.shadowRoot.querySelector('.peak-marker')).display,
      historyBadge: Boolean(element.shadowRoot.querySelector('.history-status-badge')),
    };
  });
  expect(result.replaced).toBe(true);
  expect(result.label).toContain('Other (sensor.other): -25 W');
  expect(result.label).toContain('Range -50 to 50 W');
  expect(result.clip).toContain('50% 0px 25%');
  expect(result.needle).toBeNull();
  expect(result.peak).toBe('none');
  expect(result.historyBadge).toBe(false);
});

for (const reducedMotion of ['no-preference', 'reduce']) {
  test(`feature respects ${reducedMotion} motion preference and keeps marker nodes`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await mount(page, { config: {
      scale: { min: 0, max: 100, direction: 'reverse' },
      bar: { needle: true, direction: 'reverse' },
      target: { at: 50 }, markers: [{ at: '25%' }],
    } });
    const result = await feature(page).evaluate(async element => {
      const root = element.shadowRoot;
      const needle = root.querySelector('.needle-marker');
      const marker = root.querySelector('.generic-marker');
      element.hass = { states: { 'sensor.power': { state: '30', attributes: {} } } };
      await element.updateComplete;
      const styles = ['.bar-fill-reveal', '.needle-marker', '.target-marker', '.generic-marker'].map(selector => getComputedStyle(root.querySelector(selector)).transitionDuration);
      const beforeStyle = root.querySelector('.bar-fill-reveal').getAttribute('style');
      element.color = '#abcdef';
      element.position = 'inline';
      element.context = element.context;
      element.hass = element.hass;
      await element.updateComplete;
      return { styles, stableStyle: beforeStyle === root.querySelector('.bar-fill-reveal').getAttribute('style'), persistent: needle === root.querySelector('.needle-marker') && marker === root.querySelector('.generic-marker') };
    });
    expect(result.styles).toEqual(reducedMotion === 'reduce' ? ['0s', '0s', '0s', '0s'] : ['0.15s', '0.6s', '0.6s', '0.6s']);
    expect(result.persistent).toBe(true);
    expect(result.stableStyle).toBe(true);
  });
}

test('theme changes remain inherited and passive glyphs leave parent interaction available', async ({ page }) => {
  await mount(page, { config: { baseline: { at: 50 }, target: { at: 75 } } });
  const result = await feature(page).evaluate(async element => {
    const root = element.shadowRoot;
    const track = root.querySelector('.bar-track');
    const baseline = root.querySelector('.baseline-indicator');
    const before = getComputedStyle(track).backgroundColor;
    element.parentElement.style.setProperty('--feature-color', '#ff0000');
    element.parentElement.style.setProperty('--secondary-background-color', '#ffffff');
    element.parentElement.style.setProperty('--primary-text-color', '#000000');
    element.parentElement.style.setProperty('--feature-border-radius', '4px');
    const reveal = track.querySelector('.bar-fill-reveal');
    const clips = ['0px', '3px', ''].map(radius => {
      element.parentElement.style.setProperty('--sbcp-bar-radius', radius);
      track.getAnimations({ subtree: true }).forEach(animation => animation.finish());
      const clip = getComputedStyle(reveal).clipPath;
      return [getComputedStyle(track).borderRadius, clip.split(' round ')[1] ?? clip];
    });
    const after = getComputedStyle(track).backgroundColor;
    element.color = '#00ff00';
    await element.updateComplete;
    const assignedColor = element.style.getPropertyValue('--feature-color');
    element.color = undefined;
    await element.updateComplete;
    let clicks = 0;
    element.parentElement.addEventListener('click', () => clicks++);
    root.querySelector('.target-marker').dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    return {
      changed: before !== after, baseline: getComputedStyle(baseline).backgroundColor,
      radius: getComputedStyle(track).borderRadius, clips,
      assignedColor, inheritedColor: getComputedStyle(element).getPropertyValue('--feature-color'),
      pointerEvents: getComputedStyle(root.querySelector('.target-marker .marker-shape-svg path[data-shape="diamond"]')).pointerEvents,
      clicks, controls: root.querySelectorAll('#labels button, #labels input, #labels [tabindex]').length,
    };
  });
  expect(result).toEqual({ changed: true, baseline: 'rgba(255, 255, 255, 0.96)', radius: '4px',
    clips: [['0px', expect.stringMatching(/^inset\(/)], ['3px', '0px 3px 3px 0px)'], ['4px', '0px 6px 6px 0px)']],
    assignedColor: '#00ff00', inheritedColor: '#ff0000', pointerEvents: 'none', clicks: 1, controls: 0 });
});

test('reloading the resource in the browser preserves elements and discovery entries', async ({ page }) => {
  await mount(page);
  const result = await page.evaluate(async () => {
    const ctor = customElements.get('sensor-bar-card-plus-feature');
    await import('/src/sensor-bar-card-plus.js?reload=feature-test');
    return {
      sameConstructor: ctor === customElements.get('sensor-bar-card-plus-feature'),
      cards: window.customCards.filter(card => card.type === 'sensor-bar-card-plus').length,
      features: window.customCardFeatures.filter(feature => feature.type === 'sensor-bar-card-plus-feature').length,
      visible: !document.querySelector('sensor-bar-card-plus-feature').shadowRoot.querySelector('#bar').hidden,
    };
  });
  expect(result).toEqual({ sameConstructor: true, cards: 1, features: 1, visible: true });
});

test('feature reconnect and a new instance recover shared Recorder history', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    window.historyFixture = window.__sbcpHistoryFixture({ 'sensor.power': window.__sbcpCreateState(80) });
    const config = { entity: 'sensor.power', peak: { enabled: true }, floor: { enabled: true } };
    window.first = await window.__sbcpRenderFeature({ config, hass: window.historyFixture.hass });
    window.keeper = await window.__sbcpRenderFeature({ config, hass: window.historyFixture.hass });
  });
  await expect.poll(() => page.evaluate(() => window.first.shadowRoot.querySelector('#surface')?.getAttribute('aria-label'))).toContain('Peak at 80');
  await page.evaluate(async () => {
    const first = window.first, host = first.parentElement;
    window.oldTrack = first.shadowRoot.querySelector('.bar-track');
    first.remove();
    window.historyFixture.update('sensor.power', 20);
    host.append(first);
    window.fresh = document.createElement('sensor-bar-card-plus-feature');
    window.fresh.setConfig(first._config); window.fresh.hass = window.historyFixture.hass;
    host.append(window.fresh);
  });
  await expect.poll(() => page.evaluate(() => [window.first, window.keeper, window.fresh].every(el => {
    const label = el.shadowRoot.querySelector('#surface')?.getAttribute('aria-label');
    return label?.includes('Peak at 80') && label.includes('Floor at 20');
  }))).toBe(true);
  expect(await page.evaluate(() => window.oldTrack === window.first.shadowRoot.querySelector('.bar-track'))).toBe(true);
});

test('cosmetic inputs preserve historical extrema without another Recorder request', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    window.historyFixture = window.__sbcpHistoryFixture({ 'sensor.power': window.__sbcpCreateState(80) });
    window.historyFeature = await window.__sbcpRenderFeature({ config: { entity: 'sensor.power', peak: { enabled: true, reset: '1h' }, floor: { enabled: true, reset: '1h' } }, hass: window.historyFixture.hass });
  });
  await expect(feature(page).locator('#surface')).toHaveAttribute('aria-label', /Peak at 80/);
  await page.evaluate(() => window.historyFixture.update('sensor.power', 20));
  await expect(feature(page).locator('#surface')).toHaveAttribute('aria-label', /Floor at 20/);
  const before = await page.evaluate(() => window.historyFixture.requests.length);
  await page.evaluate(async () => {
    const el = window.historyFeature;
    el.color = '#ff0000'; el.position = 'inline'; el.context = { entity_id: 'switch.unrelated' };
    await el.updateComplete;
  });
  await expect(feature(page).locator('#surface')).toHaveAttribute('aria-label', /Peak at 80/);
  await expect(feature(page).locator('#surface')).toHaveAttribute('aria-label', /Floor at 20/);
  expect(await page.evaluate(() => window.historyFixture.requests.length)).toBe(before);
  await expect(feature(page).locator('.peak-marker')).not.toHaveCSS('display', 'none');
  await expect(feature(page).locator('.floor-marker')).not.toHaveCSS('display', 'none');
});

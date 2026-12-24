const { test, expect } = require('./visual-test.cjs');

const states = {
  'sensor.seasonal_power': { state: '78', attributes: { friendly_name: 'Power', unit_of_measurement: 'kW' } },
  'sensor.seasonal_temperature': { state: '21.6', attributes: { friendly_name: 'Temperature', unit_of_measurement: '°C' } },
  'sensor.seasonal_humidity': { state: '54', attributes: { friendly_name: 'Humidity', unit_of_measurement: '%' } },
  'sensor.seasonal_grid': { state: '-42', attributes: { friendly_name: 'Grid', unit_of_measurement: 'W' } },
  'sensor.seasonal_battery': { state: '63', attributes: { friendly_name: 'Battery', unit_of_measurement: '%' } },
  'sensor.seasonal_water': { state: '18', attributes: { friendly_name: 'Water', unit_of_measurement: 'L' } },
};

const seasonalCards = [
  {
    label: 'standard',
    config: {
      type: 'custom:sensor-bar-card-plus',
      title: 'Standard fill',
      entity: 'sensor.seasonal_power',
      easter_eggs: 'forced',
      bar: { fill_style: 'gradient' },
      target: { at: { fixed: 90 } },
    },
  },
  {
    label: 'needle-hero',
    config: {
      type: 'custom:sensor-bar-card-plus',
      title: 'Hero needle',
      entities: [{
        entity: 'sensor.seasonal_temperature',
        layout: { label: { position: 'hero' } },
        bar: { needle: { show: true } },
      }],
      easter_eggs: 'forced',
    },
  },
  {
    label: 'compact',
    width: 240,
    config: {
      type: 'custom:sensor-bar-card-plus',
      entity: 'sensor.seasonal_battery',
      layout: { height: 28, label: { position: 'inside' } },
      easter_eggs: 'forced',
    },
  },
  {
    label: 'multi',
    config: {
      type: 'custom:sensor-bar-card-plus',
      title: 'Multi-sensor',
      entities: [
        { entity: 'sensor.seasonal_temperature', name: 'Indoor' },
        { entity: 'sensor.seasonal_humidity', name: 'Humidity' },
        { entity: 'sensor.seasonal_water', name: 'Water' },
      ],
      easter_eggs: 'forced',
    },
  },
  {
    label: 'bidirectional',
    config: {
      type: 'custom:sensor-bar-card-plus',
      title: 'Bidirectional',
      entity: 'sensor.seasonal_grid',
      baseline: { at: { fixed: 0 }, above: { color: '#34d399' }, below: { color: '#ef4444' } },
      scale: { min: -100, max: 100 },
      easter_eggs: 'forced',
    },
  },
];

async function renderCards(page, cards = seasonalCards, width = 900) {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async ({ cards, width, states }) => {
    window.__visualHistory = window.__sbcpHistoryFixture(states, [50]);
    await window.__sbcpRenderCards({
      width,
      cards: cards.map(card => ({ ...card, hass: window.__visualHistory.hass })),
    });
  }, { cards, width, states });
}

function cardMetrics(page) {
  return page.evaluate(() => [...document.querySelectorAll('#mount [data-seasonal-card]')].map(wrapper => {
    const card = wrapper.querySelector('sensor-bar-card-plus');
    const haCard = card.shadowRoot.querySelector('ha-card');
    const root = card.shadowRoot.querySelector('.sbcp-seasonal');
    const rows = card.shadowRoot.querySelector('.rows');
    const rect = haCard.getBoundingClientRect();
    const overlayRect = root?.getBoundingClientRect();
    return {
      label: wrapper.dataset.seasonalCard,
      width: rect.width,
      height: rect.height,
      hostHeight: card.getBoundingClientRect().height,
      rowsHeight: rows.getBoundingClientRect().height,
      overlays: card.shadowRoot.querySelectorAll('.sbcp-seasonal').length,
      items: card.shadowRoot.querySelectorAll('.sbcp-seasonal-item').length,
      overlayRect: overlayRect ? {
        top: overlayRect.top, left: overlayRect.left, width: overlayRect.width, height: overlayRect.height,
      } : null,
      cardRect: { top: rect.top, left: rect.left, width: rect.width, height: rect.height },
    };
  }));
}

test('forced seasonal effects render independently on representative SBCP cards', async ({ page }, testInfo) => {
  await renderCards(page);
  const cards = page.locator('sensor-bar-card-plus');
  await expect(cards).toHaveCount(seasonalCards.length);

  await expect.poll(async () => page.evaluate(() => [...document.querySelectorAll('sensor-bar-card-plus')]
    .map(card => card.shadowRoot.querySelectorAll('.sbcp-seasonal-item').length)
    .every(count => count > 0)), { timeout: 6000 }).toBe(true);

  const metrics = await cardMetrics(page);
  expect(metrics.every(metric => metric.overlays === 1)).toBe(true);
  expect(metrics.every(metric => metric.items > 0)).toBe(true);
  expect(new Set(metrics.map(metric => metric.height)).size).toBeGreaterThan(1);

  for (const metric of metrics) {
    expect(metric.overlayRect.width).toBeCloseTo(metric.cardRect.width, 0);
    expect(metric.overlayRect.height).toBeCloseTo(metric.cardRect.height, 0);
    expect(metric.overlayRect.left).toBeCloseTo(metric.cardRect.left, 0);
    expect(metric.overlayRect.top).toBeCloseTo(metric.cardRect.top, 0);
  }

  const overlayStyles = await cards.first().evaluate(card => {
    const root = card.shadowRoot.querySelector('.sbcp-seasonal');
    const item = card.shadowRoot.querySelector('.sbcp-seasonal-item');
    const computed = getComputedStyle(root);
    return {
      ariaHidden: root.getAttribute('aria-hidden'),
      role: root.getAttribute('role'),
      inert: root.hasAttribute('inert'),
      position: computed.position,
      pointerEvents: computed.pointerEvents,
      overflow: computed.overflow,
      zIndex: computed.zIndex,
      itemPointerEvents: getComputedStyle(item).pointerEvents,
      itemAlt: item.getAttribute('alt'),
      itemSource: item.getAttribute('src').slice(0, 19),
      naturalWidth: item.naturalWidth,
    };
  });
  expect(overlayStyles).toMatchObject({
    ariaHidden: 'true',
    role: 'presentation',
    inert: true,
    position: 'absolute',
    pointerEvents: 'none',
    overflow: 'hidden',
    zIndex: '30',
    itemPointerEvents: 'none',
    itemAlt: '',
    itemSource: 'data:image/svg+xml,',
  });
  expect(overlayStyles.naturalWidth).toBeGreaterThan(0);

  // Real row actions still reach the Card through the decorative layer.
  await cards.first().locator('.row[data-entity="sensor.seasonal_power"]').click();
  await expect.poll(() => page.evaluate(() => window.__lastHassAction?.detail?.action), { timeout: 2000 }).toBe('tap');

  await page.screenshot({ path: testInfo.outputPath('seasonal-forced.png'), fullPage: true });
});

test('seasonal overlay never changes Card dimensions', async ({ page }) => {
  const config = {
    type: 'custom:sensor-bar-card-plus',
    title: 'Dimension check',
    entities: [
      { entity: 'sensor.seasonal_temperature', name: 'Indoor' },
      { entity: 'sensor.seasonal_humidity', name: 'Humidity' },
    ],
  };
  await renderCards(page, [
    { label: 'forced', config: { ...config, easter_eggs: 'forced' } },
    { label: 'never', config: { ...config, easter_eggs: 'never' } },
  ], 760);
  const cards = page.locator('sensor-bar-card-plus');
  await expect.poll(() => cards.first().locator('.sbcp-seasonal-item').count(), { timeout: 6000 }).toBeGreaterThan(0);
  const metrics = await cardMetrics(page);
  const [forced, disabled] = metrics;
  expect(forced.width).toBe(disabled.width);
  expect(forced.height).toBe(disabled.height);
  expect(forced.hostHeight).toBe(disabled.hostHeight);
  expect(forced.rowsHeight).toBe(disabled.rowsHeight);
  expect(disabled.overlays).toBe(0);
  expect(disabled.items).toBe(0);
});

test('dashboard-level forced settings apply across cards while a local override wins', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async ({ states }) => {
    const dashboard = {
      views: [{ cards: [
        { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'forced' } },
      ] }],
    };
    window.__visualHistory = window.__sbcpHistoryFixture(states, [50], { dashboardConfig: dashboard });
    await window.__sbcpRenderCards({
      width: 760,
      cards: [
        {
          label: 'inherits',
          hass: window.__visualHistory.hass,
          config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power' },
        },
        {
          label: 'override',
          hass: window.__visualHistory.hass,
          config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power', easter_eggs: 'never' },
        },
      ],
    });
  }, { states });

  const cards = page.locator('sensor-bar-card-plus');
  await expect.poll(() => cards.nth(0).locator('.sbcp-seasonal-item').count(), { timeout: 6000 }).toBeGreaterThan(0);
  await page.waitForTimeout(2200);
  await expect(cards.nth(1).locator('.sbcp-seasonal')).toHaveCount(0);
});

test('dashboard discovery is shared and does not re-read on sensor updates', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async ({ states }) => {
    const dashboard = {
      views: [{ cards: [
        { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'forced' } },
      ] }],
    };
    window.__visualHistory = window.__sbcpHistoryFixture(states, [50], { dashboardConfig: dashboard });
    await window.__sbcpRenderCards({
      width: 760,
      cards: [
        { config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power' }, hass: window.__visualHistory.hass },
        { config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_temperature' }, hass: window.__visualHistory.hass },
      ],
    });
  }, { states });
  const card = page.locator('sensor-bar-card-plus').first();
  await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 4000 }).toBeGreaterThan(0);
  const reads = await page.evaluate(() => window.__visualHistory.dashboardReads.count);
  expect(reads).toBe(1);
  for (let index = 0; index < 8; index += 1) {
    await page.evaluate(index => {
      const element = document.querySelector('sensor-bar-card-plus');
      element.hass = {
        ...element._hass,
        states: { ...element._hass.states, 'sensor.seasonal_power': { state: String(70 + index), attributes: { unit_of_measurement: 'kW' } } },
      };
    }, index);
  }
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.__visualHistory.dashboardReads.count)).toBe(reads);
});

test('duplicate dashboard seasonal definitions stay out of Messages after registry discovery', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async ({ states }) => {
    const definition = { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'always' } };
    const dashboard = { views: [{ cards: [definition, { ...definition }] }] };
    window.__visualHistory = window.__sbcpHistoryFixture(states, [50], { dashboardConfig: dashboard });
    await window.__sbcpRenderCards({
      width: 520,
      cards: [{
        config: { ...definition, entity: 'sensor.seasonal_power' },
        hass: window.__visualHistory.hass,
      }],
    });
  }, { states });
  const messages = page.locator('sensor-bar-card-plus').locator('.sbcp-messages');
  await expect.poll(() => page.locator('sensor-bar-card-plus').evaluate(card =>
    card._paintPresetRegistry?.dashboardSettingConflicts?.easter_eggs)).toBe(2);
  await expect(messages).toBeHidden();
});

test('seasonal effects follow the local Christmas calendar', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T12:00:00') });
  await renderCards(page, [{
    label: 'christmas-day',
    config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power' },
  }], 420);
  await expect.poll(
    () => page.locator('sensor-bar-card-plus').locator('.sbcp-seasonal-item').count(),
    { timeout: 7000 },
  ).toBeGreaterThan(0);

  await page.clock.setSystemTime(new Date('2026-12-23T12:00:00'));
  await page.reload();
  await page.evaluate(async ({ states }) => {
    window.__visualHistory = window.__sbcpHistoryFixture(states, [50]);
    await window.__sbcpRenderCards({
      width: 420,
      cards: [{ config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power' }, hass: window.__visualHistory.hass }],
    });
  }, { states });
  await page.waitForTimeout(6500);
  await expect(page.locator('sensor-bar-card-plus').locator('.sbcp-seasonal')).toHaveCount(0);
});

test('reduced motion keeps a brief fade-only seasonal effect', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await renderCards(page, [{
    label: 'reduced',
    config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power', easter_eggs: 'forced' },
  }], 420);
  const card = page.locator('sensor-bar-card-plus');
  await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 6000 }).toBeGreaterThan(0);
  const result = await card.evaluate(element => {
    const root = element.shadowRoot.querySelector('.sbcp-seasonal');
    const item = element.shadowRoot.querySelector('.sbcp-seasonal-item');
    return {
      reduced: root.dataset.reducedMotion,
      animationName: getComputedStyle(item).animationName,
    };
  });
  expect(result.reduced).toBe('true');
  expect(result.animationName).toBe('sbcp-seasonal-fade');
});

test('seasonal artwork renders on light and dark card surfaces', async ({ page }) => {
  for (const theme of [
    { name: 'dark', background: '#102a1c', card: '#15251d', text: '#f5f7fa' },
    { name: 'light', background: '#f3ede2', card: '#fffaf1', text: '#242018' },
  ]) {
    await page.goto('/tests/visual/fixtures/harness.html');
    await page.evaluate(async ({ states, theme }) => {
      document.documentElement.style.background = theme.background;
      const mount = document.getElementById('mount');
      mount.style.setProperty('--card-background-color', theme.card);
      mount.style.setProperty('--primary-text-color', theme.text);
      window.__visualHistory = window.__sbcpHistoryFixture(states, [50]);
      await window.__sbcpRenderCards({
        width: 420,
        cards: [{
          config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.seasonal_power', easter_eggs: 'forced' },
          hass: window.__visualHistory.hass,
        }],
      });
    }, { states, theme });
    const card = page.locator('sensor-bar-card-plus');
    await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 6000 }).toBeGreaterThan(0);
    await expect.poll(() => card.locator('.sbcp-seasonal-item').first().evaluate(item => item.naturalWidth))
      .toBeGreaterThan(0);
  }
});

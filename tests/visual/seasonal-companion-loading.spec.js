const path = require('path');
const fs = require('fs');
const { test, expect } = require('./visual-test.cjs');

const seasonalFile = '/sensor-bar-card-plus-seasonal.js';
const editorFile = '/sensor-bar-card-plus-editor.js';
const harnessPath = path.resolve(__dirname, 'fixtures/harness.html');

const states = {
  'sensor.companion_power': { state: '42', attributes: { friendly_name: 'Power', unit_of_measurement: 'W' } },
};

function cardConfig(overrides = {}) {
  return { type: 'custom:sensor-bar-card-plus', entity: 'sensor.companion_power', ...overrides };
}

async function emptyHarness(page) {
  await page.route('**/tests/visual/fixtures/harness.html*', route => route.fulfill({
    contentType: 'text/html',
    body: fs.readFileSync(harnessPath, 'utf8').replace(/<script type="module"[^>]*><\/script>/, ''),
  }));
  await page.goto('/tests/visual/fixtures/harness.html');
}

async function boot(page, source = 'src') {
  const requests = { seasonal: [], editor: [] };
  page.on('request', request => {
    const pathname = new URL(request.url()).pathname;
    if (pathname.endsWith(seasonalFile)) requests.seasonal.push(request.url());
    if (pathname.endsWith(editorFile)) requests.editor.push(request.url());
  });
  await emptyHarness(page);
  await page.evaluate(url => import(url), `/${source}/sensor-bar-card-plus.js`);
  return requests;
}

async function renderCards(page, configs, width = 760) {
  await page.evaluate(async ({ configs, states, width }) => {
    await window.__sbcpRenderCards({
      width,
      cards: configs.map((config, index) => ({
        label: String(index),
        config,
        hass: { states, connected: true },
      })),
    });
  }, { configs, states, width });
}

async function openEditor(page) {
  return page.evaluate(async () => {
    try {
      const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
      return { tag: editor.localName };
    } catch (error) {
      return { error: error.message };
    }
  });
}

for (const source of ['src', 'dist']) {
  test(`${source}: no seasonal companion request during ordinary non-festive operation`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
    const requests = await boot(page, source);
    await renderCards(page, [cardConfig()]);
    await expect.poll(() => page.locator('sensor-bar-card-plus').count()).toBe(1);
    await page.waitForTimeout(1200);
    expect(requests.seasonal).toEqual([]);
    expect(await page.evaluate(() => document.querySelector('sensor-bar-card-plus').shadowRoot.querySelector('.sbcp-seasonal'))).toBeNull();
    expect(await page.evaluate(() => document.querySelector('sensor-bar-card-plus').shadowRoot.textContent.includes('42'))).toBe(true);
  });

  test(`${source}: forced mode downloads the companion once outside the festive period`, async ({ page }) => {
    await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
    const requests = await boot(page, source);
    await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
    const card = page.locator('sensor-bar-card-plus');
    await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 7000 }).toBeGreaterThan(0);
    expect(requests.seasonal).toHaveLength(1);
    const url = new URL(requests.seasonal[0]);
    expect(url.pathname).toBe(`/${source}${seasonalFile}`);
    expect(url.searchParams.get('sbcp_build')).toBeTruthy();
    expect(await page.evaluate(() => document.querySelector('sensor-bar-card-plus')._seasonalController._loadFailures)).toBe(0);
  });
}

test('explicit never mode never requests the seasonal companion, even during the festive period', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-25T12:00:00') });
  const requests = await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'never' })]);
  await page.waitForTimeout(1500);
  expect(requests.seasonal).toEqual([]);
  const state = await page.evaluate(() => {
    const card = document.querySelector('sensor-bar-card-plus');
    return {
      mode: card._seasonalController.mode,
      overlay: Boolean(card.shadowRoot.querySelector('.sbcp-seasonal')),
      failures: card._seasonalController._loadFailures,
    };
  });
  expect(state).toEqual({ mode: 'never', overlay: false, failures: 0 });
});

test('a permanently displayed dashboard activates the companion at midnight without a reload', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-23T23:59:30') });
  const requests = await boot(page);
  await renderCards(page, [cardConfig()]);
  await page.waitForTimeout(350);
  expect(requests.seasonal).toEqual([]);
  expect(await page.evaluate(() => Boolean(document.querySelector('sensor-bar-card-plus').shadowRoot.querySelector('.sbcp-seasonal')))).toBe(false);

  await page.clock.fastForward(31_000);
  await expect.poll(() => requests.seasonal.length, { timeout: 5000 }).toBe(1);
  const card = page.locator('sensor-bar-card-plus');
  await expect.poll(() => card.evaluate(element => Boolean(element.shadowRoot.querySelector('.sbcp-seasonal'))), { timeout: 5000 }).toBe(true);
  await page.clock.fastForward(6000);
  await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 5000 }).toBeGreaterThan(0);
  expect(await page.evaluate(() => document.querySelector('sensor-bar-card-plus')._seasonalController.active)).toBe(true);
});

test('many Cards activating concurrently share one companion import', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  const requests = await boot(page);
  const count = 24;
  await renderCards(page, Array.from({ length: count }, () => cardConfig({ easter_eggs: 'forced' })));
  const cards = page.locator('sensor-bar-card-plus');
  await expect(cards).toHaveCount(count);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('sensor-bar-card-plus')]
    .filter(card => card.shadowRoot.querySelectorAll('.sbcp-seasonal-item').length > 0).length), { timeout: 8000 }).toBe(count);
  expect(requests.seasonal).toHaveLength(1);
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('sensor-bar-card-plus')]
    .filter(card => card._seasonalController._session).length)).toBe(count);
});

test('disconnecting while the companion is loading creates no session and raises no page error', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let release;
  const held = new Promise(resolve => { release = resolve; });
  await page.route('**/src/sensor-bar-card-plus-seasonal.js?*', async route => {
    await held;
    await route.continue();
  });
  const requests = await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  await expect.poll(() => requests.seasonal.length).toBe(1);
  const result = await page.evaluate(() => {
    const card = document.querySelector('sensor-bar-card-plus');
    document.getElementById('mount').replaceChildren();
    return { connected: card.isConnected };
  });
  expect(result.connected).toBe(false);
  release();
  await page.waitForTimeout(800);
  expect(errors).toEqual([]);
  expect(requests.seasonal).toHaveLength(1);
  expect(await page.evaluate(() => Boolean(document.querySelector('sensor-bar-card-plus')))).toBe(false);
});

test('a missing companion leaves Card rendering and the Visual Editor operational', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/sensor-bar-card-plus-seasonal.js?*', route => route.fulfill({ status: 404, body: 'Not found' }));
  const requests = await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  const card = page.locator('sensor-bar-card-plus');
  await expect.poll(() => card.evaluate(element => element.shadowRoot.textContent.includes('42'))).toBe(true);
  expect(requests.seasonal.length).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => Boolean(document.querySelector('sensor-bar-card-plus').shadowRoot.querySelector('.sbcp-seasonal')))).toBe(false);
  expect((await openEditor(page)).tag).toBe('sensor-bar-card-plus-editor');
  expect(requests.editor).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('a corrupt seasonal companion fails closed without affecting Card or editor rendering', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  await page.route('**/src/sensor-bar-card-plus-seasonal.js?*', route => route.fulfill({
    contentType: 'text/javascript',
    body: 'throw new Error("SBCP seasonal evaluation marker")',
  }));
  const requests = await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  await expect.poll(() => page.locator('sensor-bar-card-plus').evaluate(element => element.shadowRoot.textContent.includes('42'))).toBe(true);
  expect(await page.evaluate(() => document.querySelector('sensor-bar-card-plus')._seasonalController._loadFailures)).toBe(1);
  expect((await openEditor(page)).tag).toBe('sensor-bar-card-plus-editor');
  expect(requests.seasonal.length).toBeLessThanOrEqual(2);
});

test('a stale or mismatched seasonal companion is rejected before any session starts', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  await page.route('**/src/sensor-bar-card-plus-seasonal.js?*', route => route.fulfill({
    contentType: 'text/javascript',
    body: `export const buildIdentity = 'stale-identity';
export const SEASONAL_COMPANION_API = 1;
export function createSeasonalSession() { window.__seasonalSessionCreated = true; }`,
  }));
  await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  const state = await page.evaluate(() => ({
    sessionCreated: Boolean(window.__seasonalSessionCreated),
    overlay: Boolean(document.querySelector('sensor-bar-card-plus').shadowRoot.querySelector('.sbcp-seasonal')),
    text: document.querySelector('sensor-bar-card-plus').shadowRoot.textContent.includes('42'),
  }));
  expect(state).toEqual({ sessionCreated: false, overlay: false, text: true });
});

test('an unavailable editor companion does not stop seasonal functionality', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  await page.route('**/src/sensor-bar-card-plus-editor.js?*', route => route.fulfill({ status: 404, body: 'Not found' }));
  const requests = await boot(page);
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  const card = page.locator('sensor-bar-card-plus');
  await expect.poll(() => card.locator('.sbcp-seasonal-item').count(), { timeout: 7000 }).toBeGreaterThan(0);
  expect(requests.seasonal).toHaveLength(1);
  expect((await openEditor(page)).error).toContain('Check connectivity');
  await expect.poll(() => card.locator('.sbcp-seasonal-item').count()).toBeGreaterThan(0);
});

test('source and distribution companions remain independently cache-versioned', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-06-15T12:00:00') });
  const distRequests = await boot(page, 'dist');
  await renderCards(page, [cardConfig({ easter_eggs: 'forced' })]);
  await expect.poll(() => distRequests.seasonal.length, { timeout: 7000 }).toBe(1);
  const distUrl = new URL(distRequests.seasonal[0]);
  expect(distUrl.searchParams.get('sbcp_build')).toMatch(/^[0-9a-f]{64}$/);

  const sourcePage = await page.context().newPage();
  await sourcePage.clock.install({ time: new Date('2026-06-15T12:00:00') });
  const sourceRequests = { seasonal: [] };
  sourcePage.on('request', request => {
    if (new URL(request.url()).pathname.endsWith(seasonalFile)) sourceRequests.seasonal.push(request.url());
  });
  await sourcePage.route('**/tests/visual/fixtures/harness.html*', route => route.fulfill({
    contentType: 'text/html',
    body: fs.readFileSync(harnessPath, 'utf8').replace(/<script type="module"[^>]*><\/script>/, ''),
  }));
  await sourcePage.goto('/tests/visual/fixtures/harness.html');
  await sourcePage.evaluate(() => import('/src/sensor-bar-card-plus.js'));
  await sourcePage.evaluate(async ({ states }) => {
    await window.__sbcpRenderCards({ width: 420, cards: [{ config: { type: 'custom:sensor-bar-card-plus', entity: 'sensor.companion_power', easter_eggs: 'forced' }, hass: { states } }] });
  }, { states });
  await expect.poll(() => sourceRequests.seasonal.length, { timeout: 7000 }).toBe(1);
  expect(new URL(sourceRequests.seasonal[0]).searchParams.get('sbcp_build')).toMatch(/^source:[0-9a-f]{64}$/);
  await sourcePage.close();
});

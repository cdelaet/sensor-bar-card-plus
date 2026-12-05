const { test, expect } = require('./visual-test.cjs');
const { expectEditorLayout } = require('./editor-visual-assertions.cjs');

const dashboard = cards => ({ views: [{ cards }] });
const editorConfig = (overrides = {}) => ({
  type: 'custom:sensor-bar-card-plus',
  entity: 'sensor.power',
  ...overrides,
});

async function mountEditor(page, {
  source = 'src',
  config = editorConfig(),
  dashboardConfig = dashboard([]),
  locale = { language: 'nl-BE', date_format: 'DMY' },
  clock = null,
} = {}) {
  if (clock) await page.clock.install({ time: new Date(clock) });
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ config, dashboardConfig, locale }) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    window.__decorativeEffectsConfigs = [];
    editor.addEventListener('config-changed', event => {
      window.__decorativeEffectsConfigs.push(structuredClone(event.detail.config));
    });
    editor.setConfig(config);
    editor.hass = {
      states: {},
      config: { time_zone: 'UTC' },
      locale,
      connection: {
        connected: true,
        sendMessagePromise: async () => structuredClone(dashboardConfig),
        subscribeEvents: async () => () => {},
        addEventListener() {},
        removeEventListener() {},
      },
    };
    const mount = document.querySelector('#mount');
    mount.style.width = '380px';
    mount.append(editor);
    await editor.updateComplete;
  }, { config, dashboardConfig, locale });
  const editor = page.locator('sensor-bar-card-plus-editor');
  await page.waitForFunction(() => {
    const element = document.querySelector('sensor-bar-card-plus-editor');
    return element?._paintPresetRegistry?.status !== 'loading';
  });
  return editor;
}

async function lastConfig(page) {
  return page.evaluate(() => window.__decorativeEffectsConfigs.at(-1));
}

async function expand(editor) {
  await editor.locator('#card-group-decorative-effects').click();
}

for (const source of ['src', 'dist']) {
  test(`${source}: decorative effects is collapsed below Share Paint Presets and shows its effective summary`, async ({ page }) => {
    const editor = await mountEditor(page, { source });
    const html = await editor.evaluate(element => element.shadowRoot.innerHTML);
    expect(html.indexOf('id="preset-master"')).toBeLessThan(html.indexOf('id="card-group-decorative-effects"'));
    expect(html.indexOf('id="card-group-decorative-effects"')).toBeLessThan(html.indexOf('<h3>Basics</h3>'));
    await expect(editor.locator('#card-group-decorative-effects')).toHaveAttribute('aria-expanded', 'false');
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('On · default');
    await expect(editor.locator('#decorative-effects-card-mode')).toHaveCount(1);
    await expect(editor.locator('#decorative-effects-dashboard-off')).toHaveCount(1);
  });

  test(`${source}: decorative effects card options write only owned configuration and preserve unrelated properties`, async ({ page }) => {
    const editor = await mountEditor(page, {
      source,
      config: editorConfig({ extra: { keep: true }, dashboard_settings: { future: { keep: true } } }),
    });
    await expand(editor);
    const select = editor.locator('#decorative-effects-card-mode');
    await expect(select.locator('option')).toHaveText(['Use dashboard setting', 'On', 'Off']);

    await select.selectOption('never');
    await expect.poll(() => lastConfig(page)).toMatchObject({
      entity: 'sensor.power', extra: { keep: true },
      dashboard_settings: { future: { keep: true } }, easter_eggs: 'never',
    });
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('Off · card override');

    await editor.locator('#decorative-effects-card-mode').selectOption('inherit');
    await expect.poll(() => lastConfig(page)).toEqual({
      type: 'custom:sensor-bar-card-plus', entity: 'sensor.power', extra: { keep: true },
      dashboard_settings: { future: { keep: true } },
    });
    await editor.locator('#decorative-effects-card-mode').selectOption('random');
    await expect.poll(() => lastConfig(page)).toMatchObject({ easter_eggs: 'random', extra: { keep: true } });
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('On · card override');
  });

  test(`${source}: decorative effects dashboard control claims a free setting and removes only its own contribution`, async ({ page }) => {
    const editor = await mountEditor(page, {
      source,
      config: editorConfig({ dashboard_settings: { future: { keep: true } } }),
    });
    await expand(editor);
    const checkbox = editor.locator('#decorative-effects-dashboard-off');
    await expect(checkbox).toBeEnabled();
    await checkbox.check();
    await expect.poll(() => lastConfig(page)).toMatchObject({
      dashboard_settings: { future: { keep: true }, easter_eggs: 'never' },
    });
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('Off · pending dashboard save');
    await expect(editor.locator('#decorative-effects-dashboard-status')).toContainText('Save the dashboard');

    await checkbox.uncheck();
    await expect.poll(() => lastConfig(page)).toEqual({
      type: 'custom:sensor-bar-card-plus', entity: 'sensor.power',
      dashboard_settings: { future: { keep: true } },
    });
  });

  test(`${source}: decorative effects ownership and conflicts stay read-only while card overrides remain available`, async ({ page }) => {
    const editor = await mountEditor(page, {
      source,
      dashboardConfig: dashboard([
        { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'never' } },
      ]),
    });
    await expand(editor);
    const checkbox = editor.locator('#decorative-effects-dashboard-off');
    await expect(checkbox).toBeDisabled();
    await expect(checkbox).toBeChecked();
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('Off · inherited');
    await expect(editor.locator('#decorative-effects-dashboard-status')).toContainText('Another card stores the setting');
    await editor.locator('#decorative-effects-card-mode').selectOption('random');
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('On · card override');

    const conflictEditor = await mountEditor(page, {
      source,
      dashboardConfig: dashboard([
        { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'never' } },
        { type: 'custom:sensor-bar-card-plus', dashboard_settings: { easter_eggs: 'random' } },
      ]),
    });
    await expand(conflictEditor);
    await expect(conflictEditor.locator('#decorative-effects-dashboard-off')).toBeDisabled();
    await expect(conflictEditor.locator('#card-group-decorative-effects-summary')).toHaveText('Conflict · built-in fallback');
    await expect(conflictEditor.locator('#decorative-effects-dashboard-status')).toContainText('2 cards define this dashboard setting');
  });

  test(`${source}: decorative effects YAML-only modes are preserved only while current`, async ({ page }) => {
    const editor = await mountEditor(page, {
      source,
      config: editorConfig({ easter_eggs: 'always' }),
    });
    await expand(editor);
    const select = editor.locator('#decorative-effects-card-mode');
    await expect(select).toHaveValue('always');
    await expect(select.locator('option')).toHaveText([
      'Use dashboard setting', 'On', 'Off', 'Always (YAML)',
    ]);
    await expect(select.locator('option[value="forced"]')).toHaveCount(0);
    await expect(editor.locator('#card-group-decorative-effects-summary')).toHaveText('On (always) · card override');

    await select.selectOption('never');
    await expect(editor.locator('#decorative-effects-card-mode')).toHaveValue('never');
    await expect(editor.locator('#decorative-effects-card-mode option[value="always"]')).toHaveCount(0);
  });
}

test('decorative effects: controls fit the compact editor width', async ({ page }) => {
  const editor = await mountEditor(page, { source: 'src' });
  for (const width of [320, 360]) {
    await page.evaluate(value => { document.querySelector('#mount').style.width = `${value}px`; }, width);
    if ((await editor.locator('#card-group-decorative-effects').getAttribute('aria-expanded')) !== 'true') {
      await expand(editor);
    }
    await expectEditorLayout(editor.locator('.decorative-effects-section'), expect);
    await expect(editor.locator('#decorative-effects-card-mode')).toBeVisible();
    await expect(editor.locator('#decorative-effects-dashboard-off')).toBeVisible();
  }
});

test('decorative effects: the Christmas notice appears only during the festive period, updates at midnight and survives disabled decorations', async ({ page }) => {
  const editor = await mountEditor(page, {
    source: 'src',
    config: editorConfig({ easter_eggs: 'never' }),
    clock: '2026-12-23T23:59:30',
  });
  const notice = editor.locator('#decorative-effects-context');
  await expect(notice).toBeHidden();
  await expect(notice).toHaveText('');
  expect(await editor.evaluate(element => element.shadowRoot.textContent.includes('Christmas'))).toBe(false);

  await page.clock.fastForward(31_000);
  await expect(notice).toBeVisible();
  await expect(notice).toHaveText('Christmas decorations automatically end after 26 december.');

  await page.clock.fastForward(2 * 24 * 60 * 60 * 1000);
  await expect(notice).toBeVisible();
  await expect(notice).toHaveText('Christmas decorations automatically end after 26 december.');

  await page.clock.fastForward(24 * 60 * 60 * 1000);
  await expect(notice).toBeHidden();
  await expect(notice).toHaveText('');
  expect(await editor.evaluate(element => element.shadowRoot.textContent.includes('Christmas'))).toBe(false);
});

test('decorative effects: the Christmas notice follows Home Assistant language and date-format preferences', async ({ page }) => {
  const editor = await mountEditor(page, {
    source: 'src',
    clock: '2026-12-24T12:00:00',
    locale: { language: 'nl-BE', date_format: 'DMY' },
  });
  const notice = editor.locator('#decorative-effects-context');
  await expect(notice).toHaveText('Christmas decorations automatically end after 26 december.');

  await editor.evaluate(element => {
    element.hass = {
      ...element.hass,
      locale: { language: 'en-US', date_format: 'MDY' },
    };
  });
  await expect(notice).toHaveText('Christmas decorations automatically end after December 26.');
});

for (const source of ['src', 'dist']) {
  test(`decorative effects: editor controls never request the seasonal companion (${source})`, async ({ page }) => {
    const seasonalRequests = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname.endsWith('/sensor-bar-card-plus-seasonal.js')) {
        seasonalRequests.push(request.url());
      }
    });
    const editor = await mountEditor(page, {
      source,
      clock: '2026-12-24T12:00:00',
      config: editorConfig(),
    });
    await expand(editor);
    await editor.locator('#decorative-effects-card-mode').selectOption('never');
    await editor.locator('#decorative-effects-dashboard-off').check();
    await page.waitForTimeout(150);
    expect(seasonalRequests).toEqual([]);
  });
}

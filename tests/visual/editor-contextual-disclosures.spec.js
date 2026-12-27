const { test, expect } = require('./visual-test.cjs');

const styles = {
  solid: { segments: false, 'gradient-stops': false },
  gradient: { segments: false, 'gradient-stops': true },
  bands: { segments: true, 'gradient-stops': false },
  soft_bands: { segments: true, 'gradient-stops': false },
  band_gradient: { segments: true, 'gradient-stops': false },
};

function paint(fill_style) { return { paint: { fill_style } }; }

function configFor(host) {
  const config = {
    bar: { fill_style: 'solid', segments: [{ from: 0, color: 'red' }], gradient_stops: [{ pos: 0, color: 'blue' }] },
    baseline: { at: '30%', above: paint('gradient'), below: paint('bands') },
    target: { at: '70%', when_above: paint('soft_bands'), when_below: paint('band_gradient') },
  };
  if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
  else config.entities = ['sensor.a'];
  return config;
}

async function mount(page, host, source, config = configFor(host)) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ host, config }) => {
    const tag = host === 'Feature' ? 'sensor-bar-card-plus-feature' : 'sensor-bar-card-plus';
    await customElements.whenDefined(tag);
    const editor = await customElements.get(tag).getConfigElement();
    window.__disclosureConfig = structuredClone(config);
    window.__disclosureEvents = [];
    editor.addEventListener('config-changed', event => {
      window.__disclosureEvents.push(structuredClone(event.detail.config));
      editor.setConfig(event.detail.config);
    });
    editor.setConfig(config);
    editor.hass = { states: {} };
    if (host === 'Feature') editor.context = { entity_id: 'sensor.a' };
    document.querySelector('#mount').append(editor);
    await editor.updateComplete;
  }, { host, config });
  return page.locator(host === 'Feature' ? 'sensor-bar-card-plus-feature-editor' : 'sensor-bar-card-plus-editor');
}

async function expectPalette(editor, detailsId, groupPrefix, fillStyle) {
  const defaults = styles[fillStyle];
  const details = editor.locator(`#${detailsId}`);
  await expect(details).toHaveAttribute('open', '');
  for (const [suffix, expanded] of Object.entries(defaults)) {
    const group = editor.locator(`#card-group-${groupPrefix}${suffix}`);
    await expect(group).toHaveAttribute('aria-expanded', String(expanded));
  }
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} applies every fill-style default in every Paint destination (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source);
    for (const style of Object.keys(styles)) {
      const next = configFor(host);
      next.bar.fill_style = style;
      next.baseline.above.paint.fill_style = style;
      next.baseline.below.paint.fill_style = style;
      next.target.when_above.paint.fill_style = style;
      next.target.when_below.paint.fill_style = style;
      await editor.evaluate(async (el, config) => { el.setConfig(config); await el.updateComplete; }, next);

      const bar = editor.locator('#card-paint-editor');
      if (await bar.getAttribute('open') !== null) await bar.locator(':scope > summary').click();
      await bar.locator(':scope > summary').click();
      await expectPalette(editor, 'card-paint-editor', '', style);

      const baseline = editor.locator('#card-group-baseline');
      if (await baseline.getAttribute('aria-expanded') === 'true') await baseline.click();
      await baseline.click();
      await expectPalette(editor, 'baseline-above-paint-editor', 'baseline-above-', style);
      await expectPalette(editor, 'baseline-below-paint-editor', 'baseline-below-', style);

      const target = editor.locator('#card-group-marker-target');
      if (await target.getAttribute('aria-expanded') === 'true') await target.click();
      await target.click();
      await expectPalette(editor, 'target-above-paint-editor', 'target-above-', style);
      await expectPalette(editor, 'target-below-paint-editor', 'target-below-', style);
    }
    expect(await page.evaluate(() => window.__disclosureEvents)).toHaveLength(0);
  });

  test(`${host} contextual defaults cover every Paint destination and fill style (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source);
    const bar = editor.locator('#card-paint-editor');
    await bar.locator(':scope > summary').click();
    await expectPalette(editor, 'card-paint-editor', '', 'solid');

    const baseline = editor.locator('#card-group-baseline');
    await baseline.press('Enter');
    await expect(baseline).toHaveAttribute('aria-expanded', 'true');
    await expectPalette(editor, 'baseline-above-paint-editor', 'baseline-above-', 'gradient');
    await expectPalette(editor, 'baseline-below-paint-editor', 'baseline-below-', 'bands');

    const target = editor.locator('#card-group-marker-target');
    await target.click();
    await expect(target).toHaveAttribute('aria-expanded', 'true');
    for (const group of ['target-shared', 'target-appearance', 'target-labels']) {
      await expect(editor.locator(`#card-group-${group}`)).toHaveAttribute('aria-expanded', 'true');
    }
    for (const direction of ['above', 'below']) {
      const controls = editor.locator(`[data-target-side="${direction}"]:visible`);
      await expect(controls.getByRole('group', { name: 'Threshold' })).toHaveAccessibleDescription(/70%/);
      await expect(controls.getByRole('group', { name: 'Marker' })).toHaveAccessibleDescription(/diamond/);
      for (const nested of ['appearance', 'labels']) {
        await expect(editor.locator(`#card-group-target-${direction}-${nested}`)).toHaveAttribute('aria-expanded', 'true');
      }
    }
    await expectPalette(editor, 'target-above-paint-editor', 'target-above-', 'soft_bands');
    await expectPalette(editor, 'target-below-paint-editor', 'target-below-', 'band_gradient');
    expect(await page.evaluate(() => window.__disclosureEvents)).toHaveLength(0);
    expect(await page.evaluate(() => window.__disclosureConfig)).toEqual(await editor.evaluate(el => structuredClone(el._draftConfig ?? el._config)));
  });

  test(`${host} preserves manual state and reapplies defaults only on explicit Paint reopen (${source})`, async ({ page }) => {
    const config = configFor(host);
    config.bar.fill_style = 'gradient';
    const editor = await mount(page, host, source, config);
    const details = editor.locator('#card-paint-editor');
    await details.locator(':scope > summary').click();
    const gradient = editor.locator('#card-group-gradient-stops');
    await expect(gradient).toHaveAttribute('aria-expanded', 'true');
    await gradient.click();
    await expect(gradient).toHaveAttribute('aria-expanded', 'false');

    await editor.locator('#bar-fill-style').selectOption('bands');
    await expect(gradient).toHaveAttribute('aria-expanded', 'false');
    const segments = editor.locator('#card-group-segments');
    await segments.click();
    await expect(segments).toHaveAttribute('aria-expanded', 'true');
    await editor.evaluate(async el => { el.setConfig(el._draftConfig ?? el._config); await el.updateComplete; });
    await expect(segments).toHaveAttribute('aria-expanded', 'true');
    await expect(gradient).toHaveAttribute('aria-expanded', 'false');

    await details.locator(':scope > summary').click();
    await expect(details).not.toHaveAttribute('open', '');
    await details.locator(':scope > summary').press('Enter');
    await expect(details).toHaveAttribute('open', '');
    await expect(segments).toHaveAttribute('aria-expanded', 'true');
    await expect(gradient).toHaveAttribute('aria-expanded', 'false');
    expect(await page.evaluate(() => window.__disclosureEvents.length)).toBe(1);
  });

  test(`${host} leaves disabled directions closed and preserves child state through Paint toggles (${source})`, async ({ page }) => {
    const config = configFor(host);
    delete config.baseline.below;
    delete config.target.when_below;
    const editor = await mount(page, host, source, config);
    const baseline = editor.locator('#card-group-baseline');
    await baseline.click();
    await expectPalette(editor, 'baseline-above-paint-editor', 'baseline-above-', 'gradient');
    await expect(editor.locator('#baseline-below-paint-editor')).not.toHaveAttribute('open', '');
    const stops = editor.locator('#card-group-baseline-above-gradient-stops');
    await stops.click();
    await expect(stops).toHaveAttribute('aria-expanded', 'false');
    await editor.locator('#baseline-above-paint-enabled').uncheck();
    await editor.locator('#baseline-above-paint-enabled').check();
    await expect(stops).toHaveAttribute('aria-expanded', 'false');

    const target = editor.locator('#card-group-marker-target');
    await target.click();
    await expect(editor.locator('#card-group-target-above')).toHaveAttribute('aria-expanded', 'true');
    await expect(editor.locator('#card-group-target-below')).toHaveAttribute('aria-expanded', 'false');
    const below = editor.locator('#card-group-target-below');
    await below.press('Enter');
    await expect(editor.locator('#target-below-value')).toBeEditable();
    await expect(editor.locator('#target-below-show')).toBeVisible();
    await below.press('Tab');
    await expect(editor.locator('#target-below-value')).toBeFocused();
    for (const child of ['appearance', 'labels']) {
      await expect(editor.locator(`#card-group-target-below-${child}`)).toHaveAttribute('aria-expanded', 'false');
    }
    await expect(editor.locator('#target-below-paint-editor')).not.toHaveAttribute('open', '');
    await below.click();
    expect(await page.evaluate(() => window.__disclosureEvents.length)).toBe(2);
  });
}

for (const source of ['src', 'dist']) test(`Entity Target and Baseline expansion stays scoped (${source})`, async ({ page }) => {
  const config = {
    bar: { fill_style: 'band_gradient' },
    baseline: { at: '40%', above: paint('soft_bands') },
    target: { at: '50%', when_above: paint('gradient') },
    entities: [
      { entity: 'sensor.a', bar: { fill_style: 'solid' }, baseline: { at: '20%', above: paint('gradient') }, target: { at: '70%', when_above: paint('bands') } },
      { entity: 'sensor.b', baseline: { at: '30%', above: paint('solid') }, target: { at: '80%', when_above: paint('gradient') } },
      { entity: 'sensor.c' },
    ],
  };
  const editor = await mount(page, 'Card', source, config);
  await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
  const firstTarget = editor.locator('#entity-0-group-target');
  await firstTarget.click();
  await expect(firstTarget).toHaveAttribute('aria-expanded', 'true');
  await expectPalette(editor, 'entity-0-target-above-paint-editor', 'entity-0-target-above-', 'bands');
  await expect(editor.locator('#entity-1-group-target')).toHaveAttribute('aria-expanded', 'false');
  await expect(editor.locator('#card-group-marker-target')).toHaveAttribute('aria-expanded', 'false');
  const firstBar = editor.locator('#entity-0-group-bar');
  await firstBar.click();
  const firstBaseline = editor.locator('#entity-0-group-baseline');
  await firstBaseline.click();
  const value = editor.locator('#entity-0-baseline-value');
  const abovePaint = editor.locator('#entity-0-baseline-above-paint-editor');
  expect((await value.boundingBox()).y).toBeLessThan((await abovePaint.boundingBox()).y);
  await expectPalette(editor, 'entity-0-baseline-above-paint-editor', 'entity-0-baseline-above-', 'gradient');
  await expect(editor.locator('#entity-1-group-baseline')).toHaveAttribute('aria-expanded', 'false');
  const entityBarPaint = editor.locator('#entity-0-paint-editor');
  await entityBarPaint.locator(':scope > summary').click();
  await expect(editor.locator('#entity-0-group-segments')).toHaveAttribute('aria-expanded', 'false');
  await expect(editor.locator('#entity-0-group-gradient-stops')).toHaveAttribute('aria-expanded', 'false');

  const secondOverrides = editor.locator('[data-action="toggle-entity-overrides"][data-index="1"]');
  await editor.locator('[data-action="toggle-bar"]').nth(1).click();
  await secondOverrides.click();
  const secondTarget = editor.locator('#entity-1-group-target');
  await secondTarget.click();
  await expectPalette(editor, 'entity-1-target-above-paint-editor', 'entity-1-target-above-', 'gradient');
  await secondOverrides.click();
  await editor.locator('[data-action="toggle-bar"]').nth(2).click();
  await editor.locator('[data-action="toggle-entity-overrides"][data-index="2"]').click();
  const inheritedTarget = editor.locator('#entity-2-group-target');
  await inheritedTarget.click();
  await expectPalette(editor, 'entity-2-target-above-paint-editor', 'entity-2-target-above-', 'gradient');
  expect(await editor.evaluate(el => el._draftConfig.entities[2])).toEqual({ entity: 'sensor.c' });
  expect(await page.evaluate(() => window.__disclosureEvents)).toHaveLength(0);
});
for (const source of ['src', 'dist']) test(`Entity applies every fill-style default across Paint destinations (${source})`, async ({ page }) => {
  const entityConfig = style => ({ entities: [{ entity: 'sensor.a', bar: { fill_style: style },
    baseline: { at: '30%', above: paint(style), below: paint(style) },
    target: { at: '70%', when_above: paint(style), when_below: paint(style) } }] });
  const editor = await mount(page, 'Card', source, entityConfig('solid'));
  await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
  await editor.locator('#entity-0-group-bar').click();

  for (const style of Object.keys(styles)) {
    await editor.evaluate(async (el, config) => { el.setConfig(config); await el.updateComplete; }, entityConfig(style));

    const barPaint = editor.locator('#entity-0-paint-editor');
    if (await barPaint.getAttribute('open') !== null) await barPaint.locator(':scope > summary').click();
    await barPaint.locator(':scope > summary').click();
    await expect(barPaint).toHaveAttribute('open', '');
    for (const [suffix, expanded] of Object.entries(styles[style])) {
      await expect(editor.locator(`#entity-0-group-${suffix}`)).toHaveAttribute('aria-expanded', String(expanded));
    }

    const baseline = editor.locator('#entity-0-group-baseline');
    if (await baseline.getAttribute('aria-expanded') === 'true') await baseline.click();
    await baseline.click();
    await expectPalette(editor, 'entity-0-baseline-above-paint-editor', 'entity-0-baseline-above-', style);
    await expectPalette(editor, 'entity-0-baseline-below-paint-editor', 'entity-0-baseline-below-', style);

    const target = editor.locator('#entity-0-group-target');
    if (await target.getAttribute('aria-expanded') === 'true') await target.click();
    await target.click();
    await expectPalette(editor, 'entity-0-target-above-paint-editor', 'entity-0-target-above-', style);
    await expectPalette(editor, 'entity-0-target-below-paint-editor', 'entity-0-target-below-', style);
  }
  expect(await page.evaluate(() => window.__disclosureEvents)).toHaveLength(0);
});

const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { test, expect } = require('./visual-test.cjs');
const { mount } = require('./target-test-utils.cjs');
for (const source of ['src', 'dist']) for (const section of ['needle', 'baseline']) test(`standalone ${section} root/entity controls and focus retain their appearance (${source})`, async ({ page, browserName }) => {
  const { editor, runtime } = await mount(page, source, 'Card', {
    entities: [{ entity: 'sensor.power' }], bar: { fill_style: 'gradient', animated: false, needle: { show: true, color: 'var(--accent-color)' } },
    baseline: { enabled: false, at: { entity: { id: 'sensor.b', attribute: 'reading' }, fixed: 0 }, above: { color: 'red' }, below: { color: '#123456' } },
  }, 70, 360);
  const browserSuffix = browserName === 'webkit' ? '-webkit' : '';
  if (section === 'baseline') await editor.locator('#card-group-baseline').click();
  if (section === 'needle') await editor.locator('#card-group-needle').click();
  const root = editor.locator(`.card-subgroup[data-group="${section}"]`);
  if (section === 'needle') await editor.evaluate(element => element.shadowRoot.activeElement?.blur());
  await page.mouse.move(0, 0);
  await expectEditorLayout(root, expect);
  const control = editor.locator(section === 'baseline' ? '#baseline-value' : '[data-field="bar-needle-color-text-fallback"]');
  if (section === 'baseline') {
    await expect(control).toHaveAttribute('type', 'text'); await expect(control).toHaveValue('0');
    await control.fill('25%');
    expect((await editor.evaluate(el => el._draftConfig)).baseline.at).toEqual({ entity: { id: 'sensor.b', attribute: 'reading' }, percent: 25 });
    await control.fill('0');
    expect((await editor.evaluate(el => el._draftConfig)).baseline.at).toEqual({ entity: { id: 'sensor.b', attribute: 'reading' }, fixed: 0 });
  } else {
    const extent = editor.locator('#bar-needle-fill-extent');
    await expect(extent).toHaveValue('full');
    await extent.selectOption('value');
    await expect(runtime.locator('.bar-fill-reveal')).toHaveCSS('clip-path', /30%/);
    await expect(runtime.locator('.needle-marker')).toBeVisible();
    await control.fill('red');
  }
  await expect(control).toBeFocused();
  await editor.locator('button[data-action="toggle-entity-overrides"]').click();
  await editor.locator('#entity-0-group-bar').click();
  await editor.locator(`#entity-0-group-${section}`).click();
  await editor.evaluate(element => element.shadowRoot.activeElement?.blur());
  await page.mouse.move(0, 0);
  await expectEditorLayout(editor.locator(`.override-group:not(.card-subgroup)[data-group="${section}"]`), expect);
  if (section === 'needle') {
    const extent = editor.locator('#entity-0-needle-fill-extent');
    const config = () => page.evaluate(() => window.__targetConfig);
    await expect(extent).toHaveValue('inherit');
    await expect(extent.locator('option').first()).toHaveText('Inherit (To value)');
    await extent.selectOption('full');
    expect((await config()).entities[0].bar.needle).toEqual({ fill_extent: 'full' });
    await expect(runtime.locator('.bar-fill-reveal')).not.toHaveCSS('clip-path', /30%/);
    await extent.selectOption('inherit');
    expect((await config()).entities[0].bar).toBeUndefined();
    await expect(runtime.locator('.bar-fill-reveal')).toHaveCSS('clip-path', /30%/);
    const saved = await config();
    expect(saved.bar.needle).toEqual({ show: true, color: 'red', fill_extent: 'value' });
    await editor.locator('#entity-0-needle-mode').uncheck();
    await expect(extent).toBeHidden();
    await expect(runtime.locator('.needle-marker')).toHaveCount(0);
    await page.evaluate(saved => window.__replaceTarget(saved), saved);
    await expect(extent).toBeVisible();
    await expect(runtime.locator('.needle-marker')).toBeVisible();
  }
  if (section === 'baseline') {
    const inherit = editor.locator('#entity-0-baseline-inherit'), enable = editor.locator('#entity-0-baseline-show');
    await expect(inherit).toBeChecked(); await expect(enable).not.toBeChecked(); await expect(enable).not.toBeDisabled();
    const cardBaseline = (await editor.evaluate(el => el._draftConfig)).baseline;
    await enable.check();
    expect((await editor.evaluate(el => el._draftConfig)).entities[0].baseline.enabled).toBe(true);
    await expect(inherit).not.toBeChecked(); await expect(enable).not.toBeDisabled();
    await inherit.check();
    expect((await editor.evaluate(el => el._draftConfig)).entities[0].baseline).toBeUndefined();
    expect((await editor.evaluate(el => el._draftConfig)).baseline).toEqual(cardBaseline);
    await expect(inherit).toBeChecked(); await expect(enable).not.toBeChecked();
  }
  if (section === 'baseline') {
    const entityValue = editor.locator('#entity-0-baseline-value');
    await expect(entityValue).toHaveAttribute('type', 'text');
    await expect(entityValue).toHaveValue('');
    await expect(entityValue).toHaveAttribute('placeholder', '0');
    await entityValue.fill('35%');
    expect((await editor.evaluate(el => el._draftConfig)).entities[0].baseline.at).toEqual({ entity: { id: 'sensor.b', attribute: 'reading' }, percent: 35 });
    await expect(entityValue).toBeFocused();
  }
});

// Start each edit with identical shorthand so a later Card change exposes lost ownership.
for (const source of ['src', 'dist']) for (const edit of ['extent', 'color', 'mode']) {
  test(`Entity boolean Needle retains its settings after ${edit} edit, echo and reopen (${source})`, async ({ page }) => {
    const { editor, runtime } = await mount(page, source, 'Card', {
      bar: { animated: false, needle: true }, entities: [{ entity: 'sensor.power', bar: { needle: true } }],
    }, 70, 360);
    await editor.locator('#card-group-needle').click();
    await editor.locator('button[data-action="toggle-entity-overrides"]').click();
    await editor.locator('#entity-0-group-bar').click();
    await editor.locator('#entity-0-group-needle').click();
    const extent = editor.locator('#entity-0-needle-fill-extent');
    const mode = editor.locator('#entity-0-needle-mode');
    const marker = runtime.locator('.needle-marker');
    const reveal = runtime.locator('.bar-fill-reveal');
    await expect(extent).toHaveValue('full');
    if (edit === 'extent') {
      await extent.selectOption('value');
      await editor.locator('#bar-needle-color-text-fallback').fill('red');
    } else {
      if (edit === 'color') await editor.locator('#entity-0-needle-color-text-fallback').fill('#008000');
      await editor.locator('#bar-needle-fill-extent').selectOption('value');
      if (edit === 'mode') {
        await expect(extent).toHaveValue('full');
        await mode.uncheck();
        await expect(marker).toHaveCount(0);
        await mode.check();
      }
    }

    const saved = await page.evaluate(() => window.__targetEvents.at(-1));
    const expected = edit === 'extent' ? 'value' : 'full';
    const color = edit === 'color' ? '#008000' : '#ffffff';
    expect.soft(saved.entities[0].bar.needle).toMatchObject({ show: true, fill_extent: expected,
      ...(edit === 'mode' ? {} : { color }) });
    expect.soft(await marker.evaluate(node => getComputedStyle(node).backgroundColor))
      .toBe(edit === 'color' ? 'rgb(0, 128, 0)' : 'rgb(255, 255, 255)');
    expect.soft(await reveal.evaluate(node => getComputedStyle(node).clipPath.includes('30%'))).toBe(expected === 'value');

    await editor.evaluate(async (current, config) => {
      const fresh = await customElements.get('sensor-bar-card-plus').getConfigElement();
      fresh.setConfig(config);
      fresh.hass = window.__targetHass;
      current.replaceWith(fresh);
      await fresh.updateComplete;
    }, saved);
    expect.soft(await extent.inputValue()).toBe(expected);
    expect.soft(await editor.locator('#entity-0-needle-color').inputValue()).toBe(color);
  });
}

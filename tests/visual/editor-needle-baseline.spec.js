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

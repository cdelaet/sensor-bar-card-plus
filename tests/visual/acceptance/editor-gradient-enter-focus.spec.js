const { test, expect } = require('../visual-test.cjs');
const { d, mountPaletteEditor, paletteSelector, focusAndMeasure, expectFocusAndViewport } = require('./palette-keyboard-focus-driver.cjs');

for (const source of ['src', 'dist']) for (const scope of ['root', 'entity']) {
  test(`Card/Entity Gradient Stop position Enter preserves focus and viewport (${source}, ${scope})`, async ({ page }) => {
    const editor = await mountPaletteEditor(page, source, scope);
    const control = editor.locator(paletteSelector(scope, 'pos')).nth(1);
    const eventsBefore = await d.count(page);
    await editor.locator('#title').evaluate(element => { window.__unaffectedControl = element; });
    if (scope === 'entity') {
      await editor.locator('[data-action="drag-bar"]').first().focus();
      await page.keyboard.press('Space');
      const indicator = editor.locator('.bar-drop-indicator');
      await expect(indicator).toHaveCount(1);
      for (let tabs = 0; tabs < 80 && !await control.evaluate(node => node.getRootNode().activeElement === node); tabs++) {
        await page.keyboard.press('Tab');
      }
      await expect(control).toBeFocused();
      expect.soft(await indicator.count(), 'Tab away cancels the reorder before Enter').toBe(0);
      expect(await d.count(page)).toBe(eventsBefore);
      await control.evaluate(node => {
        window.__gradientEnterSeen = false;
        node.addEventListener('keydown', event => { if (event.key === 'Enter') window.__gradientEnterSeen = true; });
      });
    }
    const viewportBefore = await focusAndMeasure(page, control);

    await control.fill('60');
    await page.keyboard.press('Enter');

    if (scope === 'entity') {
      expect.soft(await page.evaluate(() => window.__gradientEnterSeen), 'Enter reaches the focused input').toBe(true);
      expect.soft(await editor.locator('.bar-drop-indicator').count()).toBe(0);
    }
    await expect.poll(() => d.count(page)).toBe(eventsBefore + 1);
    await expectFocusAndViewport(editor, page, control, viewportBefore);
    const path = scope === 'entity' ? 'entities.0.bar.paint.gradient_stops' : 'bar.paint.gradient_stops';
    expect(d.read(await d.saved(page), path)).toEqual([
      { pos: 0, color: '#112233' },
      { pos: 60, color: '#445566' },
    ]);
  });

  test(`Card/Entity crossed Gradient Stop Enter keeps focus on its editing row (${source}, ${scope})`, async ({ page }) => {
    const editor = await mountPaletteEditor(page, source, scope, 'Gradient Stops', [
      { pos: 20, color: '#112233' },
      { pos: 80, color: '#445566' },
    ]);
    const control = editor.locator(paletteSelector(scope, 'pos')).first();
    const eventsBefore = await d.count(page);
    const viewportBefore = await focusAndMeasure(page, control);

    await control.fill('90');
    await page.keyboard.press('Enter');

    await expect.poll(() => d.count(page)).toBe(eventsBefore + 1);
    await expect(control).toHaveValue('90');
    await expect(control).toBeFocused();
    expect(await control.evaluate(node => node === window.__keyboardFocusTarget)).toBe(true);
    await expect(editor.locator(paletteSelector(scope, 'pos')).nth(1)).toHaveValue('80');
    expect(await page.evaluate(() => ({ windowY: window.scrollY, mountTop: document.querySelector('#mount').scrollTop }))).toEqual(viewportBefore);
    const path = scope === 'entity' ? 'entities.0.bar.paint.gradient_stops' : 'bar.paint.gradient_stops';
    expect(d.read(await d.saved(page), path)).toEqual([
      { pos: 80, color: '#445566' },
      { pos: 90, color: '#112233' },
    ]);
  });
}

test('Tab from a keyboard grab into a nested Home Assistant picker preserves its keyboard input (src)', async ({ page }) => {
  const config = d.seed('standalone');
  const editor = await d.mount(page, 'standalone', config, { source: 'src', picker: true });
  const row = editor.locator('.bar-shell').first();
  const picker = row.locator('ha-entity-picker[data-kind="entity-picker"] input');
  await row.locator('[data-action="drag-bar"]').focus();
  await page.keyboard.press('Space');
  await expect(editor.locator('.bar-drop-indicator')).toHaveCount(1);
  for (let tabs = 0; tabs < 10 && !await picker.evaluate(node => node.getRootNode().activeElement === node); tabs++) {
    await page.keyboard.press('Tab');
  }
  await expect(picker).toBeFocused();
  expect.soft(await editor.locator('.bar-drop-indicator').count()).toBe(0);
  expect(await d.saved(page)).toEqual(config);
  await picker.evaluate(node => {
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter') node.dataset.enterReceived = 'true';
    });
  });
  await picker.fill('sensor.replacement');
  await page.keyboard.press('Enter');
  await expect(picker).toHaveAttribute('data-enter-received', 'true');
  await expect(picker).toBeFocused();
  expect(await d.count(page)).toBe(1);
  expect((await d.saved(page)).entities).toEqual([{ ...config.entities[0], entity: 'sensor.replacement' }, config.entities[1]]);
});

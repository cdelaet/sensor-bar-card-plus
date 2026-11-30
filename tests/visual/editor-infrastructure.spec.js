const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { test, expect } = require('./visual-test.cjs');
const { ensureDisclosureOpen } = require('./disclosure-test-utils.cjs');

async function mountEditor(page) {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    editor.setConfig({
      entity: 'sensor.power', title: 'Power',
      scale: { min: { fixed: 0, entity: 'sensor.minimum' }, max: 100 },
      bar: { fill_style: 'gradient', gradient_stops: [{ pos: 0, color: '#00ff00' }, { pos: 100, color: '#ff0000' }] },
      target: { at: 65, color: 'var(--primary-color)', label: { show: true, text: 'Target & reserve', precision: 1 } },
    });
    editor.addEventListener('config-changed', event => editor.setConfig(event.detail.config));
    document.querySelector('#mount').style.width = '360px';
    document.querySelector('#mount').append(editor);
  });
  return page.locator('sensor-bar-card-plus-editor');
}

test('editor drafts, focus and disclosures survive echo and a structural render', async ({ page }) => {
  const editor = await mountEditor(page);
  await ensureDisclosureOpen(editor.locator('#card-paint-editor'));
  await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
  await editor.locator('#gradient-draft-pos').fill('45');
  const title = editor.locator('#title');
  await title.fill('Edited Power');
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.id)).toBe('title');
  await expect(editor.locator('#gradient-draft-pos')).toHaveValue('45');
  await editor.locator('#card-group-marker-target').click();
  await expect(editor.locator('#gradient-draft-pos')).toHaveValue('45');
  await expect(editor.locator('#card-group-gradient-stops')).toHaveAttribute('aria-expanded', 'true');
  await editor.locator('#gradient-draft-pos').press('Enter');
  await expect(editor.locator('input[data-kind="gradient-pos"]')).toHaveCount(3);
  await expect(editor.locator('input[data-kind="gradient-pos"]').nth(1)).toHaveValue('45');
});

test('standalone Scale and collapsed Target controls retain their layout', async ({ page, browserName }) => {
  const browserSuffix = browserName === 'webkit' ? '-webkit' : '';
  const editor = await mountEditor(page);
  await editor.locator('#card-group-marker-target').click();
  await editor.evaluate(element => element.shadowRoot.activeElement?.blur());
  await page.mouse.move(0, 0);
  await expectEditorLayout(editor.locator('.section').filter({ has: page.getByRole('heading', { name: 'Scale', exact: true }) }), expect);
  await expectEditorLayout(editor.locator('.card-subgroup[data-group="marker-target"]'), expect);
});

const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { test, expect } = require('./visual-test.cjs');
const { snapshotName } = require('./snapshot-name.cjs');

async function mountEditor(page) {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    editor.setConfig({
      entities: [{ entity: 'sensor.power', scale: { min: { entity: 'sensor.minimum' } }, formatting: { decimal: 0 } }],
      scale: { min: 10, max: 100 }, formatting: { unit: 'W', decimal: 2 },
    });
    editor.addEventListener('config-changed', event => editor.setConfig(event.detail.config));
    document.querySelector('#mount').style.width = '360px';
    document.querySelector('#mount').append(editor);
  });
  return page.locator('sensor-bar-card-plus-editor');
}

test('Scale and Formatting preserve focused fields and inherited override presentation', async ({ page }) => {
  const editor = await mountEditor(page);
  await editor.evaluate(el => {
    const preview = document.createElement('sensor-bar-card-plus');
    preview.setConfig(el._draftConfig);
    el.hass = preview.hass = { states: {
      'sensor.power': window.__sbcpCreateState(40, { unit_of_measurement: 'W' }),
      'sensor.symbol': window.__sbcpCreateState('MW', { text: 'GW' }),
    } };
    document.body.append(preview);
    el.addEventListener('config-changed', event => preview.setConfig(event.detail.config));
  });
  const preview = page.locator('sensor-bar-card-plus .row .unit').first();
  await editor.locator('#scale-max').fill('120');
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.id)).toBe('scale-max');
  await editor.locator('#formatting-unit').fill('kW');
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.id)).toBe('formatting-unit');
  await editor.locator('button[data-action="toggle-entity-overrides"]').click();
  await editor.locator('#entity-0-group-scale').click();
  await expect(editor.locator('#entity-0-min')).toHaveValue('');
  await expect(editor.locator('#entity-0-max')).toHaveValue('');
  await expect(editor.locator('#entity-0-max')).toHaveAttribute('placeholder', '120');
  await editor.locator('#entity-0-group-formatting').click();
  const local = editor.locator('#entity-0-formatting-unit');
  await expect(local).toHaveValue('');
  await expect(local).toHaveAttribute('placeholder', 'kW');
  await expect(preview).toHaveText('kW');
  await editor.locator('#formatting-unit-entity').fill('sensor.symbol');
  await expect(preview).toHaveText('MW');
  await editor.locator('#formatting-unit-attribute').pressSequentially('text');
  await expect(preview).toHaveText('GW');
  await editor.locator('#entity-0-formatting-unit').fill('Wh');
  await expect(preview).toHaveText('Wh');
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.id)).toBe('entity-0-formatting-unit');
  await editor.locator('#entity-0-formatting-inherit').check();
  await expect(local).toHaveValue('');
  await expect(local).toHaveAttribute('placeholder', 'kW');
  await expect(preview).toHaveText('GW');
  await editor.locator('#formatting-unit-entity').fill('');
  await expect(preview).toHaveText('kW');
  await expect(editor.locator('#entity-0-group-formatting')).toHaveAttribute('aria-expanded', 'true');
});

test('Formatting root and override controls retain their pre-extraction appearance', async ({ page }) => {
  const editor = await mountEditor(page);
  await page.mouse.move(0, 0);
  await expectEditorLayout(editor.locator('.section').filter({ has: page.getByRole('heading', { name: 'Formatting', exact: true }) }), expect);
  await editor.locator('button[data-action="toggle-entity-overrides"]').click();
  await editor.locator('#entity-0-group-formatting').click();
  await editor.evaluate(element => element.shadowRoot.activeElement?.blur());
  await page.mouse.move(0, 0);
  await expectEditorLayout(editor.locator('.override-group[data-group="formatting"]'), expect);
});

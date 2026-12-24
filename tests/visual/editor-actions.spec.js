const { test, expect } = require('./visual-test.cjs');

test('Actions selectors round-trip without replacing the focused editor control', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    if (!customElements.get('ha-selector')) {
      customElements.define('ha-selector', class extends HTMLElement {
        constructor() { super(); this.tabIndex = 0; }
      });
    }
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    editor.setConfig({
      tap_action: { action: 'toggle', custom_action_data: { keep: true } },
      entities: [
        { entity: 'sensor.one', custom_row_key: 'keep' },
        { entity: 'sensor.two' },
      ],
    });
    editor.addEventListener('config-changed', event => {
      window.__editorConfig = event.detail.config;
      editor.setConfig(event.detail.config);
    });
    document.querySelector('#mount').append(editor);
  });
  const editor = page.locator('sensor-bar-card-plus-editor');
  const cardTap = editor.locator('ha-selector[data-kind="card-action"][data-slot="tap_action"]');
  await cardTap.focus();
  await cardTap.evaluate(element => { element.__keptIdentity = true; });
  await cardTap.evaluate(element => element.dispatchEvent(new CustomEvent('value-changed', {
    detail: { value: { action: 'perform-action', perform_action: 'light.toggle', custom_action_data: { keep: false }, untouched: 42 } },
    bubbles: true,
    composed: true,
  })));
  expect(await cardTap.evaluate(element => element.__keptIdentity)).toBe(true);
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.dataset?.slot)).toBe('tap_action');
  expect(await page.evaluate(() => window.__editorConfig.tap_action)).toEqual({
    action: 'perform-action', perform_action: 'light.toggle', custom_action_data: { keep: false }, untouched: 42,
  });
  expect(await page.evaluate(() => window.__editorConfig.entities[0].custom_row_key)).toBe('keep');

  await editor.locator('button[data-action="toggle-entity-overrides"]').first().click();
  await editor.locator('#entity-0-group-actions').click();
  const rowTap = editor.locator('ha-selector[data-kind="entity-action"][data-index="0"][data-slot="tap_action"]');
  await rowTap.focus();
  await rowTap.evaluate(element => { element.__keptIdentity = true; });
  await rowTap.evaluate(element => element.dispatchEvent(new CustomEvent('value-changed', {
    detail: { value: { action: 'none', reason: 'user choice' } },
    bubbles: true,
    composed: true,
  })));
  expect(await rowTap.evaluate(element => element.__keptIdentity)).toBe(true);
  await expect.poll(() => editor.evaluate(element => element.shadowRoot.activeElement?.dataset?.slot)).toBe('tap_action');
  expect(await page.evaluate(() => window.__editorConfig.entities[0].tap_action)).toEqual({ action: 'none', reason: 'user choice' });
  expect(await page.evaluate(() => window.__editorConfig.entities[1].tap_action)).toBeUndefined();
  for (const slot of ['hold_action', 'double_tap_action']) {
    const root = editor.locator(`ha-selector[data-kind="card-action"][data-slot="${slot}"]`);
    const row = editor.locator(`ha-selector[data-kind="entity-action"][data-index="0"][data-slot="${slot}"]`);
    const change = (control, value) => control.evaluate((node, value) => node.dispatchEvent(new CustomEvent('value-changed', {
      detail: { value }, bubbles: true, composed: true,
    })), value);
    await change(root, { action: 'navigate', navigation_path: '/energy' });
    expect(await row.evaluate(node => node.selector.ui_action.default_action)).toBe('navigate');
    await change(row, { action: 'none' });
    expect(await page.evaluate(key => window.__editorConfig.entities[0][key], slot)).toEqual({ action: 'none' });
    await change(row, undefined);
    await change(root, undefined);
    expect(await page.evaluate(key => [Object.hasOwn(window.__editorConfig, key),
      Object.hasOwn(window.__editorConfig.entities[0], key)], slot)).toEqual([false, false]);
    expect(await row.evaluate(node => node.selector.ui_action.default_action)).toBe('none');
  }
});

const d = require('./acceptance/editor-driver.cjs');

for (const source of ['src', 'dist']) {
  test(`Component Actions inherit, clear and stay with the edited declaration (${source})`, async ({ page }) => {
    await page.addInitScript(() => customElements.define('ha-selector', class extends HTMLElement {
      connectedCallback() { this.tabIndex = 0; this.style.display = 'block'; this.style.height = '32px'; }
    }));
    const config = {
      hold_action: { action: 'url', url_path: '/history' },
      stacks: [{ name: 'Power', mode: 'actual', future: 42, double_tap_action: { action: 'navigate', navigation_path: '/energy' },
        components: [
          { name: 'Load', value: { entity: { id: 'sensor.power', attribute: 'watts' } }, extra: { keep: true } },
          { name: 'Base', value: 15 }, { available: true },
        ] }],
    };
    const editor = await d.mount(page, 'standalone', config, { source });
    const components = editor.locator('.stack-component-shell');
    const stack = editor.locator('.bar-shell[data-bar-kind="stack"]');
    const selector = (index, slot = 'tap_action') =>
      components.nth(index).locator(`ha-selector[data-kind="component-action"][data-slot="${slot}"]`);
    const open = async index => {
      const row = components.nth(index);
      await d.openDisclosure(row.locator('[data-action="toggle-stack-component"]'));
      await d.openDisclosure(row.getByRole('button', { name: /Actions/ }));
    };
    const inspect = control => control.evaluate(node => [node.selector.ui_action.default_action, node.value ?? null]);
    const change = async (control, value) => {
      const before = await d.count(page);
      await control.focus();
      const saved = await d.commit(page, editor, () => control.evaluate((node, value) => {
        node.dispatchEvent(new CustomEvent('value-changed', { detail: { value }, bubbles: true, composed: true }));
      }, value));
      expect(await d.count(page)).toBe(before + 1);
      await expect(control).toBeFocused();
      return saved;
    };
    expect(await components.locator('ha-selector').count()).toBe(9);
    await open(0);
    expect(await inspect(selector(0))).toEqual(['more-info', null]);
    expect(await inspect(selector(0, 'hold_action'))).toEqual(['url', null]);
    expect(await inspect(selector(0, 'double_tap_action'))).toEqual(['navigate', null]);
    expect(await inspect(selector(1))).toEqual(['none', null]);
    expect(await inspect(selector(2))).toEqual(['none', null]);
    expect(await d.count(page)).toBe(0);
    expect(await d.saved(page)).toEqual(config);
    await editor.evaluate(el => {
      const preview = document.createElement('sensor-bar-card-plus');
      preview.preview = true;
      preview.hass = { states: { 'sensor.power': { state: '42', attributes: { watts: 25 } } } };
      el.after(preview);
      el.addEventListener('config-changed', e => preview.setConfig(e.detail.config));
    });
    const layer = page.locator('sensor-bar-card-plus [data-layer="component:0"]');
    const info = { action: 'more-info', entity: 'sensor.other' };
    const advanced = { action: 'perform-action', perform_action: 'light.turn_on', target: { entity_id: 'light.desk' },
      data: { brightness: 70 }, confirmation: { text: 'Proceed?' }, future: { keep: true } };
    const none = { action: 'none' };
    await selector(0).evaluate(node => { window.__tap = node; });
    await change(selector(0), none);
    await expect(layer).not.toHaveAttribute('tabindex', '0');
    await change(selector(0, 'hold_action'), advanced);
    await change(selector(0, 'double_tap_action'), none);
    await change(selector(0), undefined);
    await expect(layer).toHaveAttribute('tabindex', '0');
    await layer.press('Enter');
    expect(await page.evaluate(() => window.__lastHassAction.detail.config.entity)).toBe('sensor.power');
    await change(selector(0), info);
    await layer.press('Space');
    expect(await page.evaluate(() => window.__lastHassAction.detail.config.entity)).toBe('sensor.other');
    const original = { ...config.stacks[0].components[0], tap_action: info, hold_action: advanced, double_tap_action: none };
    expect((await d.saved(page)).stacks[0].components[0]).toEqual(original);
    const parent = stack.locator('ha-selector[data-kind="entity-action"][data-slot="tap_action"]');
    await d.openDisclosure(stack.locator('button[data-group="actions"]').last());
    await change(parent, { action: 'toggle' });
    expect(await inspect(selector(0))).toEqual(['toggle', info]);
    expect(await inspect(selector(1))).toEqual(['toggle', null]);
    await change(parent, undefined);
    expect(await inspect(selector(2))).toEqual(['none', null]);
    const stackHold = stack.locator('ha-selector[data-kind="entity-action"][data-slot="hold_action"]');
    const stackDouble = stack.locator('ha-selector[data-kind="entity-action"][data-slot="double_tap_action"]');
    await change(stackHold, none);
    expect(await inspect(selector(0, 'hold_action'))).toEqual(['none', advanced]);
    await change(stackHold, undefined);
    await change(stackDouble, undefined);
    expect(await inspect(selector(1, 'double_tap_action'))).toEqual(['none', null]);
    await change(stackDouble, config.stacks[0].double_tap_action);
    await open(1);
    await change(selector(1), none);
    await open(2);
    await change(selector(2), info);
    await d.commit(page, editor, () => components.first().locator('[data-action="move-stack-component-down"]').click());
    expect(await selector(1).evaluate(node => node === window.__tap)).toBe(true);
    await d.commit(page, editor, () => components.nth(1).locator('[data-action="duplicate-stack-component"]').click());
    const saved = await change(selector(1), undefined);
    const cleared = { ...original };
    delete cleared.tap_action;
    expect(saved).toEqual({ ...config, stacks: [{ ...config.stacks[0], components: [
      { ...config.stacks[0].components[1], tap_action: none }, cleared, { ...original, name: 'Load copy' }, { available: true, tap_action: info },
    ] }] });
    const before = await d.count(page);
    await d.reopen(page, editor);
    await open(1);
    expect(await inspect(selector(1))).toEqual(['more-info', null]);
    expect(await inspect(selector(1, 'hold_action'))).toEqual(['url', advanced]);
    expect(await inspect(selector(2))).toEqual(['more-info', info]);
    await d.foreign(editor, { ...saved, tap_action: { action: 'navigate', navigation_path: '/new' } });
    expect(await inspect(selector(1))).toEqual(['navigate', null]);
    expect(await d.count(page)).toBe(before);
  });
}

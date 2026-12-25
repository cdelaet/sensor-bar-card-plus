const { test, expect } = require('./visual-test.cjs');

const state = { state: '42', attributes: { friendly_name: 'Temperature', unit_of_measurement: '°C' } };

async function render(page, config) {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async config => {
    const state = { state: '42', attributes: { friendly_name: 'Temperature', unit_of_measurement: '°C' } };
    await window.__sbcpRenderCard({ config, states: { 'sensor.room': state, 'sensor.outside': state } });
  }, config);
}

async function lastAction(page) {
  return page.evaluate(() => window.__lastHassAction);
}

async function expectLastAction(page, action) {
  await expect.poll(() => page.evaluate(() => window.__lastHassAction?.detail?.action), { timeout: 2000 }).toBe(action);
}

test('omitted action config preserves immediate row tap as HA more-info', async ({ page }) => {
  await render(page, { entity: 'sensor.room' });
  const row = page.locator('.row[data-entity="sensor.room"]');
  await row.click();
  const emitted = await lastAction(page);
  expect(emitted.detail).toEqual({ config: { entity: 'sensor.room', tap_action: { action: 'more-info' } }, action: 'tap' });
  expect(emitted.bubbles).toBe(true);
  expect(emitted.composed).toBe(true);
});

test('actions inherit from card config and row overrides stay isolated', async ({ page }) => {
  await render(page, {
    tap_action: { action: 'toggle', custom_advanced_field: { keep: true } },
    entities: [
      { entity: 'sensor.room' },
      { entity: 'sensor.outside', tap_action: { action: 'url', url_path: '/local/room' } },
    ],
  });
  await page.locator('.row[data-entity="sensor.room"]').click();
  expect((await lastAction(page)).detail).toEqual({
    config: { tap_action: { action: 'toggle', custom_advanced_field: { keep: true } }, entities: [{ entity: 'sensor.room' }, { entity: 'sensor.outside', tap_action: { action: 'url', url_path: '/local/room' } }], entity: 'sensor.room' },
    action: 'tap',
  });
  await page.locator('.row[data-entity="sensor.outside"]').click();
  const second = (await lastAction(page)).detail;
  expect(second.action).toBe('tap');
  expect(second.config.entity).toBe('sensor.outside');
  expect(second.config.tap_action).toEqual({ action: 'url', url_path: '/local/room' });
});

test('none suppresses inherited tap and explicit action fields are preserved in the bridge', async ({ page }) => {
  await render(page, {
    tap_action: { action: 'toggle' },
    entities: [{ entity: 'sensor.room', tap_action: { action: 'none' } }],
  });
  const row = page.locator('.row[data-entity="sensor.room"]');
  await expect(row).not.toHaveAttribute('tabindex', '0');
  await row.click();
  expect(await lastAction(page)).toBeNull();
});

test('setConfig adds and updates actions on the existing rendered rows', async ({ page }) => {
  await render(page, { entities: [{ entity: 'sensor.room' }, { entity: 'sensor.outside' }] });
  const card = page.locator('sensor-bar-card-plus');
  const row = entity => page.locator(`.row[data-entity="${entity}"]`);

  await card.evaluate(element => element.setConfig({
    tap_action: { action: 'navigate', navigation_path: '/lovelace/room' },
    entities: [
      { entity: 'sensor.room', tap_action: { action: 'navigate', navigation_path: '/lovelace/override' } },
      { entity: 'sensor.outside' },
    ],
  }));
  await row('sensor.room').click();
  expect((await lastAction(page)).detail.config.tap_action).toEqual({ action: 'navigate', navigation_path: '/lovelace/override' });
  await row('sensor.outside').click();
  expect((await lastAction(page)).detail.config.tap_action).toEqual({ action: 'navigate', navigation_path: '/lovelace/room' });

  await card.evaluate(element => element.setConfig({
    tap_action: { action: 'navigate', navigation_path: '/lovelace/updated' },
    entities: [{ entity: 'sensor.room' }, { entity: 'sensor.outside' }],
  }));
  await row('sensor.room').click();
  expect((await lastAction(page)).detail.config.tap_action).toEqual({ action: 'navigate', navigation_path: '/lovelace/updated' });
});

test('disconnecting and reconnecting the same card restores actions without duplicates', async ({ page }) => {
  await render(page, {
    tap_action: { action: 'navigate', navigation_path: '/lovelace/card-default' },
    entities: [
      { entity: 'sensor.room' },
      { entity: 'sensor.outside', tap_action: { action: 'navigate', navigation_path: '/lovelace/row-override' } },
    ],
  });
  await page.evaluate(() => {
    window.__rowActionDispatches = [];
    document.querySelector('sensor-bar-card-plus').addEventListener('hass-action', event => {
      window.__rowActionDispatches.push(event.detail);
    });
  });
  const card = page.locator('sensor-bar-card-plus');

  for (let cycle = 0; cycle < 3; cycle += 1) {
    await card.evaluate(element => { const parent = element.parentElement; element.remove(); parent.append(element); });
    await page.locator('.row[data-entity="sensor.room"]').click();
    expect(await page.evaluate(() => window.__rowActionDispatches.at(-1).config.tap_action.navigation_path)).toBe('/lovelace/card-default');
    await page.locator('.row[data-entity="sensor.outside"]').click();
    expect(await page.evaluate(() => window.__rowActionDispatches.at(-1).config.tap_action.navigation_path)).toBe('/lovelace/row-override');
  }

  expect(await page.evaluate(() => window.__rowActionDispatches.length)).toBe(6);
});

test('reconnection preserves hold and double-tap gestures', async ({ page }) => {
  await render(page, {
    tap_action: { action: 'toggle' },
    hold_action: { action: 'navigate', navigation_path: '/lovelace/held' },
    double_tap_action: { action: 'navigate', navigation_path: '/lovelace/double' },
    entity: 'sensor.room',
  });
  const card = page.locator('sensor-bar-card-plus');
  await card.evaluate(element => { const parent = element.parentElement; element.remove(); parent.append(element); });
  const row = page.locator('.row[data-entity="sensor.room"]');

  await row.click();
  await row.click();
  await expectLastAction(page, 'double_tap');
  expect((await lastAction(page)).detail.config.double_tap_action.navigation_path).toBe('/lovelace/double');

  await page.evaluate(() => { window.__lastHassAction = null; });
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(600);
  await page.mouse.up();
  await expectLastAction(page, 'hold');
  expect((await lastAction(page)).detail.config.hold_action.navigation_path).toBe('/lovelace/held');
});

test('hold and double tap dispatch only their matching action', async ({ page }) => {
  await render(page, {
    entity: 'sensor.room',
    tap_action: { action: 'toggle' },
    hold_action: { action: 'perform-action', perform_action: 'light.turn_on', data: { brightness: 10 } },
    double_tap_action: { action: 'navigate', navigation_path: '/lovelace/0' },
  });
  const row = page.locator('.row[data-entity="sensor.room"]');
  await row.click();
  await expectLastAction(page, 'tap');

  await page.evaluate(() => { window.__lastHassAction = null; });
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expectLastAction(page, 'hold');
  expect((await lastAction(page)).detail.config.hold_action).toEqual({ action: 'perform-action', perform_action: 'light.turn_on', data: { brightness: 10 } });

  await page.evaluate(() => { window.__lastHassAction = null; });
  await row.click(); await row.click();
  await expectLastAction(page, 'double_tap');
});

test('a held mouse gesture emits only hold after release and its click window', async ({ page }) => {
  await render(page, {
    entity: 'sensor.room',
    tap_action: { action: 'toggle' },
    hold_action: { action: 'perform-action', perform_action: 'light.turn_on' },
    double_tap_action: { action: 'navigate', navigation_path: '/lovelace/0' },
  });
  await page.evaluate(() => {
    window.__rowActions = [];
    document.querySelector('sensor-bar-card-plus').addEventListener('hass-action', event => {
      window.__rowActions.push(event.detail.action);
    });
  });
  const row = page.locator('.row[data-entity="sensor.room"]');
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__rowActions), { timeout: 2000 }).toEqual(['hold']);
});

test('hold none consumes inherited and row-overridden long presses without disabling tap gestures', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    await window.__sbcpRenderCard({
      config: {
        tap_action: { action: 'more-info' },
        hold_action: { action: 'none' },
        entities: [
          { entity: 'sensor.test' },
          {
            entity: 'light.test',
            tap_action: { action: 'toggle' },
            hold_action: { action: 'none' },
            double_tap_action: { action: 'more-info' },
          },
        ],
      },
      states: {
        'sensor.test': { state: '42', attributes: { friendly_name: 'Temperature' } },
        'light.test': { state: 'on', attributes: { friendly_name: 'Toilet light' } },
      },
    });
    window.__rowActions = [];
    document.querySelector('sensor-bar-card-plus').addEventListener('hass-action', event => {
      window.__rowActions.push(event.detail);
    });
  });

  for (const entity of ['sensor.test', 'light.test']) {
    const row = page.locator(`.row[data-entity="${entity}"]`);
    const box = await row.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__rowActions)).toEqual([]);
  }

  const light = page.locator('.row[data-entity="light.test"]');
  await light.click();
  await expect.poll(() => page.evaluate(() => window.__rowActions.map(event => event.action)), { timeout: 2000 }).toEqual(['tap']);
  expect((await page.evaluate(() => window.__rowActions[0])).config.tap_action).toEqual({ action: 'toggle' });

  await page.evaluate(() => { window.__rowActions = []; });
  await light.click();
  await light.click();
  await expect.poll(() => page.evaluate(() => window.__rowActions.map(event => event.action)), { timeout: 2000 }).toEqual(['double_tap']);
  expect((await page.evaluate(() => window.__rowActions[0])).config.double_tap_action).toEqual({ action: 'more-info' });
});

test('an omitted hold action still consumes a long press', async ({ page }) => {
  await render(page, { entity: 'sensor.room', tap_action: { action: 'more-info' } });
  await page.evaluate(() => {
    window.__rowActions = [];
    document.querySelector('sensor-bar-card-plus').addEventListener('hass-action', event => {
      window.__rowActions.push(event.detail.action);
    });
  });
  const row = page.locator('.row[data-entity="sensor.room"]');
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  expect(await page.evaluate(() => window.__rowActions)).toEqual([]);
});

test('the same card instance uses updated card and row actions without duplicate events', async ({ page }) => {
  await render(page, {
    tap_action: { action: 'more-info' },
    entities: [
      { entity: 'sensor.room', tap_action: { action: 'toggle' } },
      { entity: 'sensor.outside' },
    ],
  });
  await page.evaluate(() => {
    window.__rowActions = [];
    document.querySelector('sensor-bar-card-plus').addEventListener('hass-action', event => {
      window.__rowActions.push(event.detail);
    });
  });
  const card = page.locator('sensor-bar-card-plus');
  const clickEntity = entity => page.locator(`.row[data-entity="${entity}"]`).click();

  await clickEntity('sensor.room');
  expect((await page.evaluate(() => window.__rowActions.at(-1))).config.tap_action).toEqual({ action: 'toggle' });
  await clickEntity('sensor.outside');
  expect((await page.evaluate(() => window.__rowActions.at(-1))).config.tap_action).toEqual({ action: 'more-info' });

  await card.evaluate(element => element.setConfig({
    tap_action: { action: 'url', url_path: '/first' },
    entities: [
      { entity: 'sensor.room', tap_action: { action: 'toggle' } },
      { entity: 'sensor.outside' },
    ],
  }));
  await clickEntity('sensor.outside');
  expect((await page.evaluate(() => window.__rowActions.at(-1))).config.tap_action).toEqual({ action: 'url', url_path: '/first' });

  await card.evaluate(element => element.setConfig({
    tap_action: { action: 'none' },
    entities: [
      { entity: 'sensor.room', tap_action: { action: 'url', url_path: '/row' } },
      { entity: 'sensor.outside' },
    ],
  }));
  const eventCount = await page.evaluate(() => window.__rowActions.length);
  await clickEntity('sensor.room');
  expect((await page.evaluate(() => window.__rowActions.length))).toBe(eventCount + 1);
  expect((await page.evaluate(() => window.__rowActions.at(-1))).config.tap_action).toEqual({ action: 'url', url_path: '/row' });
  await clickEntity('sensor.outside');
  expect((await page.evaluate(() => window.__rowActions.length))).toBe(eventCount + 1);

  await card.evaluate(element => element.setConfig({
    tap_action: { action: 'toggle' },
    hold_action: { action: 'navigate', navigation_path: '/held' },
    double_tap_action: { action: 'perform-action', perform_action: 'light.turn_on' },
    entities: [{ entity: 'sensor.room' }, { entity: 'sensor.outside' }],
  }));
  const row = page.locator('.row[data-entity="sensor.room"]');
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect.poll(() => page.evaluate(() => window.__rowActions.at(-1)?.action), { timeout: 2000 }).toBe('hold');

  await page.evaluate(() => { window.__rowActions = []; });
  await row.click();
  await row.click();
  await expect.poll(() => page.evaluate(() => window.__rowActions.map(event => event.action)), { timeout: 2000 }).toEqual(['double_tap']);
});

test('keyboard activates tap and interactive descendants do not activate the row', async ({ page }) => {
  await render(page, { entity: 'sensor.room', tap_action: { action: 'toggle' } });
  const row = page.locator('.row[data-entity="sensor.room"]');
  await row.focus();
  await page.keyboard.press('Enter');
  expect((await lastAction(page)).detail.action).toBe('tap');
  await page.evaluate(() => { window.__lastHassAction = null; });
  await page.keyboard.press('Space');
  expect((await lastAction(page)).detail.action).toBe('tap');
  await row.evaluate(rowElement => {
    const button = document.createElement('button');
    button.textContent = 'Child control';
    rowElement.append(button);
  });
  await page.evaluate(() => { window.__lastHassAction = null; });
  await row.locator('button').click();
  expect(await lastAction(page)).toBeNull();
});

test('unavailable entities stay actionable and missing warning rows do not', async ({ page }) => {
  await page.goto('/tests/visual/fixtures/harness.html');
  await page.evaluate(async () => {
    await window.__sbcpRenderCard({
      config: { entities: [{ entity: 'sensor.offline' }, { entity: 'sensor.missing' }] },
      states: { 'sensor.offline': { state: 'unavailable', attributes: {} } },
    });
  });
  await page.locator('.row[data-entity="sensor.offline"]').click();
  expect((await lastAction(page)).detail.config.entity).toBe('sensor.offline');
  await page.evaluate(() => { window.__lastHassAction = null; });
  await page.locator('.row:not([data-entity])').click();
  expect(await lastAction(page)).toBeNull();
});

test('reconfiguration cancels an unresolved single tap from the previous row DOM', async ({ page }) => {
  await render(page, {
    entity: 'sensor.room',
    double_tap_action: { action: 'navigate', navigation_path: '/lovelace/0' },
  });
  await page.locator('.row[data-entity="sensor.room"]').click();
  await page.evaluate(() => {
    document.querySelector('sensor-bar-card-plus').setConfig({ entity: 'sensor.room', tap_action: { action: 'toggle' } });
  });
  await page.waitForTimeout(500);
  expect(await lastAction(page)).toBeNull();
});

test('pending Component gestures keep the original layer and stop on departure or replacement', async ({ page }) => {
  const local = { action: 'perform-action', perform_action: 'light.turn_on', target: { entity_id: 'light.desk' }, data: { brightness: 70 } };
  const config = {
    legend: { mode: 'off' }, bar: { animated: false },
    hold_action: { action: 'navigate', navigation_path: '/held' },
    double_tap_action: { action: 'url', url_path: '/card' },
    stacks: [{ mode: 'actual', scale: { min: -100, max: 100 },
      double_tap_action: { action: 'navigate', navigation_path: '/stack' },
      components: [{ value: 'sensor.room', hold_action: local }, { value: 'sensor.outside' }] }],
  };
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await render(page, config);
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));
  const card = page.locator('sensor-bar-card-plus');
  await card.evaluate(element => {
    window.__events = [];
    element.addEventListener('hass-action', ({ detail: { config, action } }) =>
      window.__events.push([action, config.entity, config[`${action}_action`]]));
  });
  const take = () => page.evaluate(() => window.__events.splice(0));
  const box = await card.locator('.bar-track').boundingBox();
  const point = fraction => [box.x + fraction * box.width, box.y + box.height / 2];
  const click = fraction => page.mouse.click(...point(fraction));
  const change = value => card.evaluate((element, value) => {
    element.hass = { states: { ...element._hass.states, 'sensor.room': { state: String(value), attributes: {} } } };
  }, value);
  const single = entity => ['tap', entity, { action: 'more-info' }];
  const room = single('sensor.room');
  const outside = single('sensor.outside');
  await click(.6);
  await change(-42);
  await page.clock.runFor(260);
  expect(await take()).toEqual([room]);
  await click(.4);
  await change(42);
  await click(.6);
  await page.clock.runFor(260);
  expect(await take()).toEqual([['double_tap', 'sensor.room', config.stacks[0].double_tap_action]]);
  await click(.6);
  await click(.82);
  await page.clock.runFor(260);
  expect(await take()).toEqual([room, outside]);
  await click(.6);
  await change('unavailable');
  await change(42);
  await page.clock.runFor(260);
  expect(await take()).toEqual([]);
  await page.mouse.move(...point(.6));
  await page.mouse.down();
  await page.mouse.move(...point(.82));
  await page.mouse.move(...point(.6));
  await page.clock.runFor(520);
  await page.mouse.up();
  expect(await take()).toEqual([]);
  await page.mouse.down();
  await page.clock.runFor(510);
  await page.mouse.up();
  expect(await take()).toEqual([['hold', 'sensor.room', local]]);
  await page.mouse.move(...point(.82));
  await page.mouse.down();
  await page.clock.runFor(510);
  await page.mouse.up();
  expect(await take()).toEqual([['hold', 'sensor.outside', config.hold_action]]);
  await page.mouse.down();
  await page.mouse.move(1, 1);
  await page.mouse.up();
  await page.clock.runFor(510);
  expect(await take()).toEqual([]);

  await click(.6);
  await page.evaluate(() => history.pushState({}, '', '?new-view'));
  await click(.6);
  await page.clock.runFor(260);
  expect.soft(await take(), 'a new view cannot complete the previous double tap').toEqual([room]);
  await page.mouse.down();
  await page.evaluate(() => history.pushState({}, '', '?another-view'));
  await page.clock.runFor(510);
  await page.mouse.up();
  expect(await take()).toEqual([]);
  await click(.6);
  await page.mouse.down();
  await card.evaluate(element => { const parent = element.parentElement; element.remove(); parent.append(element); });
  await page.clock.runFor(510);
  await page.mouse.up();
  expect(await take()).toEqual([]);
  await click(.6);
  config.stacks[0].components.reverse();
  await card.evaluate((element, cfg) => element.setConfig(cfg), config);
  await page.clock.runFor(260);
  expect(await take()).toEqual([]);
  await click(.6);
  await page.clock.runFor(260);
  expect(await take()).toEqual([outside]);

  const held = card.getByRole('button', { name: 'Hold · Stack / sensor.room', exact: true });
  await held.focus();
  for (const shift of ['none', 'before', 'after']) {
    await page.keyboard.down('Space');
    if (shift === 'before') await page.keyboard.press('Shift');
    await page.evaluate(view => history.pushState({}, '', '?keyboard-view=' + view), shift);
    if (shift === 'after') await page.keyboard.press('Shift');
    await expect(held).toBeFocused();
    await page.keyboard.up('Space');
    expect.soft(await take(), `stale Space release (Shift: ${shift})`).toEqual([]);
    await page.keyboard.press('Space');
    expect(await take()).toEqual([['hold', 'sensor.room', local]]);
  }

  // Tab abandons Space without a native click. The next virtual click is independent.
  await page.keyboard.down('Space');
  await page.keyboard.press('Tab');
  await expect(held).not.toBeFocused();
  await page.evaluate(() => history.pushState({}, '', '?after-tab'));
  await page.keyboard.up('Space');
  expect(await take()).toEqual([]);
  await held.evaluate(button => button.click());
  expect(await take()).toEqual([['hold', 'sensor.room', local]]);
});

test('captured touch on a Component cancels on movement or interruption and holds once', async ({ page }) => {
  await render(page, {
    legend: { mode: 'off' },
    stacks: [{ mode: 'proportional', hold_action: { action: 'more-info' },
      components: [{ value: 'sensor.room' }, { value: 'sensor.outside' }] }],
  });
  const card = page.locator('sensor-bar-card-plus');
  await card.evaluate(element => {
    window.__events = [];
    element.addEventListener('hass-action', ({ detail }) => window.__events.push([detail.action, detail.config.entity]));
  });
  const box = await card.locator('.bar-track').boundingBox();
  const client = await page.context().newCDPSession(page);
  const touch = (type, fraction) => client.send('Input.dispatchTouchEvent', {
    type, touchPoints: fraction ? [{ x: box.x + box.width * fraction, y: box.y + box.height / 2 }] : [],
  });
  await touch('touchStart', .25);
  await touch('touchCancel');
  await touch('touchStart', .25);
  await touch('touchMove', .75);
  await touch('touchEnd');
  await touch('touchStart', .75);
  await page.waitForTimeout(550);
  await touch('touchEnd');
  expect(await page.evaluate(() => window.__events)).toEqual([['hold', 'sensor.outside']]);
});

const { test, expect } = require('./visual-test.cjs');

const harness = source => `/tests/visual/fixtures/harness.html?source=${source}`;

// The identity, focus and gesture contracts are runtime behaviour, so each
// journey runs against source and the built distribution in both engines.
function scenario(name, fn) {
  for (const source of ['src', 'dist']) {
    test(`${name} (${source})`, async ({ page }) => fn({ page, source }));
  }
}

const state = (value, unit = 'u') => ({ state: String(value), attributes: { unit_of_measurement: unit } });

async function mountCard(page, source, config, states) {
  await page.goto(harness(source));
  return page.evaluate(async ({ config, states }) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig(config);
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.__card = card;
    return true;
  }, { config, states });
}

scenario('bar descriptors keep duplicate entities independently addressable', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = { 'sensor.a': { state: '10', attributes: { temperature: 23, humidity: 57 } }, 'sensor.b': { state: '20', attributes: {} } };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({ entities: [
      { entity: 'sensor.a', name: 'Temperature', attribute: 'temperature', tap_action: { action: 'more-info', entity: 'sensor.thermometer' } },
      { entity: 'sensor.b' },
      { entity: 'sensor.a', name: 'Humidity', attribute: 'humidity', tap_action: { action: 'more-info', entity: 'sensor.hygrometer' } },
    ] });
    window.activations = [];
    card.addEventListener('hass-action', event => window.activations.push(event.detail.config.entity));
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    const keys = before.map(row => row.dataset.barKey);
    const entities = before.map(row => row.dataset.entity);
    card.hass = { states: { ...states, 'sensor.unrelated': { state: '1', attributes: {} } } };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return {
      keys,
      entities,
      count: before.length,
      sameNodes: after.length === before.length && after.every((row, index) => row === before[index]),
      distinctKeys: new Set(keys).size === keys.length,
    };
  });
  expect(result.count).toBe(3);
  expect(result.keys).toEqual(['entity:0', 'entity:1', 'entity:2']);
  expect(result.entities).toEqual(['sensor.a', 'sensor.b', 'sensor.a']);
  expect(result.distinctKeys).toBe(true);
  expect(result.sameNodes).toBe(true);
  const rows = page.locator('.row[data-entity="sensor.a"]');
  await rows.first().press('Enter');
  await rows.last().press('Space');
  expect(await page.evaluate(() => window.activations)).toEqual(['sensor.thermometer', 'sensor.hygrometer']);
  await expect(rows.first()).toHaveAccessibleName('Temperature');
  await expect(rows.last()).toHaveAccessibleName('Humidity');
});

scenario('a missing entity replaces only its own bar and recovery restores it', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = {
      'sensor.a': { state: '10', attributes: {} },
      'sensor.b': { state: '20', attributes: {} },
      'sensor.c': { state: '30', attributes: {} },
    };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({ entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }, { entity: 'sensor.c' }] });
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const rowFor = key => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const first = rowFor('entity:0');
    const third = rowFor('entity:2');
    third.focus();
    const focusedBefore = card.shadowRoot.activeElement === third;

    const withoutB = { ...states };
    delete withoutB['sensor.b'];
    card.hass = { states: withoutB };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const placeholder = rowFor('entity:1');
    const afterMissing = {
      placeholderKind: placeholder?.dataset.barKind ?? null,
      placeholderHasBar: placeholder?.hasAttribute('data-bar') ?? null,
      aIsCurrentNode: rowFor('entity:0') === first,
      cIsCurrentNode: rowFor('entity:2') === third,
      focusPreserved: card.shadowRoot.activeElement === third && focusedBefore,
    };

    card.hass = { states };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const recovered = rowFor('entity:1');
    const reveal = recovered?.querySelector('.bar-fill-reveal');
    return {
      afterMissing,
      recoveredKind: recovered?.dataset.barKind ?? null,
      recoveredHasBar: recovered?.hasAttribute('data-bar') ?? null,
      recoveredGeneration: recovered?.dataset.barGeneration ?? null,
      recoveredRevealDuration: reveal?.style?.getPropertyValue?.('--sbcp-reveal-duration')
        ?? reveal?.getAttribute?.('style') ?? null,
      aStillCurrentNode: rowFor('entity:0') === first,
      cStillCurrentNode: rowFor('entity:2') === third,
      rowCount: card.shadowRoot.querySelectorAll('.row[data-bar]').length,
    };
  });

  expect(result.afterMissing.placeholderKind).toBe('missing');
  expect(result.afterMissing.placeholderHasBar).toBe(false);
  expect(result.afterMissing.aIsCurrentNode).toBe(true);
  expect(result.afterMissing.cIsCurrentNode).toBe(true);
  expect(result.afterMissing.focusPreserved).toBe(true);
  expect(result.recoveredKind).toBe('entity');
  expect(result.recoveredHasBar).toBe(true);
  expect(result.recoveredGeneration).toBe('1');
  // Recovery starts with the same reveal duration as a freshly mounted row.
  expect(String(result.recoveredRevealDuration)).toContain('600ms');
  expect(result.aStillCurrentNode).toBe(true);
  expect(result.cStillCurrentNode).toBe(true);
  expect(result.rowCount).toBe(3);
});

scenario('focus on a removed row falls back to the card-level target', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({ entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }] });
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rowA = card.shadowRoot.querySelector('[data-bar-key="entity:0"]');
    rowA.focus();
    const before = card.shadowRoot.activeElement === rowA;
    const withoutA = { ...states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const active = card.shadowRoot.activeElement;
    return {
      before,
      activeTag: active?.tagName?.toLowerCase() ?? null,
      focusInsideCard: active != null && card.shadowRoot.contains(active),
      cardStillHasTabStops: [...card.shadowRoot.querySelectorAll('[tabindex="0"]')].length,
    };
  });
  expect(result.before).toBe(true);
  expect(result.activeTag).toBe('ha-card');
  expect(result.focusInsideCard).toBe(true);
  // The card fallback is programmatic only; it must not add a tab stop.
  expect(result.cardStillHasTabStops).toBe(1);
});

scenario('empty and malformed collections render without throwing', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const out = {};
    for (const [name, config] of Object.entries({ empty: { entities: [] }, malformed: { entities: {} } })) {
      mount.innerHTML = '';
      const card = document.createElement('sensor-bar-card-plus');
      card.setConfig(config);
      card.hass = { states: {} };
      mount.append(card);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      out[name] = card.shadowRoot.querySelectorAll('.row').length;
    }
    return out;
  });
  expect(result.empty).toBe(0);
  expect(result.malformed).toBe(0);
});

scenario('row actions dispatch the correct entity and payload after a presence change', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      entities: [
        { entity: 'sensor.a', tap_action: { action: 'navigate', navigation_path: '/a' } },
        { entity: 'sensor.b', tap_action: { action: 'navigate', navigation_path: '/b' } },
      ],
    });
    card.hass = { states };
    document.querySelector('#mount').append(card);
    const events = [];
    card.addEventListener('hass-action', event => events.push(event.detail));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const withoutA = { ...states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    card.shadowRoot.querySelector('[data-bar-key="entity:1"]').click();
    await new Promise(resolve => setTimeout(resolve, 50));
    return events;
  });
  expect(result).toHaveLength(1);
  expect(result[0].action).toBe('tap');
  expect(result[0].config.entity).toBe('sensor.b');
  expect(result[0].config.tap_action).toEqual({ action: 'navigate', navigation_path: '/b' });
});

scenario('a pending tap on an unaffected row survives a presence change', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      entities: [
        { entity: 'sensor.a', tap_action: { action: 'navigate', navigation_path: '/a' } },
        { entity: 'sensor.b', tap_action: { action: 'navigate', navigation_path: '/b' } },
      ],
    });
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const events = [];
    card.addEventListener('hass-action', event => events.push(event.detail));
    const rowB = card.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    const pointer = { pointerId: 7, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, bubbles: true, cancelable: true };
    rowB.dispatchEvent(new PointerEvent('pointerdown', pointer));

    const withoutA = { ...states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    rowB.dispatchEvent(new PointerEvent('pointerup', { ...pointer, buttons: 0 }));
    await new Promise(resolve => setTimeout(resolve, 50));
    return { events, sameNode: card.shadowRoot.querySelector('[data-bar-key="entity:1"]') === rowB };
  });
  expect(result.sameNode).toBe(true);
  expect(result.events).toHaveLength(1);
  expect(result.events[0].config.entity).toBe('sensor.b');
  expect(result.events[0].config.tap_action.navigation_path).toBe('/b');
});

scenario('a removed row releases its gesture binding', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const states = { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } };
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      entities: [
        { entity: 'sensor.a', tap_action: { action: 'navigate', navigation_path: '/a' } },
        { entity: 'sensor.b', tap_action: { action: 'navigate', navigation_path: '/b' } },
      ],
    });
    card.hass = { states };
    document.querySelector('#mount').append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const events = [];
    card.addEventListener('hass-action', event => events.push(event.detail));
    const rowA = card.shadowRoot.querySelector('[data-bar-key="entity:0"]');
    const pointer = { pointerId: 9, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, bubbles: true, cancelable: true };
    rowA.dispatchEvent(new PointerEvent('pointerdown', pointer));

    const withoutA = { ...states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    // The detached node must no longer own a handler.
    rowA.dispatchEvent(new PointerEvent('pointerup', { ...pointer, buttons: 0 }));
    rowA.click();
    await new Promise(resolve => setTimeout(resolve, 560));
    return { events, detached: !rowA.isConnected };
  });
  expect(result.detached).toBe(true);
  expect(result.events).toHaveLength(0);
});

scenario('duplicate entities keep independent responsive label widths', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [
      { entity: 'sensor.a', name: 'A', layout: { label: { position: 'left', width: 25 } } },
      { entity: 'sensor.a', name: 'B', layout: { label: { position: 'left', width: 150 } } },
    ],
  }, { 'sensor.a': state(50) });
  const widths = await page.evaluate(() => {
    const card = window.__card;
    return [...card.shadowRoot.querySelectorAll('.row[data-bar]')].map(row => ({
      inline: row.querySelector('.label-left')?.getAttribute('style') ?? '',
      // Exercise the responsive width calculation itself (row width 800 px,
      // normal density cap 25%) rather than only the initial inline style.
      responsive: card._getStableLeftLabelMetrics(row, 800)?.labelWidth ?? null,
      configured: card._descriptorForRow(row)?.config?.layout?.label?.width ?? null,
    }));
  });
  expect(widths).toHaveLength(2);
  expect(widths.map(entry => entry.configured)).toEqual([25, 150]);
  expect(widths.map(entry => entry.responsive)).toEqual([25, 150]);
  expect(widths[0].inline).toContain('min(25px');
  expect(widths[1].inline).toContain('min(150px');
});

scenario('a relevant update patches rows without rebuilding and renders the new value', async ({ page, source }) => {
  await mountCard(page, source, { formatting: { decimal: 0 }, entities: [
    { entity: 'sensor.a' },
    { entity: 'sensor.b', layout: { label: { position: 'inside' } }, tap_action: { action: 'none' } },
  ] }, {
    'sensor.a': state(10), 'sensor.b': state(20),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    let builds = 0;
    const original = card._buildRow.bind(card);
    card._buildRow = (...args) => { builds += 1; return original(...args); };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = rows[0].textContent;
    const number = () => rows[0].querySelector('.value-right .value-right-number');
    const initialNumber = number();
    const reveal = rows[0].querySelector('.bar-fill-reveal');
    const clip = reveal.style.clipPath;
    const measured = new Set();
    const measure = card._measureValueMarkupWidth.bind(card);
    card._measureValueMarkupWidth = (el, ...args) => {
      measured.add(el.closest('.row')?.dataset.barKey);
      return measure(el, ...args);
    };
    const update = (state, attributes = {}) => {
      card.hass = { states: {
        'sensor.a': { state, attributes: { unit_of_measurement: 'u', ...attributes } },
        'sensor.b': { state: '20', attributes: { unit_of_measurement: 'u', ...attributes } },
      } };
    };
    update('10.4');
    const moved = reveal.style.clipPath !== clip;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rounded = { moved, retained: number() === initialNumber, text: number().textContent, measured: [...measured] };
    measured.clear();
    update('55');
    const immediate = number().textContent;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    const text = card.shadowRoot.querySelector('[data-bar-key="entity:0"]').textContent;
    const valueMeasurements = [...measured];
    measured.clear();
    const icon = rows[0].querySelector('ha-icon');
    const binding = card._rowActionCleanup.get('entity:0');
    rows[0].focus();
    update('55', { icon: 'mdi:fan' });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const iconOnly = { icon: icon.getAttribute('icon'), retained: icon.isConnected, measured: [...measured] };
    update('55', { icon: 'mdi:battery', friendly_name: 'Room & Hall' });
    return {
      builds,
      rounded,
      immediate,
      measured: valueMeasurements,
      iconOnly,
      metadata: {
        label: rows[0].querySelector('.label-left-text').textContent,
        inside: rows[1].querySelector('.inside-name').textContent,
        icon: icon.getAttribute('icon'),
        focused: card.shadowRoot.activeElement === rows[0],
        sameBinding: !!binding && binding === card._rowActionCleanup.get('entity:0'),
        noTap: ['role', 'tabindex', 'aria-label'].map(key => rows[1].getAttribute(key)),
      },
      sameNodes: after.length === rows.length && after.every((row, index) => row === rows[index]),
      before,
      text,
    };
  });
  expect(result.builds).toBe(0);
  expect(result.rounded).toEqual({ moved: true, retained: true, text: '10', measured: [] });
  expect(result.immediate).toBe('55');
  expect(result.measured).toEqual(['entity:0']);
  expect(result.sameNodes).toBe(true);
  expect(result.before).toContain('10');
  expect(result.text).toContain('55');
  expect(result.text).not.toContain('10');
  expect.soft(result.iconOnly).toEqual({ icon: 'mdi:fan', retained: true, measured: [] });
  expect(result.metadata).toEqual({
    label: 'Room & Hall', inside: 'Room & Hall', icon: 'mdi:battery',
    focused: true, sameBinding: true, noTap: [null, null, null],
  });
  await expect(page.locator('.row[data-entity="sensor.a"]')).toHaveAccessibleName('Room & Hall');
});

scenario('readings received while detached appear on reconnect', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const state = v => ({ state: String(v), attributes: { unit_of_measurement: 'u' } });
    const reading = card => {
      const text = card.shadowRoot.querySelector('[data-bar-key="entity:0"]')?.textContent ?? '';
      const match = text.match(/(\d+(?:[.,]\d+)?)\s*u/);
      return match ? match[1] : null;
    };

    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({ entities: [{ entity: 'sensor.a' }] });
    let hass = { states: { 'sensor.a': state(10) } };
    card.hass = hass;
    mount.append(card);
    await frame();
    const firstRow = card.shadowRoot.querySelector('[data-bar-key="entity:0"]');
    const initial = reading(card);

    // Two readings while detached: the latest must win.
    card.remove();
    hass = { states: { 'sensor.a': state(23) } }; card.hass = hass;
    hass = { states: { 'sensor.a': state(79) } }; card.hass = hass;
    await frame();
    const whileDetached = reading(card);
    mount.append(card);
    await frame();
    const afterReconnect = reading(card);
    const sameNode = card.shadowRoot.querySelector('[data-bar-key="entity:0"]') === firstRow;

    // Repeated reconnect without an intervening unrelated update.
    card.remove();
    hass = { states: { 'sensor.a': state(41) } }; card.hass = hass;
    mount.append(card);
    await frame();
    const secondReconnect = reading(card);

    // Presence change while detached.
    card.remove();
    card.hass = { states: {} };
    await frame();
    mount.append(card);
    await frame();
    const missingWhileDetached = !!card.shadowRoot.querySelector('[data-bar-kind="missing"]');

    // Recovery while detached.
    card.remove();
    hass = { states: { 'sensor.a': state(64) } }; card.hass = hass;
    await frame();
    mount.append(card);
    await frame();
    const recoveredWhileDetached = reading(card);
    const sameRowAfterRecovery = card.shadowRoot.querySelector('[data-bar-key="entity:0"]');

    // Configuration replacement while detached.
    card.remove();
    card.setConfig({ entities: [{ entity: 'sensor.b' }] });
    card.hass = { states: { 'sensor.b': state(12) } };
    await frame();
    mount.append(card);
    await frame();
    const reconfigured = {
      entity: card.shadowRoot.querySelector('[data-bar-key="entity:0"]')?.dataset.entity ?? null,
      hasTwelve: (card.shadowRoot.querySelector('[data-bar-key="entity:0"]')?.textContent ?? '').includes('12'),
    };

    return {
      initial, whileDetached, afterReconnect, sameNode, secondReconnect,
      missingWhileDetached, recoveredWhileDetached, rowAfterRecovery: !!sameRowAfterRecovery,
      reconfigured,
    };
  });
  expect(result.initial).toBe('10');
  expect(result.whileDetached).toBe('79');
  expect(result.afterReconnect).toBe('79');
  expect(result.sameNode).toBe(true);
  expect(result.secondReconnect).toBe('41');
  expect(result.missingWhileDetached).toBe(true);
  expect(result.recoveredWhileDetached).toBe('64');
  expect(result.rowAfterRecovery).toBe(true);
  expect(result.reconfigured.entity).toBe('sensor.b');
  expect(result.reconfigured.hasTwelve).toBe(true);
});

scenario('authoritative lookup requires metadata, ownership and card containment', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({ entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }] });
    card.hass = { states: { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } } };
    mount.append(card);
    await frame();

    const row = card.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    const lookup = node => card._descriptorForRow(node)?.key ?? null;
    const original = lookup(row);

    const kind = row.getAttribute('data-bar-kind');
    row.removeAttribute('data-bar-kind');
    const kindRemoved = lookup(row);
    row.setAttribute('data-bar-kind', kind);

    const generation = row.getAttribute('data-bar-generation');
    row.removeAttribute('data-bar-generation');
    const generationRemoved = lookup(row);
    row.setAttribute('data-bar-generation', generation);

    // A stale generation number is rejected even with every attribute present.
    row.setAttribute('data-bar-generation', String(Number(generation) - 1));
    const staleGeneration = lookup(row);
    row.setAttribute('data-bar-generation', generation);

    // Moving the owned node into another tree must invalidate ownership.
    const holder = document.createElement('div');
    document.body.append(holder);
    holder.append(row);
    const moved = lookup(row);
    card.shadowRoot.querySelector('.rows').append(row);
    holder.remove();

    // A detached card still owns its rows.
    card.remove();
    const detachedOwned = lookup(row);
    mount.append(card);

    // A removed row is no longer owned.
    row.remove();
    const removed = lookup(row);
    card.shadowRoot.querySelector('.rows').append(row);

    // A foreign node carrying our metadata is not owned.
    const clone = row.cloneNode(true);
    card.shadowRoot.querySelector('.rows').append(clone);
    const foreignClone = lookup(clone);
    clone.remove();

    const restored = lookup(row);

    // --- Presence reconciliation must apply the same ownership contract. ---
    const state = v => ({ state: String(v), attributes: { unit_of_measurement: 'u' } });
    const makeCard = async () => {
      mount.innerHTML = '';
      const next = document.createElement('sensor-bar-card-plus');
      next.setConfig({ entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }, { entity: 'sensor.c' }] });
      next.hass = { states: { 'sensor.a': state(10), 'sensor.b': state(20), 'sensor.c': state(30) } };
      mount.append(next);
      await frame();
      return next;
    };
    const snapshot = target => {
      const keyed = [...target.shadowRoot.querySelectorAll('[data-bar-key]')];
      const text = key => (target.shadowRoot.querySelector(`[data-bar-key="${key}"]`)?.textContent ?? '').replace(/\s+/g, ' ').trim();
      return {
        keys: keyed.map(node => node.dataset.barKey),
        registryMatches: ['entity:0', 'entity:1', 'entity:2'].every(key => (
          target._rowNodes.get(key) === target.shadowRoot.querySelector(`[data-bar-key="${key}"]`)
        )),
        duplicates: target.shadowRoot.querySelectorAll('[data-bar-key="entity:1"]').length,
        bReading: text('entity:1'),
        cReading: text('entity:2'),
      };
    };
    const presenceStates = { 'sensor.b': state(77), 'sensor.c': state(88) };

    // A. Owned row whose key metadata is removed.
    let challenge = await makeCard();
    const keyless = challenge.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    keyless.removeAttribute('data-bar-key');
    challenge.hass = { states: presenceStates };
    await frame();
    const keylessAfter = snapshot(challenge);
    const keylessRejected = challenge._descriptorForRow(keyless) === null;

    // B. Owned middle row replaced by a foreign clone.
    challenge = await makeCard();
    const replaced = challenge.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    replaced.replaceWith(replaced.cloneNode(true));
    challenge.hass = { states: presenceStates };
    await frame();
    const replacedAfter = snapshot(challenge);

    // C. Duplicate foreign clone inserted before its legitimate row.
    challenge = await makeCard();
    const legitimate = challenge.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    legitimate.before(legitimate.cloneNode(true));
    challenge.hass = { states: presenceStates };
    await frame();
    const duplicateAfter = snapshot(challenge);

    return {
      original, kindRemoved, generationRemoved, staleGeneration, moved, detachedOwned, removed, foreignClone,
      restored,
      reconciliation: { keylessRejected, keylessAfter, replacedAfter, duplicateAfter },
    };
  });
  expect(result.original).toBe('entity:1');
  expect(result.kindRemoved).toBeNull();
  expect(result.generationRemoved).toBeNull();
  expect(result.staleGeneration).toBeNull();
  expect(result.moved).toBeNull();
  expect(result.detachedOwned).toBe('entity:1');
  expect(result.removed).toBeNull();
  expect(result.foreignClone).toBeNull();
  expect(result.restored).toBe('entity:1');

  // Reconciliation applies the same ownership predicate as lookup.
  const expectedKeys = ['entity:0', 'entity:1', 'entity:2'];
  expect(result.reconciliation.keylessRejected).toBe(true);
  for (const [name, snapshot] of Object.entries({
    keyless: result.reconciliation.keylessAfter,
    replaced: result.reconciliation.replacedAfter,
    duplicate: result.reconciliation.duplicateAfter,
  })) {
    expect(snapshot.keys, `${name}: declaration order`).toEqual(expectedKeys);
    expect(snapshot.registryMatches, `${name}: registry matches current nodes`).toBe(true);
    expect(snapshot.duplicates, `${name}: no duplicate key`).toBe(1);
    expect(snapshot.bReading, `${name}: row b reading`).toContain('77');
    expect(snapshot.cReading, `${name}: row c reading`).toContain('88');
  }
});

function gestureConfig() {
  return {
    entities: [
      { entity: 'sensor.a', tap_action: { action: 'navigate', navigation_path: '/a' } },
      {
        entity: 'sensor.b',
        tap_action: { action: 'navigate', navigation_path: '/b-tap' },
        double_tap_action: { action: 'navigate', navigation_path: '/b-double' },
        hold_action: { action: 'navigate', navigation_path: '/b-hold' },
      },
    ],
  };
}

async function mountGestureCard(page, source) {
  await page.goto(harness(source));
  return page.evaluate(async config => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig(config);
    const states = { 'sensor.a': { state: '10', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } };
    card.hass = { states };
    mount.append(card);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.__card = card;
    window.__events = [];
    card.addEventListener('hass-action', event => window.__events.push(event.detail));
    return true;
  }, gestureConfig());
}

const pointer = (id, buttons) => ({
  pointerId: id, pointerType: 'mouse', button: 0, buttons, isPrimary: true, bubbles: true, cancelable: true,
});

scenario('secondary buttons follow the live Entity through focus, removal and reconnect', async ({ page, source }) => {
  const none = { action: 'none' };
  const hold = { action: 'more-info', entity: 'sensor.details' };
  const double = { action: 'navigate', navigation_path: '/energy' };
  await mountCard(page, source, { hold_action: hold, entities: [
    { entity: 'sensor.a', name: 'Tap only', hold_action: none },
    { entity: 'sensor.b', tap_action: none },
    { entity: 'sensor.c', name: 'Office', tap_action: none, hold_action: none, double_tap_action: double },
    { entity: 'sensor.d', name: 'Kitchen', double_tap_action: double },
    { entity: 'sensor.missing' },
  ] }, { 'sensor.a': state(1), 'sensor.b': state('unavailable'), 'sensor.c': state(3), 'sensor.d': state(4) });
  const rows = page.locator('.rows');
  const button = name => rows.getByRole('button', { name, exact: true });
  const bounds = () => rows.evaluate(el => [...el.querySelectorAll('.bar-track')].map(node => node.getBoundingClientRect().toJSON()));
  const normal = await bounds();
  await rows.evaluate(el => {
    window.__events = [];
    window.__card.addEventListener('hass-action', ({ detail: { action, config } }) =>
      window.__events.push([action, config.entity, config[`${action}_action`]]));
  });
  expect(await rows.getByRole('button').count()).toBe(6);
  await expect(rows.locator('[role="button"] button, button [role="button"]')).toHaveCount(0);
  await expect(button('Hold · sensor.b')).toHaveCSS('opacity', '0');
  await button('Tap only').focus();
  await page.keyboard.press('Tab');
  const held = button('Hold · sensor.b');
  await expect(held).toBeFocused();
  await expect(held).toHaveCSS('opacity', '1');
  expect(await bounds()).toEqual(normal);
  await held.evaluate(node => {
    window.__held = node;
    const card = window.__card;
    card.hass = { states: { ...card._hass.states, 'sensor.b': { state: '12', attributes: { friendly_name: 'Bath & Spa' } } } };
  });
  await expect(button('Hold · Bath & Spa')).toBeFocused();
  await page.keyboard.press('Enter');
  for (const [name, key] of [['Double Tap · Office', 'Space'], ['Kitchen', 'Enter'], ['Hold · Kitchen', 'Space'], ['Double Tap · Kitchen', 'Enter']]) {
    await page.keyboard.press('Tab');
    await expect(button(name)).toBeFocused();
    await page.keyboard.press(key);
  }
  await button('Kitchen').press('Space');
  await button('Hold · Bath & Spa').focus();
  const result = await page.evaluate(() => {
    const card = window.__card;
    const states = { ...card._hass.states };
    delete states['sensor.b'];
    card.hass = { states };
    window.__held.click();
    const fallback = card.shadowRoot.activeElement?.localName;
    card.remove();
    document.querySelector('#mount').append(card);
    return [fallback, window.__held.isConnected];
  });
  expect(result).toEqual(['ha-card', false]);
  await button('Hold · Kitchen').press('Enter');
  await page.waitForTimeout(280);
  const tap = ['tap', 'sensor.d', { action: 'more-info' }];
  const heldDetails = ['hold', 'sensor.details', hold];
  expect(await page.evaluate(() => window.__events)).toEqual([
    heldDetails, ['double_tap', 'sensor.c', double], tap, heldDetails, ['double_tap', 'sensor.d', double], tap, heldDetails,
  ]);
});

scenario('an already-queued single tap survives a presence change', async ({ page, source }) => {
  await mountGestureCard(page, source);
  const events = await page.evaluate(async () => {
    const card = window.__card;
    const rowB = card.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    rowB.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 11, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, bubbles: true, cancelable: true }));
    rowB.dispatchEvent(new PointerEvent('pointerup', { pointerId: 11, pointerType: 'mouse', button: 0, buttons: 0, isPrimary: true, bubbles: true, cancelable: true }));
    card.hass = { states: { 'sensor.b': { state: '20', attributes: {} } } };
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise(r => setTimeout(r, 320));
    return window.__events;
  });
  expect(events).toHaveLength(1);
  expect(events[0].action).toBe('tap');
  expect(events[0].config.entity).toBe('sensor.b');
  expect(events[0].config.tap_action.navigation_path).toBe('/b-tap');
});

scenario('a double tap spanning a presence change dispatches once', async ({ page, source }) => {
  await mountGestureCard(page, source);
  const events = await page.evaluate(async () => {
    const card = window.__card;
    const rowB = card.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    const down = () => rowB.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 12, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, bubbles: true, cancelable: true }));
    const up = () => rowB.dispatchEvent(new PointerEvent('pointerup', { pointerId: 12, pointerType: 'mouse', button: 0, buttons: 0, isPrimary: true, bubbles: true, cancelable: true }));
    down(); up();
    card.hass = { states: { 'sensor.b': { state: '21', attributes: {} } } };
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    down(); up();
    await new Promise(r => setTimeout(r, 320));
    return window.__events;
  });
  expect(events).toHaveLength(1);
  expect(events[0].action).toBe('double_tap');
  expect(events[0].config.entity).toBe('sensor.b');
  expect(events[0].config.double_tap_action.navigation_path).toBe('/b-double');
});

scenario('outside and embedded-frame releases cancel hold, while a deliberate hold dispatches once', async ({ page, source }) => {
  await mountGestureCard(page, source);
  const row = page.locator('[data-bar-key="entity:1"]');
  const box = await row.boundingBox();
  const center = [box.x + box.width / 2, box.y + box.height / 2];
  await row.evaluate(node => {
    node.addEventListener('pointerdown', event => { window.__pressStart = event.timeStamp; }, { once: true });
    document.addEventListener('pointerup', event => {
      window.__outsideRelease = {
        trusted: event.isTrusted,
        outside: !event.composedPath().includes(node),
        duration: event.timeStamp - window.__pressStart,
      };
    }, { capture: true, once: true });
  });
  await page.mouse.move(...center);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 16);
  await page.mouse.up();
  const release = await page.evaluate(() => window.__outsideRelease);
  expect(release).toMatchObject({ trusted: true, outside: true });
  expect(release.duration).toBeLessThan(500);
  await page.waitForTimeout(550);
  expect(await page.evaluate(() => window.__events)).toEqual([]);

  await row.evaluate(node => {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'display:block;width:320px;height:110px;border:0;margin-top:8px';
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.srcdoc = '<body>Adjacent pane</body>';
    document.querySelector('#mount').append(frame);
    const trace = window.__framePress = { parentReleases: [] };
    node.addEventListener('pointerdown', () => { trace.started = performance.now(); }, { once: true });
    node.addEventListener('pointerleave', event => {
      trace.left = { trusted: event.isTrusted, ms: Math.round(performance.now() - trace.started) };
    }, { once: true });
    document.addEventListener('pointerup', event => trace.parentReleases.push(event.isTrusted), { capture: true, once: true });
    window.__card.addEventListener('hass-action', () => {
      trace.actionMs = Math.round(performance.now() - trace.started);
    }, { once: true });
  });
  const frame = page.frameLocator('iframe').locator('body');
  await expect(frame).toHaveText('Adjacent pane');
  await frame.evaluate(body => body.ownerDocument.addEventListener('pointerup', event => {
    window.__frameRelease = { trusted: event.isTrusted, pointerType: event.pointerType };
  }, { capture: true, once: true }));
  const target = await page.locator('iframe').boundingBox();
  const x = Math.max(box.x, target.x) + 35;
  await page.mouse.move(x, center[1]);
  await page.mouse.down();
  await page.mouse.move(x, target.y + 28, { steps: 4 });
  await page.mouse.up();
  const releaseByMs = await page.evaluate(() => Math.round(performance.now() - window.__framePress.started));
  expect(releaseByMs).toBeLessThan(500);
  expect(await frame.evaluate(() => window.__frameRelease)).toEqual({ trusted: true, pointerType: 'mouse' });
  await page.waitForTimeout(550);
  const framePress = await page.evaluate(() => ({
    ...window.__framePress, actions: window.__events.map(event => event.action),
  }));
  expect(framePress.parentReleases).toEqual([]);
  expect(framePress.left).toMatchObject({ trusted: true, ms: expect.any(Number) });
  expect(framePress.left.ms).toBeLessThanOrEqual(releaseByMs);
  expect(framePress.actions, JSON.stringify({ ...framePress, releaseByMs })).toEqual([]);

  const events = await page.evaluate(async () => {
    const card = window.__card;
    const rowB = card.shadowRoot.querySelector('[data-bar-key="entity:1"]');
    rowB.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 13, pointerType: 'mouse', button: 0, buttons: 1, isPrimary: true, bubbles: true, cancelable: true }));
    card.hass = { states: { 'sensor.b': { state: '22', attributes: {} } } };
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await new Promise(r => setTimeout(r, 560));
    rowB.dispatchEvent(new PointerEvent('pointerup', { pointerId: 13, pointerType: 'mouse', button: 0, buttons: 0, isPrimary: true, bubbles: true, cancelable: true }));
    await new Promise(r => setTimeout(r, 60));
    return window.__events;
  });
  expect(events).toHaveLength(1);
  expect(events[0].action).toBe('hold');
  expect(events[0].config.entity).toBe('sensor.b');
  expect(events[0].config.hold_action.navigation_path).toBe('/b-hold');
});

scenario('tracking Needle follows the reveal during interrupted motion and at empty edges', async ({ page, source }) => {
  const entity = 'sensor.a';
  await mountCard(page, source, {
    bar: { needle: { show: true, fill_extent: 'value' } },
    entities: [entity, { entity, bar: { direction: 'reverse' }, scale: { direction: 'reverse' } }],
  }, { [entity]: state(0) });
  const samples = await page.evaluate(() => {
    const card = window.__card;
    const tracks = [...card.shadowRoot.querySelectorAll('.bar-track')];
    const results = [];
    for (const value of [80, 65, 0]) {
      card.hass = { states: { 'sensor.a': { state: String(value), attributes: { unit_of_measurement: 'u' } } } };
      tracks.forEach((track, i) => {
        const reveal = track.querySelector('.bar-fill-reveal');
        const needle = track.querySelector('.needle-marker');
        const clip = reveal.getAnimations().find(a => a.transitionProperty === 'clip-path');
        const move = needle.getAnimations().find(a => a.transitionProperty === 'left');
        for (const animation of [clip, move]) {
          animation.pause();
          animation.currentTime = clip.effect.getTiming().duration * 0.4;
        }
        const insets = getComputedStyle(reveal).clipPath.match(/[\d.]+%/g).map(parseFloat);
        const edge = i ? insets.at(-1) : 100 - insets[0];
        const position = 100 * parseFloat(getComputedStyle(needle).left) / track.getBoundingClientRect().width;
        results.push([clip.effect.getTiming().duration, move.effect.getTiming().duration, Math.abs(edge - position)]);
      });
    }
    return results;
  });
  expect(samples).toHaveLength(6);
  for (const [clip, move, error] of samples) {
    expect(move).toBe(clip);
    expect(error).toBeLessThan(0.1);
  }
});

scenario('automatic Entity sorting keeps slots, bindings, focus, presence and Legend identity', async ({ page, source }) => {
  const config = {
    entities: [
      { entity: 'sensor.a', order: 300, attribute: 'watts', name: 'Oven', hold_action: { action: 'more-info', entity: 'sensor.oven' } },
      { entity: 'sensor.a', order: 100, name: 'Pump' },
      { entity: 'sensor.b', order: 400, name: 'Fixed', position: 2 },
      { entity: 'sensor.c', name: 'Spare', order: 500 },
    ],
    stacks: [{ name: 'Total', order: 200, mode: 'actual', components: [{ value: 45 }] }],
    sort: { entities: { by: 'value' } }, legend: { mode: 'expanded' },
    markers: [{ at: 35, label: { show: true, text: 'Limit' } }],
    ranges: [{ start: 5, end: 15, name: 'Standby' }],
  };
  await mountCard(page, source, config, {
    'sensor.a': { state: '10', attributes: { watts: 70 } }, 'sensor.b': state(99),
  });
  const sequence = () => page.evaluate(() => [...window.__card.shadowRoot.querySelector('.rows').children]
    .map(row => row.dataset.barKey));
  const high = ['entity:0', 'stack:0', 'entity:2', 'entity:1', 'entity:3'];
  const low = ['entity:1', 'stack:0', 'entity:2', 'entity:0', 'entity:3'];
  expect(await sequence()).toEqual(high);
  await page.evaluate(() => {
    const card = window.__card, root = card.shadowRoot, list = root.querySelector('.rows');
    const rows = new Map(card._rowNodes), bindings = new Map(card._rowActionCleanup);
    const oven = rows.get('entity:0'), stack = rows.get('stack:0');
    const hold = oven.querySelector('[data-secondary-action]');
    const marker = oven.querySelector('[data-marker-id="generic-0"]');
    const range = oven.querySelector('.bar-range-outlines [data-layer="range:0"]');
    const observer = card._resizeObserver;
    const mutations = new MutationObserver(records => window.moved.push(...records.flatMap(r =>
      [...r.addedNodes].map(n => n.dataset.barKey))));
    mutations.observe(list, { childList: true });
    window.moved = [];
    window.configEvents = 0;
    window.eventsSeen = [];
    card.addEventListener('config-changed', () => window.configEvents++);
    card.addEventListener('hass-action', e => window.eventsSeen.push([e.detail.action, e.detail.config.entity]));
    window.reading = watts => {
      card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.a': { state: '10', attributes: { watts } } } };
    };
    window.intact = () => ({
      nodes: [oven, stack, rows.get('entity:2')].every(row => card._rowNodes.get(row.dataset.barKey) === row),
      bindings: ['entity:0', 'entity:2', 'stack:0'].every(k => card._rowActionCleanup.get(k) === bindings.get(k)),
      children: !!marker && !!range && oven.contains(marker) && oven.contains(range) && oven.contains(hold),
      indexes: [...list.children].every((r, i) => Number(r.dataset.rowIndex) === i),
      observer: !!observer && observer === card._resizeObserver,
      focus: root.activeElement === hold,
    });
    const mount = card.parentElement;
    mount.style.cssText += ';height:240px;overflow:auto';
    hold.focus({ preventScroll: true });
    mount.scrollTop = 34;
  });
  const unchanged = await page.evaluate(async () => {
    const card = window.__card;
    for (let i = 0; i < 12; i++) {
      window.reading(60 + i);
      card.hass = { states: { ...card._hass.states, 'sensor.other': { state: String(i) } } };
    }
    await new Promise(resolve => requestAnimationFrame(resolve));
    return window.moved.slice();
  });
  expect(unchanged).toEqual([]);
  // Exercise the non-atomic fallback too. Restoring focus with preventScroll
  // alone can still let the browser follow the displaced scroll anchor.
  await page.evaluate(() => {
    const list = window.__card.shadowRoot.querySelector('.rows');
    Object.defineProperty(list, 'moveBefore', { value: undefined, configurable: true });
    window.reading(10);
    delete list.moveBefore;
  });
  expect(await sequence()).toEqual(low); // Equal keys return to manual order.
  expect(await page.evaluate(() => window.intact())).toEqual({
    nodes: true, bindings: true, children: true, indexes: true, observer: true, focus: true,
  });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await page.evaluate(() => window.__card.parentElement.scrollTop)).toBe(34);
  expect(await page.evaluate(() => window.moved.sort())).toEqual(['entity:0', 'entity:1']);
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => window.eventsSeen)).toEqual([['hold', 'sensor.oven']]);
  const group = page.locator('.sbcp-stack-legend-group[data-key="entity:0"]');
  const cycle = group.locator('li[data-key="generic-0"] [data-command="cycle"]');
  await cycle.press('Space');
  await expect(cycle).toContainText('Hidden');
  const select = group.locator('li[data-key="range:0"] [data-command="select"]');
  await select.press('Enter');
  await page.evaluate(() => window.reading(85));
  await expect(select).toBeFocused();
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.row[data-bar-key="entity:0"] .bar-range-outlines [data-legend-highlight]')).toHaveCount(1);
  await expect(cycle).toContainText('Hidden');
  expect(await page.locator('.sbcp-stack-legend-group').evaluateAll(nodes => nodes.map(n => n.dataset.key))).toEqual(high.slice(0, 4));
  const exchange = await page.evaluate(() => {
    const c = window.__card;
    const update = states => { c.hass = { states }; };
    const states = c._hass.states;
    update({ 'sensor.a': states['sensor.a'], 'sensor.c': { state: '91', attributes: {} } });
    const swapped = [...c.shadowRoot.querySelector('.rows').children].map(r => [r.dataset.barKey, r.dataset.barKind]);
    update(states);
    return { swapped, retained: [window.intact().children, window.intact().indexes], config: c._actionConfig, emissions: window.configEvents };
  });
  expect(exchange.swapped).toEqual([['entity:3', 'entity'], ['stack:0', 'stack'], ['entity:2', 'missing'],
    ['entity:0', 'entity'], ['entity:1', 'entity']]);
  expect(exchange.retained).toEqual([true, true]);
  expect(exchange.config).toEqual(config);
  expect(exchange.emissions).toBe(0);
  expect(await sequence()).toEqual(high);
  await expect(select).toBeFocused();
  await page.evaluate(() => {
    const c = window.__card;
    c.setConfig(structuredClone(c._actionConfig));
  });
  await expect(cycle).toContainText('Hidden');

  // A non-participating Entity can move a different group past a fixed Stack
  // without changing either participant's model.
  const groups = await page.evaluate(() => {
    const c = window.__card;
    const raw = structuredClone(c._actionConfig);
    raw.entities[3].legend = false;
    c.setConfig(raw);
    c.hass = { ...c._hass, states: { ...c._hass.states, 'sensor.c': { state: '95', attributes: {} } } };
    return [...c.shadowRoot.querySelectorAll('.sbcp-stack-legend-group')].map(n => n.dataset.key);
  });
  expect(groups).toEqual(['stack:0', 'entity:2', 'entity:0', 'entity:1']);
});

scenario('automatic Entity sorting keeps the reading position past focused rows and Legend controls', async ({ page, source }) => {
  const ids = [...'abcdefgh'].map(key => 'sensor.' + key);
  const states = Object.fromEntries(ids.map((id, i) => [id, state(80 - 10 * i)]));
  await mountCard(page, source, {
    entities: ids.map((entity, i) => ({ entity, name: 'Unit ' + i, hold_action: { action: 'more-info', entity } })),
    sort: { entities: { by: 'value' } }, legend: { mode: 'expanded' },
    markers: [{ at: 50 }], ranges: [{ start: 10, end: 15, name: 'Standby' }],
  }, states);
  const mount = page.locator('#mount');
  const row = page.locator('.row[data-bar-key="entity:2"] .row-action');
  const legend = page.locator('.sbcp-stack-legend-group[data-key="entity:2"] [data-command="cycle"]').first();
  await mount.evaluate(el => { el.style.cssText += ';height:300px;overflow:auto'; });
  const checkRankChanges = async label => {
    const samples = await page.evaluate(async () => {
      const card = window.__card, root = card.shadowRoot, parent = card.parentElement;
      const focus = root.activeElement, list = root.querySelector('.rows');
      const panel = root.querySelector('.sbcp-stack-legend-group').parentElement;
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
      const traces = [], start = parent.scrollTop;
      for (const forceInsertion of list.moveBefore ? [false, true] : [false]) {
        if (forceInsertion) {
          parent.scrollTop = start;
          await frame();
          for (const owner of [list, panel]) Object.defineProperty(owner, 'moveBefore', { value: undefined, configurable: true });
        }
        for (const value of [61, 97, 96, 60]) {
          const before = parent.scrollTop, height = parent.scrollHeight;
          const states = card._hass.states;
          card.hass = { ...card._hass, states: { ...states, 'sensor.c': { ...states['sensor.c'], state: String(value) } } };
          await frame();
          await frame();
          traces.push({
            value, forceInsertion, before, after: parent.scrollTop, heightChange: parent.scrollHeight - height,
            sameFocus: root.activeElement === focus,
            rows: [...list.children].map(r => r.dataset.barKey.slice(-1)).join(''),
            groups: [...panel.children].map(g => g.dataset.key.slice(-1)).join(''),
          });
        }
        if (forceInsertion) for (const owner of [list, panel]) delete owner.moveBefore;
      }
      return traces;
    });
    for (const t of samples) {
      const order = t.value > 80 ? '20134567' : '01234567';
      const path = t.forceInsertion ? 'forced insertion' : 'platform';
      expect.soft(t, `${label}, ${path}, ${t.value}`).toMatchObject({
        rows: order, groups: order, sameFocus: true, heightChange: 0, after: t.before,
      });
    }
  };
  // The reader can be partway through the Legend with no focus in the Card.
  await legend.evaluate(el => {
    const parent = window.__card.parentElement;
    parent.scrollTop += el.getBoundingClientRect().top - parent.getBoundingClientRect().top - 42;
  });
  expect(await page.evaluate(() => window.__card.shadowRoot.activeElement)).toBeNull();
  await checkRankChanges('reading the Legend');
  for (const [label, control] of [['row', row], ['Legend control', legend]]) {
    await control.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(control).toBeFocused();
    const box = await mount.boundingBox();
    await page.mouse.move(box.x + 80, box.y + 120);
    await page.mouse.wheel(0, 1500);
    await expect.poll(() => mount.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeLessThan(1);
    const focused = await control.boundingBox();
    expect(focused.y + focused.height).toBeLessThan(box.y);
    await expect(control).toBeFocused();
    await checkRankChanges('scrolled past ' + label);
    if (label === 'row') {
      await mount.evaluate(el => { el.style.scrollBehavior = 'smooth'; });
      await checkRankChanges('smooth scrolling past the row');
      await mount.evaluate(el => { el.style.scrollBehavior = ''; });
    }
    await expect(control).toBeFocused();
    await page.keyboard.press('Tab');
    await expect.poll(() => mount.evaluate(el => el.scrollHeight - el.clientHeight - el.scrollTop)).toBeGreaterThan(0);
  }
});

scenario('automatic Entity sorting cancels a moving press without retargeting or reviving it', async ({ page, source }) => {
  const config = { ...gestureConfig(), sort: { entities: { by: 'value' } } };
  await mountCard(page, source, config, { 'sensor.a': state(10), 'sensor.b': state(20) });
  await page.evaluate(() => {
    const c = window.__card;
    window.actions = [];
    c.addEventListener('hass-action', e => window.actions.push(e.detail.config[e.detail.action + '_action'].navigation_path));
    window.change = n => { c.hass = { states: { ...c._hass.states, 'sensor.a': { state: String(n), attributes: {} } } }; };
  });
  const row = page.locator('.row[data-entity="sensor.b"]');
  expect(await row.evaluate(r => r.previousElementSibling === null)).toBe(true);
  const box = await row.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.evaluate(() => window.change(30));
  await page.mouse.up();
  expect(await page.evaluate(() => window.actions)).toEqual([]);
  await row.evaluate((r, down) => {
    r.dispatchEvent(new PointerEvent('pointerdown', down));
    window.change(5);
    window.change(30);
  }, { ...pointer(79, 1), pointerType: 'touch' });
  await page.waitForTimeout(540);
  await row.dispatchEvent('pointerup', { ...pointer(79, 0), pointerType: 'touch' });
  expect(await page.evaluate(() => window.actions)).toEqual([]);
  await page.locator('.row[data-entity="sensor.a"]').focus();
  await page.keyboard.press('Tab');
  await expect(row.locator('.row-action')).toBeFocused();
  await page.keyboard.press('Space');
  await page.evaluate(() => {
    const c = window.__card, mount = c.parentElement;
    c.remove();
    window.change(1);
    mount.append(c);
  });
  await row.locator('.row-action').press('Enter');
  expect(await row.evaluate(r => r.previousElementSibling === null)).toBe(true);
  const hold = row.locator('[data-secondary-action="hold_action"]');
  await hold.focus();
  await page.keyboard.down('Space');
  await page.evaluate(() => {
    window.change(30);
    history.pushState(null, '', '?different-view');
  });
  await expect(hold).toBeFocused();
  await page.keyboard.up('Space');
  expect(await page.evaluate(() => window.actions)).toEqual(['/b-tap', '/b-tap']);
  await hold.press('Space');
  expect(await page.evaluate(() => window.actions)).toEqual(['/b-tap', '/b-tap', '/b-hold']);
});

scenario('automatic Entity sorting follows live names, locale and unknown readings only when enabled', async ({ page, source }) => {
  const entities = [
    { entity: 'sensor.a', position: 'last' }, 'sensor.b', { entity: 'sensor.c', name: 'Room 2' },
    'sensor.d', 'sensor.e', 'sensor.f',
  ];
  await mountCard(page, source, { entities }, {
    'sensor.a': state(99), 'sensor.b': { state: '-8', attributes: { friendly_name: 'Room 10' } },
    'sensor.c': state(2), 'sensor.d': { state: 'unknown', attributes: { friendly_name: 'Åland' } },
    'sensor.e': { state: '0', attributes: { friendly_name: 'Zulu' } },
  });
  const result = await page.evaluate(entities => {
    const card = window.__card;
    const order = () => [...card.shadowRoot.querySelector('.rows').children].map(r => r.dataset.barKey.slice(-1)).join('');
    const sequences = [order()];
    const states = card._hass.states;
    const set = (by, direction) => {
      card.setConfig({ entities, sort: { entities: { by, direction } } });
      sequences.push(order());
    };
    const deliver = (language, patch = {}) => {
      card.hass = { locale: { language }, states: { ...card._hass.states, ...patch } };
      sequences.push(order());
    };
    deliver('en', { 'sensor.b': { ...states['sensor.b'], state: '-80' } });
    set('name');
    deliver('sv');
    deliver('sv', { 'sensor.b': { state: '-80', attributes: { friendly_name: 'room 1' } } });
    set('name', 'desc');
    set('abs_value');
    set('value', 'asc');
    deliver('sv', { 'sensor.b': { state: 'unavailable', attributes: {} }, 'sensor.f': { state: '-5', attributes: {} } });
    set('value');
    const list = card.shadowRoot.querySelector('.rows');
    const moves = new MutationObserver(() => {});
    moves.observe(list, { childList: true });
    const promote = value => {
      card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.f': { state: String(value), attributes: {} } } };
      return moves.takeRecords().flatMap(record => [...record.addedNodes].map(row => row.dataset.barKey));
    };
    const rotations = [promote(20), promote(-5)];
    moves.disconnect();
    set('value', 'sideways');
    const warnings = card._diagnostics.warnings.map(w => w.code);
    card.setConfig({ entities });
    deliver('nl', states);
    // A user switch can restore Legend state on the same delivery as a
    // language change. Both decisions must reach the mounted list.
    card.setConfig({ entities, markers: [{ at: 20 }], legend: { mode: 'expanded' }, sort: { entities: { by: 'name' } } });
    card.shadowRoot.querySelector('[data-command="cycle"]').click();
    card.hass = { ...card._hass, user: { id: 'alternate' }, locale: { language: 'sv' } };
    return { sequences, warnings, switched: order(), rotations };
  }, entities);
  expect(result.sequences).toEqual([
    '012345', '012345', '321540', '215430', '125430', '345210',
    '124350', '142350', '542130', '245130', '012345', '012345',
  ]);
  expect(result.warnings).toContain('sort.invalid_direction');
  expect.soft(result.switched).toBe('215430');
  expect(result.rotations).toEqual([['entity:5'], ['entity:5']]);
});

scenario('automatic Stack sorting shares keyed placement with independent Entity slots and live exclusions', async ({ page, source }) => {
  const config = {
    legend: { mode: 'expanded' },
    sort: { stacks: { by: 'utilization' }, entities: { by: 'value', direction: 'asc' } },
    entities: [
      { entity: 'sensor.a', order: 150 }, { entity: 'sensor.b', order: 250 },
      { entity: 'sensor.c', order: 75, position: 'last' },
    ],
    stacks: [
      null,
      { name: 'Live', order: 100, mode: 'actual', scale: { min: -200, max: 100 },
        display: { quantity: 'capacity' }, sort: { by: 'value' },
        components: [{ name: 'Load', value: 'sensor.a' }, { name: 'Base', value: 15 }],
        peak: { enabled: true, entity: 'sensor.a', window: '15m' },
        tap_action: { action: 'more-info', entity: 'sensor.a' } },
      { mode: 'invalid', position: 'last' },
      { name: 'Share', order: 200, mode: 'proportional', capacity: { positive: 100 }, components: [{ value: 'sensor.b' }] },
      { name: 'Pinned', order: 50, position: 'last', mode: 'actual', components: [{ value: 95 }] },
    ],
  };
  await mountCard(page, source, config, { 'sensor.a': state(10), 'sensor.b': state(45), 'sensor.c': state(0) });
  const sequence = () => page.evaluate(() => [...window.__card.shadowRoot.querySelector('.rows').children]
    .map(row => row.dataset.barKey));
  const low = ['stack:3', 'entity:0', 'stack:1', 'entity:1', 'stack:4', 'entity:2'];
  const high = ['stack:1', 'entity:1', 'stack:3', 'entity:0', 'stack:4', 'entity:2'];
  expect(await sequence()).toEqual(low);
  await page.evaluate(() => {
    const card = window.__card, root = card.shadowRoot, list = root.querySelector('.rows');
    const rows = new Map(card._rowNodes), bindings = new Map(card._rowActionCleanup);
    const groups = new Map([...root.querySelectorAll('.sbcp-stack-legend-group')].map(g => [g.dataset.key, g]));
    const history = [...card._historicalRuntime.entries.values()];
    const marker = rows.get('stack:1').querySelector('.peak-marker');
    const layers = [...rows.get('stack:1').querySelectorAll('.bar-paint-layer')];
    const entry = groups.get('stack:1').querySelector('li[data-key="component:0"]');
    window.loadNearer = () => {
      const left = node => parseFloat(node.style.clipPath.split(' round ')[0].split(' ')[3]);
      return left(layers[0]) < left(layers[1]);
    };
    const observer = new MutationObserver(() => {});
    observer.observe(list, { childList: true });
    observer.observe(groups.get('stack:1').parentNode, { childList: true });
    observer.observe(layers[0].parentNode, { childList: true });
    window.eventsSeen = [];
    card.addEventListener('config-changed', () => window.eventsSeen.push('config'));
    card.addEventListener('hass-action', e => window.eventsSeen.push(e.detail.config.tap_action.entity));
    window.change = value => {
      const generation = card._rowGeneration;
      card.hass = { states: { ...card._hass.states, 'sensor.a': { state: String(value), attributes: { unit_of_measurement: 'u' } } } };
      return [observer.takeRecords().length, card._rowGeneration - generation];
    };
    window.intact = () => ({
      rows: [...rows].every(([key, r]) => r.isConnected && card._rowNodes.get(key) === r),
      bindings: bindings.size > 0 && [...bindings].every(([key, b]) => card._rowActionCleanup.get(key) === b),
      indexes: [...list.children].every((r, i) => Number(r.dataset.rowIndex) === i),
      groups: [...root.querySelectorAll('.sbcp-stack-legend-group')].map(g => groups.get(g.dataset.key) === g && g.dataset.key),
      history: history.length === 1 && card._historicalRuntime.entries.get(history[0].id) === history[0],
      marker: !!marker && rows.get('stack:1').contains(marker),
      entry: !!entry && groups.get('stack:1').contains(entry),
      raw: card._actionConfig, events: window.eventsSeen,
    });
  });
  expect(await page.evaluate(() => window.change(11))).toEqual([0, 0]);
  expect(await page.evaluate(() => window.loadNearer())).toBe(false);
  const action = page.locator('[data-bar-key="stack:1"] .stack-action');
  await action.focus();
  // Deliver the release to the same Component as a captured touch would.
  const layer = page.locator('[data-bar-key="stack:1"] .bar-paint-layer[data-component-index="0"]').first();
  await layer.dispatchEvent('pointerdown', { ...pointer(80, 1), pointerType: 'touch' });
  await page.evaluate(() => window.change(70));
  await layer.dispatchEvent('pointerup', { ...pointer(80, 0), pointerType: 'touch' });
  await expect(action).toBeFocused();
  expect(await sequence()).toEqual(high);
  // Both bar collections and the Load/Base rank changed in one snapshot.
  expect(await page.evaluate(() => window.loadNearer())).toBe(true);
  const intact = { rows: true, bindings: true, indexes: true, history: true, marker: true, entry: true, raw: config };
  expect(await page.evaluate(() => window.intact())).toEqual({ ...intact, groups: ['stack:1', 'stack:3', 'stack:4'], events: [] });
  await action.press('Enter');
  const cycle = page.locator('.sbcp-stack-legend-group[data-key="stack:1"] li[data-key="component:0"] [data-command="cycle"]');
  await cycle.press('Space');
  await expect(cycle).toContainText('Hidden');
  expect(await sequence()).toEqual(high);
  await cycle.press('Space');
  await expect(cycle).toContainText('Excluded');
  await expect(cycle).toBeFocused();
  expect(await sequence()).toEqual(['stack:3', 'entity:1', 'stack:1', 'entity:0', 'stack:4', 'entity:2']);
  expect(await page.evaluate(() => window.intact())).toEqual({ ...intact, groups: ['stack:3', 'stack:1', 'stack:4'], events: ['sensor.a'] });
  await cycle.press('Space');
  expect(await sequence()).toEqual(high);
  await page.evaluate(() => window.change(10));
  expect(await sequence()).toEqual(low);

  // The Stack-only path must pick up a language change, then release all
  // reservations and skip placement when sorting is turned off.
  const standalone = await page.evaluate(() => {
    const card = window.__card;
    const stacks = ['Zulu', 'Åland', 'First'].map((name, i) => ({
      name, mode: 'actual', components: [{ value: 'sensor.a' }], position: i === 2 ? 'first' : undefined,
    }));
    const keys = () => [...card.shadowRoot.querySelector('.rows').children].map(r => r.dataset.barKey);
    card.setConfig({ stacks, sort: { stacks: { by: 'name' } } });
    card.hass = { ...card._hass, locale: { language: 'en' } };
    const en = keys();
    card.hass = { ...card._hass, locale: { language: 'sv' } };
    const sv = keys();
    card.setConfig({ stacks });
    const list = card.shadowRoot.querySelector('.rows');
    const observer = new MutationObserver(() => {});
    observer.observe(list, { childList: true });
    const generation = card._rowGeneration;
    window.change(90);
    return { en, sv, disabled: keys(), moves: observer.takeRecords().length, generations: card._rowGeneration - generation };
  });
  expect(standalone).toEqual({
    en: ['stack:2', 'stack:1', 'stack:0'], sv: ['stack:2', 'stack:0', 'stack:1'],
    disabled: ['stack:0', 'stack:1', 'stack:2'], moves: 0, generations: 0,
  });
});

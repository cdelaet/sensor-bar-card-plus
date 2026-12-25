const { test, expect } = require('./visual-test.cjs');

const historyConfig = {
  peak: { enabled: true, window: '15m' },
  floor: { enabled: true, window: '15m' },
};

async function mountDelayedHistory(page, source) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async config => {
    const calls = [];
    const connection = {
      connected: true,
      addEventListener() {}, removeEventListener() {},
      subscribeMessage: async () => () => {},
    };
    const hass = {
      connection, connected: true,
      config: { time_zone: 'UTC' },
      states: Object.fromEntries(['sensor.history_a', 'sensor.history_b', 'sensor.history_feature']
        .map(entity => [entity, { state: '50', attributes: {} }])),
      callWS: request => new Promise((resolve, reject) => calls.push({ request, resolve, reject })),
    };
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const makeCard = (entity, markers) => {
      const card = document.createElement('sensor-bar-card-plus');
      card.setConfig({ ...markers, entities: [entity] });
      card.hass = hass;
      mount.append(card);
      return card;
    };
    const cardA = makeCard('sensor.history_a', { ...config, legend: { mode: 'expanded' } });
    const cardB = makeCard('sensor.history_b', { peak: config.peak });
    const feature = document.createElement('sensor-bar-card-plus-feature');
    feature.setConfig({ ...config, entity: 'sensor.history_feature' });
    feature.hass = hass;
    mount.append(feature);
    window.__historyLoading = { calls, hosts: [cardA, cardB, feature] };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.__historyLoading.initialHeights = window.__historyLoading.hosts.map(host => host.getBoundingClientRect().height);
  }, historyConfig);
}

async function resolveRecorderCalls(page, mode = 'success') {
  await page.evaluate(mode => {
    const { calls } = window.__historyLoading;
    const pending = calls.splice(0);
    for (const { request, resolve, reject } of pending) {
      if (mode === 'failure') { reject(new Error('Recorder offline')); continue; }
      const response = Object.fromEntries(request.entity_ids.map(entity => {
        if (mode === 'empty') return [entity, []];
        const start = Math.floor(Date.parse(request.start_time) / 1000);
        const end = Math.floor(Date.parse(request.end_time) / 1000);
        return [entity, [
          { s: '10', lu: start - 60 },
          { s: '75', lu: Math.max(start, end - 1) },
        ]];
      }));
      resolve(response);
    }
  }, mode);
}

async function expectPendingWithoutMessages(page) {
  await page.waitForFunction(() => {
    const state = window.__historyLoading;
    return state.calls.length > 0 && state.hosts.every(host => [...host._historicalRuntime.entries.keys()]
      .every(id => host._historicalRuntime.results.get(id)?.status === 'pending'));
  });
  const loading = await page.evaluate(() => {
    const state = window.__historyLoading;
    return state.hosts.map(host => ({
      height: host.getBoundingClientRect().height,
      initialHeight: state.initialHeights[state.hosts.indexOf(host)],
      visible: !host.shadowRoot.querySelector('.sbcp-messages').hidden,
      messageCount: host.shadowRoot.querySelectorAll('.sbcp-message').length,
      statuses: [...host._historicalRuntime.entries.keys()].map(id => host._historicalRuntime.results.get(id)?.status),
    }));
  });
  for (const host of loading) {
    expect(host.visible).toBe(false);
    expect(host.messageCount).toBe(0);
    expect(host.statuses.every(status => status === 'pending')).toBe(true);
    expect(host.height).toBe(host.initialHeight);
  }
}

for (const source of ['src', 'dist']) {
  test(`delayed Recorder loads and refreshes stay out of Messages across simultaneous Cards and Feature (${source})`, async ({ page }) => {
    await mountDelayedHistory(page, source);
    await expectPendingWithoutMessages(page);

    const counts = await page.evaluate(() => window.__historyLoading.hosts.map(host => host._historicalRuntime.entries.size));
    expect(counts).toEqual([2, 1, 2]);
    const legend = page.locator('.sbcp-stack-legend');
    await expect(legend).toHaveCount(1);
    await expect(legend.locator('.sbcp-stack-legend-value')).toHaveText(['Loading', 'Loading']);
    await expect(legend.locator('.sbcp-stack-legend-detail')).toHaveText(['15m', '15m']);
    const original = await page.evaluateHandle(() => [...window.__historyLoading.hosts[0]._historicalRuntime.entries.values()]);
    const peak = legend.locator('li[data-key="peak"] [data-command="cycle"]');
    await peak.press('Space');
    await expect(peak).toHaveAccessibleName('Hidden. Show Peak');

    await resolveRecorderCalls(page);
    await page.waitForFunction(() => window.__historyLoading.hosts.every(host => [...host._historicalRuntime.entries.keys()]
      .every(id => host._historicalRuntime.results.get(id)?.status === 'available')));
    const afterLoad = await page.evaluate(() => window.__historyLoading.hosts.map((host, index) => ({
      height: host.getBoundingClientRect().height,
      initialHeight: window.__historyLoading.initialHeights[index],
      visible: !host.shadowRoot.querySelector('.sbcp-messages').hidden,
      diagnostics: [...(host._diagnostics?.warnings ?? []), ...(host._diagnostics?.errors ?? [])]
        .filter(item => item.code?.startsWith('history.marker.')).length,
    })));
    for (const host of afterLoad) {
      expect(host.visible).toBe(false);
      expect(host.diagnostics).toBe(0);
      expect(host.height).toBe(host.initialHeight);
    }
    await expect(legend.locator('.sbcp-stack-legend-value')).toHaveText(['75', '10']);
    const card = page.locator('sensor-bar-card-plus').first();
    await expect(card.locator('.peak-marker')).toHaveCSS('display', 'none');
    await expect(card.locator('.floor-marker')).not.toHaveCSS('display', 'none');
    await peak.press('Enter');
    await expect(card.locator('.peak-marker')).not.toHaveCSS('display', 'none');
    await legend.locator('[data-command="details"]').click();
    await expect(legend.locator('.sbcp-stack-legend-detail')).toHaveCount(0);
    await legend.locator('[data-command="details"]').click();
    expect(await page.evaluate(original => {
      const { hosts, calls } = window.__historyLoading;
      const current = [...hosts[0]._historicalRuntime.entries.values()];
      return !calls.length && current.length === original.length && current.every((entry, i) => entry === original[i]);
    }, original)).toBe(true);
    await original.dispose();

    await page.evaluate(() => {
      const host = window.__historyLoading.hosts[0];
      window.__historyLoading.refreshDone = false;
      [...host._historicalRuntime.entries.values()][0].stop.refresh()
        .finally(() => { window.__historyLoading.refreshDone = true; });
    });
    await page.waitForFunction(() => window.__historyLoading.calls.length > 0);
    const refreshing = await page.evaluate(() => window.__historyLoading.hosts.map((host, index) => ({
      height: host.getBoundingClientRect().height,
      initialHeight: window.__historyLoading.initialHeights[index],
      visible: !host.shadowRoot.querySelector('.sbcp-messages').hidden,
    })));
    for (const host of refreshing) {
      expect(host.visible).toBe(false);
      expect(host.height).toBe(host.initialHeight);
    }
    await resolveRecorderCalls(page);
    await page.waitForFunction(() => window.__historyLoading.refreshDone
      && window.__historyLoading.hosts.every(host => [...host._historicalRuntime.entries.keys()]
        .every(id => host._historicalRuntime.results.get(id)?.status === 'available')));
  });

  test(`pending history preserves Segment overlap warnings and Recorder failures remain visible (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    await page.evaluate(async markers => {
      const calls = [];
      const connection = { connected: true, addEventListener() {}, removeEventListener() {},
        subscribeMessage: async () => () => {} };
      const hass = { connection, connected: true, config: { time_zone: 'UTC' },
        states: { 'sensor.history_warning': { state: '50', attributes: {} } },
        callWS: request => new Promise((resolve, reject) => calls.push({ request, resolve, reject })) };
      const config = { ...markers, bar: { segments: [
        { from: 0, to: 60, color: '#00ff00' }, { from: 50, to: 100, color: '#ff0000' },
      ] } };
      const card = document.createElement('sensor-bar-card-plus');
      card.setConfig({ ...config, entities: ['sensor.history_warning'] }); card.hass = hass;
      document.querySelector('#mount').append(card);
      const feature = document.createElement('sensor-bar-card-plus-feature');
      feature.setConfig({ ...config, entity: 'sensor.history_warning' }); feature.hass = hass;
      document.querySelector('#mount').append(feature);
      window.__historyLoading = { calls, hosts: [card, feature] };
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, historyConfig);
    await page.waitForFunction(() => window.__historyLoading.calls.length > 0
      && window.__historyLoading.hosts.every(host => [...host._historicalRuntime.entries.keys()]
        .every(id => host._historicalRuntime.results.get(id)?.status === 'pending')));

    for (const host of [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')]) {
      const pending = await host.evaluate(element => ({
        visible: !element.shadowRoot.querySelector('.sbcp-messages').hidden,
        warnings: element._diagnostics.warnings.map(item => item.code),
        historyDiagnostics: [...element._diagnostics.warnings, ...element._diagnostics.errors]
          .filter(item => item.code?.startsWith('history.marker.')),
      }));
      expect(pending.visible).toBe(true);
      expect(pending.warnings).toContain('segments.overlap');
      expect(pending.historyDiagnostics).toEqual([]);
      await expect(host.locator('.sbcp-messages')).toContainText('Fixed color bands overlap');
      await expect(host.locator('.sbcp-messages .sbcp-message-count[data-severity="info"]')).toHaveCount(0);
    }

    await resolveRecorderCalls(page, 'failure');
    await page.waitForFunction(() => window.__historyLoading.hosts.every(host => [...host._historicalRuntime.entries.keys()]
      .every(id => host._historicalRuntime.results.get(id)?.status === 'unavailable')));
    for (const host of [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')]) {
      const counts = await host.evaluate(element => ({
        warnings: element.shadowRoot.querySelectorAll('.sbcp-message[data-severity="warning"]').length,
        errors: element.shadowRoot.querySelectorAll('.sbcp-message[data-severity="error"]').length,
        infos: element.shadowRoot.querySelectorAll('.sbcp-message[data-severity="info"]').length,
        diagnosticCodes: [...(element._diagnostics.warnings ?? []), ...(element._diagnostics.errors ?? []),
          ...(element._historyDiagnostics ? [...element._historyDiagnostics.values()].flat() : [])].map(item => item.code),
        historyCodes: element._historyDiagnostics ? [...element._historyDiagnostics.values()].flat().map(item => item.code)
          : [...(element._diagnostics.warnings ?? []), ...(element._diagnostics.errors ?? [])]
            .filter(item => item.code?.startsWith('history.marker.')).map(item => item.code),
      }));
      expect(counts.warnings).toBe(3);
      expect(counts.errors).toBe(0);
      await expect(host.locator('.sbcp-messages button')).toHaveAccessibleName('3 warnings Show messages');
      expect(counts.infos).toBe(0);
      expect(counts.diagnosticCodes).toContain('segments.overlap');
      expect(counts.historyCodes).toEqual(['history.marker.unavailable', 'history.marker.unavailable']);
    }

    await page.evaluate(() => {
      const host = window.__historyLoading.hosts[0];
      window.__historyLoading.refreshDone = false;
      [...host._historicalRuntime.entries.values()][0].stop.refresh()
        .finally(() => { window.__historyLoading.refreshDone = true; });
    });
    await page.waitForFunction(() => window.__historyLoading.calls.length > 0);
    await resolveRecorderCalls(page, 'empty');
    await page.waitForFunction(() => window.__historyLoading.refreshDone
      && window.__historyLoading.hosts.every(host => [...host._historicalRuntime.entries.keys()]
        .every(id => host._historicalRuntime.results.get(id)?.status === 'unavailable')));
    for (const host of [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')]) {
      await expect(host.locator('.sbcp-messages .sbcp-message[data-severity="warning"]')).toHaveCount(3);
      await expect(host.locator('.sbcp-messages')).toContainText('History is temporarily unavailable');
      await expect(host.locator('.sbcp-messages')).toContainText('Fixed color bands overlap');
    }
  });

  test(`effective helper window replaces an invalid backup until the helper fails (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    await page.evaluate(async () => {
      const config = { peak: { enabled: true, window: 'bad', window_entity: 'input_select.period' },
        floor: { enabled: false, window: 'bad' } };
      const states = { 'sensor.power': window.__sbcpCreateState(40), 'input_select.period': { state: '15m', attributes: {} } };
      const card = await window.__sbcpRenderCard({ config: { ...config, entities: ['sensor.power'] }, states });
      const tile = await window.__sbcpRenderFeature({ config, states, context: { entity_id: 'sensor.power' } });
      window.__selectPeriod = async state => {
        for (const host of [card, tile]) {
          host._historicalRuntime.getResult = () => ({ status: 'available', value: 60 });
          host.hass = { states: { ...states, 'input_select.period': { state, attributes: {} } } };
        }
        await tile.updateComplete;
      };
      await window.__selectPeriod('1h');
    });
    const hosts = [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')];
    for (const host of hosts) {
      await expect(host.locator('.peak-marker')).not.toHaveCSS('display', 'none');
      expect(await host.locator('.sbcp-message').allTextContents()).toEqual([]);
    }
    await page.evaluate(() => window.__selectPeriod('unknown'));
    for (const host of hosts) {
      const area = host.locator('.sbcp-messages');
      await expect(area.locator('button')).toHaveAccessibleName('1 warning, 1 error Show messages');
      await expect(area).toContainText('Window helper input_select.period is unavailable');
      await expect(area).toContainText('Cannot show Peak. Check the history window “bad”.');
      await expect(area).not.toContainText('Floor');
    }
    await page.evaluate(() => window.__selectPeriod('15m'));
    for (const host of hosts) {
      await expect(host.locator('.peak-marker')).not.toHaveCSS('display', 'none');
      await expect(host.locator('.sbcp-message')).toHaveCount(0);
    }
  });

  test(`partial and stale history remain user-facing while pending does not (${source})`, async ({ page }) => {
    await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
    await page.evaluate(async config => {
      const hass = { states: { 'sensor.history_status': { state: '50', attributes: {} } } };
      const card = document.createElement('sensor-bar-card-plus');
      card.setConfig({ ...config, entities: ['sensor.history_status'] }); card.hass = hass;
      document.querySelector('#mount').append(card);
      const feature = document.createElement('sensor-bar-card-plus-feature');
      feature.setConfig({ ...config, entity: 'sensor.history_status' }); feature.hass = hass;
      document.querySelector('#mount').append(feature);
      window.__historyStatusHosts = [card, feature];
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.__historyStatusResults = { peak: { value: null, status: 'pending' }, floor: { value: null, status: 'pending' } };
      for (const host of window.__historyStatusHosts) {
        host._historicalRuntime.getResult = id => window.__historyStatusResults[JSON.parse(id)[2]];
        if (host.localName === 'sensor-bar-card-plus') host._update(); else host._requestUpdate();
      }
      await window.__historyStatusHosts[1].updateComplete;
    }, historyConfig);
    for (const host of [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')]) {
      await expect(host.locator('.sbcp-messages')).toBeHidden();
    }

    await page.evaluate(async () => {
      const results = {
        peak: { value: 80, status: 'partial', provenance: { coverage: { reason: 'missing interval' } } },
        floor: { value: 20, status: 'stale' },
      };
      window.__historyStatusResults = results;
      for (const host of window.__historyStatusHosts) {
        if (host.localName === 'sensor-bar-card-plus') host._update(); else host._requestUpdate();
      }
      await window.__historyStatusHosts[1].updateComplete;
    });
    for (const host of [page.locator('sensor-bar-card-plus'), page.locator('sensor-bar-card-plus-feature')]) {
      await expect(host.locator('.sbcp-messages')).toBeVisible();
      await expect(host.locator('.sbcp-messages .sbcp-message[data-severity="warning"]')).toHaveCount(2);
      await expect(host.locator('.sbcp-messages .sbcp-message-count[data-severity="info"]')).toHaveCount(0);
      await expect(host.locator('.sbcp-messages')).toContainText('Peak marker · Configured window: 15m');
      await expect(host.locator('.sbcp-messages')).toContainText('Floor marker · Configured window: 15m');
    }
  });
}

for (const source of ['src', 'dist']) test(`Stack reference extrema refresh independent of HA snapshots and recover units (${source})`, async ({ page }) => {
  await mountDelayedHistory(page, source);
  await expectPendingWithoutMessages(page);
  await page.evaluate(() => {
    const { hosts: [card] } = window.__historyLoading;
    const source = { enabled: true, entity: 'sensor.history_a', window: '15m', label: { show: true } };
    card.setConfig({ legend: { mode: 'expanded' }, stacks: [{
      name: 'Net', mode: 'actual', components: [{ value: 40 }], formatting: { unit: 'W' },
      peak: source, floor: source,
    }] });
  });
  const card = page.locator('sensor-bar-card-plus').first();
  const peak = card.locator('li[data-key="peak"] [data-command="cycle"]');
  expect(await card.evaluate(host => host._historicalRuntime.entries.size)).toBe(2);
  const original = await card.evaluateHandle(host => [...host._historicalRuntime.entries.values()]);
  await peak.press('Space');
  await resolveRecorderCalls(page);
  await expect(card.locator('.floor-value-label')).toHaveText('10 W');
  await expect(card.locator('.floor-value-label')).toBeVisible();
  await expect(card.locator('.peak-marker')).toHaveCSS('display', 'none');
  await expect(card.locator('li[data-key="peak"] .sbcp-stack-legend-value')).toHaveText('75 W');
  await peak.press('Enter');
  await expect(card.locator('.peak-value-label')).toHaveText('75 W');
  await expect(card.locator('.peak-value-label')).toBeVisible();
  const metadata = unit => card.evaluate((host, unit) => {
    host.hass = { ...host._hass, states: { ...host._hass.states,
      'sensor.history_a': { state: '50', attributes: { unit_of_measurement: unit } } } };
  }, unit);
  await metadata('kW');
  await expect(card.locator('.peak-marker')).toHaveCSS('display', 'none');
  await expect(card.locator('.floor-value-label')).toBeHidden();
  await expect(card.locator('.sbcp-message')).toHaveCount(2);
  await metadata('W');
  await expect(card.locator('.peak-marker .peak-inset')).toBeVisible();
  await expect(card.locator('.floor-value-label')).toBeVisible();
  await expect(card.locator('.sbcp-message')).toHaveCount(0);
  expect(await card.evaluate((host, entries) => entries.every(entry =>
    host._historicalRuntime.entries.get(entry.id) === entry) && !window.__historyLoading.calls.length, original)).toBe(true);
  await original.dispose();
});

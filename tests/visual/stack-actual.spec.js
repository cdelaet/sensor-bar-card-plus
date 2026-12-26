const { test, expect } = require('./visual-test.cjs');

const harness = source => `/tests/visual/fixtures/harness.html?source=${source}`;
const state = (value, attributes = {}) => ({ state: String(value), attributes });

function scenario(name, fn) {
  for (const source of ['src', 'dist']) {
    test(`${name} (${source})`, async ({ page }) => fn({ page, source }));
  }
}

async function mountCard(page, source, config, states, { reload = false, hybrid = false } = {}) {
  if (reload) await page.reload();
  else await page.goto(harness(source));
  return page.evaluate(async ({ config, states, hybrid }) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    if (hybrid) Object.defineProperty(navigator, 'maxTouchPoints', { value: 2 });
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig(config);
    card.hass = { states };
    mount.append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    window.__card = card;
    return true;
  }, { config, states, hybrid });
}

const frame = async (page) => page.evaluate(() =>
  new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

const stackConfig = (overrides = {}) => ({
  entities: [{ entity: 'sensor.row' }],
  stacks: [{
    name: 'Memory',
    mode: 'actual',
    capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
    components: [
      { name: 'App', value: { entity: 'sensor.app' } },
      { name: 'Wired', value: { entity: 'sensor.wired' } },
    ],
    ...overrides,
  }],
});

scenario('Card Ranges stay keyed outside the reveal through clipping, source loss and recovery', async ({ page, source }) => {
  const limits = { start: 'input_number.low', end: { entity: { id: 'sensor.limits', attribute: 'high' } } };
  await mountCard(page, source, {
    layout: { height: 32 }, formatting: { unit: { entity: 'sensor.symbol', fixed: 'W' } },
    ranges: [{ ...limits, name: 'Window', paint: { fill_style: 'gradient', opacity: 35,
      gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }] } }],
    entities: [{ entity: 'sensor.row', bar: { direction: 'reverse', needle: false }, scale: { min: 0, max: 100 } }],
    stacks: [{ name: 'Grid', mode: 'actual', scale: { min: -50, max: 50, direction: 'reverse' },
      components: [{ name: 'Import', value: { entity: 'sensor.load' } }], markers: [{ at: 35 }],
      ranges: [{ ...limits, paint: { color: '#4455ff' } }, { name: 'Reserve',
        start: { entity: 'sensor.reserve_low', fixed: -10 }, end: { entity: 'sensor.reserve_high', percent: 75 },
        paint: { color: 'var(--reserve, #ffcc00)', opacity: 0 } }] }],
  }, { 'sensor.row': state(0), 'sensor.load': state(20), 'input_number.low': state(-10), 'sensor.limits': state('on', { high: 25 }) });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const root = card.shadowRoot;
    const [entity, stack] = root.querySelectorAll('.bar-track');
    const fill = entity.querySelector('.bar-range-fills > div');
    const [first, second] = stack.querySelectorAll('.bar-range-outlines > div');
    const reveal = stack.querySelector('.bar-fill-reveal');
    const update = changes => { card.hass = { ...card._hass, states: { ...card._hass.states, ...changes } }; };
    const limits = (high, state = 'on', unit_of_measurement) => update({
      'sensor.limits': { state, attributes: { high, unit_of_measurement } },
    });
    const layers = track => [...track.children].slice(0, 3).map(node => node.classList[0]);
    const data = {
      ordinary: layers(entity), needles: root.querySelectorAll('.needle-marker').length,
      order: [...stack.children].slice(0, 4).map(node => [node.classList[0], getComputedStyle(node).zIndex]),
      fullWidth: Math.abs(parseFloat(getComputedStyle(fill, '::before').width) - entity.getBoundingClientRect().width) < 1,
      gradient: getComputedStyle(fill, '::before').backgroundImage,
      fill: [fill.style.left, fill.style.width, getComputedStyle(fill).opacity],
      coincident: [first, second].map(node => [node.dataset.layer, node.style.left, node.style.width]),
      opacity: [getComputedStyle(stack.querySelector('.bar-range-fills').lastElementChild).opacity,
        getComputedStyle(second).opacity, getComputedStyle(second).pointerEvents],
    };
    update({ 'sensor.row': { state: 'unavailable', attributes: {} } });
    limits(40);
    data.retained = fill.isConnected && fill.style.width === '40%' && first.isConnected && first.style.left === '10%';
    data.suppressed = [['unavailable', 40], ['on', -10], ['on', -11], ['on', 25, 'kW'], ['on', 'bad']]
      .map(([state, high, unit]) => {
        limits(high, state, unit);
        return !entity.querySelector('.bar-range-fills, .bar-range-outlines')
          && !first.isConnected && second.isConnected && stack.querySelectorAll('.bar-range-fills > div').length === 1
          && card._diagnostics.warnings.filter(w => w.code.startsWith('ranges.')).length === 2;
      });
    limits(25);
    data.restoredOrder = layers(entity);
    data.recovered = entity.querySelector('.bar-range-outlines > div')?.getAttribute('aria-label');
    data.stable = reveal.isConnected && second.previousElementSibling?.dataset.layer === 'range:0'
      && !card._diagnostics.warnings.some(w => w.code.startsWith('ranges.'));
    update({ 'sensor.load': { state: '40', attributes: {} } });
    const transition = reveal.getAnimations({ subtree: true })[0];
    transition.currentTime = 210;
    limits(30);
    data.motionPreserved = reveal.getAnimations({ subtree: true }).includes(transition);
    card.style.setProperty('--reserve', '#00ff00');
    return data;
  });
  expect(result).toEqual({
    ordinary: ['bar-fill-reveal', 'bar-range-fills', 'bar-range-outlines'], needles: 0,
    restoredOrder: ['bar-fill-reveal', 'bar-range-fills', 'bar-range-outlines'],
    order: [['bar-fill-reveal', 'auto'], ['bar-range-fills', '1'], ['bar-range-outlines', '2'], ['baseline-indicator', '3']],
    fullWidth: true, gradient: expect.stringContaining('linear-gradient'), fill: ['0%', '25%', '0.35'],
    coincident: [['range:0', '25%', '35%'], ['range:1', '25%', '35%']], opacity: ['0', '1', 'none'],
    retained: true, suppressed: [true, true, true, true, true], recovered: expect.stringContaining('Window'), stable: true,
    motionPreserved: true,
  });
  await expect(page.locator('.bar-range-outlines [data-layer="range:1"]')).toHaveCSS('box-shadow', /rgb\(0, 255, 0\)/);
  const legend = page.locator('.sbcp-stack-legend');
  const values = legend.locator('.sbcp-stack-legend-value');
  expect(await values.allTextContents()).toEqual(['-10–30 W', '40 W', '-10–30 W', '-10–25 W', '35 W']);
  await expect(legend.locator('.sbcp-stack-legend-heading')).toHaveText(['sensor.row', 'Grid']);
  const reserve = legend.locator('li[data-key="range:1"] .sbcp-stack-legend-swatch');
  await expect(reserve).toHaveCSS('outline-color', 'rgb(0, 255, 0)');
  await expect(reserve.locator('span')).toHaveCSS('opacity', '0');
  const gradient = legend.locator('li').first().locator('.sbcp-stack-legend-swatch span');
  await expect(gradient).toHaveCSS('opacity', '0.35');
  // A 0–30% crop starts at the physical left, regardless of document direction.
  expect(await gradient.evaluate(node => {
    window.__card.dir = 'rtl';
    const swatch = node.parentElement.getBoundingClientRect();
    const paint = node.getBoundingClientRect();
    return Math.abs(swatch.left - paint.left) < 1 && Math.abs(swatch.width - 0.3 * paint.width) < 1;
  })).toBe(true);
  await expect(page.locator('.sbcp-stack-segment-label:visible')).toHaveText(['40']);
  await expect(page.locator('.generic-marker')).toBeAttached();
  // Both sources are initially incompatible. Change only the inherited Unit to
  // make them usable, then fail and restore the Unit without touching the load.
  const live = await page.evaluate(() => {
    const card = window.__card;
    const root = card.shadowRoot;
    const reserve = root.querySelector('.bar-range-outlines [data-layer="range:1"]');
    const kw = state => ({ state, attributes: { unit_of_measurement: 'kW' } });
    card.hass = { ...card._hass, states: { ...card._hass.states,
      'sensor.reserve_low': kw('0'), 'sensor.reserve_high': kw('40') } };
    return ['W', 'kW', 'unknown', 'kW'].map(state => {
      card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.symbol': { state, attributes: {} } } };
      return [reserve.isConnected, reserve.style.left, reserve.style.width,
        ...[...root.querySelectorAll('.sbcp-stack-legend-value')].map(node => node.textContent)];
    });
  });
  const fixed = [true, '25%', '35%', '-10–30 W', '40 W', '-10–30 W', '-10–25 W', '35 W'];
  const dynamic = [true, '10%', '40%', '-10–30 kW', '40 kW', '-10–30 kW', '0–40 kW', '35 kW'];
  expect(live).toEqual([fixed, dynamic, fixed, dynamic]);
});

scenario('Range Legend activates on an ordinary Needle and updates semantic limits while collapsed', async ({ page, source }) => {
  const config = {
    entity: 'sensor.room', scale: { min: 14, max: 30 }, bar: { needle: true }, formatting: { unit: { entity: 'sensor.symbol' } },
    ranges: [{ name: 'Heating limits', start: 'input_number.low',
      end: { entity: { id: 'sensor.room', attribute: 'high' }, percent: 75 }, paint: { color: '#14b8a6', opacity: 42 } },
      { name: 'Night', start: 19, end: 23, paint: { color: '#b28cff', opacity: 0 } }],
  };
  const states = {
    'sensor.room': state(18, { unit_of_measurement: '°C', high: 23 }), 'input_number.low': state(19),
  };
  await mountCard(page, source, config, states);
  const legend = page.locator('.sbcp-stack-legend');
  const button = legend.getByRole('button', { name: 'Legend' });
  const values = legend.locator('.sbcp-stack-legend-value');
  expect(await values.allTextContents()).toEqual(['19–23 °C', '19–23 °C']);
  await expect(page.locator('.needle-marker')).toBeVisible();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await button.press('Enter');
  await expect(legend.locator('.sbcp-stack-legend-preview-entry:visible')).toHaveText(['Heating limits', 'Night']);
  await expect(legend.locator('.sbcp-stack-legend-preview-entry').last().locator('.sbcp-stack-legend-swatch span')).toHaveCSS('opacity', '0');
  const updates = await page.evaluate(() => {
    const card = window.__card;
    const root = card.shadowRoot;
    const first = root.querySelector('.sbcp-stack-legend li');
    const second = first.nextElementSibling;
    return ['unknown', 24, 23, 12.5].map(value => {
      card.hass = { ...card._hass, states: { ...card._hass.states, 'input_number.low': { state: String(value) } } };
      return [first.isConnected && first.nextElementSibling === second,
        first.querySelector('.sbcp-stack-legend-value').textContent, root.querySelectorAll('.bar-range-outlines > div').length];
    });
  });
  expect(updates).toEqual([[true, 'Unavailable', 1], [true, 'Invalid order', 1], [true, 'Invalid order', 1], [true, '12,5–23 °C', 2]]);
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
  await button.press('Space');
  await expect(values.first()).toHaveText('12,5–23 °C');

  const setLow = value => page.evaluate(value => {
    const card = window.__card;
    card.hass = { ...card._hass, states: { ...card._hass.states, 'input_number.low': { state: String(value) } } };
  }, value);
  await setLow(19);
  const details = legend.locator('[data-command="details"]');
  const firstRange = legend.locator('li[data-key="range:0"]');
  const select = firstRange.locator('[data-command="select"]');
  const cycle = firstRange.locator('[data-command="cycle"]');
  const outline = page.locator('.bar-range-outlines [data-layer="range:0"]');
  const fill = page.locator('.bar-range-fills [data-layer="range:0"]');
  const original = await outline.getAttribute('style');
  await details.press('Enter');
  await expect(details).toHaveText('Compact');
  const heights = () => firstRange.evaluate(item => [item, ...item.children].map(node => node.offsetHeight));
  const desktop = await heights();
  expect.soft(Math.min(...desktop)).toBeGreaterThanOrEqual(28);
  expect.soft(Math.max(...desktop)).toBeLessThanOrEqual(30);
  await expect(select).toHaveCSS('font-size', '12px');
  await select.hover();
  await expect(outline).toHaveCSS('z-index', '1');
  await expect(fill).toHaveCSS('z-index', '0');
  await button.hover();
  await expect(outline).toHaveCSS('z-index', '0');
  await details.press('Tab');
  await expect(select).toBeFocused();
  await expect(select).toHaveCSS('outline-style', 'solid');
  await page.evaluate(() => { document.querySelector('#mount').style.width = '128px'; });
  expect(await legend.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await page.evaluate(() => { document.querySelector('#mount').style.width = '720px'; });
  await expect(outline).toHaveCSS('z-index', '1');
  await select.press('Space');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await cycle.press('Enter');
  await expect(cycle).toHaveAccessibleName('Hidden. Show Heating limits');
  await expect(outline).toHaveCount(0);
  await expect(fill).toHaveCount(0);
  await expect(page.locator('.bar-range-outlines > div')).toHaveCount(1);
  await details.press('Enter');
  await expect(firstRange).toContainText('Selected');
  await expect(firstRange).toContainText('Hidden');
  await button.press('Enter');
  await setLow(12.5);
  await expect(outline).toHaveCount(0);
  await button.press('Space');
  await expect(values.first()).toHaveText('12,5–23 °C');
  await details.press('Space');
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await cycle.press('Space');
  await expect(cycle).toHaveAccessibleName('Visible. Hide Heating limits');
  await expect(outline).toHaveCSS('z-index', '1');
  await setLow(19);
  await expect(outline).toHaveAttribute('style', original);
  await select.press('Enter');
  await select.press('Escape');
  await expect(button).toBeFocused();
  await expect(outline).toHaveCSS('z-index', '0');
  expect(await page.locator('.bar-range-outlines > div').evaluateAll(nodes => nodes.map(n => n.dataset.layer)))
    .toEqual(['range:0', 'range:1']);
  const presence = await page.evaluate(() => {
    const card = window.__card;
    const original = card._hass;
    card.hass = { ...original, states: {} };
    const absent = !card.shadowRoot.querySelector('.sbcp-stack-legend');
    card.hass = original;
    const restored = card.shadowRoot.querySelector('.sbcp-stack-legend');
    return [absent, restored?.querySelector('button').getAttribute('aria-expanded'), restored?.hasAttribute('data-details')];
  });
  expect(presence).toEqual([true, 'false', true]);
  await button.press('Enter');
  await select.press('Enter');
  await cycle.press('Space');
  await cycle.press('Escape');
  await mountCard(page, source, config, states, { reload: true, hybrid: true });
  expect(await button.getAttribute('aria-expanded')).toBe('false');
  await button.press('Enter');
  await expect(details).toHaveText('Compact');
  await expect(cycle).toHaveAccessibleName('Hidden. Show Heating limits');
  await expect(outline).toHaveCount(0);
  await expect(select).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-legend-highlight]')).toHaveCount(0);
  expect((await heights()).every(height => height >= 44)).toBe(true);
  const hidden = await page.evaluate(() => {
    const card = window.__card;
    const item = card.shadowRoot.querySelector('li[data-key="range:0"]');
    const original = Storage.prototype.setItem;
    let writes = 0;
    Storage.prototype.setItem = function (...args) { writes++; return original.apply(this, args); };
    try {
      return ['°F', 'unavailable', '°F', '°C'].map(state => {
        card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.symbol': { state, attributes: {} } } };
        return [writes, item.isConnected, item.querySelector('.sbcp-stack-legend-value').textContent,
          card.shadowRoot.querySelectorAll('.bar-range-outlines [data-layer="range:0"]').length];
      });
    } finally { Storage.prototype.setItem = original; }
  });
  expect(hidden).toEqual(['19–26 °F', '19–23 °C', '19–26 °F', '19–23 °C'].map(value => [0, true, value, 0]));
  await expect(cycle).toHaveAccessibleName('Hidden. Show Heating limits');
  await page.evaluate(config => window.__card.setConfig({ ...config, legend: { mode: 'off' } }), config);
  await expect(legend).toHaveCount(0);
  await expect(page.locator('.bar-range-outlines > div')).toHaveCount(2);
  await expect(page.locator('.needle-marker')).toBeVisible();
});

scenario('Marker-only Legend follows resolved instances through Target deduplication and source loss', async ({ page, source }) => {
  const config = {
    bar: { animated: false },
    markers: [{ at: '50%', lane: 'above', shape: 'pin', color: '#2367b3', label: { show: true, text: 'Midpoint' } }],
    entities: [
      { entity: 'sensor.a', name: 'Room', scale: { min: 0, max: 40 },
        target: { when_above: { at: 30, paint: { color: '#f97316' } }, when_below: { at: 'sensor.limit' } } },
      { entity: 'sensor.b', name: 'Room', scale: { min: 0, max: 100 } },
      { entity: 'sensor.b', name: 'Room', legend: false },
    ],
  };
  await mountCard(page, source, config, {
    'sensor.a': state(36, { unit_of_measurement: '°C' }), 'sensor.b': state(48, { unit_of_measurement: '%' }),
    'sensor.limit': state(10),
  });
  const legend = page.locator('.sbcp-stack-legend');
  await expect(legend).toHaveCount(0);
  const groups = legend.locator('.sbcp-stack-legend-group');
  const a = page.locator('[data-bar-key="entity:0"]');
  const before = await a.locator('.bar-fill-reveal').innerHTML();
  const apply = mode => page.evaluate(({ config, mode }) => {
    config.entities[0].legend = true;
    window.__card.setConfig({ ...config, legend: mode && { mode } });
  }, { config, mode });
  await apply('off');
  await expect(legend).toHaveCount(0);
  await apply();
  await expect(groups).toHaveCount(2);
  await expect(page.locator('.generic-marker')).toHaveCount(3);
  await expect(legend.locator('.sbcp-stack-legend-heading')).toHaveText(['Room', 'Room']);
  await expect(legend.locator('.sbcp-stack-legend-value')).toHaveText(['30 °C', '10 °C', '20 °C', '50 %']);
  await expect(legend.locator('li .marker-shape-svg[data-shape="pin"]')).toHaveCount(2);
  // All three glyphs, names and readings fit together at the harness width.
  expect(await groups.first().locator('li').evaluateAll(items =>
    new Set(items.map(item => item.offsetTop)).size)).toBe(1);
  await legend.locator('[data-command="details"]').click();
  const cycle = id => groups.first().locator(`li[data-key="${id}"] [data-command="cycle"]`);
  const reference = cycle('generic-0');
  const target = cycle('target');
  await target.press('Space');
  await expect(a.locator('.target-marker[data-marker-id="target"]')).toHaveCSS('display', 'none');
  expect(await a.locator('.bar-fill-reveal').innerHTML()).toBe(before);
  await cycle('target-below').press('Enter');
  await reference.press('Enter');
  await expect(a.locator('.generic-marker')).toHaveCSS('display', 'none');
  await expect(a.locator('.generic-value-label')).toHaveCSS('visibility', 'hidden');
  await expect(page.locator('[data-bar-key="entity:1"] .generic-marker')).not.toHaveCSS('display', 'none');
  const limit = value => page.evaluate(value => {
    const card = window.__card;
    card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.limit': { state: String(value) } } };
  }, value);
  await limit(30);
  await expect(groups.first().locator('li')).toHaveCount(2);
  await expect(reference).toBeFocused();
  await limit('unknown');
  await expect(groups.first().locator('li[data-key="target-below"]')).toContainText('Unavailable');
  await limit(15);
  await expect(cycle('target-below')).toHaveAccessibleName('Hidden. Show Lower Target');
  await expect(groups.first().locator('li[data-key="target-below"]')).toContainText('15 °C');
  await cycle('target-below').press('Enter');
  await expect(a.locator('.target-marker[data-marker-id="target-below"]')).not.toHaveCSS('display', 'none');
  await limit(30);
  await expect(legend.getByRole('button', { name: 'Legend' })).toBeFocused();
  await expect(page.locator('[data-legend-highlight]')).toHaveCount(0);
  await apply();
  expect(await groups.first().locator('[data-command="cycle"]').allTextContents()).toEqual(['⊘ Hidden', '⊘ Hidden']);
  await expect(a.locator('.generic-marker')).toHaveCSS('display', 'none');
  await expect(page.locator('[data-bar-key="entity:1"] .generic-marker')).not.toHaveCSS('display', 'none');
  await apply('collapsed');
  await expect(legend.getByRole('button', { name: 'Legend' })).toHaveAttribute('aria-expanded', 'false');
  await expect(legend.locator('[data-command="details"]')).toHaveText('Details');
  await apply('off');
  await expect(legend).toHaveCount(0);
  await expect(a.locator('.generic-marker')).not.toHaveCSS('display', 'none');
});

scenario('Compact Stack Legend groups signed readings and keeps disclosure and entries mounted', async ({ page, source }) => {
  const config = {
    entities: ['sensor.row'],
    stacks: [{
      name: 'Grid phases', mode: 'actual', scale: { min: -50, max: 50, direction: 'reverse' },
      formatting: { unit: 'W' }, components: [
        { name: 'Export', value: { entity: 'sensor.export' }, paint: { color: '#383882' } },
        { name: 'Standby', value: 0 },
        { name: 'Offline', value: { entity: 'sensor.offline' } },
      ],
    }, {
      name: 'Energy today', mode: 'proportional', formatting: { unit: 'kWh', decimal: 1 },
      components: [{ name: 'Rooftop solar with a long name', value: 20.5, paint: { color: '#ffd966' } }],
    }],
  };
  await mountCard(page, source, config, { 'sensor.export': state(-20), 'sensor.row': state(50), 'sensor.offline': state('unavailable') });
  const legend = page.locator('.sbcp-stack-legend');
  const toggle = legend.getByRole('button', { name: 'Legend' });
  const title = toggle.locator('.sbcp-stack-legend-title');
  const preview = toggle.locator('.sbcp-stack-legend-preview');
  const chips = preview.locator('.sbcp-stack-legend-preview-entry:visible');
  const remaining = preview.locator('.sbcp-stack-legend-more');
  const names = ['Export', 'Standby', 'Offline', 'Rooftop solar with a long name'];
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(title).toBeVisible();
  await expect(preview).toBeHidden();
  await expect(legend.locator('.sbcp-stack-legend-heading')).toHaveText(['Grid phases', 'Energy today']);
  await expect(legend.locator('.sbcp-stack-legend-value')).toHaveText(['-20 W', '0 W', 'Unavailable', '20,5 kWh']);
  expect.soft(await legend.locator('.sbcp-stack-legend-copy').evaluateAll(entries =>
    entries.every(copy => copy.firstElementChild.offsetTop === copy.lastElementChild.offsetTop))).toBe(true);
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(title).toBeHidden();
  await expect(chips).toHaveText(names);
  expect(await legend.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  await expect(remaining).toBeHidden();
  await expect(toggle.locator('.sbcp-disclosure-chevron')).toBeVisible();
  await expect(chips.first().locator('.sbcp-stack-legend-swatch > span')).toHaveCSS('background-image', /rgb\(56, 56, 130\)/);
  const result = await page.evaluate(() => {
    const card = window.__card;
    const root = card.shadowRoot;
    const node = root.querySelector('.sbcp-stack-legend li');
    const preview = root.querySelector('.sbcp-stack-legend-preview-entry');
    card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.export': { state: '-25', attributes: {} } } };
    return { retained: node === root.querySelector('.sbcp-stack-legend li'),
      previewRetained: preview === root.querySelector('.sbcp-stack-legend-preview-entry'),
      value: node.lastElementChild.lastElementChild.textContent };
  });
  expect(result).toEqual({ retained: true, previewRetained: true, value: '-25 W' });
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');

  const resize = width => page.evaluate(width => { document.querySelector('#mount').style.width = `${width}px`; }, width);
  await resize(205);
  await expect(remaining).toBeVisible();
  const shown = await chips.allTextContents();
  expect(shown.length).toBeGreaterThan(0);
  expect(shown.length).toBeLessThan(names.length);
  expect(shown).toEqual(names.slice(0, shown.length));
  await expect(remaining).toHaveText(`+${names.length - shown.length}`);
  expect(await preview.evaluate(node => {
    const box = node.getBoundingClientRect();
    return [...node.querySelectorAll('.sbcp-stack-legend-preview-entry, .sbcp-stack-legend-more')]
      .filter(el => el.checkVisibility({ visibilityProperty: true }))
      .every(el => {
        const bounds = el.getBoundingClientRect();
        return bounds.left >= box.left && bounds.right <= box.right && Math.abs(bounds.top - box.top) < 1
          && el.scrollWidth <= el.clientWidth + 1;
      });
  })).toBe(true);
  await resize(88);
  await expect(remaining).toHaveText('+4');
  await expect(chips).toHaveCount(0);
  await resize(720);
  await expect(chips).toHaveText(names);
  await expect(remaining).toBeHidden();
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(title).toBeVisible();
  await expect(preview).toBeHidden();
  await expect(legend.locator('.sbcp-stack-legend-value').first()).toHaveText('-25 W');
  await resize(125);
  await expect.poll(() => legend.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);

  for (const [next, count] of [[{ ...config, legend: { mode: 'off' } }, 0], [{ entities: config.entities }, 0],
    [{ stacks: [config.stacks[1]], legend: { mode: 'collapsed' } }, 1]]) {
    await page.evaluate(next => window.__card.setConfig(next), next);
    await expect(legend).toHaveCount(count);
  }
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(title).toBeHidden();
  await expect(remaining).toHaveText('+1');
  await expect(legend.locator('.sbcp-stack-legend-heading')).toBeHidden();
});

test('Legend preferences stay with the user, view and Card when identical Cards move between columns', async ({ page }) => {
  await page.goto(harness('src'));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const config = { legend: { mode: 'expanded' }, stacks: [{ mode: 'actual', components: [
      { name: 'First', value: 20 }, { name: 'Second', value: 30 },
    ] }] };
    const hass = id => ({ user: { id }, states: {} });
    const find = (card, selector) => card.shadowRoot.querySelector('.sbcp-stack-legend ' + selector);
    const click = (card, command) => find(card, '[data-command="' + command + '"]').click();
    const read = card => [
      find(card, '.sbcp-disclosure-toggle').ariaExpanded,
      find(card, '[data-command="details"]').textContent,
      !!card.shadowRoot.querySelector('[data-layer="component:0"]'),
    ];
    const mount = (view, reverse = false) => {
      history.replaceState(null, '', '/dashboard/' + view);
      const layout = document.createElement('hui-masonry-view');
      layout.path = ['views', 0];
      layout.cards = [document.createElement('hui-card'), document.createElement('hui-card')];
      const root = layout.attachShadow({ mode: 'open' });
      root.append(...(reverse ? [...layout.cards].reverse() : layout.cards));
      document.querySelector('#mount').replaceChildren(layout);
      return layout.cards.map((wrapper, i) => {
        const card = document.createElement('sensor-bar-card-plus');
        if (i) wrapper.append(card);
        card.setConfig(config);
        card.hass = hass('alice');
        if (!i) wrapper.append(card);
        return card;
      });
    };
    const [a, b] = mount('one');
    click(a, 'cycle');
    click(a, 'cycle');
    click(a, 'details');
    find(b, '.sbcp-disclosure-toggle').click();
    const other = mount('two');
    const defaults = other.map(read);
    click(other[1], 'cycle');
    const pair = mount('one', true);
    const restored = pair.map(read);
    find(pair[1], '.sbcp-disclosure-toggle').click();
    click(pair[1], 'select');
    const highlighted = () => !!pair[1].shadowRoot.querySelector('[data-legend-highlight]');
    const selected = highlighted();
    pair[1].hass = hass('bob');
    const cleared = !highlighted();
    const card = pair[0];
    card.hass = hass('bob');
    const newUser = read(card);
    card.hass = hass('alice');
    const returning = read(card);
    card.preview = true;
    card.editMode = true;
    const preview = read(card);
    find(card, '.sbcp-disclosure-toggle').click();
    card.preview = false;
    card.editMode = false;
    const live = read(card);
    return { defaults, restored, selected, cleared, newUser, returning, preview, live, secondView: mount('two').map(read) };
  });
  const fresh = ['true', 'Compact', true];
  const compact = ['true', 'Details', false];
  expect(result).toEqual({ defaults: [fresh, fresh], restored: [compact, ['false', 'Compact', true]],
    selected: true, cleared: true, newUser: fresh, returning: compact, preview: fresh, live: compact,
    secondView: [fresh, ['true', 'Compact', false]] });
});

test.describe('Expanded Legend on touch', () => {
  test.use({ hasTouch: true });
  scenario('Component cycles preserve signed membership, Available quantities and selection', async ({ page, source }) => {
    const config = {
      bar: { animated: false }, formatting: { unit: 'W' }, legend: { mode: 'expanded' },
      stacks: [
        { name: 'Power', mode: 'actual', scale: { min: -50, max: 100 },
          sort: { by: 'value', direction: 'asc' }, components: [
          { name: 'Grid', value: 'sensor.grid', hold_action: { action: 'more-info' } }, { name: 'Load', value: 30, tap_action: { action: 'more-info', entity: 'sensor.load' } }, { name: 'Export', value: -10 },
          { available: true, side: 'negative' },
        ] },
        { name: 'Power', mode: 'proportional', capacity: { positive: 100, negative: 20 },
          tap_action: { action: 'navigate', navigation_path: '/usage' },
          display: { quantity: 'available.negative' }, components: [
            { name: 'Kitchen', value: 30 }, { name: 'Office', value: 20, tap_action: { action: 'none' } },
            { available: true, side: 'positive', tap_action: { action: 'more-info', entity: 'sensor.free' },
              hold_action: { action: 'more-info', entity: 'sensor.free' } },
            { available: true, side: 'negative' },
          ] },
      ],
    };
    await mountCard(page, source, config, { 'sensor.grid': state(20) });
    const legend = page.locator('.sbcp-stack-legend');
    const group = index => legend.locator(`.sbcp-stack-legend-group[data-key="stack:${index}"]`);
    const row = index => page.locator(`[data-bar-key="stack:${index}"]`);
    const entry = (index, slot) => group(index).locator(`li[data-key="component:${slot}"]`);
    const layer = (index, id) => row(index).locator(`.bar-fill-reveal [data-layer="${id}"]`);
    const clip = (index, id) => layer(index, id).evaluate(node => node.style.clipPath);
    const primary = index => row(index).locator('.above-bar-label-value, .value-right');
    const summary = index => group(index).locator('.sbcp-stack-legend-summary');
    const grid = entry(0, 0).locator('[data-command="cycle"]');
    const holdGrid = row(0).getByRole('button', { name: 'Hold · Power / Grid' });
    const holdFree = row(1).getByRole('button', { name: 'Hold · Power / Available', exact: true });
    expect(await holdGrid.count()).toBe(1);
    expect(await holdFree.count()).toBe(1);
    const select = entry(0, 0).locator('[data-command="select"]');
    const toggle = legend.getByRole('button', { name: 'Legend' });

    await expect(primary(0)).toHaveText('40W');
    await expect(primary(1)).toHaveText('20W');
    await expect(summary(0)).toContainText('150 W');
    await expect(summary(0)).toContainText('90 W');
    const utilization = summary(0).locator('td[data-label="Utilization"]');
    await expect(utilization).toHaveText(['40%', '50%', '20%']);
    await expect(entry(0, 3)).toContainText('-40 W');
    await expect(entry(1, 3)).toContainText('-20 W · Not applicable');
    await expect(layer(1, 'available:3')).toHaveCount(0);
    const fixed = await clip(0, 'component:1');
    await page.evaluate(() => {
      window.__taps = [];
      window.__card.addEventListener('hass-action', ({ detail: { config, action } }) =>
        window.__taps.push([action, config.entity ?? config.tap_action.navigation_path]));
    });
    const tap = async (index, fraction) => page.touchscreen.tap(...await trackPoint(row(index), fraction));
    const actions = () => page.evaluate(() => window.__taps.splice(0));
    await tap(0, .4);
    await tap(1, .4);
    await tap(1, .7);
    expect(await actions()).toEqual([['tap', 'sensor.grid'], ['tap', 'sensor.free']]);
    await select.tap();
    await expect(select).toHaveAttribute('aria-pressed', 'true');
    await expect(layer(0, 'component:0')).toHaveAttribute('data-legend-highlight', '');
    await select.tap();
    await expect(select).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-legend-highlight]')).toHaveCount(0);
    await select.tap();
    await grid.tap();
    await expect(grid).toHaveAccessibleName('Hidden. Exclude Grid');
    await expect(holdGrid).toHaveCount(0);
    await expect(layer(0, 'component:0')).toHaveCount(0);
    expect(await clip(0, 'component:1')).toBe(fixed);
    await tap(0, .4);
    expect(await actions()).toEqual([]);
    await expect(primary(0)).toHaveText('40W');
    await toggle.tap();
    await page.evaluate(() => {
      const card = window.__card;
      card.hass = { ...card._hass, states: { 'sensor.grid': { state: '-20', attributes: {} } } };
    });
    await expect(primary(0)).toHaveText('0W');
    await toggle.tap();
    await expect(select).toHaveAttribute('aria-pressed', 'true');
    await expect(select).toContainText('-20 W');
    await expect(utilization).toHaveText(['40%', '30%', '60%']);
    await expect(entry(0, 3)).toContainText('-20 W');
    await expect(layer(0, 'component:0')).toHaveCount(0);
    const hidden = await clip(0, 'component:2');
    await grid.tap();
    await expect(grid).toHaveAccessibleName('Excluded. Show Grid');
    await expect(holdGrid).toHaveCount(0);
    await expect(utilization).toHaveText(['26,67%', '30%', '20%']);
    await expect(primary(0)).toHaveText('20W');
    await expect(entry(0, 3)).toContainText('-40 W');
    expect(await clip(0, 'component:2')).not.toBe(hidden);
    await grid.tap();
    await expect(primary(0)).toHaveText('0W');
    await expect(layer(0, 'component:0')).toHaveAttribute('data-legend-highlight', '');
    await tap(0, .25);
    expect(await actions()).toEqual([['tap', 'sensor.grid']]);
    await holdGrid.press('Space');
    expect(await actions()).toEqual([['hold', 'sensor.grid']]);

    const free = entry(1, 2).locator('[data-command="cycle"]');
    const original = await summary(1).textContent();
    const allocated = await clip(1, 'component:0');
    await free.tap();
    await expect(layer(1, 'available:2')).toHaveCount(0);
    await expect(holdFree).toHaveCount(0);
    expect(await clip(1, 'component:0')).toBe(allocated);
    await tap(1, .7);
    expect(await actions()).toEqual([['tap', '/usage']]);
    await free.tap();
    await expect(free).toContainText('Excluded');
    await expect(holdFree).toHaveCount(0);
    expect(await clip(1, 'component:0')).not.toBe(allocated);
    await tap(1, .4);
    await tap(1, .7);
    expect(await actions()).toEqual([['tap', '/usage']]);
    expect(await summary(1).textContent()).toBe(original);
    await expect(primary(1)).toHaveText('20W');
    await free.tap();
    expect(await clip(1, 'component:0')).toBe(allocated);
    await expect(layer(1, 'available:2')).toHaveCount(1);
    await holdFree.press('Enter');
    expect(await actions()).toEqual([['hold', 'sensor.free']]);
    for (const width of [310, 128]) {
      await page.evaluate(width => { document.querySelector('#mount').style.width = width + 'px'; }, width);
      await frame(page);
      expect(await legend.evaluate(node => node.scrollWidth <= node.clientWidth && [...node.querySelectorAll('button')]
        .every(button => button.offsetHeight >= 44 && button.offsetWidth >= 44))).toBe(true);
      if (width === 310) {
        expect(await group(0).evaluate(node => {
          const swatches = [...node.querySelectorAll('.sbcp-stack-legend-swatch')];
          return new Set(swatches.map(el => el.getBoundingClientRect().left)).size;
        })).toBe(1);
        await expect(summary(0).getByRole('rowheader')).toHaveText(['Overall', 'Positive', 'Negative']);
      }
    }
    await page.evaluate(() => { document.querySelector('#mount').style.width = '720px'; });
    await grid.tap();
    await grid.tap();
    await free.tap();
    await free.tap();
    const office = entry(1, 1).locator('[data-command="cycle"]');
    await office.tap();
    expect(await actions()).toEqual([]);
    const restoredClip = await clip(0, 'component:2');
    const kitchen = await clip(1, 'component:0');
    await mountCard(page, source, config, { 'sensor.grid': state(-20) }, { reload: true });
    expect(await primary(0).textContent()).toBe('20W');
    await expect(grid).toHaveAccessibleName('Excluded. Show Grid');
    await expect(utilization).toHaveText(['26,67%', '30%', '20%']);
    await expect(entry(0, 3)).toContainText('-40 W');
    await expect(layer(0, 'component:0')).toHaveCount(0);
    expect(await clip(0, 'component:2')).toBe(restoredClip);
    await expect(office).toHaveAccessibleName('Hidden. Exclude Office');
    await expect(free).toContainText('Excluded');
    await expect(layer(1, 'component:1')).toHaveCount(0);
    await expect(layer(1, 'available:2')).toHaveCount(0);
    expect(await clip(1, 'component:0')).toBe(kitchen);
    expect(await summary(1).textContent()).toBe(original);
    await expect(select).toHaveAttribute('aria-pressed', 'false');
    await page.evaluate(config => {
      config.stacks[0].legend = false;
      window.__card.setConfig(config);
    }, config);
    await expect(group(0)).toHaveCount(0);
    await expect(group(1)).toHaveCount(1);
    await expect(primary(0)).toHaveText('0W');
    await expect(layer(0, 'component:0')).toHaveCount(1);
    await expect(page.locator('[data-legend-highlight]')).toHaveCount(0);
  });
});

scenario('in-segment labels fit whole candidates, contrast with Paint, and return after motion', async ({ page, source }) => {
  const config = {
    layout: { height: 30 },
    segment_labels: { show_name: true, show_unit: true },
    stacks: [{
      name: 'Storage', mode: 'actual', scale: { min: 0, max: 2000 }, formatting: { unit: 'GB', decimal: 0 },
      capacity: { positive: 2000 },
      markers: [{ at: '80%', shape: 'circle' }],
      components: [
        { name: 'Backups', value: { entity: 'sensor.backups' }, paint: { color: '#385bab' } },
        { name: 'Photos', value: { entity: 'sensor.photos' }, paint: { color: '#f4dd88' } },
        { name: 'Media', value: 60, paint: { color: '#9275c8' } },
        { name: 'Available', available: true, paint: { color: '#adb7c5', opacity: 48 } },
      ],
    }],
  };
  await mountCard(page, source, config, { 'sensor.backups': state(1100), 'sensor.photos': state(480) });
  await page.evaluate(() => {
    const mount = document.querySelector('#mount');
    mount.style.width = '300px';
    mount.style.setProperty('--secondary-background-color', '#f0f0f0');
  });
  const labels = page.locator('.sbcp-stack-segment-label:visible');
  await expect(labels.first()).toHaveCSS('font-weight', '400', { timeout: 1000 });
  await expect(labels).toHaveText(['Backups 1.100 GB', '480 GB', '360']);
  await expect(labels.first()).toHaveCSS('color', 'rgb(255, 255, 255)');
  await expect(labels.nth(1)).toHaveCSS('color', 'rgb(0, 0, 0)');
  await expect(labels.nth(1)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const measure = () => page.evaluate(() => {
    const root = window.__card.shadowRoot;
    const track = root.querySelector('.bar-track');
    const bounds = track.getBoundingClientRect();
    return [...track.querySelectorAll('.sbcp-stack-segment-label:not([hidden])')].every(label => {
      const box = label.getBoundingClientRect();
      return box.left >= bounds.left && box.right <= bounds.right && box.top >= bounds.top && box.bottom <= bounds.bottom;
    });
  });
  expect(await measure()).toBe(true);
  await page.evaluate(() => {
    const card = window.__card;
    card.hass = { ...card._hass, states: { ...card._hass.states, 'sensor.backups': { state: '1000', attributes: {} } } };
    const reveal = card.shadowRoot.querySelector('.bar-fill-reveal');
    window.__stackLabelMotion = reveal.getAnimations({ subtree: true });
    for (const transition of window.__stackLabelMotion) {
      transition.pause();
      transition.currentTime = 210;
    }
  });
  expect(await page.evaluate(() => window.__stackLabelMotion.length)).toBeGreaterThan(0);
  await expect(labels).toHaveCount(0);
  await expect(page.locator('.sbcp-stack-legend-value').first()).toHaveText('1.000 GB');
  await page.evaluate(() => window.__stackLabelMotion.forEach(transition => transition.finish()));
  await expect(labels.first()).toHaveText(/1\.000/);
  expect(await measure()).toBe(true);

  await page.evaluate(next => window.__card.setConfig({ ...next, bar: { animated: false },
    segment_labels: { show_name: true, show_value: false, show_unit: false },
  }), config);
  await expect(labels.first()).toHaveText('Backups');
  await page.evaluate(() => { document.querySelector('#mount').style.width = '112px'; });
  await expect(labels).toHaveCount(0);
});

scenario('Phase L3 stays centered under the import guide during marker-only motion', async ({ page, source }) => {
  await mountCard(page, source, {
    layout: { height: 24 }, formatting: { unit: 'W', decimal: 0 },
    stacks: [{ name: 'Grid', icon: 'mdi:sine-wave', mode: 'actual', scale: { min: -4500, max: 4500, direction: 'reverse' },
      components: [1100, 900, 1000].map((value, i) => ({ name: `Phase L${i + 1}`, value })),
      markers: [{ at: { entity: 'sensor.guide' }, label: { show: true, text: 'Import guide' } }],
    }],
  }, { 'sensor.guide': state(2500) });
  await page.evaluate(() => { document.querySelector('#mount').style.width = '484px'; });
  await frame(page);
  const result = await page.evaluate(() => {
    const card = window.__card;
    const root = card.shadowRoot;
    const label = root.querySelector('.sbcp-stack-segment-label[data-key="component:2"]');
    const marker = root.querySelector('.generic-marker');
    const track = root.querySelector('.bar-track').getBoundingClientRect();
    const box = label.getBoundingClientRect();
    const data = {
      text: label.textContent, fits: box.width > 0 && box.width <= track.width / 9,
      centered: Math.abs(box.left + box.width / 2 - (track.left + track.width * 2 / 9)) < 1,
      above: +getComputedStyle(marker).zIndex > +getComputedStyle(label.parentElement).zIndex,
    };
    card.hass = { states: { 'sensor.guide': { state: '500', attributes: {} } } };
    const animation = marker.getAnimations().find(a => a.transitionProperty === 'left');
    animation.pause();
    animation.currentTime = 210;
    data.visibleDuringMotion = label.getBoundingClientRect().width > 0;
    animation.finish();
    return data;
  });
  expect(result).toEqual({ text: '1.000', fits: true, centered: true, above: true, visibleDuringMotion: true });
});

scenario('actual stack renders keyed component layers and patches them without rebuilding', async ({ page, source }) => {
  await mountCard(page, source, stackConfig(), {
    'sensor.row': state(50),
    'sensor.app': state(30),
    'sensor.wired': state(20),
  });
  const before = await page.evaluate(() => {
    const card = window.__card;
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layers = [...row.querySelectorAll('.bar-paint-layer')];
    return {
      kind: row.dataset.barKind,
      rowIndex: row.dataset.rowIndex,
      overflow: row.dataset.stackOverflow,
      clipped: row.dataset.stackClipped,
      primary: row.querySelector('.above-bar-label-value, .value-right')?.textContent.trim(),
      layers: layers.map(layer => layer.dataset.layer),
      styles: layers.map(layer => layer.getAttribute('style')),
      rowSame: true,
    };
  });
  expect(before.kind).toBe('stack');
  expect(before.overflow).toBe('none');
  expect(before.clipped).toBe('none');
  expect(before.primary).toContain('50');
  expect(before.layers).toEqual(['component:0', 'component:1']);
  expect(before.styles[0]).toMatch(/clip-path:inset\(0 70% 0 0%/);
  expect(before.styles[1]).toMatch(/clip-path:inset\(0 50% 0 30%/);

  const after = await page.evaluate(async () => {
    const card = window.__card;
    const rowBefore = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersBefore = [...rowBefore.querySelectorAll('.bar-paint-layer')];
    card.hass = {
      states: {
        'sensor.row': { state: '50', attributes: {} },
        'sensor.app': { state: '40', attributes: {} },
        'sensor.wired': { state: '20', attributes: {} },
      },
    };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rowAfter = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersAfter = [...rowAfter.querySelectorAll('.bar-paint-layer')];
    return {
      rowSame: rowBefore === rowAfter,
      layersSame: layersBefore.every((layer, index) => layer === layersAfter[index]),
      primary: rowAfter.querySelector('.above-bar-label-value, .value-right')?.textContent.trim(),
      firstStyle: layersAfter[0]?.getAttribute('style'),
    };
  });
  expect(after.rowSame).toBe(true);
  expect(after.layersSame).toBe(true);
  expect(after.primary).toContain('60');
  expect(after.firstStyle).toMatch(/clip-path:inset\(0 60% 0 0%/);
});

scenario('Stack motion keeps each computed frame a coherent composition', async ({ page, source }) => {
  // A229 reproductions, delivered as one attribute update per Stack, like the showcase.
  const cases = [
    { name: 'sorted growth', by: 'value', values: [[30, 20], [40, 23]], motion: true },
    { name: 'rank exchange', by: 'value', values: [[30, 20], [10, 40]], first: 1 },
    { name: 'interrupted exchange', by: 'value', values: [[30, 20], [35, 18], [10, 40]], motion: true, first: 1 },
    { name: 'rapid exchange', by: 'value', values: [[30, 20], [35, 18], [10, 40]], rapid: true, first: 1 },
    { name: 'signed exchange', by: 'value', values: [[-15, 20, -23], [-30, -10, 25]], bipolar: true, first: 1 },
    { name: 'absolute exchange', by: 'abs_value', values: [[-15, 20, -23], [-30, -10, 25]], bipolar: true, first: 0 },
    { name: 'share exchange', by: 'value', values: [[40, 30, 30], [20, 45, 35]], proportional: true, first: 1 },
    { name: 'both grow', values: [[18, 20], [36, 33]], motion: true },
    { name: 'both shrink', values: [[35, 36], [20, 15]], motion: true },
    { name: 'opposing', values: [[30, 30], [50, 10]], motion: true },
    { name: 'all zero', values: [[31.5, 0], [0, 0]] },
    { name: 'birth and shrink', values: [[0, 42], [60, 15]] },
    { name: 'bipolar swap', values: [[-25, 30, 17], [42, -4, 17]], bipolar: true },
    { name: 'interrupted', values: [[20, 30], [42, 30], [20, 45]], motion: true },
    { name: 'same-turn interruption', values: [[20, 30], [42, 30], [20, 45]], rapid: true },
    { name: 'same-turn birth then growth', values: [[0, 42], [60, 15], [72, 10]], rapid: true },
    { name: 'proportional opposing', values: [[30, 70], [70, 30]], proportional: true, motion: true },
    { name: 'proportional zero then birth', values: [[30, 70], [0, 70], [30, 70]], proportional: true },
  ];
  await page.goto(harness(source));
  const results = await page.evaluate(async (cases) => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const setups = cases.map(spec => ({
      spec,
      cards: [true, false].map(animated => {
        const card = document.createElement('sensor-bar-card-plus');
        const components = spec.values[0].map((_, index) => {
          const color = ['#597cd2', '#23a292', '#9275c8'][index];
          return {
            value: { entity: { id: 'sensor.load', attribute: `part${index}` } },
            paint: spec.proportional
              ? { fill_style: 'bands', segments: [{ from: '0%', to: '100%', color }] }
              : { color },
          };
        });
        if (!spec.proportional && !spec.bipolar) {
          components.push({ available: true, paint: { color: '#94a3b8', opacity: 48 } });
        }
        card.setConfig({
          bar: { animated },
          stacks: [{
            mode: spec.proportional ? 'proportional' : 'actual',
            sort: spec.by ? { by: spec.by } : undefined,
            scale: { min: spec.bipolar ? -100 : 0, max: 100 },
            components,
          }],
        });
        const apply = values => {
          const attributes = Object.fromEntries(values.map((value, index) => [`part${index}`, value]));
          card.hass = { states: { 'sensor.load': { state: 'ready', attributes } } };
        };
        apply(spec.values[0]);
        mount.append(card);
        const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
        const animations = () => row.querySelector('.bar-fill-reveal').getAnimations({ subtree: true });
        const read = () => ({
          layers: [...row.querySelectorAll('.bar-paint-layer')].map(node => {
            const style = getComputedStyle(node);
            return { id: node.dataset.layer, clip: style.clipPath, paint: style.background, opacity: style.opacity };
          }),
          quantity: row.querySelector('[data-display]').dataset.display,
          overflow: row.dataset.stackOverflow,
          clipped: row.dataset.stackClipped,
          composition: row.dataset.stackComposition,
        });
        return { apply, animations, read };
      }),
    }));
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    return setups.map(({ spec, cards: [on, off] }) => {
      function sample() {
        const transitions = on.animations();
        for (const transition of transitions) transition.currentTime = 210;
        return {
          moving: transitions.length,
          frame: on.read(),
          expected: off.read(),
          disabledMotion: off.animations().length,
        };
      }

      const before = on.read();
      on.apply(spec.values[1]);
      off.apply(spec.values[1]);
      const first = spec.rapid ? null : sample();
      let second;
      if (spec.values[2]) {
        on.apply(spec.values[2]);
        off.apply(spec.values[2]);
        second = sample();
      }
      for (const transition of on.animations()) transition.finish();
      return { before, first, second, final: on.read(), expectedFinal: off.read() };
    });
  }, cases);

  function interval({ clip }) {
    const inset = clip.split(' round ')[0].slice(6).replace(/\)$/, '').split(' ').map(Number.parseFloat);
    const right = inset[1] ?? inset[0];
    return [inset[3] ?? right, 100 - right];
  }
  for (const [index, spec] of cases.entries()) {
    const { before, first, second, final, expectedFinal } = results[index];
    for (const sample of [first, second].filter(Boolean)) {
      if (sample === first && spec.motion) {
        expect.soft(sample.moving, spec.name).toBeGreaterThan(0);
        expect.soft(sample.frame.layers, spec.name).not.toEqual(before.layers);
        expect.soft(sample.frame.layers, spec.name).not.toEqual(sample.expected.layers);
        const intervals = sample.frame.layers.map(interval).sort((a, b) => a[0] - b[0]);
        for (let layer = 1; layer < intervals.length; layer++) {
          expect.soft(intervals[layer][0], spec.name).toBeCloseTo(intervals[layer - 1][1], 3);
        }
        expect.soft(sample.frame.quantity, spec.name).toBe(sample.expected.quantity);
      } else if (spec.rapid && sample.moving && spec.name === 'same-turn birth then growth') {
        // A safe follow-up may tween from the computed immediate composition (60, 15).
        const intervals = sample.frame.layers.map(interval);
        expect.soft(intervals[0][1], spec.name).toBeGreaterThan(60);
        expect.soft(intervals[0][1], spec.name).toBeLessThan(72);
        expect.soft(intervals[1][0], spec.name).toBeCloseTo(intervals[0][1], 3);
        expect.soft(intervals[2][0], spec.name).toBeCloseTo(intervals[1][1], 3);
      } else {
        expect.soft(sample.moving, spec.name).toBe(0);
        expect.soft(sample.frame, spec.name).toEqual(sample.expected);
      }
      expect.soft(sample.disabledMotion, spec.name).toBe(0);
    }
    if (spec.by) {
      expect.soft(final.layers.map(l => [l.id, l.paint]), spec.name).toEqual(before.layers.map(l => [l.id, l.paint]));
      if (spec.first !== undefined) {
        const first = interval(final.layers.find(l => l.id === 'component:' + spec.first));
        expect.soft(spec.bipolar ? first[1] : first[0], spec.name).toBeCloseTo(spec.bipolar ? 50 : 0, 3);
      }
    }
    expect.soft(final, spec.name).toEqual(expectedFinal);
  }
});

scenario('actual stack geometry respects reverse, clipping, overflow, off-zero and origin diagnostics', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      {
        name: 'Reverse',
        mode: 'actual',
        scale: { min: -20, max: 80, direction: 'reverse' },
        capacity: { positive: { fixed: 20 }, negative: { fixed: 20 } },
        components: [
          { name: 'App', value: { fixed: 30 } },
          { name: 'Neg', value: { fixed: -10 } },
          { name: 'Available-', available: true, side: 'negative' },
        ],
      },
      {
        name: 'Clip',
        mode: 'actual',
        scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Offset',
        mode: 'actual',
        scale: { min: 20, max: 100 },
        components: [{ name: 'Below', value: { fixed: 10 } }],
      },
      {
        name: 'NAS storage', mode: 'actual',
        scale: { min: 0, max: { entity: 'sensor.nas_capacity', fallback: 2000 } },
        capacity: { positive: { entity: 'sensor.nas_capacity' } },
        display: { quantity: 'value_capacity' }, formatting: { unit: 'GB', decimal: 0 },
        components: [
          { value: { entity: 'sensor.nas_backups' } },
          { value: { entity: 'sensor.nas_photos' } },
          { value: { entity: 'sensor.nas_media' } },
          { available: true },
        ],
      },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.nas_capacity': state(2000),
    'sensor.nas_backups': state(1200),
    'sensor.nas_photos': state(1000),
    'sensor.nas_media': state(1400),
  });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const reverse = row('stack:0');
    const clip = row('stack:1');
    const offset = row('stack:2');
    const nas = row('stack:3');
    return {
      reverseOverflow: reverse.dataset.stackOverflow,
      reverseLayers: [...reverse.querySelectorAll('.bar-paint-layer')].map(layer => layer.dataset.layer),
      reverseStyles: [...reverse.querySelectorAll('.bar-paint-layer')].map(layer => layer.getAttribute('style')),
      clipped: clip.dataset.stackClipped,
      clipOverflow: clip.dataset.stackOverflow,
      clipStyle: clip.querySelector('[data-layer="component:0"]')?.getAttribute('style'),
      clipCue: !!clip.querySelector('[data-layer="clip-cue:right"]'),
      clipShadow: getComputedStyle(clip.querySelector('.bar-track'), '::after').boxShadow,
      offsetComponents: offset.querySelectorAll('[data-layer^="component:"]').length,
      offsetCue: !!offset.querySelector('[data-layer="clip-cue:left"]'),
      messages: [...card.shadowRoot.querySelectorAll('.sbcp-message')].map(message => ({
        area: message.querySelector('.sbcp-message-area').textContent,
        explanation: message.querySelector('.sbcp-message-explanation').textContent,
      })),
      nasDisplay: nas.querySelector('[data-display]').textContent.replace(/\D/g, ''),
      nasLayers: [...nas.querySelectorAll('.bar-paint-layer')].map(layer => layer.dataset.layer),
      nasOverflow: nas.dataset.stackOverflow,
      nasClipped: nas.dataset.stackClipped,
    };
  });
  expect(result.reverseOverflow).toBe('positive');
  expect(result.reverseLayers).toEqual(['component:0', 'component:1', 'available:2']);
  expect(result.reverseStyles[0]).toMatch(/inset\(0 20% 0 50%/);
  expect(result.reverseStyles[1]).toMatch(/inset\(0 10% 0 80%/);
  expect(result.reverseStyles[2]).toMatch(/inset\(0 0% 0 90%/);
  expect(result.clipped).toBe('positive');
  expect(result.clipOverflow).toBe('positive');
  expect(result.clipStyle).toMatch(/inset\(0 0% 0 0%/);
  expect(result.clipCue).toBe(true);
  expect(result.clipShadow).not.toBe('none');
  expect(result.offsetComponents).toBe(0);
  expect(result.offsetCue).toBe(true);
  expect(result.nasDisplay).toBe('36002000');
  expect(result.nasLayers).toEqual(['component:0', 'component:1', 'clip-cue:right']);
  expect(result.nasOverflow).toBe('positive');
  expect(result.nasClipped).toBe('positive');
  expect.soft(result.messages.filter(({ area }) => /^(NAS storage|stacks\[3\])/.test(area))).toEqual([
    { area: 'NAS storage · capacity', explanation: 'Capacity exceeded on the positive side. Some Components are not fully visible on the Scale.' },
  ]);
  expect.soft(result.messages.filter(({ area }) => area.startsWith('Clip ·')).map(({ area }) => area))
    .toEqual(['Clip · scale', 'Clip · capacity']);
  expect.soft(result.messages.filter(({ area }) => area === 'Offset · scale').map(({ explanation }) => explanation))
    .toEqual(['The positive composition is entirely outside the visible Scale.']);
  expect.soft(result.messages.filter(({ area }) => area.startsWith('Reverse ·')).map(({ area }) => area))
    .toEqual(['Reverse · capacity']);

  const updated = await page.evaluate(() => {
    const card = window.__card;
    const list = card.shadowRoot.querySelector('.sbcp-message-list');
    const messages = [...list.children];
    const warnings = [];
    const originalWarn = console.warn;
    console.warn = (...args) => warnings.push(args[0]);
    try {
      card.hass = { states: { ...card._hass.states, 'sensor.nas_media': { state: '1300', attributes: {} } } };
    } finally {
      console.warn = originalWarn;
    }
    return {
      display: card.shadowRoot.querySelector('[data-bar-key="stack:3"] [data-display]').textContent.replace(/\D/g, ''),
      sameMessages: messages.length === list.children.length && messages.every((node, index) => node === list.children[index]),
      warnings,
    };
  });
  expect(updated).toEqual({ display: '35002000', sameMessages: true, warnings: [] });
});

scenario('actual stack zero separator follows the Scale and adjacent backgrounds', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [
      {
        name: 'Bipolar', mode: 'actual',
        scale: { min: -20, max: 80 },
        capacity: { positive: { fixed: 80 }, negative: { fixed: 20 } },
        components: [
          { name: 'Positive', value: { fixed: 30 }, paint: { color: '#ff0000' } },
          { name: 'Negative', value: { fixed: -10 }, paint: { color: '#0000ff' } },
        ],
      },
      {
        name: 'Reversed', mode: 'actual',
        scale: { min: -20, max: 80, direction: 'reverse' },
        capacity: { positive: { fixed: 80 }, negative: { fixed: 20 } },
        components: [{ name: 'Positive', value: { fixed: 30 } }],
      },
      {
        name: 'No zero', mode: 'actual',
        scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'Positive', value: { fixed: 30 } }],
      },
    ],
  }, {});
  const result = await page.evaluate(() => {
    const card = window.__card;
    const zero = key => card.shadowRoot.querySelector(
      `[data-bar-key="${key}"] .baseline-indicator[data-separator-kind="zero"]`,
    );
    const read = node => node ? {
      left: node.style.left,
      lineColor: getComputedStyle(node).getPropertyValue('--sbcp-separator-line-color').trim(),
      leftGlow: getComputedStyle(node).getPropertyValue('--sbcp-separator-left-glow').trim(),
      rightGlow: getComputedStyle(node).getPropertyValue('--sbcp-separator-right-glow').trim(),
      zIndex: getComputedStyle(node).zIndex,
      boxShadow: getComputedStyle(node).boxShadow,
    } : null;
    return {
      bipolar: read(zero('stack:0')),
      reversed: read(zero('stack:1')),
      noZero: zero('stack:2'),
    };
  });
  expect(result.bipolar.left).toBe('20%');
  expect(result.bipolar.lineColor).toBe('rgba(255,255,255,0.96)');
  expect(result.bipolar.leftGlow).toContain('hsl(240 100% 90%)');
  expect(result.bipolar.rightGlow).toContain('hsl(0 100% 90%)');
  expect(result.bipolar.zIndex).toBe('3');
  expect(result.bipolar.boxShadow).not.toBe('none');
  expect(result.reversed.left).toBe('80%');
  expect(result.noZero).toBeNull();
});

scenario('actual stack Paint, palette, separators and markers are applied', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      {
        name: 'Palette',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'A', value: { fixed: 25 } },
          { name: 'B', value: { fixed: 25 } },
        ],
      },
      {
        name: 'Painted',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'A', value: { fixed: 20 }, paint: { color: '#ff0000' } },
          { name: 'B', value: { fixed: 20 }, paint: { color: '#ff0303', opacity: 50 } },
        ],
      },
      {
        name: 'Markers',
        mode: 'actual',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        target: { at: { fixed: 75 }, label: { show: true, text: 'Target' } },
        markers: [{ at: 25, label: { show: true, text: 'Low', entity: 'sensor.label' } }],
        components: [{ name: 'A', value: { fixed: 30 } }],
      },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.label': state(80, { unit_of_measurement: 'u' }),
  });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const palette = row('stack:0');
    const painted = row('stack:1');
    const markers = row('stack:2');
    return {
      palette: [...palette.querySelectorAll('.bar-paint-layer')].map(layer => layer.getAttribute('style')),
      painted: [...painted.querySelectorAll('.bar-paint-layer')].map(layer => ({
        id: layer.dataset.layer, style: layer.getAttribute('style'),
      })),
      target: markers.querySelector('.target-marker')?.getAttribute('style'),
      generic: markers.querySelector('.generic-marker')?.getAttribute('style'),
      targetLabel: markers.querySelector('.target-value-label')?.textContent.trim(),
      genericLabel: markers.querySelector('.generic-value-label')?.textContent.trim(),
    };
  });
  expect(result.palette[0]).toContain('oklch(');
  expect(result.palette[1]).toContain('oklch(');
  expect(result.palette[0]).not.toBe(result.palette[1]);
  expect(result.painted.some(layer => layer.id.startsWith('separator:'))).toBe(true);
  expect(result.painted.find(layer => layer.id === 'component:1').style).toContain('opacity:0.5');
  expect(result.target).toContain('left:75%');
  expect(result.generic).toContain('left:25%');
  expect(result.targetLabel).toContain('Target');
  expect(result.genericLabel).toContain('Low');
  expect(result.genericLabel).toContain('80');
  expect(result.genericLabel).not.toContain('25');
});

scenario('actual stack marker admission and label lanes use the effective configuration', async ({ page, source }) => {
  const readRows = () => page.evaluate(() => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return {
      rows: Object.fromEntries(rows.map(row => {
        const line = row.querySelector('.main-line');
        const shown = selector => [...row.querySelectorAll(selector)]
          .filter(node => getComputedStyle(node).display !== 'none');
        return [row.dataset.barKey, {
          markers: shown('.target-marker, .generic-marker').map(node => node.dataset.markerId),
          labels: shown('.generic-value-label').map(node => node.textContent.trim()),
          aboveLane: line.dataset.markerLaneAbove,
          aboveLabelLane: row.dataset.markerLabelLaneAbove,
          topMargin: getComputedStyle(line).marginTop,
        }];
      })),
      capacityWarnings: card._diagnostics.warnings.filter(warning => warning.code === 'markers.excess_capacity')
        .map(warning => warning.path),
    };
  });
  const states = { 'sensor.row': state(50), 'sensor.app': state(30), 'sensor.wired': state(20) };

  await test.step('A: a local Target and reference markers share four below slots', async () => {
    await mountCard(page, source, stackConfig({
      target: { at: 50 }, markers: [10, 20, 30, 40].map(at => ({ at })),
    }), states);
    const { rows, capacityWarnings } = await readRows();
    expect.soft(rows['stack:0'].markers).toEqual(['target', 'generic-0', 'generic-1', 'generic-2']);
    expect.soft(capacityWarnings).toEqual(['stacks[0].markers[3]']);
  });

  await test.step('B: inherited Card Peak reserves space on the Entity only', async () => {
    await mountCard(page, source, {
      ...stackConfig(), peak: { enabled: true },
      markers: [10, 20, 30, 40].map(at => ({ at, lane: 'above' })),
    }, states);
    const { rows } = await readRows();
    expect.soft(rows['entity:0'].markers).toEqual(['generic-0', 'generic-1', 'generic-2']);
    expect.soft(rows['stack:0'].markers).toEqual(['generic-0', 'generic-1', 'generic-2', 'generic-3']);
  });

  await test.step('C: the inherited above marker reserves the same space on both Left rows', async () => {
    await mountCard(page, source, {
      ...stackConfig(), label_position: 'left',
      markers: [{ at: 25, lane: 'above', label: { show: true, text: 'Audit' } }],
    }, states);
    const { rows } = await readRows();
    const occupied = { markers: ['generic-0'], labels: ['Audit 25'],
      aboveLane: 'true', aboveLabelLane: 'true', topMargin: '12px' };
    expect.soft(rows['entity:0']).toEqual(occupied);
    expect.soft(rows['stack:0']).toEqual(occupied);
  });

  const inherited = [10, 20, 30, 40].map(at => ({ at }));
  const allGenerics = inherited.map((_, index) => `generic-${index}`);
  await test.step('A153: an invalid fixed Target leaves all inherited slots available', async () => {
    for (const at of ['not-a-number', { fixed: { toString: 'example' } }]) {
      await mountCard(page, source, { ...stackConfig({ target: { at } }), markers: inherited }, states);
      const { rows, capacityWarnings } = await readRows();
      expect.soft(rows['stack:0'].markers).toEqual(allGenerics);
      expect.soft(rows['entity:0'].markers).toEqual(allGenerics);
      expect.soft(capacityWarnings).toEqual([]);
    }
  });

  await test.step('A153: a missing Target attribute retains its slot through live recovery', async () => {
    await mountCard(page, source, {
      ...stackConfig({ target: { at: { entity: { id: 'sensor.target', attribute: 'limit' } } } }), markers: inherited,
    }, { ...states, 'sensor.target': state('ready') });
    const before = await readRows();
    expect(before.rows['stack:0'].markers).toEqual(allGenerics.slice(0, 3));
    expect(before.capacityWarnings).toEqual(['stacks[0].markers[3]']);
    await page.evaluate(() => {
      const card = window.__card;
      window.__normalizedBeforeRecovery = card._config;
      card.hass = { states: { ...card._hass.states, 'sensor.target': { state: 'ready', attributes: { limit: 0 } } } };
    });
    await frame(page);
    const after = await readRows();
    expect(after.rows['stack:0'].markers).toEqual(['target', ...allGenerics.slice(0, 3)]);
    expect(after.capacityWarnings).toEqual(before.capacityWarnings);
    expect(await page.evaluate(() => window.__card._config === window.__normalizedBeforeRecovery)).toBe(true);
  });

  await test.step('A153: visible capacity warnings follow each effective marker list', async () => {
    const config = { ...stackConfig(), entities: [], floor: { enabled: true }, markers: inherited };
    const messages = page.locator('.sbcp-messages');
    const skipped = messages.locator('.sbcp-message').filter({ hasText: 'because its lane already has four markers' });
    const openMessages = async () => {
      const toggle = messages.locator('.sbcp-disclosure-toggle');
      if (await toggle.isVisible() && await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
    };

    await mountCard(page, source, config, states);
    await openMessages();
    expect.soft((await readRows()).rows['stack:0'].markers).toEqual(allGenerics);
    expect.soft(await skipped.count()).toBe(0);

    config.stacks[0].target = { at: 50 };
    await mountCard(page, source, config, states);
    await openMessages();
    let result = await readRows();
    expect.soft(result.rows['stack:0'].markers).toEqual(['target', ...allGenerics.slice(0, 3)]);
    expect.soft(result.capacityWarnings).toEqual(['stacks[0].markers[3]']);
    expect.soft(await skipped.locator('.sbcp-message-area').allTextContents()).toEqual(['stacks[0] · markers[3]']);

    config.entities = ['sensor.row'];
    config.stacks[0].target.enabled = false;
    await mountCard(page, source, config, states);
    await openMessages();
    result = await readRows();
    expect.soft(result.rows['stack:0'].markers).toEqual(allGenerics);
    expect.soft(result.rows['entity:0'].markers).toEqual(allGenerics.slice(0, 3));
    expect.soft(result.capacityWarnings).toEqual(['markers[3]']);
    expect.soft(await skipped.locator('.sbcp-message-area').allTextContents()).toEqual(['markers[3]']);
  });
});

scenario('Stack Paint samples modern colours synchronously during sensor updates', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const card = document.createElement('sensor-bar-card-plus');
    document.getElementById('mount').append(card);
    const start = 'color(srgb 1 0 0 / 0.25)';
    const end = '#0000ff';
    const mix = percent => `color-mix(in oklab, ${start}, ${end} ${percent}%)`;
    card.style.setProperty('--sample-stop', start);
    const paint = {
      fill_style: 'gradient', opacity: 40,
      gradient_stops: [{ pos: 0, color: 'var(--sample-stop)' }, { pos: 100, color: end }],
    };
    const components = firstPaint => [{ value: 60, paint: firstPaint }, { value: 25 }];
    card.setConfig({ stacks: [
      { mode: 'actual', scale: { min: 0, max: { entity: 'sensor.limit' }, direction: 'reverse' },
        components: components({ ...paint, solid_fill: true }) },
      { mode: 'actual', components: components({ fill_style: 'solid', color: mix(50) }) },
      { mode: 'actual', components: [{ value: 100, paint }] },
    ] });
    const setLimit = value => {
      card.hass = { states: { 'sensor.limit': { state: String(value), attributes: {} } } };
    };
    const frames = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    setLimit(100);
    await frames();

    const layer = (row, slot) => card.shadowRoot.querySelector(
      `[data-bar-key="stack:${row}"] [data-layer="component:${slot}"]`,
    );
    const probe = document.createElement('div');
    document.body.append(probe);
    const read = percent => {
      const expected = mix(percent);
      probe.style.backgroundImage = `linear-gradient(to right, ${expected} 0%, ${expected} 100%)`;
      return {
        flat: getComputedStyle(layer(0, 0)).backgroundImage,
        expected: getComputedStyle(probe).backgroundImage,
        opacity: layer(0, 0).style.opacity,
        palette: layer(0, 1).style.backgroundImage,
        seedAtFifty: layer(1, 1).style.backgroundImage,
      };
    };
    const counts = { decodes: 0, readbacks: 0, patches: 0 };
    const imageProto = HTMLImageElement.prototype;
    const canvasProto = CanvasRenderingContext2D.prototype;
    const decode = imageProto.decode;
    const readPixels = canvasProto.getImageData;
    const patch = card._patchStackRow;
    imageProto.decode = function (...args) {
      counts.decodes += 1;
      return decode.apply(this, args);
    };
    canvasProto.getImageData = function (...args) {
      counts.readbacks += 1;
      return readPixels.apply(this, args);
    };
    card._patchStackRow = function (...args) {
      counts.patches += 1;
      return patch.apply(this, args);
    };
    try {
      const before = read(30);
      setLimit(120);
      const firstUpdate = read(25);
      setLimit(200);
      const secondUpdate = read(15);
      const synchronousPatches = counts.patches;
      await frames();
      return { before, firstUpdate, secondUpdate, settled: read(15), counts, synchronousPatches,
        liveGradient: layer(2, 0).style.backgroundImage };
    } finally {
      imageProto.decode = decode;
      canvasProto.getImageData = readPixels;
      card._patchStackRow = patch;
      probe.remove();
    }
  });
  expect.soft(result.counts).toEqual({ decodes: 0, readbacks: 0, patches: 2 });
  expect.soft(result.synchronousPatches).toBe(2);
  expect.soft(result.settled).toEqual(result.secondUpdate);
  expect.soft(result.liveGradient).toContain('var(--sample-stop)');
  for (const sample of [result.before, result.firstUpdate, result.secondUpdate]) {
    expect.soft(sample.flat).toBe(sample.expected);
    expect.soft(sample.opacity).toBe('0.4');
    expect.soft(sample.palette).toBe(sample.seedAtFifty);
  }
});

scenario('mixed card keeps entity bars and interleaves actual stacks in declaration order', async ({ page, source }) => {
  const mixedConfig = {
    label_position: 'left',
    entities: [
      { entity: 'sensor.row' },
      { entity: 'sensor.row2', icon: false },
    ],
    stacks: [{
      name: 'Only stack',
      icon: 'mdi:memory',
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 30 } }],
    }, {
      name: 'Plain stack',
      mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 30 } }],
    }],
  };
  await mountCard(page, source, mixedConfig, { 'sensor.row': state(50), 'sensor.row2': state(50) });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return rows.map(row => ({
      key: row.dataset.barKey,
      kind: row.dataset.barKind,
      entity: row.dataset.entity ?? null,
      trackLeft: row.querySelector('.bar-track').getBoundingClientRect().left,
      labelLeft: row.querySelector('.label-left')?.getBoundingClientRect().left ?? null,
    }));
  });
  expect(result.map(({ key, kind, entity }) => ({ key, kind, entity }))).toEqual([
    { key: 'entity:0', kind: 'entity', entity: 'sensor.row' },
    { key: 'entity:1', kind: 'entity', entity: 'sensor.row2' },
    { key: 'stack:0', kind: 'stack', entity: null },
    { key: 'stack:1', kind: 'stack', entity: null },
  ]);
  expect(new Set(result.map(({ trackLeft }) => Math.round(trackLeft))).size).toBe(1);
  expect(new Set(result.map(({ labelLeft }) => Math.round(labelLeft))).size).toBe(1);

  const above = await page.evaluate(async config => {
    window.__card.setConfig({ ...config, layout: { label: { position: 'above' } } });
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    return [...window.__card.shadowRoot.querySelectorAll('.row[data-bar]')].map(row => ({
      trackLeft: row.querySelector('.bar-track').getBoundingClientRect().left,
      labelLeft: row.querySelector('.above-bar-label-name')?.getBoundingClientRect().left ?? null,
    }));
  }, mixedConfig);
  expect(new Set(above.map(({ trackLeft }) => Math.round(trackLeft))).size).toBe(1);
  expect(new Set(above.map(({ labelLeft }) => Math.round(labelLeft))).size).toBe(1);
});

scenario('shared icon gutter uses each Stack effective label position (default Above, Left, and mixed overrides)', async ({ page, source }) => {
  // 1. Two default-Above Stacks (no explicit card label_position): one with icon, one without.
  await mountCard(page, source, {
    stacks: [
      {
        name: 'With icon',
        icon: 'mdi:memory',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'App', value: { fixed: 30 } }],
      },
      {
        name: 'No icon',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'App', value: { fixed: 30 } }],
      },
    ],
  }, {});
  const defaultAbove = await page.evaluate(() => [...window.__card.shadowRoot.querySelectorAll('.row[data-bar]')].map(row => ({
    trackLeft: Math.round(row.querySelector('.bar-track').getBoundingClientRect().left),
    labelLeft: Math.round(row.querySelector('.above-bar-label-name').getBoundingClientRect().left),
    hasGutter: !!row.querySelector('.label-gutter'),
  })));
  expect(defaultAbove[0].trackLeft).toBe(defaultAbove[1].trackLeft);
  expect(defaultAbove[0].labelLeft).toBe(defaultAbove[1].labelLeft);
  expect(defaultAbove[1].hasGutter).toBe(true);

  // 2. Mixed per-Stack layout overrides: two Above Stacks (one with icon) + one Left Stack (without icon).
  const mixed = await page.evaluate(async () => {
    window.__card.setConfig({
      stacks: [
        {
          name: 'Above icon',
          icon: 'mdi:memory',
          mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [{ name: 'App', value: { fixed: 30 } }],
        },
        {
          name: 'Above plain',
          mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [{ name: 'App', value: { fixed: 30 } }],
        },
        {
          name: 'Left plain',
          layout: { label: { position: 'left' } },
          mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [{ name: 'App', value: { fixed: 30 } }],
        },
      ],
    });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return [...window.__card.shadowRoot.querySelectorAll('.row[data-bar]')].map(row => ({
      trackLeft: Math.round(row.querySelector('.bar-track').getBoundingClientRect().left),
      hasGutter: !!row.querySelector('.label-gutter'),
    }));
  });
  expect(mixed[0].trackLeft).toBe(mixed[1].trackLeft);
  expect(mixed[1].hasGutter).toBe(true);
  expect(mixed[2].hasGutter).toBe(false);
});

scenario('mixed card reconciles shared gutters when an icon-bearing entity arrives', async ({ page, source }) => {
  const config = {
    label_position: 'left',
    entities: [
      { entity: 'sensor.plain', name: 'Plain', icon: false },
      { entity: 'sensor.arrives', name: 'Arrives', icon: 'mdi:memory' },
    ],
    stacks: [{
      name: 'Plain stack', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'App', value: { fixed: 30 } }],
    }],
  };
  const initial = { 'sensor.plain': state(50) };
  const arrived = { ...initial, 'sensor.arrives': state(50) };
  await mountCard(page, source, config, initial);
  const before = await page.evaluate(() => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return {
      nodes: rows.map(row => row.dataset.barKey),
      tracks: rows.map(row => row.querySelector('.bar-track').getBoundingClientRect().left),
      gutters: rows.map(row => !!row.querySelector('.label-gutter')),
    };
  });
  expect(before.tracks.length).toBe(2);

  const after = await page.evaluate(async ({ arrived, config }) => {
    const card = window.__card;
    const rowsBefore = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    card.hass = { states: arrived };
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    const fresh = document.createElement('sensor-bar-card-plus');
    fresh.setConfig(config);
    fresh.hass = { states: arrived };
    document.querySelector('#mount').append(fresh);
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const track = row => row.querySelector('.bar-track').getBoundingClientRect().left;
    const nodesAfter = new Map(rows.map(row => [row.dataset.barKey, row]));
    return {
      retained: rowsBefore.map(row => nodesAfter.get(row.dataset.barKey) === row),
      tracks: rows.map(track),
      freshTrack: track(fresh.shadowRoot.querySelector('.row[data-bar]')),
      gutters: rows.map(row => !!row.querySelector('.label-gutter')),
    };
  }, { arrived, config });

  expect(after.retained).toEqual([true, true]);
  expect(new Set(after.tracks.map(Math.round)).size).toBe(1);
  expect(after.tracks[0]).toBeCloseTo(after.freshTrack, 1);
  expect(after.gutters).toEqual([true, false, true]);

  const removed = await page.evaluate(async initial => {
    const card = window.__card;
    card.hass = { states: initial };
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    });
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    return {
      tracks: rows.map(row => row.querySelector('.bar-track').getBoundingClientRect().left),
      gutters: rows.map(row => !!row.querySelector('.label-gutter')),
    };
  }, initial);
  expect(new Set(removed.tracks.map(Math.round)).size).toBe(1);
  expect(removed.gutters).toEqual([false, false]);

  // An existing source can also gain or lose an icon without changing its reading.
  const transitions = await page.evaluate(async config => {
    const card = window.__card;
    card.setConfig({ ...config, label_position: 'above', entities: [{ entity: 'input_number.load' }] });
    const update = icon => { card.hass = { states: { 'input_number.load': { state: '50', attributes: { icon } } } }; };
    update(null);
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar]')];
    const results = [];
    for (const icon of ['mdi:fan', null]) {
      update(icon);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const positions = rows.flatMap(row => ['.bar-track', '.above-bar-label-name']
        .map(selector => Math.round(row.querySelector(selector).getBoundingClientRect().left)));
      results.push({
        retained: rows.every(row => row.isConnected),
        icon: rows[0].querySelector('ha-icon')?.getAttribute('icon') ?? null,
        gutters: rows.map(row => !!row.querySelector('.label-gutter')),
        spacers: rows.map(row => row.querySelectorAll('.above-icon-spacer').length),
        aligned: new Set(positions).size === 1,
      });
    }
    return results;
  }, config);
  expect(transitions).toEqual([
    { retained: true, icon: 'mdi:fan', gutters: [false, true], spacers: [1, 1], aligned: true },
    { retained: true, icon: null, gutters: [false, false], spacers: [0, 0], aligned: true },
  ]);
});

scenario('actual stack zero separator keeps its track sample when a component shares the theme expression', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    const root = document.documentElement.style;
    root.setProperty('--secondary-background-color', '#ffffff');
    await customElements.whenDefined('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      stacks: [{
        name: 'Shared expression', mode: 'actual',
        scale: { min: -50, max: 50 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 50 } },
        components: [{
          name: 'Positive', value: { entity: 'sensor.part' },
          paint: { color: 'var(--secondary-background-color, #e8e8e8)' },
        }],
      }],
    });
    card.hass = { states: { 'sensor.part': { state: '10', attributes: {} } } };
    mount.append(card);
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await frame();
    const indicator = card.shadowRoot.querySelector('.baseline-indicator');
    const read = () => {
      const style = getComputedStyle(indicator);
      return {
        left: style.getPropertyValue('--sbcp-separator-left-glow').trim(),
        right: style.getPropertyValue('--sbcp-separator-right-glow').trim(),
      };
    };
    const before = read();
    root.setProperty('--secondary-background-color', '#000000');
    card.hass = { states: { 'sensor.part': { state: '20', attributes: {} } } };
    await new Promise(resolve => {
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 30))));
    });
    const after = read();
    root.removeProperty('--secondary-background-color');
    return { before, after, observer: !!card._themeObserver };
  });
  expect(result.observer).toBe(true);
  expect(result.before.left).toContain('hsl(0 40% 10%)');
  expect(result.before.right).toContain('hsl(0 40% 10%)');
  expect(result.after.left).toContain('hsl(0 40% 90%)');
  expect(result.after.right).toContain('hsl(0 40% 90%)');
});

scenario('actual stack Paint presets resolve and update through the dashboard registry', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    let color = '#00ff00';
    let eventCallback = null;
    const connection = {
      connected: true,
      addEventListener() {},
      removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: { house: { fill_style: 'solid', color, opacity: 44 } } },
      }),
      subscribeEvents: async (callback) => { eventCallback = callback; return async () => { eventCallback = null; }; },
      update(nextColor) { color = nextColor; eventCallback?.({ event_type: 'lovelace_updated' }); },
    };
    const config = {
      stacks: [{
        name: 'Preset', mode: 'actual', paint: { preset: 'house' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Generated', value: { fixed: 20 } },
          { name: 'Preset', value: { fixed: 20 }, paint: { preset: 'house' } },
        ],
      }],
    };
    const hass = { states: { 'sensor.mixed': { state: '42', attributes: {} } }, connected: true, connection };
    const card = await window.__sbcpRenderCard({ hass, config });
    const mixed = document.createElement('sensor-bar-card-plus');
    mixed.setConfig({ ...config, bar: { paint: { preset: 'house' } }, entities: ['sensor.mixed'] });
    mixed.hass = hass;
    document.getElementById('mount').appendChild(mixed);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const layer = (host, index) => host.shadowRoot.querySelector(`[data-bar-key="stack:0"] [data-layer="component:${index}"]`);
    const existing = layer(mixed, 1);
    const style = node => node?.getAttribute('style');
    const mixedBar = () => mixed.shadowRoot.querySelector('[data-bar-key="entity:0"] [data-layer="base"]');
    const first = { generated: style(layer(card, 0)), preset: style(layer(card, 1)), mixed: style(existing), base: style(mixedBar()) };
    connection.update('#ff00ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const second = { generated: style(layer(card, 0)), preset: style(layer(card, 1)),
      mixed: style(layer(mixed, 1)), base: style(mixedBar()) };
    return { first, second, reused: existing === layer(mixed, 1) };
  });
  expect(result.first.generated).toContain('oklch(');
  expect(result.first.generated).toContain('opacity:0.44');
  expect(result.first.preset).toMatch(/#00ff00|rgb\(0, 255, 0\)/);
  expect(result.first.preset).toContain('opacity:0.44');
  expect(result.second.generated).not.toBe(result.first.generated);
  expect(result.second.preset).toMatch(/#ff00ff|rgb\(255, 0, 255\)/);
  expect(result.second.preset).toContain('opacity:0.44');
  for (const host of ['mixed', 'base']) {
    expect(result.first[host]).toMatch(/#00ff00|rgb\(0, 255, 0\)/);
    expect(result.second[host]).toMatch(/#ff00ff|rgb\(255, 0, 255\)/);
  }
  expect(result.reused).toBe(true);
});

scenario('generated stack palettes refresh when theme variables change', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    const config = {
      bar: { paint: { color: 'var(--accent-color, #4a9eff)' } },
      stacks: [{
        name: 'Theme', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 40 } }],
      }, {
        name: 'Live CSS', mode: 'actual',
        components: [{ name: 'A', value: { fixed: 40 },
          paint: { fill_style: 'gradient', opacity: 0, gradient_stops: [
            { pos: 0, color: 'var(--accent-color, #4a9eff)' }, { pos: 100, color: '#ffffff' },
          ] } }, { name: 'Generated from gradient', value: { fixed: 20 } }],
      }, {
        name: 'Changing Paint reads', mode: 'actual',
        components: [{ value: { entity: 'sensor.paint_position' }, paint: {
          fill_style: 'bands', solid_fill: true, segments: [
            { from: '0%', to: '50%', color: '#334455' },
            { from: '50%', to: '100%', color: 'var(--paint-position-color, #884422)' },
          ],
        } }],
      }, {
        name: 'Translucent midpoint', mode: 'actual', scale: { min: 0, max: 200 },
        components: [{ value: { fixed: 100 }, paint: {
          fill_style: 'gradient', solid_fill: true, opacity: 40, gradient_stops: [
            { pos: 0, color: 'var(--transparent-stop, transparent)' }, { pos: 50, color: '#0000ffcc' },
          ],
        } }, { value: { fixed: 100 }, paint: {
          fill_style: 'gradient', solid_fill: true, gradient_stops: [
            { pos: 50, color: 'transparent' }, { pos: 100, color: 'rgba(0,0,255,0.7)' },
          ],
        } }],
      }],
    };
    const card = await window.__sbcpRenderCard({
      hass: { states: { 'sensor.paint_position': { state: '20', attributes: {} } } }, config,
    });
    const layer = () => card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]')?.getAttribute('style');
    const live = card.shadowRoot.querySelector('[data-bar-key="stack:1"] [data-layer="component:0"]');
    const liveStyle = live.getAttribute('style');
    const liveBefore = getComputedStyle(live).backgroundImage;
    const gradientSeed = () => card.shadowRoot
      .querySelector('[data-bar-key="stack:1"] [data-layer="component:1"]').getAttribute('style');
    const seedBefore = gradientSeed();
    const translucent = card.shadowRoot.querySelector('[data-bar-key="stack:3"] [data-layer="component:0"]');
    const alphaRamp = card.shadowRoot.querySelector('[data-bar-key="stack:3"] [data-layer="component:1"]');
    const before = layer();
    let patches = 0;
    const patchStack = card._patchStackRow.bind(card);
    card._patchStackRow = (...args) => { patches += 1; return patchStack(...args); };
    document.body.classList.add('sbcp-unrelated-theme-probe');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const unrelatedPatches = patches;
    patches = 0;
    document.documentElement.style.setProperty('--accent-color', '#ff00ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = layer();
    const liveAfter = getComputedStyle(live).backgroundImage;
    const seedAfter = gradientSeed();
    const themePatches = patches;
    card.style.setProperty('--accent-color', '#00bb22');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const cardLocal = layer();
    const surface = card.shadowRoot.querySelector('ha-card');
    surface.style.setProperty('--accent-color', '#0033ff');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const surfaceLocal = layer();
    surface.style.setProperty('--accent-color', '#cc3300');
    await Promise.resolve();
    card.hass = { states: { 'sensor.paint_position': { state: '160', attributes: {} } } };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const afterReading = layer();
    card._patchStackRow = patchStack;
    document.body.classList.remove('sbcp-unrelated-theme-probe');
    document.documentElement.style.removeProperty('--accent-color');
    return { before, after, unrelatedPatches, themePatches, observer: !!card._themeObserver,
      liveStyle, liveBefore, liveAfter, seedBefore, seedAfter, cardLocal, surfaceLocal, afterReading,
      translucentBackground: translucent.style.backgroundImage, translucentOpacity: translucent.style.opacity,
      alphaRampBackground: alphaRamp.style.backgroundImage };
  });
  expect(result.before).toContain('oklch(');
  expect(result.after).toContain('oklch(');
  expect(result.after).not.toBe(result.before);
  expect(result.liveStyle).toContain('var(--accent-color, #4a9eff)');
  expect(result.liveStyle).toContain('opacity:0');
  expect(result.liveAfter).not.toBe(result.liveBefore);
  expect(result.seedAfter).not.toBe(result.seedBefore);
  expect.soft(result.cardLocal).not.toBe(result.after);
  expect.soft(result.surfaceLocal).not.toBe(result.cardLocal);
  expect.soft(result.afterReading).not.toBe(result.surfaceLocal);
  expect.soft(result.translucentBackground).toMatch(/rgba\(0,\s*0,\s*255,\s*0\.4\)/);
  expect(result.translucentOpacity).toBe('0.4');
  expect(result.alphaRampBackground).toMatch(/rgba\(0,\s*0,\s*255,\s*0\.35\)/);
  expect(result.observer).toBe(true);
  expect(result.unrelatedPatches).toBe(0);
  expect(result.themePatches).toBeGreaterThan(0);
});

scenario('clip and capacity-overflow cues stay visible over full fills', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [
      {
        name: 'Offset', mode: 'actual', scale: { min: 20, max: 100 },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'Below', value: { fixed: 10 } }],
      },
      {
        name: 'Clipped', mode: 'actual', scale: { min: 0, max: 100 },
        ranges: [{ start: 0, end: 100, paint: { color: '#ffffff' } }],
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Amber', mode: 'actual', scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Amber fill', value: { fixed: 120 }, paint: { color: '#ffb300' } }],
      },
      {
        name: 'Scale only', mode: 'actual', scale: { min: 0, max: 100 },
        capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Reverse scale only', mode: 'actual',
        scale: { min: 0, max: 100, direction: 'reverse' },
        capacity: { positive: { fixed: 200 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Both edges', mode: 'actual',
        scale: { min: 20, max: 100 },
        capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Both edges reverse', mode: 'actual',
        scale: { min: 20, max: 100, direction: 'reverse' },
        capacity: { positive: { fixed: 110 }, negative: { fixed: 0 } },
        components: [{ name: 'Big', value: { fixed: 120 } }],
      },
      {
        name: 'Missing data', mode: 'proportional',
        components: [{ value: { fixed: 30 } }, { value: { entity: 'sensor.missing' } }],
      },
    ],
  }, { 'sensor.missing': state('unavailable') });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const offset = row('stack:0');
    const clipped = row('stack:1');
    const amber = row('stack:2');
    const scaleOnly = row('stack:3');
    const reverseScaleOnly = row('stack:4');
    const bothEdges = row('stack:5');
    const bothEdgesReverse = row('stack:6');
    const shadow = (rowEl) => getComputedStyle(rowEl.querySelector('.bar-track'), '::after').boxShadow;
    const cue = (rowEl, id) => rowEl.querySelector(`[data-layer="${id}"]`);
    const cueInset = (rowEl, edge) => {
      const stripe = cue(rowEl, `clip-cue:${edge}`).getBoundingClientRect();
      const track = rowEl.querySelector('.bar-track').getBoundingClientRect();
      return edge === 'left' ? stripe.left - track.left : track.right - stripe.right;
    };
    const appearance = node => {
      const { backgroundImage, width, opacity } = getComputedStyle(node);
      return { backgroundImage, width, opacity };
    };
    const clip = cue(clipped, 'clip-cue:right');
    const missing = cue(row('stack:7'), 'missing:1');
    // Hit-test the actual paint order at the clipping stripe under an opaque Range.
    const box = clip.getBoundingClientRect();
    const layers = [clip, clipped.querySelector('.bar-range-outlines'), clipped.querySelector('.bar-range-fills'),
      cue(clipped, 'component:0')];
    for (const layer of layers) layer.style.pointerEvents = 'auto';
    const hits = card.shadowRoot.elementsFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    for (const layer of layers) layer.style.removeProperty('pointer-events');
    return {
      order: hits.filter(node => layers.includes(node)).map(node => layers.indexOf(node)),
      inlineAppearance: [clip, missing].map(node => [node.style.background, node.style.width, node.style.opacity]),
      clipAppearance: appearance(clip),
      missingAppearance: appearance(missing),
      offsetClipped: offset.dataset.stackClipped,
      offsetCue: !!offset.querySelector('[data-layer="clip-cue:left"]'),
      offsetCueInset: cueInset(offset, 'left'),
      offsetOverflow: offset.dataset.stackOverflow,
      clippedCue: !!clipped.querySelector('[data-layer="clip-cue:right"]'),
      clippedCueInset: cueInset(clipped, 'right'),
      clippedShadow: shadow(clipped),
      clippedOverflow: clipped.dataset.stackOverflow,
      amberCueInset: cueInset(amber, 'right'),
      amberShadow: shadow(amber),
      amberOverflow: amber.dataset.stackOverflow,
      scaleOnlyCueInset: cueInset(scaleOnly, 'right'),
      scaleOnlyOverflow: scaleOnly.dataset.stackOverflow,
      reverseScaleOnlyCueInset: cueInset(reverseScaleOnly, 'left'),
      reverseScaleOnlyOverflow: reverseScaleOnly.dataset.stackOverflow,
      bothEdgesLeft: cueInset(bothEdges, 'left'),
      bothEdgesRight: cueInset(bothEdges, 'right'),
      bothEdgesOverflow: bothEdges.dataset.stackOverflow,
      bothEdgesReverseLeft: cueInset(bothEdgesReverse, 'left'),
      bothEdgesReverseRight: cueInset(bothEdgesReverse, 'right'),
      bothEdgesReverseOverflow: bothEdgesReverse.dataset.stackOverflow,
    };
  });
  expect(result.order).toEqual([0, 1, 2, 3]);
  expect(result.clipAppearance).toMatchObject({ width: '3px', opacity: '0.78' });
  expect(result.clipAppearance.backgroundImage).toContain('repeating-linear-gradient');
  expect(result.missingAppearance).toEqual(result.clipAppearance);
  expect(result.inlineAppearance).toEqual([['', '', ''], ['', '', '']]);
  expect(result.offsetClipped).toBe('positive');
  expect(result.offsetCue).toBe(true);
  expect(result.offsetCueInset).toBe(0);
  expect(result.clippedCue).toBe(true);
  expect(result.clippedCueInset).toBe(3);
  expect(result.clippedShadow).not.toBe('none');
  expect(result.clippedOverflow).toBe('positive');
  expect(result.amberCueInset).toBe(3);
  expect(result.amberShadow).not.toBe('none');
  expect(result.amberShadow).toContain('2px');
  expect(result.amberShadow).toContain('3px');
  expect(result.amberOverflow).toBe('positive');
  expect(result.scaleOnlyCueInset).toBe(0);
  expect(result.scaleOnlyOverflow).toBe('none');
  expect(result.reverseScaleOnlyCueInset).toBe(0);
  expect(result.reverseScaleOnlyOverflow).toBe('none');
  expect(result.bothEdgesLeft).toBe(3);
  expect(result.bothEdgesRight).toBe(3);
  expect(result.bothEdgesOverflow).toBe('positive');
  expect(result.bothEdgesReverseLeft).toBe(3);
  expect(result.bothEdgesReverseRight).toBe(3);
  expect(result.bothEdgesReverseOverflow).toBe('positive');
});

async function trackPoint(row, fraction) {
  const box = await row.locator('.bar-track').boundingBox();
  return [box.x + fraction * box.width, box.y + box.height / 2];
}

scenario('painted Component taps select one source or override independently of the Stack', async ({ page, source }) => {
  await mountCard(page, source, {
    entity: 'sensor.row', legend: { mode: 'off' },
    stacks: [
      { name: 'Power', mode: 'actual', scale: { min: -50, max: 50 }, components: [
        { name: 'Import', value: 'sensor.grid' },
        { name: 'Export', value: { entity: { id: 'sensor.meter', attribute: 'power' } }, paint: { opacity: 35 } },
        { value: 10 }, { available: true },
      ] },
      { name: 'Usage', icon: 'mdi:flash', mode: 'actual', scale: { min: 0, max: 100 },
        tap_action: { action: 'navigate', navigation_path: '/energy' }, components: [
          { value: 'sensor.grid', tap_action: { action: 'none' } },
          { value: 25, tap_action: { action: 'more-info', entity: 'sensor.target' } },
          { value: 15 },
        ] },
    ],
  }, { 'sensor.row': state(99), 'sensor.grid': state(25), 'sensor.meter': state(4, { power: -30 }) });
  const stack = page.locator('[data-bar-kind="stack"]');
  await page.evaluate(() => {
    window.__actions = [];
    window.__card.addEventListener('hass-action', ({ detail: { config, action } }) =>
      window.__actions.push([action, config.entity, config.tap_action]));
  });
  const take = () => page.evaluate(() => window.__actions.splice(0));
  const clickAt = async (row, fraction) => page.mouse.click(...await trackPoint(stack.nth(row), fraction));
  const tap = (entity, value = { action: 'more-info' }) => ['tap', entity, value];
  const navigate = tap(null, { action: 'navigate', navigation_path: '/energy' });
  await clickAt(0, .6);
  await clickAt(0, .35);
  await clickAt(0, .8);
  await clickAt(0, .93);
  await clickAt(0, .1);
  expect.soft(await take(), 'Entity and Attribute only').toEqual([tap('sensor.grid'), tap('sensor.meter')]);
  await clickAt(1, .1);
  await clickAt(1, .38);
  await clickAt(1, .55);
  expect.soft(await take(), 'None, explicit target and inherited action').toEqual([
    tap('sensor.target', { action: 'more-info', entity: 'sensor.target' }), navigate,
  ]);
  await stack.nth(1).locator('.label-left-text').click();
  await stack.nth(1).locator('.icon-wrap').click();
  await clickAt(1, .85);
  expect(await take()).toEqual([navigate, navigate, navigate]);
  await expect(stack.locator('[role="button"] [role="button"]')).toHaveCount(0);
  const first = stack.first().getByRole('button', { name: 'Import', exact: true });
  const second = stack.first().getByRole('button', { name: 'Export', exact: true });
  await expect(stack.first().getByRole('button')).toHaveCount(2);
  await expect(stack.nth(1).locator('[data-layer="component:0"]')).not.toHaveAttribute('tabindex', '0');
  // Chrome can direct VoiceOver's mouse sequence to the focused layer with
  // coordinates over another clip. A captured release still needs a hit check.
  await second.focus();
  const [otherX] = await trackPoint(stack.first(), .6);
  for (const capture of [false, true]) {
    await second.evaluate((node, { x, capture }) => {
      for (const type of ['pointerdown', 'pointerup', 'click']) {
        node.addEventListener(type, event => {
          Object.defineProperty(event, 'clientX', { value: x });
          if (capture && type === 'pointerdown') node.setPointerCapture(event.pointerId);
        }, { once: true });
      }
    }, { x: otherX, capture });
    await clickAt(0, .35);
    expect.soft(await take(), `directed mouse activation, capture=${capture}`).toEqual(capture ? [] : [tap('sensor.meter')]);
  }
  await first.press('Enter');
  await page.keyboard.press('Tab');
  await expect(second).toBeFocused();
  expect(await second.evaluate(node => getComputedStyle(node).boxShadow)).not.toBe('none');
  await expect(second).toHaveCSS('opacity', '1');
  await page.keyboard.press('Space');
  await page.keyboard.press('Tab');
  await expect(second).toHaveCSS('opacity', '0.35');
  await expect(stack.nth(1).getByRole('button', { name: 'Usage', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await take()).toEqual([tap('sensor.grid'), tap('sensor.meter'), navigate]);
  // An assistive click on a different surface is not the keyboard follow-up.
  await stack.first().evaluate(row => {
    const [a, b] = row.querySelectorAll('[role="button"]');
    a.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    a.click();
    b.click();
  });
  expect(await take()).toEqual([tap('sensor.grid'), tap('sensor.meter')]);
});

scenario('Component presses follow the moving clips and cancel when their target moves away', async ({ page, source }) => {
  const stacks = ['actual', 'proportional'].map(mode => ({
    mode, name: mode, scale: { min: mode === 'actual' ? -100 : 0, max: 100 },
    components: [{ value: 'sensor.a' }, { value: 'sensor.b' }],
  }));
  await mountCard(page, source, {
    stacks, legend: { mode: 'off' }, tap_action: { action: 'more-info' },
    hold_action: { action: 'navigate', navigation_path: '/held' },
  }, { 'sensor.a': state(20), 'sensor.b': state(70) });
  const actual = page.locator('[data-bar-key="stack:0"]');
  const proportional = page.locator('[data-bar-key="stack:1"]');
  const change = (a, b) => page.evaluate(([a, b]) => {
    const card = window.__card;
    card.hass = { states: { 'sensor.a': { state: String(a), attributes: {} }, 'sensor.b': { state: String(b), attributes: {} } } };
  }, [a, b]);
  const take = () => page.evaluate(() => window.__moving.splice(0));
  const click = async (row, fraction) => page.mouse.click(...await trackPoint(row, fraction));
  await page.evaluate(() => {
    window.__moving = [];
    window.__first = window.__card.shadowRoot.querySelector('[data-layer="component:0"]');
    window.__card.addEventListener('hass-action', ({ detail }) => window.__moving.push([detail.action, detail.config.entity]));
  });
  await change(70, 20);
  const moving = await page.evaluate(() => {
    window.__motion = window.__card.shadowRoot.querySelector('.rows').getAnimations({ subtree: true })
      .filter(animation => animation.transitionProperty === 'clip-path');
    for (const animation of window.__motion) {
      animation.pause();
      animation.currentTime = 200;
    }
    return window.__motion.length;
  });
  expect(moving).toBe(4);
  // Both of these pairs straddle the interpolated join, but would select
  // one and the same Component at either endpoint.
  await click(actual, .65);
  await click(actual, .80);
  await click(proportional, .34);
  await click(proportional, .65);
  expect(await take()).toEqual([['tap', 'sensor.a'], ['tap', 'sensor.b'], ['tap', 'sensor.a'], ['tap', 'sensor.b']]);
  await page.mouse.move(...await trackPoint(actual, .8));
  await page.mouse.down();
  await page.evaluate(() => window.__motion.forEach(animation => animation.finish()));
  await page.waitForTimeout(550);
  await page.mouse.up();
  expect(await take()).toEqual([]);
  await click(actual, .8);
  await change(-70, 115);
  await click(actual, .25);
  await click(actual, .9);
  expect(await take()).toEqual([['tap', 'sensor.a'], ['tap', 'sensor.a'], ['tap', 'sensor.b']]);
  expect(await actual.locator('[data-layer="component:0"]').evaluate(node => node === window.__first)).toBe(true);
  await page.mouse.down();
  await change(125, 10);
  await expect(actual.locator('[data-layer="component:1"]')).toHaveCount(0);
  await page.mouse.up();
  await click(actual, .9);
  expect(await take()).toEqual([['tap', 'sensor.a']]);
  const holdB = actual.getByRole('button', { name: 'Hold · actual / sensor.b' });
  expect(await holdB.count()).toBe(0);
  await change(10, 0);
  expect(await holdB.count()).toBe(0);
  await change(10, 30);
  expect(await holdB.count()).toBe(1);
  await holdB.focus();
  await change(0, 40);
  await expect(holdB).toBeFocused();
  await page.keyboard.press('Enter');
  expect(await take()).toEqual([['hold', 'sensor.b']]);
  const old = await holdB.elementHandle();
  await change(10, 'unavailable');
  await expect(holdB).toHaveCount(0);
  await old.evaluate(button => button.click());
  expect(await take()).toEqual([]);
});

scenario('Component ranks preserve keyboard and Paint identity, hit targets and live position warnings', async ({ page, source }) => {
  const config = {
    legend: { mode: 'expanded' }, bar: { animated: true },
    stacks: [{ name: 'Grid', mode: 'actual', sort: { by: 'value' }, scale: { min: -100, max: 100 },
      components: [{ name: 'A', value: 'sensor.a', position: 'first' },
        { name: 'B', value: 'sensor.b', position: 1 }, { name: 'C', value: -10, position: 2 }],
    }],
  };
  await mountCard(page, source, config, { 'sensor.a': state(60), 'sensor.b': state(20) });
  const row = page.locator('[data-bar-key="stack:0"]');
  const a = row.locator('[data-layer="component:0"]');
  const select = page.locator('li[data-key="component:0"] [data-command="select"]');
  await select.click();
  await a.focus();
  await page.evaluate(() => {
    const card = window.__card, layers = [...card.shadowRoot.querySelectorAll('.bar-paint-layer')];
    const observer = new MutationObserver(() => {});
    observer.observe(layers[0].parentNode, { childList: true });
    const actions = [], paints = layers.map(n => getComputedStyle(n).background);
    card.addEventListener('hass-action', e => actions.push(e.detail.config.entity));
    card.addEventListener('config-changed', () => actions.push('config'));
    window.updateRanks = (x, y) => {
      card.hass = { states: { 'sensor.a': { state: String(x), attributes: {} }, 'sensor.b': { state: String(y), attributes: {} } } };
      return {
        stable: layers.every((n, i) => n.isConnected && paints[i] === getComputedStyle(n).background),
        moves: observer.takeRecords().length, actions: actions.splice(0),
        warnings: card._diagnostics.warnings.filter(d => d.code.startsWith('position.'))
          .map(d => [d.code, d.path]).sort(),
      };
    };
  });
  const change = (x, y) => page.evaluate(([a, b]) => window.updateRanks(a, b), [x, y]);
  const stable = { stable: true, moves: 0, actions: [], warnings: [] };
  const collision = { ...stable, warnings: [
    ['position.duplicate', 'stacks[0].components[0].position'],
    ['position.duplicate', 'stacks[0].components[1].position'],
    ['position.out_of_range', 'stacks[0].components[2].position'],
  ] };
  expect(await change(55, 25)).toEqual(collision);
  expect(await change(20, 60)).toEqual(collision);
  await expect(a).toBeFocused();
  await expect(a).toHaveAttribute('data-legend-highlight', '');
  await a.press('Enter');
  await page.mouse.click(...await trackPoint(row, .60));
  expect(await change(-20, 60)).toEqual({ ...stable, actions: ['sensor.a', 'sensor.b'] });
  await expect(select).toHaveAttribute('aria-pressed', 'true');
  await expect(a).toHaveAttribute('data-legend-highlight', '');
  await page.mouse.click(...await trackPoint(row, .45));
  expect(await change(40, 40)).toEqual({ ...collision, actions: ['sensor.a'] });
  await page.mouse.click(...await trackPoint(row, .60));
  expect(await change(40, 40)).toEqual({ ...collision, actions: ['sensor.a'] });
  expect(await page.evaluate(() => window.__card._actionConfig)).toEqual(config);
});

scenario('explicit stack actions dispatch while implicit more-info stays disabled', async ({ page, source }) => {
  await page.clock.install();
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      { name: 'Navigate', mode: 'actual', tap_action: { action: 'navigate', navigation_path: '/x' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
      { name: 'More info', mode: 'actual', tap_action: { action: 'more-info', entity: 'sensor.row' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
      { name: 'Inert', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'A', value: { fixed: 20 } }] },
      { name: 'Inside', mode: 'actual', layout: { label: { position: 'inside' } }, scale: { min: 0, max: 100 },
        tap_action: { action: 'navigate', navigation_path: '/stack' },
        hold_action: { action: 'more-info', entity: 'sensor.total' },
        double_tap_action: { action: 'more-info', entity: 'sensor.reserve' },
        components: [
          null, // A rejected declaration must not shift later action ownership.
          { value: 'sensor.row', tap_action: { action: 'none' }, hold_action: { action: 'none' },
            double_tap_action: { action: 'more-info', entity: 'sensor.details' } },
          { value: '25%', name: 'Base & "reserve"' }, { available: true },
        ] },
    ],
  }, { 'sensor.row': state(50) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const row = (key) => card.shadowRoot.querySelector(`[data-bar-key="${key}"]`);
    const press = async (key) => {
      window.__lastHassAction = null;
      const target = row(key).querySelector('.stack-action');
      target.focus();
      target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, composed: true }));
      await new Promise(resolve => requestAnimationFrame(resolve));
      return window.__lastHassAction;
    };
    const navigate = await press('stack:0');
    const moreInfo = await press('stack:1');
    const inertRole = row('stack:2').querySelector('[role="button"]');
    const inert = await press('stack:2');
    return { navigate, moreInfo, inertRole, inert };
  });
  expect(result.navigate?.detail?.action).toBe('tap');
  expect(result.navigate?.detail?.config?.tap_action).toMatchObject({ action: 'navigate', navigation_path: '/x' });
  expect(result.moreInfo?.detail?.config?.tap_action).toMatchObject({ action: 'more-info', entity: 'sensor.row' });
  expect(result.inertRole).toBeNull();
  expect(result.inert).toBeNull();
  const inside = page.locator('[data-bar-key="stack:3"]');
  await expect(inside.getByRole('button', { name: 'Base & "reserve"', exact: true })).toHaveCount(1);
  await inside.evaluate(row => {
    window.__secondary = [];
    window.__card.addEventListener('hass-action', ({ detail: { config, action } }) =>
      window.__secondary.push([action, config.entity ?? config.tap_action.navigation_path]));
  });
  await inside.locator('.inside-name').click();
  await page.clock.fastForward(260);
  await page.mouse.dblclick(...await trackPoint(inside, .35));
  await page.mouse.dblclick(...await trackPoint(inside, .85));
  for (const fraction of [.35, .65]) {
    await page.mouse.move(...await trackPoint(inside, fraction));
    await page.mouse.down();
    await page.clock.fastForward(510);
    await page.mouse.up();
  }
  expect(await page.evaluate(() => window.__secondary)).toEqual([
    ['tap', '/stack'], ['double_tap', 'sensor.details'], ['double_tap', 'sensor.reserve'], ['hold', 'sensor.total'],
  ]);
  const buttons = inside.locator('button');
  expect(await buttons.allTextContents()).toEqual([
    'Hold · Inside', 'Double Tap · Inside', 'Double Tap · Inside / sensor.row',
    'Hold · Inside / Base & "reserve"', 'Double Tap · Inside / Base & "reserve"',
    'Hold · Inside / Available', 'Double Tap · Inside / Available',
  ]);
  await expect(inside.locator('[role="button"] button')).toHaveCount(0);
  await inside.getByRole('button', { name: 'Available', exact: true }).focus();
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('Tab');
    await expect(buttons.nth(i)).toBeFocused();
    await expect(buttons.nth(i)).toHaveCSS('opacity', '1');
    await page.keyboard.press(i % 2 ? 'Space' : 'Enter');
  }
  await page.clock.fastForward(510);
  expect(await page.evaluate(() => window.__secondary.slice(4))).toEqual([
    ['hold', 'sensor.total'], ['double_tap', 'sensor.reserve'], ['double_tap', 'sensor.details'],
    ['hold', 'sensor.total'], ['double_tap', 'sensor.reserve'],
  ]);
});

scenario('Target and independent reference labels patch immediately through source loss and recovery', async ({ page, source }) => {
  const markers = [{
    at: { entity: { id: 'sensor.marker', attribute: 'limit' } },
    lane: 'above', show_marker: false,
    label: { show: true, text: 'Low', entity: 'sensor.label' },
  }, {
    at: 55, lane: 'below', label: { show: true, entity: 'sensor.label' },
  }];
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row', markers }],
    stacks: [{
      name: 'Markers', mode: 'actual',
      scale: { direction: 'reverse' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      target: { when_above: { at: { entity: { id: 'sensor.target', attribute: 'limit' } } } },
      markers,
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, {
    'sensor.row': state(36),
    'sensor.target': state('ready', { limit: 60 }),
    'sensor.marker': state('ready', { limit: 25 }),
    'sensor.label': state(10),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const stack = () => card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const row = stack();
    const labels = current => [...current.querySelectorAll('.generic-value-label')];
    const rows = [...card.shadowRoot.querySelectorAll('.row[data-bar-key]')];
    const initialLabels = rows.map(labels);
    const readLabels = () => rows.map((current, index) => labels(current).map((label, labelIndex) => ({
      text: label.textContent.trim(),
      visibility: getComputedStyle(label).visibility,
      sameNode: label.isConnected && label === initialLabels[index][labelIndex],
      hovered: label.dataset.markerHovered ?? null,
    })));
    const read = () => {
      const current = stack();
      const line = current.querySelector('.main-line');
      const glyph = current.querySelector('.generic-marker .marker-shape-svg');
      const label = current.querySelector('.generic-value-label');
      const labelRect = label.getBoundingClientRect();
      const trackRect = current.querySelector('.bar-track').getBoundingClientRect();
      return {
        sameRow: row === current,
        target: current.querySelector('.target-marker').style.left,
        label: label.textContent.trim(),
        labelPercent: Math.round(100 * (labelRect.left + labelRect.width / 2 - trackRect.left) / trackRect.width),
        labelVisibility: getComputedStyle(label).visibility,
        glyphDisplay: getComputedStyle(glyph).display,
        above: line.dataset.markerLaneAbove,
        below: line.dataset.markerLaneBelow,
        labelAbove: current.dataset.markerLabelLaneAbove,
        topMargin: getComputedStyle(line).marginTop,
      };
    };
    const update = async (changes, absentEntity) => {
      const states = { ...card._hass.states, ...changes };
      if (absentEntity) delete states[absentEntity];
      card.hass = { states };
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return read();
    };
    const first = read();
    const afterTarget = await update({ 'sensor.target': { state: 'ready', attributes: { limit: 80 } } });
    const missing = await update({ 'sensor.marker': { state: 'ready', attributes: {} } });
    const recovered = await update({ 'sensor.marker': { state: 'ready', attributes: { limit: 35 } } });
    const afterLabel = await update({ 'sensor.label': { state: '30', attributes: { unit_of_measurement: 'u' } } });
    rows[0].querySelector('.generic-marker[data-marker-id="generic-1"]').dispatchEvent(
      new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' })
    );
    const hovered = readLabels();
    await update({ 'sensor.label': { state: 'unavailable', attributes: {} } });
    const unavailable = readLabels();
    const track = row.querySelector('.bar-track');
    const previousWidth = track.getBoundingClientRect().width;
    card.style.width = '280px';
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const narrowed = track.getBoundingClientRect().width < previousWidth;
    const afterResize = readLabels();
    await update({}, 'sensor.label');
    const absent = readLabels();
    await update({ 'sensor.label': { state: '0', attributes: { unit_of_measurement: 'u' } } });
    const zero = readLabels();
    return { first, afterTarget, missing, recovered, afterLabel, hovered, unavailable, narrowed, afterResize, absent, zero };
  });
  expect(result.first).toMatchObject({ target: '40%', label: 'Low 10', labelPercent: 75, labelVisibility: 'visible' });
  expect(result.afterTarget).toEqual({ ...result.first, target: '20%' });
  expect(result.missing.labelVisibility).toBe('hidden');
  expect(result.recovered).toMatchObject({ label: 'Low 10', labelPercent: 65, labelVisibility: 'visible' });
  expect(result.afterLabel).toEqual({ ...result.recovered, label: 'Low 30 u' });
  for (const step of [result.first, result.afterTarget, result.missing, result.recovered, result.afterLabel]) {
    expect(step).toMatchObject({ sameRow: true, above: 'true', below: 'true', labelAbove: 'true',
      glyphDisplay: 'none', topMargin: '12px' });
  }
  const label = (text, visibility = 'visible', hovered = null) => ({ text, visibility, hovered, sameNode: true });
  expect(result.hovered).toEqual([
    [label('Low 30 u'), label('30 u', 'visible', 'true')],
    [label('Low 30 u'), label('30 u')],
  ]);
  const noReading = [label('Low'), label('', 'hidden')];
  expect.soft(result.unavailable).toEqual([noReading, noReading]);
  expect(result.narrowed).toBe(true);
  expect.soft(result.afterResize).toEqual([noReading, noReading]);
  expect.soft(result.absent).toEqual([noReading, noReading]);
  const recoveredZero = [label('Low 0 u'), label('0 u')];
  expect(result.zero).toEqual([recoveredZero, recoveredZero]);
});

scenario('a one-source change patches only the affected bars', async ({ page, source }) => {
  await mountCard(page, source, {
    legend: { mode: 'expanded' },
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      { name: 'Watched', mode: 'actual', scale: { min: -4500, max: 4500 },
        display: { quantity: 'utilization' }, formatting: { decimal: 0 },
        components: [{ name: 'A', value: { entity: 'sensor.a' } }] },
      { name: 'Fixed', mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'B', value: { fixed: 20 } }] },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.a': state(1850),
  });
  const utilization = page.locator('.sbcp-stack-legend-group[data-key="stack:0"] td[data-label="Utilization"]');
  const primary = page.locator('[data-bar-key="stack:0"] .above-bar-label-value');
  await expect(primary).toHaveText('41%');
  await expect(utilization).toHaveText(['21%', '41%', '0%']);
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const rowState = card._hass.states['sensor.row'];
    const storage = [];
    for (const method of ['getItem', 'setItem', 'removeItem']) {
      const original = Storage.prototype[method];
      Storage.prototype[method] = function (key, ...args) {
        if (key.startsWith('sbcp.legend:')) storage.push(method);
        return original.call(this, key, ...args);
      };
    }
    const counts = { stack: {}, entity: 0 };
    const binding = card._rowActionCleanup.get('stack:0');
    let binds = 0;
    const bind = card._bindRowActions.bind(card);
    card._bindRowActions = (...args) => { binds++; return bind(...args); };
    const patchStack = card._patchStackRow.bind(card);
    const patchRow = card._patchRow.bind(card);
    card._patchStackRow = (row, bar, ...rest) => {
      counts.stack[bar.key] = (counts.stack[bar.key] ?? 0) + 1;
      return patchStack(row, bar, ...rest);
    };
    card._patchRow = (row, config, ...rest) => {
      counts.entity += 1;
      return patchRow(row, config, ...rest);
    };
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const aStateUpdated = { state: '-900', attributes: {} };
    const untouched = card.shadowRoot.querySelector('.sbcp-stack-legend-group[data-key="stack:1"]');
    const observer = new MutationObserver(() => {});
    observer.observe(untouched, { subtree: true, attributes: true, childList: true, characterData: true });
    card.hass = { states: {
      'sensor.row': rowState,
      'sensor.a': aStateUpdated,
    } };
    const legendWrites = observer.takeRecords().length;
    observer.disconnect();
    await frame();
    const afterStack = { ...counts.stack };
    const entityAfterStack = counts.entity;
    counts.stack = {};
    counts.entity = 0;
    card.hass = { states: {
      'sensor.row': { state: '60', attributes: {} },
      'sensor.a': aStateUpdated,
    } };
    await frame();
    for (let i = 0; i < 60; i++) card.hass = { states: { ...card._hass.states, 'sensor.unrelated': { state: String(i) } } };
    await frame();
    return { afterStack, entityAfterStack, afterEntity: { ...counts.stack }, entityAfterEntity: counts.entity, legendWrites, storage,
      binds, retained: !!binding && binding === card._rowActionCleanup.get('stack:0') };
  });
  expect(result).toMatchObject({ binds: 0, retained: true });
  expect(result.storage).toEqual([]);
  expect(result.legendWrites).toBe(0);
  await expect(primary).toHaveText('20%');
  await expect(utilization).toHaveText(['10%', '0%', '20%']);
  expect(result.afterStack).toEqual({ 'stack:0': 1 });
  expect(result.entityAfterStack).toBe(0);
  expect(result.afterEntity).toEqual({});
  expect(result.entityAfterEntity).toBe(1);
});

scenario('runtime geometry diagnostics are path-scoped, replaced and cleared on recovery', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [{
      name: 'Scale', mode: 'actual', scale: { min: 0, max: 100 },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, {});
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const stack = card._config.stacks[0];
    const layers = () => card.shadowRoot.querySelectorAll('[data-bar-key="stack:0"] [data-layer^="component:"]').length;
    const geometryWarnings = () => card._diagnostics.warnings.filter((warning) => (
      warning.code === 'stacks.geometry.numeric_overflow'
    ));
    const original = stack.scale;
    stack.scale = {
      min: { fixed: -Number.MAX_VALUE }, max: { fixed: Number.MAX_VALUE }, direction: 'normal',
    };
    card._stackViewCache = new WeakMap();
    card._update();
    card._stackViewCache = new WeakMap();
    card._update();
    const failing = geometryWarnings().map((warning) => ({ code: warning.code, path: warning.path }));
    const failingLayers = layers();
    stack.scale = original;
    card._stackViewCache = new WeakMap();
    card._update();
    return {
      failing,
      failingLayers,
      recovered: geometryWarnings().length,
      recoveredLayers: layers(),
    };
  });
  expect(result.failing).toEqual([{ code: 'stacks.geometry.numeric_overflow', path: 'stacks[0].geometry' }]);
  expect(result.failingLayers).toBe(0);
  expect(result.recovered).toBe(0);
  expect(result.recoveredLayers).toBeGreaterThan(0);
});

scenario('dirty-row patches preserve unrelated runtime diagnostics', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [
      { entity: 'sensor.a', peak: { enabled: true, window: '24h', window_entity: 'input_select.period_a' } },
      { entity: 'sensor.b', peak: { enabled: true, window: '24h', window_entity: 'input_select.period_b' } },
    ],
    stacks: [{
      name: 'Target', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
      target: { when_above: { at: { fixed: 10 } }, when_below: { at: { fixed: 20 } } },
    }],
  }, {
    'sensor.a': state(10),
    'sensor.b': state(20),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const snapshot = () => ({
      history: [...card._historyDiagnostics.values()].flat().map(item => item.code),
      stackTargets: card._diagnostics.warnings
        .filter(item => item.path === 'stacks[0].target').map(item => item.code),
      messages: [...card.shadowRoot.querySelectorAll('.sbcp-message')].map(item => item.textContent.trim()),
    });
    const initial = snapshot();
    // Change only the second ordinary bar.
    card.hass = { states: { ...card._hass.states, 'sensor.b': { state: '25', attributes: {} } } };
    await frame();
    const afterDirtyPatch = snapshot();
    // sensor.a disappears: its diagnostics leave with the row, others stay.
    const withoutA = { ...card._hass.states };
    delete withoutA['sensor.a'];
    card.hass = { states: withoutA };
    await frame();
    const afterPresenceLoss = snapshot();
    // sensor.a returns: its own warning is rebuilt on arrival.
    card.hass = { states: { ...card._hass.states, 'sensor.a': { state: '10', attributes: {} } } };
    await frame();
    const afterArrival = snapshot();
    // Only sensor.a's helper becomes valid.
    card.hass = { states: { ...card._hass.states, 'input_select.period_a': { state: '24h', attributes: {} } } };
    await frame();
    const afterRecovery = snapshot();
    return { initial, afterDirtyPatch, afterPresenceLoss, afterArrival, afterRecovery };
  });
  const helperWarnings = snapshot => snapshot.history
    .filter(code => code === 'history.window_helper.unavailable').length;
  expect(helperWarnings(result.initial)).toBe(2);
  expect(result.initial.stackTargets).toEqual(['target.invalid_ordering']);
  expect(helperWarnings(result.afterDirtyPatch)).toBe(2);
  expect(result.afterDirtyPatch.stackTargets).toEqual(['target.invalid_ordering']);
  expect(result.afterDirtyPatch.messages.some(text => text.includes('Window helper'))).toBe(true);
  expect(helperWarnings(result.afterPresenceLoss)).toBe(1);
  expect(result.afterPresenceLoss.stackTargets).toEqual(['target.invalid_ordering']);
  expect(result.afterPresenceLoss.messages.some(text => text.includes('sensor.a'))).toBe(false);
  expect(helperWarnings(result.afterArrival)).toBe(2);
  expect(result.afterArrival.stackTargets).toEqual(['target.invalid_ordering']);
  expect(helperWarnings(result.afterRecovery)).toBe(1);
  expect(result.afterRecovery.stackTargets).toEqual(['target.invalid_ordering']);
});

scenario('presence changes build each affected ordinary row once', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.a' }, { entity: 'sensor.b' }],
    stacks: [{
      name: 'Stack', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 20 } }],
    }],
  }, { 'sensor.a': state(10) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const counts = { entity: {}, stack: {} };
    const buildRow = card._buildRowViewModel.bind(card);
    const patchStack = card._patchStackRow.bind(card);
    card._buildRowViewModel = (config, ...rest) => {
      const key = `entity:${card._config.entities.indexOf(config)}`;
      counts.entity[key] = (counts.entity[key] ?? 0) + 1;
      return buildRow(config, ...rest);
    };
    card._patchStackRow = (row, bar, ...rest) => {
      counts.stack[bar.key] = (counts.stack[bar.key] ?? 0) + 1;
      return patchStack(row, bar, ...rest);
    };
    const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    // sensor.b arrives while sensor.a is also dirty.
    card.hass = { states: { 'sensor.a': { state: '11', attributes: {} }, 'sensor.b': { state: '20', attributes: {} } } };
    await frame();
    const readings = [...card.shadowRoot.querySelectorAll('.row[data-bar-kind="entity"] .value-right .value-right-number')]
      .map(node => node.textContent);
    const arrival = { entity: { ...counts.entity }, stack: { ...counts.stack } };
    counts.entity = {};
    counts.stack = {};
    // sensor.a disappears; sensor.b keeps its current state object.
    card.hass = { states: { 'sensor.b': card._hass.states['sensor.b'] } };
    await frame();
    const removal = { entity: { ...counts.entity }, stack: { ...counts.stack } };
    return { readings, arrival, removal };
  });
  expect(result.readings).toEqual(['11', '20']);
  expect(result.arrival).toEqual({ entity: { 'entity:0': 1, 'entity:1': 1 }, stack: {} });
  expect(result.removal).toEqual({ entity: {}, stack: {} });
});

scenario('ordinary-only Cards install no theme observer', async ({ page, source }) => {
  await mountCard(page, source, { entities: [{ entity: 'sensor.row' }] }, { 'sensor.row': state(50) });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    let patches = 0;
    const patchRow = card._patchRow.bind(card);
    card._patchRow = (...args) => { patches += 1; return patchRow(...args); };
    document.body.classList.add('sbcp-theme-probe');
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const observed = { observer: !!card._themeObserver, frame: !!card._themeFrame, patches };
    document.body.classList.remove('sbcp-theme-probe');
    return observed;
  });
  expect(result.observer).toBe(false);
  expect(result.frame).toBe(false);
  expect(result.patches).toBe(0);
});

scenario('Card presets and component preset:null resolve before palette sampling', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const connection = {
      connected: true,
      addEventListener() {}, removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: { house: { fill_style: 'solid', color: '#00ff00', opacity: 40 } } },
      }),
      subscribeEvents: async () => async () => {},
    };
    const mount = document.querySelector('#mount');
    mount.innerHTML = '';
    const card = document.createElement('sensor-bar-card-plus');
    card.setConfig({
      bar: { paint: { preset: 'house' } },
      stacks: [
        {
          name: 'Inherited', mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [{ name: 'Generated', value: { fixed: 40 } }],
        },
        {
          name: 'OptOut', mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
          components: [
            { name: 'Manual', value: { fixed: 20 }, paint: { preset: null, color: '#123456' } },
            { name: 'Generated', value: { fixed: 20 } },
          ],
        },
      ],
    });
    card.hass = { states: {}, connected: true, connection };
    mount.append(card);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const layer = (key, index) => card.shadowRoot
      .querySelector(`[data-bar-key="${key}"] [data-layer="component:${index}"]`)?.getAttribute('style') ?? '';
    const hue = (style) => {
      const match = /oklch\([^)]*\s([\d.]+)\)/.exec(style);
      return match ? Number(match[1]) : null;
    };
    const inherited = layer('stack:0', 0);
    const manual = layer('stack:1', 0);
    const generated = layer('stack:1', 1);
    return { inherited, inheritedHue: hue(inherited), manual, generated };
  });
  expect(result.inheritedHue).toBeGreaterThan(100);
  expect(result.inheritedHue).toBeLessThan(180);
  expect(result.inherited).toContain('opacity:0.4');
  expect(result.manual).toContain('#123456');
  expect(result.manual).not.toContain('opacity:0.4');
  expect(result.generated).toContain('opacity:0.4');
});

scenario('proportional stack renders composition shares and patches keyed layers', async ({ page, source }) => {
  await mountCard(page, source, {
    stacks: [{
      name: 'Mix',
      mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'App', value: { entity: 'sensor.app' } },
        { name: 'Wired', value: { entity: 'sensor.wired' } },
      ],
    }],
  }, {
    'sensor.app': state(30),
    'sensor.wired': state(70),
  });
  const before = await page.evaluate(() => {
    const card = window.__card;
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layers = [...row.querySelectorAll('.bar-paint-layer')];
    return {
      mode: row.dataset.stackMode,
      composition: row.dataset.stackComposition,
      layers: layers.map(layer => layer.dataset.layer),
      styles: layers.map(layer => layer.getAttribute('style')),
      primary: row.querySelector('.above-bar-label-value, .value-right')?.textContent.trim(),
      missingIndicators: row.querySelectorAll('.bar-paint-layer[data-layer^="missing:"]').length,
      markers: row.querySelectorAll('.target-marker, .generic-marker').length,
      baseline: !!row.querySelector('.baseline-indicator'),
    };
  });
  expect(before.mode).toBe('proportional');
  expect(before.composition).toBe('complete');
  expect(before.layers).toEqual(['component:0', 'component:1']);
  expect(before.styles[0]).toMatch(/clip-path:inset\(0 70% 0 0%/);
  expect(before.styles[1]).toMatch(/clip-path:inset\(0 0% 0 30%/);
  expect(before.primary).toContain('100');
  expect(before.missingIndicators).toBe(0);
  expect(before.markers).toBe(0);
  expect(before.baseline).toBe(false);

  const after = await page.evaluate(async () => {
    const card = window.__card;
    const rowBefore = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersBefore = [...rowBefore.querySelectorAll('.bar-paint-layer')];
    card.hass = { states: {
      'sensor.app': { state: '40', attributes: {} },
      'sensor.wired': { state: '70', attributes: {} },
    } };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const rowAfter = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const layersAfter = [...rowAfter.querySelectorAll('.bar-paint-layer')];
    return {
      rowSame: rowBefore === rowAfter,
      layersSame: layersBefore.every((layer, index) => layer === layersAfter[index]),
      primary: rowAfter.querySelector('.above-bar-label-value, .value-right')?.textContent.trim(),
      firstStyle: layersAfter[0]?.getAttribute('style'),
      composition: rowAfter.dataset.stackComposition,
    };
  });
  expect(after.rowSame).toBe(true);
  expect(after.layersSame).toBe(true);
  expect(after.primary).toContain('110');
  expect(after.firstStyle).not.toBe(before.styles[0]);
  expect(after.composition).toBe('complete');
});

scenario('proportional Available renders at the composition outer end', async ({ page, source }) => {
  await mountCard(page, source, {
    bar: { animated: false },
    stacks: [{
      name: 'Available first', mode: 'proportional',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Available', available: true },
        { name: 'Load', value: { fixed: 30 } },
      ],
    }],
  }, {});
  const result = await page.evaluate(() => {
    const row = window.__card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const style = id => row.querySelector(`[data-layer="${id}"]`)?.getAttribute('style') ?? '';
    const radii = ['', '0px', '3px', ''].map(radius => {
      row.style.setProperty('--sbcp-bar-radius', radius);
      return [...row.querySelectorAll('.bar-paint-layer')].map(node => getComputedStyle(node).clipPath);
    });
    return {
      radii,
      load: style('component:1'),
      available: style('available:0'),
      layers: [...row.querySelectorAll('.bar-paint-layer')].map(node => node.dataset.layer),
    };
  });
  expect(result.layers).toEqual(['component:1', 'available:0']);
  expect(result.load).toMatch(/clip-path:inset\(0 70% 0 0%/);
  expect(result.available).toMatch(/clip-path:inset\(0 0% 0 30%/);
  const [unset, square, small, restored] = result.radii;
  expect(unset[0]).toContain('round 6px 0px 0px 6px');
  expect(unset[1]).toContain('round 0px 6px 6px 0px');
  expect(square.every(clip => !clip.includes('round') && clip !== 'none')).toBe(true);
  expect(small).toEqual(unset.map(clip => clip.replaceAll('6px', '3px')));
  expect(restored).toEqual(unset);
});

scenario('proportional composition preserves missing indicators, overflow and display states', async ({ page, source }) => {
  await mountCard(page, source, {
    entities: [{ entity: 'sensor.row' }],
    stacks: [
      {
        name: 'Partial', mode: 'proportional', display: { quantity: 'capacity' },
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Known', value: { fixed: 30 } },
          { name: 'Missing', value: { entity: 'sensor.missing' } },
        ],
      },
      {
        name: 'Invalid', mode: 'proportional', display: { quantity: 'capacity' },
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Positive', value: { fixed: 60 } },
          { name: 'Negative', value: { fixed: -10 } },
        ],
      },
      {
        name: 'Empty', mode: 'proportional', display: { quantity: 'capacity' },
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [],
      },
      {
        name: 'Suppressed', mode: 'proportional', display: { quantity: 'capacity' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Energy', value: { entity: 'sensor.energy' } },
          { name: 'Power', value: { entity: 'sensor.power' } },
        ],
      },
      {
        name: 'Overflow', mode: 'proportional',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Load', value: { fixed: 80 } }],
      },
      {
        name: 'Reverse', mode: 'proportional', scale: { min: 0, max: 100, direction: 'reverse' },
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 50 }, negative: { fixed: 0 } },
        components: [{ name: 'Load', value: { fixed: 80 } }],
      },
      {
        name: 'Zero capacity', mode: 'proportional',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 0 }, negative: { fixed: 0 } },
        components: [{ name: 'Load', value: { fixed: 12 } }],
      },
      {
        name: 'Leading missing', mode: 'proportional',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Missing', value: { entity: 'sensor.missing_lead' } },
          { name: 'Known', value: { fixed: 30 } },
        ],
      },
      {
        name: 'No usable composition', mode: 'proportional',
        formatting: { unit: 'GB' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'Missing', value: { entity: 'sensor.missing' } }],
      },
      {
        name: 'Unknown capacity', mode: 'proportional',
        formatting: { unit: 'GB' },
        capacity: { positive: { entity: 'sensor.missing' } },
        components: [{ name: 'Load', value: { fixed: 35 } }],
      },
    ],
  }, {
    'sensor.row': state(50),
    'sensor.missing': state('unavailable'),
    'sensor.missing_lead': state('unavailable'),
    'sensor.energy': state(10, { unit_of_measurement: 'kWh' }),
    'sensor.power': state(5, { unit_of_measurement: 'kW' }),
  });
  const result = await page.evaluate(() => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('[data-bar-kind="stack"]')];
    const row = index => rows[index];
    const primary = element => {
      const value = element.querySelector('.above-bar-label-value, .value-right');
      const num = value.querySelector('.value-right-number') ?? value;
      if (num === value) return value.textContent.trim();
      return [num.textContent, value.querySelector('.unit')?.textContent]
        .filter(Boolean).join(' ');
    };
    const indicators = index => [...row(index).querySelectorAll('.bar-paint-layer[data-layer^="missing:"]')]
      .map(node => node.dataset.layer);
    return {
      composition: rows.map(r => r.dataset.stackComposition),
      indicators: [0, 1, 2, 3, 7, 8].map(indicators),
      primaries: rows.map(primary),
      overflow: rows.filter(element => element.dataset.stackOverflow === 'positive').map(element => element.dataset.barKey),
      noUsableLayers: row(8).querySelectorAll('.bar-paint-layer').length,
      noUsableWarning: card._diagnostics.warnings.some(warning =>
        warning.code === 'stacks.component.unavailable'
        && warning.path === 'stacks[8].components[0].value'),
      statusPills: card.shadowRoot.querySelectorAll('.stack-status').length,
      markers: card.shadowRoot.querySelectorAll('[data-bar-kind="stack"] .target-marker, [data-bar-kind="stack"] .generic-marker').length,
    };
  });
  expect(result.composition).toEqual(['partial', 'invalid', 'empty', 'suppressed', 'complete', 'complete', 'complete', 'partial', 'partial', 'complete']);
  expect(result.indicators).toEqual([['missing:1'], ['missing:1'], [], [], ['missing:0'], []]);
  expect(result.noUsableLayers).toBe(0);
  expect(result.noUsableWarning).toBe(true);
  expect(result.primaries).toEqual([
    '100 GB', '100 GB', '100 GB', '100', '80 / 50 GB', '80 / 50 GB',
    '12 / 0 GB', '? / 100 GB', '? / 100 GB', '35 / ? GB',
  ]);
  expect(result.overflow).toEqual(['stack:4', 'stack:5', 'stack:6']);
  expect(result.statusPills).toBe(0);
  expect(result.markers).toBe(0);
});

scenario('edge missing-data stripes remain visible inside overflow outlines', async ({ page, source }) => {
  const cases = [
    { direction: 'normal', overflow: false }, { direction: 'reverse', overflow: false },
    { direction: 'normal', overflow: true }, { direction: 'reverse', overflow: true },
  ];
  await mountCard(page, source, {
    layout: { height: 24, label: { position: 'off' } },
    stacks: cases.map(({ direction, overflow }) => ({
      mode: 'proportional', scale: { direction },
      capacity: { positive: { fixed: overflow ? 50 : 200 } },
      components: [
        { value: { entity: 'sensor.before' } },
        { value: { entity: 'sensor.missing' } },
        { value: { entity: 'sensor.after' } },
      ],
    })),
  }, { 'sensor.before': state(0), 'sensor.missing': state('unavailable'), 'sensor.after': state(100) });
  const measurements = await page.evaluate(async () => {
    const card = window.__card;
    const rows = [...card.shadowRoot.querySelectorAll('[data-bar-kind="stack"]')];
    const tracks = rows.map(row => row.querySelector('.bar-track'));
    const findStripe = track => track.querySelector('[data-layer="missing:1"]');
    const original = tracks.map(findStripe);
    const readings = [];
    for (const share of [0, 1, 25, 99, 100]) {
      const states = card._hass.states;
      card.hass = { ...card._hass, states: {
        ...states,
        'sensor.before': { ...states['sensor.before'], state: String(share) },
        'sensor.after': { ...states['sensor.after'], state: String(100 - share) },
      } };
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      for (const width of [44, 240]) {
        for (const [index, track] of tracks.entries()) {
          track.style.width = `${width}px`;
          const stripe = findStripe(track);
          const rect = stripe.getBoundingClientRect();
          readings.push({ share, width, index, left: rect.left - track.getBoundingClientRect().left,
            stripeWidth: rect.width, retained: stripe === original[index], overflow: rows[index].dataset.stackOverflow });
        }
      }
    }
    return readings;
  });
  const failures = [];
  for (const measurement of measurements) {
    const { share, width, index, left, stripeWidth, retained, overflow } = measurement;
    const fixture = cases[index];
    const inset = fixture.overflow ? 3 : 0;
    const center = width * (fixture.direction === 'reverse' ? 100 - share : share) / 100;
    const expected = Math.min(width - inset - 3, Math.max(inset, center - 1.5));
    if (Math.abs(left - expected) > 0.05 || stripeWidth !== 3 || !retained ||
        overflow !== (fixture.overflow ? 'positive' : 'unknown')) {
      failures.push({ ...measurement, direction: fixture.direction, expected });
    }
  }
  expect(failures).toEqual([]);
});

scenario('proportional Paint falls back when absolute anchors are unsupported', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const connection = {
      connected: true,
      addEventListener() {},
      removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: {
          absolute: { fill_style: 'bands', segments: [{ from: { fixed: 10 }, to: { fixed: 90 }, color: '#ff0000' }] },
          percentage: { fill_style: 'bands', segments: [{ from: '10%', to: '90%', color: '#00ff00' }] },
        } },
      }),
      subscribeEvents: async () => async () => {},
    };
    const config = {
      stacks: [{
        name: 'Paint', mode: 'proportional',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [
          { name: 'Absolute', value: { fixed: 30 }, paint: { preset: 'absolute' } },
          { name: 'Percentage', value: { fixed: 70 }, paint: { preset: 'percentage' } },
        ],
      }],
    };
    const card = await window.__sbcpRenderCard({ hass: { states: {}, connected: true, connection }, config });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const style = index => row.querySelector(`[data-layer="component:${index}"]`)?.getAttribute('style') ?? '';
    return {
      composition: row.dataset.stackComposition,
      absolute: style(0),
      percentage: style(1),
      warnings: card._diagnostics.warnings.map(warning => ({ code: warning.code, message: warning.message, path: warning.path })),
      messages: [...card.shadowRoot.querySelectorAll('.sbcp-message-explanation')].map(node => node.textContent),
      layers: row.querySelectorAll('.bar-paint-layer').length,
    };
  });
  expect(result.composition).toBe('complete');
  expect(result.layers).toBe(2);
  expect(result.absolute).not.toContain('#ff0000');
  expect(result.percentage).toMatch(/#00ff00|rgb\(0, 255, 0\)/);
  expect(result.warnings).toEqual(expect.arrayContaining([
    expect.objectContaining({
      code: 'paint_anchors_absolute_proportional',
      message: 'Use percentages for color band limits on proportional Stacks.',
      path: 'stacks[0].components[0].paint.segments',
    }),
  ]));
  expect(result.messages.some(message => message.includes(
    'Use percentages for color band limits on proportional Stacks.',
  ))).toBe(true);
});

scenario('proportional Paint fallback preserves a manual preset opt-out', async ({ page, source }) => {
  await page.goto(harness(source));
  const result = await page.evaluate(async () => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const connection = {
      connected: true,
      addEventListener() {},
      removeEventListener() {},
      sendMessagePromise: async () => ({
        sbcp_fragments: { paint_presets: {
          absolute: { fill_style: 'bands', segments: [{ from: { fixed: 10 }, to: { fixed: 90 }, color: '#ff0000' }] },
        } },
      }),
      subscribeEvents: async () => async () => {},
    };
    const config = {
      stacks: [{
        name: 'Paint', mode: 'proportional',
        paint: { preset: 'absolute', fill_style: 'solid', color: '#123456' },
        capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
        components: [{ name: 'Manual', value: { fixed: 50 }, paint: { preset: null } }],
      }],
    };
    const card = await window.__sbcpRenderCard({ hass: { states: {}, connected: true, connection }, config });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    return {
      layer: row.querySelector('[data-layer="component:0"]')?.getAttribute('style') ?? '',
      composition: row.dataset.stackComposition,
      warnings: card._diagnostics.warnings.map(warning => warning.code),
    };
  });
  expect(result.composition).toBe('complete');
  expect(result.layer).toMatch(/#123456|rgb\(18, 52, 86\)/);
  expect(result.warnings).toContain('paint_anchors_absolute_proportional');
});

scenario('proportional annotations create no work and the missing indicator stays clear of labels', async ({ page, source }) => {
  await mountCard(page, source, {
    layout: { height: 24, label: { position: 'left' } },
    target: { at: 70 },
    markers: [{ at: { entity: 'sensor.marker' } }],
    ranges: [{ start: 10, end: 20 }],
    stacks: [{
      name: 'Thin', mode: 'proportional', display: { quantity: 'capacity' },
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [
        { name: 'Known', value: { fixed: 30 } },
        { name: 'Unknown', value: { entity: 'sensor.unknown' } },
      ],
    }],
  }, {
    'sensor.unknown': state('unavailable'),
    'sensor.marker': state(25),
  });
  const result = await page.evaluate(async () => {
    const card = window.__card;
    const row = card.shadowRoot.querySelector('[data-bar-key="stack:0"]');
    const rect = element => element?.getBoundingClientRect();
    const overlaps = (a, b) => !!a && !!b && !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
    const indicator = row.querySelector('.bar-paint-layer[data-layer^="missing:"]');
    const label = row.querySelector('.label-left');
    const value = row.querySelector('.value-right');
    const before = {
      indicatorAtEnd: !!indicator && rect(indicator).right === rect(row.querySelector('.bar-track')).right,
      statusPills: row.querySelectorAll('.stack-status').length,
      overlapsLabel: overlaps(rect(indicator), rect(label)),
      overlapsValue: overlaps(rect(indicator), rect(value)),
    };
    const markers = row.querySelectorAll('.target-marker, .generic-marker, [class*="range"]').length;
    const warningCodes = card._diagnostics.warnings.map(warning => warning.code);
    const update = card._update;
    const unknownState = card._hass.states['sensor.unknown'];
    let updates = 0;
    card._update = function patched(...args) { updates += 1; return update.apply(this, args); };
    card.hass = { states: {
      'sensor.unknown': unknownState,
      'sensor.marker': { state: '80', attributes: {} },
    } };
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    card._update = update;
    return { before, markers, warningCodes, updates };
  });
  expect(result.before.indicatorAtEnd).toBe(true);
  expect(result.before.statusPills).toBe(0);
  expect(result.before.overlapsLabel).toBe(false);
  expect(result.before.overlapsValue).toBe(false);
  expect(result.markers).toBe(0);
  expect(result.warningCodes).toEqual(expect.arrayContaining([
    'stacks.proportional.target_not_applicable',
    'stacks.proportional.markers_not_applicable',
    'stacks.proportional.ranges_not_applicable',
  ]));
  expect(result.updates).toBe(0);

  const explanations = page.locator('.sbcp-message-explanation');
  expect(await explanations.allTextContents()).toEqual(['Component reading unavailable. The Stack total is unavailable.']);
  await page.evaluate(() => { window.__card.hass = { states: { 'sensor.unknown': { state: '5', attributes: {} } } }; });
  await expect(explanations).toHaveCount(0);

  await test.step('a malformed fixed Target preserves proportional content and its applicability message', async () => {
    await mountCard(page, source, { stacks: [{
      mode: 'proportional', target: { at: { fixed: { toString: 'example' } } },
      components: [{ name: 'Known', value: { fixed: 30 } }],
    }] }, {});
    const stack = page.locator('[data-bar-key="stack:0"]');
    await expect(stack.locator('.bar-paint-layer[data-layer="component:0"]')).toBeVisible();
    await expect(stack.locator('.target-marker, .generic-marker')).toHaveCount(0);
    const messages = page.locator('.sbcp-messages');
    await messages.locator('.sbcp-disclosure-toggle').click();
    const warning = messages.locator('.sbcp-message').filter({ hasText: 'Target markers are not applicable' });
    await expect(warning).toBeVisible();
    await expect(warning.locator('.sbcp-message-area')).toHaveText('stacks[0] · target');
  });
});

scenario('a stack palette refreshes on reconnect after a detached theme change', async ({ page, source }) => {
  await page.goto(harness(source));
  const config = {
    bar: { paint: { color: 'var(--accent-color, #4a9eff)' } },
    stacks: [{
      name: 'Theme', mode: 'actual',
      capacity: { positive: { fixed: 100 }, negative: { fixed: 0 } },
      components: [{ name: 'A', value: { fixed: 40 } }],
    }, {
      name: 'Named colours', mode: 'actual', scale: { min: 0, max: 100 },
      components: [{ value: { fixed: 100 }, paint: {
        fill_style: 'gradient', solid_fill: true, gradient_stops: [
          { pos: 0, color: 'red' }, { pos: 100, color: 'blue' },
        ],
      } }],
    }],
  };
  const result = await page.evaluate(async config => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const card = document.createElement('sensor-bar-card-plus');
    const mount = document.querySelector('#mount');
    const wrapper = document.createElement('div');
    wrapper.attachShadow({ mode: 'open' });
    const slot = document.createElement('slot');
    wrapper.shadowRoot.append(slot);
    wrapper.append(card);
    card.setConfig(config);
    card.hass = { states: {} };
    const layer = card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]');
    const detached = layer.getAttribute('style');
    mount.append(wrapper);
    // Theme styles can become available in the composed tree after the
    // connected callback runs, without changing an observed attribute.
    const localTheme = document.createElement('style');
    localTheme.textContent = '::slotted(*) { --accent-color: #00bb22; }';
    wrapper.shadowRoot.prepend(localTheme);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const before = layer.getAttribute('style');
    const namedBackground = card.shadowRoot
      .querySelector('[data-bar-key="stack:1"] [data-layer="component:0"]').style.backgroundImage;
    wrapper.style.setProperty('--accent-color', '#f0d010');
    await Promise.resolve();
    const framePending = card._themeFrame !== null;
    wrapper.remove();
    const stopped = card._themeFrame === null && card._themeObserver === null;
    localTheme.textContent = '::slotted(*) { --accent-color: #ff00ff; }';
    card.hass = { states: {} };
    mount.append(wrapper);
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const after = layer.getAttribute('style');
    const sameLayer = layer === card.shadowRoot.querySelector('[data-bar-key="stack:0"] [data-layer="component:0"]');
    const observer = !!card._themeObserver;
    return { detached, before, after, observer, framePending, stopped, sameLayer, namedBackground };
  }, config);
  expect.soft(result.before).not.toBe(result.detached);
  expect(result.before).toContain('oklch(');
  expect(result.after).toContain('oklch(');
  expect(result.after).not.toBe(result.before);
  expect(result.observer).toBe(true);
  expect(result.framePending).toBe(true);
  expect(result.stopped).toBe(true);
  expect(result.sameLayer).toBe(true);
  expect(result.namedBackground).toMatch(/rgb\(128,\s*0,\s*128\)/);
});

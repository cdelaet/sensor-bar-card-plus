const { test, expect } = require('./visual-test.cjs');
const { ensureDisclosureOpen } = require('./disclosure-test-utils.cjs');

async function mount(page, source, host, config = {}) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ host, config }) => {
    const runtimeTag = host === 'feature' ? 'sensor-bar-card-plus-feature' : 'sensor-bar-card-plus';
    await customElements.whenDefined(runtimeTag);
    const editor = await customElements.get(runtimeTag).getConfigElement();
    window.__numericEvents = [];
    editor.addEventListener('config-changed', event => {
      window.__numericEvents.push(structuredClone(event.detail.config));
      editor.setConfig(event.detail.config);
    });
    editor.setConfig({ ...config, ...(host === 'feature' ? { type: 'custom:sensor-bar-card-plus-feature' } : { entities: ['sensor.a'] }) });
    editor.context = { entity_id: 'sensor.a' }; editor.hass = { states: {} };
    document.querySelector('#mount').append(editor); await editor.updateComplete;
  }, { host, config });
  return page.locator(host === 'feature' ? 'sensor-bar-card-plus-feature-editor' : 'sensor-bar-card-plus-editor');
}
const saved = editor => editor.evaluate(el => structuredClone(el._draftConfig ?? el._config));

for (const source of ['src', 'dist']) for (const host of ['feature', 'standalone']) test(`Opacity steps from the effective value ${host} ${source}`, async ({ page }) => {
  const editor = await mount(page, source, host);
  async function checkSteps(id, hint, read) {
    const paint = editor.locator(id);
    await ensureDisclosureOpen(paint);
    const input = paint.locator('[data-paint-property="opacity"]');
    const before = await saved(editor);
    const events = await page.evaluate(() => window.__numericEvents.length);
    await input.click();
    await expect(input).toHaveValue('');
    await expect(input).toHaveAttribute('placeholder', String(hint));
    expect(await page.evaluate(() => window.__numericEvents.length)).toBe(events);
    const { width, height } = await input.boundingBox();
    // Hit the lower half of the native stepper inside the field's padding.
    await input.click({ position: { x: width - 18, y: height / 2 + 4 } });
    expect.soft(await input.inputValue(), 'native decrement').toBe(String(hint - 1));
    expect.soft(read(await saved(editor))).toBe(hint - 1);
    expect(await page.evaluate(() => window.__numericEvents.length)).toBe(events + 1);
    await input.fill('');
    await input.click({ position: { x: width - 18, y: height / 2 - 4 } });
    expect(read(await saved(editor))).toBe(Math.min(100, hint + 1));
    await input.fill('');
    await expect(input).toHaveAttribute('placeholder', String(hint));
    expect(read(await saved(editor))).toBeUndefined();
    await input.press('ArrowDown');
    expect.soft(await input.inputValue(), 'keyboard decrement').toBe(String(hint - 1));
    expect.soft(read(await saved(editor))).toBe(hint - 1);
    await input.press('ArrowDown');
    expect.soft(read(await saved(editor))).toBe(hint - 2);
    await input.fill('');
    await input.press('ArrowUp');
    expect.soft(read(await saved(editor))).toBe(Math.min(100, hint + 1));
    await input.fill('');
    await input.press('0');
    expect(read(await saved(editor))).toBe(0);
    await input.fill('');
    await input.press('1');
    expect(read(await saved(editor))).toBe(1);
    await input.fill('');
    await expect(input).toBeFocused();
    // The first scoped edit expands the Entity shorthand.
    expect(await saved(editor)).toEqual(id === '#entity-0-paint-editor'
      ? { ...before, entities: [{ entity: 'sensor.a' }] } : before);
  }
  await checkSteps('#card-paint-editor', 100, config => config.bar?.paint?.opacity);
  if (host === 'standalone') {
    await editor.locator('#bar-opacity').fill('50');
    await ensureDisclosureOpen(editor.locator('[data-action="toggle-entity-overrides"]'));
    await ensureDisclosureOpen(editor.locator('#entity-0-group-bar'));
    await checkSteps('#entity-0-paint-editor', 50, config => config.entities[0].bar?.paint?.opacity);
  }
});

for (const source of ['src', 'dist']) for (const host of ['feature', 'standalone']) test(`Reference numeric draft ${host} ${source}: backspace 50 to empty, echo and replace with 75`, async ({ page }) => {
  const editor = await mount(page, source, host);
  await ensureDisclosureOpen(editor.locator('#card-group-generic-markers'));
  await editor.getByRole('button', { name: 'Add reference marker', exact: true }).click();
  const row = editor.locator('.generic-marker-item').first();
  const input = row.locator('[data-kind="generic-marker-fixed"]');
  await expect(input).toHaveValue('50'); await input.focus(); await input.press('ArrowRight'); await input.press('ArrowRight');
  await input.press('Backspace'); await expect(input).toHaveValue('5');
  const before = await saved(editor), count = await page.evaluate(() => window.__numericEvents.length);
  await input.evaluate(node => window.__numericInput = node);
  await input.press('Backspace');
  await expect(input).toHaveValue(''); await expect(input).toBeFocused();
  await expect(row).toHaveAttribute('data-expanded', 'true');
  expect((await saved(editor)).markers[0]).toEqual({ ...before.markers[0], at: null }); expect(await page.evaluate(() => window.__numericEvents.length)).toBe(count + 1);
  expect(await input.evaluate(node => node === window.__numericInput)).toBe(true);
  await editor.evaluate(async el => { el.setConfig(el._draftConfig ?? el._config); el.hass = { states: {} }; await el.updateComplete; });
  await expect(input).toHaveValue(''); await expect(input).toBeFocused();
  await input.press('7'); await input.press('5'); await input.press('%'); await expect(input).toHaveValue('75%');
  expect((await saved(editor)).markers[0].at).toBe('75%');
  await input.focus(); await input.press('End');
  const length = (await input.inputValue()).length;
  for (let index = 0; index < length; index++) await input.press('Backspace');
  await echoAndRender(editor); await expect(input).toHaveValue(''); await expect(input).toBeFocused();
  const foreignEvents = await page.evaluate(() => window.__numericEvents.length);
  await editor.evaluate(async el => { el.setConfig({ ...(el._draftConfig ?? el._config), markers: [{ at: '35%' }] }); await el.updateComplete; });
  await expect(input).toHaveValue('35%');
  expect(await page.evaluate(() => window.__numericEvents.length)).toBe(foreignEvents);
});

for (const source of ['src', 'dist']) test(`Standalone Target/Baseline Value drafts ${source}: entity echoes preserve incomplete input and foreign config resets it`, async ({ page }) => {
  const editor = await mount(page, source, 'standalone', {
    target: { at: { entity: { id: 'sensor.target', attribute: 'limit' }, fixed: 30 } },
    baseline: { at: { entity: { id: 'sensor.baseline', attribute: 'reading' }, percent: 20 } },
  });
  await ensureDisclosureOpen(editor.locator('#card-group-marker-target'));
  await ensureDisclosureOpen(editor.locator('[data-action="toggle-entity-overrides"]'));
  await ensureDisclosureOpen(editor.locator('#entity-0-group-target'));
  await ensureDisclosureOpen(editor.locator('#card-group-entity-0-target-shared'));
  const targetValue = editor.locator('#entity-0-target-value');
  await expect(targetValue).toHaveValue(''); await expect(targetValue).toHaveAttribute('placeholder', '30');
  const beforeTarget = await saved(editor), targetEventCount = await page.evaluate(() => window.__numericEvents.length);
  await targetValue.fill('-'); await expect(targetValue).toBeFocused();
  expect(await saved(editor)).toEqual(beforeTarget);
  await echoAndRender(editor); await expect(targetValue).toHaveValue('-'); await expect(targetValue).toBeFocused();
  expect(await page.evaluate(() => window.__numericEvents.length)).toBe(targetEventCount);
  await targetValue.fill('35%');
  expect((await saved(editor)).entities[0].target.at).toEqual({ entity: { id: 'sensor.target', attribute: 'limit' }, percent: 35 });

  await ensureDisclosureOpen(editor.locator('#card-group-baseline'));
  await ensureDisclosureOpen(editor.locator('#entity-0-group-bar'));
  await ensureDisclosureOpen(editor.locator('#entity-0-group-baseline'));
  const baselineValue = editor.locator('#entity-0-baseline-value');
  await expect(baselineValue).toHaveValue(''); await expect(baselineValue).toHaveAttribute('placeholder', '20%');
  const beforeBaseline = await saved(editor), baselineEventCount = await page.evaluate(() => window.__numericEvents.length);
  await baselineValue.fill('.'); await expect(baselineValue).toBeFocused();
  expect(await saved(editor)).toEqual(beforeBaseline);
  await echoAndRender(editor); await expect(baselineValue).toHaveValue('.'); await expect(baselineValue).toBeFocused();
  expect(await page.evaluate(() => window.__numericEvents.length)).toBe(baselineEventCount);
  await baselineValue.fill('45');
  expect((await saved(editor)).entities[0].baseline.at).toEqual({ entity: { id: 'sensor.baseline', attribute: 'reading' }, fixed: 45 });

  await targetValue.fill('1e'); await expect(targetValue).toBeFocused();
  await editor.evaluate(async el => {
    el.setConfig({ entities: ['sensor.a'], target: { at: '65%' }, baseline: { at: 12 } });
    await el.updateComplete;
  });
  await expect(targetValue).toHaveValue(''); await expect(targetValue).toHaveAttribute('placeholder', '65%');
  expect((await saved(editor)).entities[0]).toBe('sensor.a');
});

const initial = {
  scale: { min: -100, max: 100 }, target: { at: { fixed: 30 }, label: { precision: 1 } },
  baseline: { at: { fixed: 20 } }, peak: { enabled: true, label: { precision: 1 } },
  floor: { enabled: true, label: { precision: 1 } }, formatting: { decimal: 2 },
  markers: [{ at: { fixed: 50 }, label: { precision: 1 } }],
  bar: { fill_style: 'bands', segments: [{ from: 0, to: 50, color: '#abc' }, { from: 50, to: 100, color: '#def' }], gradient_stops: [{ pos: 0, color: '#abc' }, { pos: 100, color: '#def' }] },
  future: { keep: true, unset: undefined },
};
async function echoAndRender(editor) {
  await editor.evaluate(async el => {
    el.setConfig(el._draftConfig ?? el._config); el.hass = { states: {} };
    await el.updateComplete;
    el._structureSignature = undefined; el._render();
  });
}
async function replaceNumber(editor, page, selector, value, read) {
  const input = editor.locator(selector);
  if (selector === '[data-kind="generic-marker-fixed"]') {
    await input.evaluate(el => { el.focus(); el.select(); }); await input.press('Backspace');
  }
  else await input.fill('');
  if (selector === '[data-kind="generic-marker-fixed"]') await expect(input).toHaveValue('');
  const before = await saved(editor), count = await page.evaluate(() => window.__numericEvents.length);
  await echoAndRender(editor);
  await expect(input).toHaveValue(''); await expect(input).toBeFocused();
  expect(await saved(editor)).toEqual(before); expect(await page.evaluate(() => window.__numericEvents.length)).toBe(count);
  await input.fill(value); expect(await editor.evaluate(read), selector).toBe(Number(value));
}
for (const source of ['src', 'dist']) for (const host of ['feature', 'standalone']) test(`Ordinary numeric drafts ${host} ${source}: fixed, Scale and precision survive echo/render and commit`, async ({ page }) => {
  const malformed = { fixed: { toString: 'unsupported' } };
  const editor = await mount(page, source, host, { ...initial, target: { at: malformed }, baseline: { at: malformed }, markers: [{ at: malformed }] });
  for (const selector of ['#target-value', '#baseline-value', '[data-kind="generic-marker-fixed"]']) {
    await expect(editor.locator(selector)).toHaveValue('');
  }
  expect((await saved(editor)).target.at).toEqual(malformed);
  expect((await saved(editor)).baseline.at).toEqual(malformed);
  expect((await saved(editor)).markers[0].at).toEqual(malformed);
  // Legacy scalar Baseline entity IDs are accepted by the runtime. Editing
  // a fallback must retain that primary source, including across a clear.
  await editor.evaluate(async el => {
    el.setConfig({ ...(el._draftConfig ?? el._config), baseline: 'sensor.origin' });
    await el.updateComplete;
  });
  await ensureDisclosureOpen(editor.locator('#card-group-baseline'));
  const baselineEntity = editor.locator('[data-kind="baseline-entity-source"]');
  const baselineValue = editor.locator('#baseline-value');
  await expect(baselineValue).toHaveValue('', { timeout: 1000 });
  await expect(baselineEntity).toHaveValue('sensor.origin', { timeout: 1000 });
  await baselineValue.fill('0');
  expect((await page.evaluate(() => window.__numericEvents.at(-1))).baseline.at).toEqual({ fixed: 0, entity: 'sensor.origin' });
  await baselineValue.fill('');
  expect((await page.evaluate(() => window.__numericEvents.at(-1))).baseline.at).toEqual({ entity: 'sensor.origin' });
  await expect(baselineEntity).toHaveValue('sensor.origin');
  await editor.evaluate(async (el, config) => {
    el.setConfig({ ...(el._draftConfig ?? el._config), ...config });
    await el.updateComplete;
  }, initial);
  for (const group of ['marker-target', 'marker-peak', 'marker-floor', 'baseline', 'generic-markers']) await ensureDisclosureOpen(editor.locator(`#card-group-${group}`));
  await editor.locator('.generic-marker-toggle').click();
  const cases = [
    ['#scale-min', '-75', el => el._createSectionContext().source({ type: 'card' }, 'min').fixed],
    ['#scale-max', '125', el => el._createSectionContext().source({ type: 'card' }, 'max').fixed],
    ['#target-value', '75', el => el._createSectionContext().source({ type: 'card' }, 'target').fixed],
    ['#baseline-value', '25', el => el._createSectionContext().source({ type: 'card' }, 'baseline').fixed],
    ['#formatting-decimal', '3', el => (el._draftConfig ?? el._config).formatting.decimal],
    ['#target-label-precision', '3', el => (el._draftConfig ?? el._config).target.label.precision],
    ['#peak-label-precision', '3', el => (el._draftConfig ?? el._config).peak.label.precision],
    ['#floor-label-precision', '3', el => (el._draftConfig ?? el._config).floor.label.precision],
    ['[data-kind="generic-marker-fixed"]', '75', el => (el._draftConfig ?? el._config).markers[0].at],
    ['[data-kind="generic-marker-label-precision"]', '3', el => (el._draftConfig ?? el._config).markers[0].label.precision],
  ];
  for (const [selector, value, read] of cases) {
    if (selector === '#target-value') await ensureDisclosureOpen(editor.locator('#card-group-target-shared'));
    if (selector === '#target-label-precision') await ensureDisclosureOpen(editor.locator('#card-group-target-labels'));
    await replaceNumber(editor, page, selector, value, read);
  }
  await editor.locator('[data-kind="generic-marker-entity"]').fill('sensor.reference');
  expect((await saved(editor)).markers[0].at).toEqual({ entity: 'sensor.reference', fixed: 75 });
  const input = editor.locator('#scale-min'); await input.fill('');
  const before = await saved(editor); await input.press('-');
  expect(await input.evaluate(el => el.validity.badInput)).toBe(true);
  expect(await saved(editor)).toEqual(before); await input.press('Tab'); expect(await saved(editor)).toEqual(before);
  // Genuine foreign replacement discards the owned empty/bad-input draft.
  await editor.evaluate(async el => { el.setConfig({ ...(el._draftConfig ?? el._config), scale: { min: 90, max: 100 } }); await el.updateComplete; });
  await expect(input).toHaveValue('90');
  expect((await saved(editor)).future).toEqual({ keep: true, unset: undefined });
});

for (const source of ['src', 'dist']) test(`Standalone numeric drafts ${source}: Layout and entity overrides use the same rule`, async ({ page }) => {
  const editor = await mount(page, source, 'standalone', { ...initial, layout: { height: 32, label: { position: 'hero', width: 160 }, hero: { value_size: 80 } } });
  const config = await saved(editor);
  const height = editor.locator('#layout-height');
  const malformed = { ...config, layout: { ...config.layout, height: '0x25', hero: { value_size: 999 } } };
  await editor.evaluate(async (el, next) => { el.setConfig(next); await el.updateComplete; }, malformed);
  const hero = editor.locator('#layout-hero-value-size');
  await expect(hero).toHaveValue('999');
  await hero.dispatchEvent('change');
  expect(await saved(editor)).toEqual(malformed);
  expect(await height.evaluate(input => [input.defaultValue, input.value, input.validity.badInput])).toEqual(['0x25', '', false]);
  await height.focus();
  await height.blur();
  await height.dispatchEvent('change');
  expect(await saved(editor)).toEqual(malformed);
  expect(await page.evaluate(() => window.__numericEvents)).toEqual([]);
  await hero.fill('120');
  expect((await saved(editor)).layout.hero.value_size).toBe(112);
  await editor.evaluate(async (el, next) => { el.setConfig(next); await el.updateComplete; }, config);
  for (const [selector, value, read] of [
    ['#layout-height', '36', el => el._draftConfig.layout.height],
    ['#layout-label-width', '180', el => el._draftConfig.layout.label.width],
    ['#layout-hero-value-size', '44', el => el._draftConfig.layout.hero.value_size],
  ]) await replaceNumber(editor, page, selector, value, read);
  await editor.locator('[data-action="toggle-entity-overrides"]').click();
  await ensureDisclosureOpen(editor.locator('#entity-0-group-scale'));
  await replaceNumber(editor, page, '#entity-0-min', '-25', el => el._createSectionContext().source({ type: 'entity', index: 0 }, 'min').fixed);
  await ensureDisclosureOpen(editor.locator('#entity-0-group-formatting'));
  await replaceNumber(editor, page, '#entity-0-formatting-decimal', '4', el => el._draftConfig.entities[0].formatting.decimal);
  // An intentional blank blur retains established inheritance cleanup.
  const decimal = editor.locator('#entity-0-formatting-decimal'); await decimal.press('Tab'); await decimal.fill(''); await decimal.press('Tab');
  expect((await saved(editor)).entities[0].formatting).toBeUndefined();
});

for (const source of ['src', 'dist']) test(`Built-in direct Values ${source}: percentage drafts, explicit clear and foreign replacement`, async ({ page }) => {
  const editor = await mount(page, source, 'feature', initial);
  const scaleEntity = editor.locator('[data-kind="scale-min-entity-source"]');
  await scaleEntity.evaluate(node => { window.__tileScaleEntity = node; });
  await scaleEntity.fill('sensor.first');
  const scaleAttribute = editor.locator('[data-kind="scale-min-attribute"]');
  await expect(scaleAttribute).toBeVisible();
  expect(await scaleEntity.evaluate(node => node === window.__tileScaleEntity)).toBe(true);
  await scaleAttribute.fill('low');
  expect((await page.evaluate(() => window.__numericEvents.at(-1))).scale.min.entity).toEqual({ id: 'sensor.first', attribute: 'low' });
  await scaleEntity.fill('');
  await expect(scaleAttribute).toHaveCount(0);
  await expect(scaleEntity).toBeFocused();
  for (const [key, group] of [['target', 'marker-target'], ['baseline', 'baseline']]) {
    await ensureDisclosureOpen(editor.locator(`#card-group-${group}`));
    if (key === 'target') await ensureDisclosureOpen(editor.locator('#card-group-target-shared'));
    const input = editor.locator(`#${key}-value`);
    const cleared = await saved(editor);
    delete cleared[key].at;
    if (!Object.keys(cleared[key]).length) delete cleared[key];
    const events = () => page.evaluate(() => window.__numericEvents);
    const clear = async () => {
      const count = (await events()).length;
      await input.fill('');
      expect(await saved(editor)).toEqual(cleared);
      expect((await events()).slice(count)).toEqual([cleared]);
    };
    await clear(); await echoAndRender(editor);
    expect(await saved(editor)).toEqual(cleared); await expect(input).toHaveValue(''); await expect(input).toBeFocused();
    await input.fill('75%'); expect((await saved(editor))[key].at).toBe('75%');
    await input.fill('101%'); await echoAndRender(editor);
    expect((await saved(editor))[key].at).toBe('75%'); await expect(input).toHaveValue('101%');
    await clear();
    const count = (await events()).length;
    await input.press('Tab');
    expect((await events()).length).toBe(count);
    await editor.evaluate(async (el, key) => { el.setConfig({ ...(el._draftConfig ?? el._config), [key]: { at: '0%' } }); await el.updateComplete; }, key);
    await expect(input).toHaveValue('0%');
  }
});

for (const source of ['src', 'dist']) for (const host of ['feature', 'standalone']) test(`Palette numeric drafts ${host} ${source}: invalid boundary, Auto end and Gradient position`, async ({ page }) => {
  const editor = await mount(page, source, host, initial);
  await ensureDisclosureOpen(editor.locator('#card-paint-editor'));
  await ensureDisclosureOpen(editor.locator('#card-group-segments')); const from = editor.locator('[data-kind="segment-from"]').first();
  for (const value of ['', '-', '.', '-.']) {
    const before = await saved(editor), count = await page.evaluate(() => window.__numericEvents.length);
    await from.fill(value); await from.press('Tab'); await echoAndRender(editor);
    expect(await saved(editor)).toEqual(before); expect(await page.evaluate(() => window.__numericEvents.length)).toBe(count); await expect(from).toHaveValue(value);
  }
  await from.fill('-10'); await from.press('Tab'); expect((await saved(editor)).bar.paint.segments[0].from).toBe(-10);
  const to = editor.locator('[data-kind="segment-to"]').last(), beforeEnd = await saved(editor);
  await to.fill('');
  if (host === 'feature') expect((await saved(editor)).bar.paint.segments[1].to).toBeUndefined();
  else expect(await saved(editor)).toEqual(beforeEnd);
  await to.press('Tab');
  if (host === 'feature') expect((await saved(editor)).bar.paint.segments[1].to).toBeUndefined();
  else expect(await saved(editor)).toEqual(beforeEnd);
  await editor.locator('#bar-fill-style').selectOption('gradient'); await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
  const pos = editor.locator('[data-kind="gradient-pos"]').first(), beforePos = await saved(editor);
  await pos.fill(''); await pos.press('Tab'); await echoAndRender(editor); await expect(pos).toHaveValue(''); expect(await saved(editor)).toEqual(beforePos);
  await pos.fill('25'); await pos.press('Tab'); expect((await saved(editor)).bar.paint.gradient_stops[0].pos).toBe(25);
});

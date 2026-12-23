const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { expandFeatureGroups, featureGroup } = require('./feature-editor-test-utils.cjs');
const { test, expect } = require('./visual-test.cjs');
const { snapshotName } = require('./snapshot-name.cjs');
const { ensureDisclosureOpen } = require('./disclosure-test-utils.cjs');
const { mount: mountWithRuntime } = require('./target-test-utils.cjs');
async function mount(page, source, width) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async width => {
    await customElements.whenDefined('sensor-bar-card-plus-feature');
    const editor = await customElements.get('sensor-bar-card-plus-feature').getConfigElement();
    const config = { type: 'custom:sensor-bar-card-plus-feature', future: { keep: true }, target: { at: '80%' }, markers: [{ at: 25 }],
      bar: { fill_style: 'gradient', animated: false, needle: true,
        segments: [{ from: 60, to: 100, color: 'red' }, { from: 0, to: 60, color: 'blue' }], gradient_stops: [{ pos: 100, color: 'red' }, { pos: 0, color: 'blue' }],
      },
      baseline: { enabled: false, at: { entity: 'sensor.b', value: 20, future: { keep: true } }, above: { color: 'red', future: true }, below: { color: 'blue', future: true }, future: { keep: true } },
    };
    window.__physicalOriginal = structuredClone(config); window.__physicalEvents = [];
    editor.addEventListener('config-changed', event => { window.__physicalEvents.push(structuredClone(event.detail.config)); editor.setConfig(event.detail.config); });
    editor.setConfig(config); editor.context = { entity_id: 'sensor.a' }; editor.hass = { states: {} };
    document.querySelector('#mount').style.width = `${width}px`; document.querySelector('#mount').append(editor); await editor.updateComplete;
  }, width);
  const editor = page.locator('sensor-bar-card-plus-feature-editor');
  await expandFeatureGroups(editor);
  return editor;
}
const saved = editor => editor.evaluate(el => structuredClone(el._config));
for (const source of ['src', 'dist']) for (const width of [360, 240]) test(`Feature Needle/Baseline ${width}px (${source}): precedence, raw preservation, focus and echo`, async ({ page }) => {
  const editor = await mount(page, source, width);
  const original = await page.evaluate(() => window.__physicalOriginal);
  expect(await saved(editor)).toEqual(original); expect(await page.evaluate(() => window.__physicalEvents)).toHaveLength(0);
  for (const name of ['Needle', 'Baseline']) {
    await expectEditorLayout(name === 'Baseline' ? featureGroup(editor, 'baseline') : editor.locator('.inline-row').filter({ has: page.locator('#bar-needle-mode') }), expect);
  }
  expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(featureGroup(editor, 'baseline')).toHaveAttribute('data-expanded', 'true');
  await editor.locator('#baseline-show').check();
  expect((await saved(editor)).bar.needle).toBe(true);
  const fallback = editor.locator('#baseline-value');
  await fallback.evaluate(node => { window.__physicalFallbackNode = node; });
  await fallback.fill('30'); await expect(fallback).toBeFocused();
  expect(await fallback.evaluate(node => node === window.__physicalFallbackNode)).toBe(true);
  expect((await saved(editor)).baseline.at).toEqual({ ...original.baseline.at, value: 30 });
  await editor.getByLabel('Baseline entity', { exact: true }).fill('sensor.changed');
  await expect(editor.getByLabel('Baseline entity', { exact: true })).toBeFocused();
  await editor.locator('#bar-needle-mode').uncheck();
  const baseline = (await saved(editor)).baseline;
  expect((await saved(editor)).bar.needle).toBe(false);
  await editor.locator('#bar-needle-color').evaluate(el => { el.value = '#334455'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  expect((await saved(editor)).bar.needle).toEqual({ show: false, color: '#334455' });
  await editor.locator('#bar-needle-mode').check();
  expect((await saved(editor)).baseline).toEqual(baseline);
  expect((await saved(editor)).bar.needle).toEqual({ show: true, color: '#334455' });
  await ensureDisclosureOpen(editor.locator('#baseline-above-paint-editor'));
  await ensureDisclosureOpen(editor.locator('#baseline-below-paint-editor'));
  const above = editor.locator('[data-field="baseline-above-paint-color-text-fallback"]');
  await above.fill('var(--accent-color)'); await expect(above).toBeFocused();
  await editor.locator('#baseline-above-paint-enabled').uncheck();
  expect((await saved(editor)).baseline.above).toEqual({ paint: null, future: true });
  await editor.locator('#baseline-above-paint-enabled').check();
  expect((await saved(editor)).baseline.above).toEqual({ paint: {}, future: true });
  await editor.locator('[data-field="baseline-below-paint-color-text-fallback"]').fill('var(--primary-color)');
  await editor.locator('#baseline-show').uncheck();
  const count = await page.evaluate(() => window.__physicalEvents.length);
  const before = await saved(editor);
  await editor.evaluate(el => { el.context = { entity_id: 'sensor.changed_parent' }; el.hass = { states: {} }; el.setConfig(el._config); });
  expect(await saved(editor)).toEqual(before); expect(await page.evaluate(() => window.__physicalEvents.length)).toBe(count);
  expect(before.bar.segments).toEqual(original.bar.segments); expect(before.bar.gradient_stops).toEqual(original.bar.gradient_stops);
  expect(before.markers).toEqual(original.markers); expect(before.target).toEqual(original.target); expect(before.future).toEqual(original.future);
  await fallback.fill(''); await editor.getByLabel('Baseline entity', { exact: true }).fill('');
  expect((await saved(editor)).baseline.at).toEqual({ future: { keep: true } });
  await editor.getByRole('button', { name: 'Remove Baseline', exact: true }).click();
  expect((await saved(editor)).baseline).toBeUndefined(); expect((await saved(editor)).bar.needle).toEqual(before.bar.needle);
  await editor.locator('#baseline-show').check(); await fallback.fill('40');
  expect((await saved(editor)).baseline).toEqual({ at: { fixed: 40 } });
  expect((await saved(editor)).bar.needle).toEqual(before.bar.needle);
});
for (const source of ['src', 'dist']) test(`Feature percentage Baseline and HA picker (${source})`, async ({ page }) => {
  await page.addInitScript(() => { customElements.define('ha-entity-picker', class extends HTMLElement {}); });
  const { editor, runtime } = await mountWithRuntime(page, source, 'Feature', {
    scale: { min: 0, max: 200 }, baseline: 20,
    bar: { animated: false, needle: { show: false, color: 'var(--accent-color)', future: { keep: true } } },
  });
  await expandFeatureGroups(editor, ['baseline']);
  const value = editor.locator('#baseline-value');
  const marker = runtime.locator('.baseline-indicator');
  const position = () => marker.evaluate(node => node.style.left);
  const events = () => page.evaluate(() => window.__targetEvents);
  const original = await page.evaluate(() => window.__targetConfig);
  const extent = editor.locator('#bar-needle-fill-extent');
  await expect(extent).toBeHidden();
  await expect(value).toHaveValue('20');
  expect(await position()).toBe('10%');
  expect(await events()).toEqual([]);

  await value.fill('25%');
  await expect(value).toBeFocused();
  const expected = [{ ...original, baseline: { at: '25%' } }];
  expect({ events: await events(), position: await position() }).toEqual({ events: expected, position: '25%' });
  await value.press('Tab');
  expect(await events()).toEqual(expected);

  await value.fill('40');
  expect(await position()).toBe('20%');
  await value.fill('');
  const { baseline, ...cleared } = original;
  expect((await events()).slice(1)).toEqual([{ ...original, baseline: { at: 40 } }, cleared]);

  await page.evaluate(() => window.__replaceTarget({
    ...window.__targetConfig, baseline: { enabled: false, at: '50%' },
  }));
  await expect(value).toHaveValue('50%');
  await expect(editor.locator('#baseline-source-mode')).toHaveCount(0);
  await expect(editor.locator('#baseline-percent')).toHaveCount(0);
  await editor.locator('#baseline-show').check();
  expect(await position()).toBe('50%');
  await editor.locator('#bar-needle-mode').check();
  await editor.locator('[data-field="bar-needle-color-text-fallback"]').fill('red');
  await expect(editor.locator('[data-field="bar-needle-color-text-fallback"]')).toBeFocused();
  expect((await saved(editor)).baseline.at).toBe('50%');
  const picker = editor.locator('ha-entity-picker[data-kind="baseline-entity-source"]');
  await picker.evaluate(el => { el.dispatchEvent(new CustomEvent('value-changed', { bubbles: true, composed: true, detail: { value: 'sensor.c' } })); });
  expect((await saved(editor)).baseline.at).toEqual({ percent: 50, entity: 'sensor.c' });
  await value.fill('42.5%'); expect((await saved(editor)).baseline.at).toEqual({ percent: 42.5, entity: 'sensor.c' });
  await value.fill('30'); expect((await saved(editor)).baseline.at).toEqual({ fixed: 30, entity: 'sensor.c' });
  await picker.evaluate(el => { el.dispatchEvent(new CustomEvent('value-changed', { bubbles: true, composed: true, detail: { value: '' } })); });
  expect((await saved(editor)).baseline.at).toEqual({ fixed: 30 });
  await expect(extent).toHaveValue('full');
  await extent.selectOption('value');
  expect((await saved(editor)).bar.needle).toEqual({ show: true, color: 'red', fill_extent: 'value', future: { keep: true } });
  await expect(runtime.locator('.needle-marker')).toHaveCount(0);
  await editor.locator('#baseline-show').uncheck();
  await expect(runtime.locator('.needle-marker')).toBeVisible();
  await expect(runtime.locator('.bar-fill-reveal')).toHaveCSS('clip-path', /60%/);
  await extent.selectOption('full');
  await expect(runtime.locator('.bar-fill-reveal')).not.toHaveCSS('clip-path', /60%/);
  await page.evaluate(original => window.__replaceTarget(original), original);
  await expect(extent).toBeHidden();
  expect(await saved(editor)).toEqual(original);
});

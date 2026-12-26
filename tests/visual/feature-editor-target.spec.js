const { expectEditorLayout } = require('./editor-visual-assertions.cjs');
const { expandFeatureGroups, featureGroup } = require('./feature-editor-test-utils.cjs');
const { test, expect } = require('./visual-test.cjs');
const { snapshotName } = require('./snapshot-name.cjs');
const { openTarget } = require('./target-test-utils.cjs');
const { ensureDisclosureOpen } = require('./disclosure-test-utils.cjs');
async function mount(page, source, width, percentage = false) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ width, percentage }) => {
    await customElements.whenDefined('sensor-bar-card-plus-feature');
    const editor = await customElements.get('sensor-bar-card-plus-feature').getConfigElement();
    const config = { type: 'custom:sensor-bar-card-plus-feature', future: { keep: true },
      target: { at: percentage ? '70%' : { entity: 'sensor.t', value: 70, future: true }, color: 'red', shape: 'triangle', direction: 'outward',
        label: { show: true, text: 'Target energy', show_value: true, show_unit: true, precision: 1, entity: 'sensor.unsupported', future: true },
        when_exceeded: { fill_color: 'var(--accent-color)', future: true }, future: true },
      baseline: { at: '50%', above: { color: 'red' } }, peak: { enabled: true }, floor: { enabled: true }, markers: [{ at: 25, future: true }],
      bar: { fill_style: 'gradient', needle: true, animated: false, segments: [{ from: 50, color: 'red' }, { from: 0, color: 'blue' }], gradient_stops: [{ pos: 100, color: 'red' }, { pos: 0, color: 'blue' }] } };
    window.__targetOriginal = structuredClone(config); window.__targetEvents = [];
    editor.addEventListener('config-changed', event => { window.__targetEvents.push(structuredClone(event.detail.config)); editor.setConfig(event.detail.config); });
    editor.setConfig(config); editor.context = { entity_id: 'sensor.a' }; editor.hass = { states: {} };
    document.querySelector('#mount').style.width = `${width}px`; document.querySelector('#mount').append(editor); await editor.updateComplete;
  }, { width, percentage });
  const editor = page.locator('sensor-bar-card-plus-feature-editor');
  await expandFeatureGroups(editor);
  return editor;
}
const saved = editor => editor.evaluate(el => structuredClone(el._config));
for (const source of ['src', 'dist']) for (const width of [360, 240]) test(`Feature Target ${width}px (${source}): fields, preservation, focus and echo`, async ({ page }) => {
  const editor = await mount(page, source, width), original = await page.evaluate(() => window.__targetOriginal);
  expect(await page.evaluate(() => window.__targetEvents)).toHaveLength(0);
  const section = featureGroup(editor, 'marker-target');
  await expectEditorLayout(section, expect);
  expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(section.locator('#target-direction option')).toHaveText(['Inward', 'Outward']);
  expect(await section.locator('#target-direction option').evaluateAll(options => options.map(option => option.value)))
    .toEqual(['inward', 'outward']);
  await expect(section.locator('#target-direction')).toHaveValue('outward');
  await expect(section.locator('#target-shape option')).toHaveText(['diamond', 'triangle']);
  await editor.locator('#target-show').check();
  await editor.locator('#target-shape').selectOption('diamond'); await editor.locator('#target-direction').selectOption('inward');
  expect((await saved(editor)).target.direction).toBe('inward');
  for (const side of ['above', 'below']) {
    const direction = editor.locator(`#target-${side}-direction`);
    await expect(direction).toHaveValue('inherit');
    await expect(direction.locator('option')).toHaveText(['Inherit (inward)', 'Inward', 'Outward']);
  }
  await editor.locator('[data-field="target-color-text-fallback"]').fill('var(--primary-color)');
  await expect(editor.locator('[data-field="target-color-text-fallback"]')).toBeFocused();
  const fallback = editor.locator('#target-value'); await fallback.evaluate(node => { window.__targetFallbackNode = node; });
  const count = await page.evaluate(() => window.__targetEvents.length);
  await fallback.fill('75'); await expect(fallback).toBeFocused();
  expect(await page.evaluate(() => window.__targetEvents.length)).toBe(count + 1);
  expect(await fallback.evaluate(node => node === window.__targetFallbackNode)).toBe(true);
  await editor.getByLabel('Target entity', { exact: true }).fill('sensor.changed');
  const label = editor.locator('#target-label-text'); await label.evaluate(node => { window.__targetLabelNode = node; });
  await label.fill('Goal energy'); await expect(label).toBeFocused(); expect(await label.evaluate(node => node === window.__targetLabelNode)).toBe(true);
  await editor.locator('#target-label-show').uncheck(); await editor.locator('#target-label-show-value').uncheck(); await editor.locator('#target-label-show-unit').uncheck();
  await editor.locator('#target-label-precision').fill('2'); await expect(editor.locator('#target-label-precision')).toBeFocused();
  const edited = await saved(editor);
  expect(edited.target.label).toEqual({ ...original.target.label, text: 'Goal energy', show: false, show_value: false, show_unit: false, precision: 2 });
  expect(edited.target.at).toEqual({ value: 75, entity: 'sensor.changed', future: true });
  expect(edited.target.future).toBe(true);
  await openTarget(editor, 'Feature', ['above']);
  const paint = editor.locator('#target-above-paint-editor');
  await ensureDisclosureOpen(paint);
  await paint.getByLabel('Enable Paint', { exact: true }).uncheck();
  expect((await saved(editor)).target.when_exceeded).toEqual({ future: true });
  expect((await saved(editor)).target.when_above.paint).toBeNull();
  await paint.getByLabel('Enable Paint', { exact: true }).check();
  await paint.locator('[data-field="target-above-paint-color-text-fallback"]').fill('#334455');
  expect((await saved(editor)).target.when_above.paint).toEqual({ color: '#334455' });
  await expect(editor.locator('#target-above-fill-enabled')).toHaveCount(0);
  await editor.locator('#target-show').uncheck();
  const before = await saved(editor);
  for (const key of ['baseline', 'bar', 'peak', 'floor', 'markers', 'future']) expect(before[key]).toEqual(original[key]);
  await editor.locator('#bar-needle-mode').uncheck(); await editor.locator('#baseline-show').check();
  await editor.locator('#bar-fill-style').selectOption('bands'); await editor.locator('#bar-color').evaluate(el => { el.value = '#445566'; el.dispatchEvent(new Event('input', { bubbles: true })); });
  expect((await saved(editor)).target).toEqual(before.target);
  const echoCount = await page.evaluate(() => window.__targetEvents.length);
  await editor.evaluate(el => { el.context = { entity_id: 'sensor.changed_parent' }; el.hass = { states: {} }; el.setConfig(el._config); });
  expect(await page.evaluate(() => window.__targetEvents.length)).toBe(echoCount); expect((await saved(editor)).target).toEqual(before.target);
  expect((await saved(editor)).entity).toBeUndefined();
  await fallback.fill(''); await editor.getByLabel('Target entity', { exact: true }).fill('');
  expect((await saved(editor)).target.at).toEqual({ future: true });
});
for (const source of ['src', 'dist']) test(`Feature Target percentage and HA picker (${source})`, async ({ page }) => {
  await page.addInitScript(() => { customElements.define('ha-entity-picker', class extends HTMLElement {}); });
  const editor = await mount(page, source, 240, true);
  const value = editor.locator('#target-value'); await expect(value).toHaveValue('70%'); await expect(editor.locator('#target-source-mode')).toHaveCount(0); await expect(editor.locator('#target-percent')).toHaveCount(0);
  await expect(editor.locator('[data-kind="target-label-entity"]')).toHaveCount(0);
  await editor.locator('#target-label-text').fill('Percentage goal'); await editor.locator('#target-show').check();
  await editor.locator('#formatting-unit').fill('W'); expect((await saved(editor)).target.at).toBe('70%');
  const picker = editor.locator('ha-entity-picker[data-kind="target-entity-source"]');
  await picker.evaluate(el => { el.dispatchEvent(new CustomEvent('value-changed', { bubbles: true, composed: true, detail: { value: 'sensor.changed' } })); });
  expect((await saved(editor)).target.at).toEqual({ percent: 70, entity: 'sensor.changed' });
  await value.fill('25%'); expect((await saved(editor)).target.at).toEqual({ percent: 25, entity: 'sensor.changed' });
  await value.fill('25'); expect((await saved(editor)).target.at).toEqual({ fixed: 25, entity: 'sensor.changed' });
  await picker.evaluate(el => { el.dispatchEvent(new CustomEvent('value-changed', { bubbles: true, composed: true, detail: { value: undefined } })); });
  expect((await saved(editor)).target.at).toEqual({ fixed: 25 });
  expect((await saved(editor)).target.label.entity).toBe('sensor.unsupported');
});

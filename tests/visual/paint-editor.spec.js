const { expectEditorLayout, expectInherited, expectFillHint } = require('./editor-visual-assertions.cjs');
const { test, expect } = require('./visual-test.cjs');
const { snapshotName } = require('./snapshot-name.cjs');
const { PNG } = require('playwright-core/lib/utilsBundle');
const { ensureDisclosureOpen } = require('./disclosure-test-utils.cjs');

async function expandEntityBar(editor, index = 0) {
  const shell = editor.locator(`[data-entity-shell-index="${index}"]`);
  await ensureDisclosureOpen(shell.locator('[data-action="toggle-bar"]'));
  await ensureDisclosureOpen(shell.locator('[data-action="toggle-entity-overrides"]'));
  await ensureDisclosureOpen(shell.locator(`#entity-${index}-group-bar`));
}

async function openEntityPalette(editor, index, group) {
  await expandEntityBar(editor, index);
  await ensureDisclosureOpen(editor.locator(`#entity-${index}-paint-editor`));
  await ensureDisclosureOpen(editor.locator(`#entity-${index}-group-${group}`));
}

async function mount(page, host, source, width = 360) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ host, width }) => {
    const tag = host === 'Card' ? 'sensor-bar-card-plus' : 'sensor-bar-card-plus-feature';
    await customElements.whenDefined(tag);
    const editor = await customElements.get(tag).getConfigElement();
    const config = { extra: { keep: true }, bar: { fill_style: 'bands', color: '#123456', solid_fill: false,
      segments: [{ from: '0%', to: '100%', color: '#abcdef' }],
      gradient_stops: [{ pos: 0, color: '#123456' }, { pos: 100, color: '#abcdef' }], future: true } };
    if (host === 'Card') config.entities = ['sensor.power'];
    else config.type = 'custom:sensor-bar-card-plus-feature';
    window.__paintOriginal = structuredClone(config); window.__paintEvents = [];
    editor.addEventListener('config-changed', event => {
      window.__paintEvents.push(structuredClone(event.detail.config)); editor.setConfig(event.detail.config);
    });
    editor.setConfig(config);
    editor.hass = { states: {} };
    if (host !== 'Card') editor.context = { entity_id: 'sensor.power' };
    document.querySelector('#mount').style.width = `${width}px`;
    document.querySelector('#mount').append(editor);
    await editor.updateComplete;
  }, { host, width });
  return page.locator(host === 'Card' ? 'sensor-bar-card-plus-editor' : 'sensor-bar-card-plus-feature-editor');
}
async function mountWithPaintPresets(page, host, source, presets, config = { bar: { paint: {} } }, width = 300) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ host, presets, config, width }) => {
    const tag = host === 'Card' ? 'sensor-bar-card-plus' : 'sensor-bar-card-plus-feature';
    await customElements.whenDefined(tag);
    const editor = await customElements.get(tag).getConfigElement();
    let dashboard = { sbcp_fragments: { paint_presets: presets } };
    let listener;
    const connection = {
      sendMessagePromise: async () => structuredClone(dashboard),
      subscribeEvents: async callback => { listener = callback; return async () => { listener = null; }; },
      addEventListener() {}, removeEventListener() {},
    };
    window.__paintEvents = [];
    window.__updatePaintRegistry = async next => {
      dashboard = { sbcp_fragments: { paint_presets: next } };
      listener?.({ event_type: 'lovelace_updated' });
    };
    editor.addEventListener('config-changed', event => {
      window.__paintEvents.push(structuredClone(event.detail.config));
      editor.setConfig(event.detail.config);
    });
    editor.setConfig(structuredClone(config));
    editor.hass = { states: {}, connection };
    if (host !== 'Card') editor.context = { entity_id: 'sensor.power' };
    document.querySelector('#mount').style.width = `${width}px`;
    document.querySelector('#mount').append(editor);
    await editor.updateComplete;
  }, { host, presets, config, width });
  return page.locator(host === 'Card' ? 'sensor-bar-card-plus-editor' : 'sensor-bar-card-plus-feature-editor');
}
const saved = editor => editor.evaluate(el => structuredClone(el._draftConfig ?? el._config));
const paintEvents = page => page.evaluate(() => window.__paintEvents);
const withPalette = (config, property, rows) => ({
  ...config, bar: { ...config.bar, paint: { ...config.bar.paint, [property]: rows } },
});
// Preset edits copy resolved rows. Only the edited coordinate is new input.
const percent = value => ({ fixed: null, entity: null, percent: value });
const presetSegment = (from, to, color) => ({ from, to, color, label: null });
const gradientStops = middle => [
  { pos: 0, color: '#aa0000' }, { pos: middle, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
];

async function replaceAuthoredPalette(editor, config, property, rows) {
  const replacement = withPalette(config, property, rows);
  await editor.evaluate(async (el, next) => {
    el.setConfig(next);
    await el.updateComplete;
  }, replacement);
  return replacement;
}

async function expectStaleEventsIgnored(editor, node, replacement, events) {
  const check = async () => {
    expect(await saved(editor)).toEqual(replacement);
    expect(await paintEvents(editor.page())).toEqual(events);
  };
  await check();
  for (const type of ['keydown', 'change', 'blur']) {
    await editor.evaluate((el, { input, type }) => {
      const event = { type, target: input, key: 'Enter', preventDefault() {}, stopPropagation() {} };
      if (type === 'blur') input.blur();
      else if (type === 'keydown' && el._handleKeydown) el._handleKeydown(event);
      else if (type === 'change' && el._handleChange) el._handleChange(event);
      else el._handleField(event);
    }, { input: node, type });
    await check();
  }
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} preserves legacy color-only Solid inference after toggling Solid fill off (${source})`, async ({ page }) => {
    const config = { bar: { color: '#7799aa', animated: false }, extra: { keep: true } };
    if (host === 'Card') config.entity = 'sensor.a';
    else config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {}, config);
    await editor.locator('#card-paint-editor summary').click();

    const solidFill = editor.locator('#bar-solid-fill');
    await solidFill.check();
    await solidFill.uncheck();

    const savedConfig = await saved(editor);
    expect(savedConfig.bar).toEqual({ color: '#7799aa', animated: false, paint: { fill_style: 'solid', solid_fill: false } });
    expect(savedConfig.extra).toEqual({ keep: true });
    await editor.evaluate((el, next) => el.setConfig(next), savedConfig);
    await expect(editor.locator('#bar-fill-style')).toHaveValue('solid');
    await expect(editor.locator('#bar-color')).toHaveValue('#7799aa');
    expect(await saved(editor)).toEqual(savedConfig);
  });

  test(`${host} retains an authored false Solid fill through a toggle round trip (${source})`, async ({ page }) => {
    const config = { bar: { color: '#7799aa', solid_fill: false } };
    if (host === 'Card') config.entity = 'sensor.a';
    else config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {}, config);
    await editor.locator('#card-paint-editor summary').click();

    const solidFill = editor.locator('#bar-solid-fill');
    await solidFill.check();
    await solidFill.uncheck();

    expect((await saved(editor)).bar).toEqual({ color: '#7799aa', paint: { solid_fill: false } });
  });
}

for (const source of ['src', 'dist']) test(`Feature controls synchronize from effective preset paint (${source})`, async ({ page }) => {
  const editor = await mountWithPaintPresets(page, 'Feature', source, {
    vivid: { fill_style: 'gradient', color: 'red', solid_fill: true },
  }, { bar: { paint: { preset: 'vivid' } }, type: 'custom:sensor-bar-card-plus-feature' });
  await editor.locator('#card-paint-editor summary').click();
  await expect(editor.locator('#bar-fill-style')).toHaveValue('inherit');
  await expect(editor.locator('#bar-fill-style option:checked')).toHaveText('Preset (Gradient)');
  await expect(editor.locator('#bar-color-text-fallback')).toHaveValue('');
  await expect(editor.locator('#bar-color-text-fallback')).toHaveAttribute('placeholder', 'red');
  await expect(editor.locator('#bar-solid-fill')).toBeChecked();
});

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} reconciles preset palette rows without replacing unchanged controls (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night', opacity: 37 } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [{ from: '10%', to: '100%', color: '#aa0000' }],
        gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const segmentRows = editor.locator('input[data-kind="segment-from"]');
    const gradientRows = editor.locator('input[data-kind="gradient-pos"]');
    await expect(segmentRows).toHaveCount(1);
    await expectInherited(segmentRows.first(), '10%');
    await expect(gradientRows).toHaveCount(2);
    await expectInherited(gradientRows.first(), '0');
    await expectInherited(gradientRows.last(), '100');
    await editor.evaluate(el => {
      window.__stableSegmentControl = el.shadowRoot.querySelector('input[data-kind="segment-from"]');
      window.__stablePaintControl = el.shadowRoot.querySelector('#bar-opacity');
    });
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    expect(eventCount).toBe(0);

    await page.evaluate(() => window.__updatePaintRegistry({ night: {
      fill_style: 'bands',
      segments: [{ from: '10%', to: '55%', color: '#aa0000' }, { from: '55%', to: '100%', color: '#00aa00' }],
      gradient_stops: [{ pos: 0, color: '#000000' }],
    } }));
    await expect(segmentRows).toHaveCount(2);
    await expectInherited(segmentRows.nth(0), '10%');
    await expectInherited(segmentRows.nth(1), '55%');
    await expect(gradientRows).toHaveCount(1);
    expect(await editor.evaluate(el => el.shadowRoot.querySelector('input[data-kind="segment-from"]') !== window.__stableSegmentControl)).toBe(true);
    expect(await editor.evaluate(el => el.shadowRoot.querySelector('#bar-opacity') === window.__stablePaintControl)).toBe(true);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);

    await page.evaluate(() => window.__updatePaintRegistry({ night: {
      fill_style: 'bands', segments: [{ from: '20%', to: '100%', color: '#0000aa' }], gradient_stops: [],
    } }));
    await expect(segmentRows).toHaveCount(1);
    await expectInherited(segmentRows.first(), '20%');
    await expect(gradientRows).toHaveCount(0);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [], gradient_stops: [] } }));
    await expect(segmentRows).toHaveCount(0);
    await expect(gradientRows).toHaveCount(0);
    await expect(editor.locator('#card-group-segments-summary')).not.toContainText('1 segment');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} cancels the palette session after external duplicate removal (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const duplicate = { from: '10%', to: '30%', color: '#aa0000' };
    const unique = { from: '70%', to: '100%', color: '#0000aa' };
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [duplicate, duplicate, duplicate, unique] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const end = editor.locator('.segment-editor-row:has(input[data-kind="segment-color"][value="#0000aa"]) input[data-kind="segment-to"]');
    await end.evaluate(node => {
      node.focus();
      node.value = '9';
      node.setSelectionRange(1, 1);
      node.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const replacement = await replaceAuthoredPalette(editor, config, 'segments', [duplicate, duplicate, unique]);
    await expect(end).not.toBeFocused();
    await expect(end).toHaveValue('100%');
    expect(await saved(editor)).toEqual(replacement);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);

    await end.fill('95%');
    await expect(end).toHaveValue('95%');
    const updated = withPalette(config, 'segments', [duplicate, duplicate, { ...unique, to: '95%' }]);
    expect(await paintEvents(page)).toEqual([updated]);
    expect(await saved(editor)).toEqual(updated);
    await end.press('Enter');
    await expect.poll(() => page.evaluate(() => window.__paintEvents.length)).toBe(1);
    expect(await saved(editor)).toEqual(updated);
    expect((await saved(editor)).bar.paint.segments.find(segment => segment.color === '#0000aa').to).toBe('95%');
  });

  for (const groupChange of ['remove', 'insert']) for (const activePosition of ['before', 'after']) for (const commitMode of ['enter', 'blur']) {
    test(`${host} rejects stale events after external duplicate ${groupChange} (${activePosition}, ${commitMode}, ${source})`, async ({ page }) => {
      const config = { bar: { paint: { preset: 'night' } } };
      if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
      const duplicate = { from: '10%', to: '30%', color: '#aa0000' };
      const unique = { from: '70%', to: '100%', color: '#0000aa' };
      const beforeCount = groupChange === 'remove' ? 3 : 2;
      const afterCount = groupChange === 'remove' ? 2 : 3;
      const beforeDuplicates = Array.from({ length: beforeCount }, () => duplicate);
      const afterDuplicates = Array.from({ length: afterCount }, () => duplicate);
      const initialSegments = activePosition === 'before'
        ? [unique, ...beforeDuplicates]
        : [...beforeDuplicates, unique];
      const nextSegments = activePosition === 'before'
        ? [unique, ...afterDuplicates]
        : [...afterDuplicates, unique];
      const editor = await mountWithPaintPresets(page, host, source, {
        night: { fill_style: 'bands', segments: initialSegments },
      }, config);
      await editor.locator('#card-paint-editor summary').click();
      await ensureDisclosureOpen(editor.locator('#card-group-segments'));
      const end = editor.locator('.segment-editor-row:has(input[data-kind="segment-color"][value="#0000aa"]) input[data-kind="segment-to"]');
      await expect(end).toHaveCount(1);
      await end.evaluate(node => {
        node.focus();
        node.value = '95%';
        node.setSelectionRange(1, 3);
        node.dispatchEvent(new Event('input', { bubbles: true }));
        window.__unaffectedEnd = node;
      });
      const eventsBefore = await page.evaluate(() => window.__paintEvents.length);
      await editor.evaluate(el => {
        window.__paletteDomMethods = {
          insertBefore: Node.prototype.insertBefore,
          remove: Element.prototype.remove,
        };
        Node.prototype.insertBefore = function (node, reference) {
          const active = this.getRootNode().activeElement;
          if (node?.matches?.('.segment-editor-row') && node.contains(active)) {
            active.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return window.__paletteDomMethods.insertBefore.call(this, node, reference);
        };
        Element.prototype.remove = function () {
          const active = this.getRootNode().activeElement;
          if (this.matches('.segment-editor-row') && active?.matches?.('input[data-kind="segment-to"]')) {
            active.dispatchEvent(new Event('change', { bubbles: true }));
          }
          return window.__paletteDomMethods.remove.call(this);
        };
      });
      const replacement = await replaceAuthoredPalette(editor, config, 'segments', nextSegments);
      await editor.evaluate(() => {
        Node.prototype.insertBefore = window.__paletteDomMethods.insertBefore;
        Element.prototype.remove = window.__paletteDomMethods.remove;
        delete window.__paletteDomMethods;
      });

      await expect(editor.locator('.segment-editor-row')).toHaveCount(afterCount + 1);
      await expect(end).not.toBeFocused();
      await expect(end).toHaveValue('100%');
      expect(await end.evaluate(node => node !== window.__unaffectedEnd)).toBe(true);
      expect(await editor.evaluate(el => window.__unaffectedEnd.isConnected)).toBe(false);
      expect(await saved(editor)).toEqual(replacement);
      expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventsBefore);

      await end.fill('95%');
      if (commitMode === 'enter') await end.press('Enter');
      else await end.evaluate(node => { node.dispatchEvent(new Event('change', { bubbles: true })); node.blur(); });
      await expect.poll(() => page.evaluate(() => window.__paintEvents.length)).toBe(eventsBefore + 1);
      const committed = await saved(editor);
      expect(committed).not.toEqual(replacement);
      expect(committed.bar.paint.segments.find(segment => segment.color === '#0000aa').to).toBe('95%');
    });
  }

  test(`${host} keeps gradient drafts isolated after editing and reinserting original content (${source})`, async ({ page }) => {
    const config = {
      bar: { fill_style: 'gradient', gradient_stops: [
        { pos: 0, color: '#aa0000' }, { pos: 40, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
      ] },
      ...(host === 'Card' ? { entities: ['sensor.power'] } : { type: 'custom:sensor-bar-card-plus-feature' }),
    };
    const editor = await mount(page, host, source);
    await editor.evaluate((el, next) => el.setConfig(next), config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));

    const positions = editor.locator('input[data-kind="gradient-pos"]');
    await positions.nth(1).fill('45');
    const edited = { ...config, bar: { fill_style: 'gradient', paint: { gradient_stops: gradientStops(45) } } };
    expect(await paintEvents(page)).toEqual([edited]);
    await positions.nth(1).press('Enter');
    await expect.poll(() => saved(editor)).toEqual(edited);
    expect(await paintEvents(page)).toEqual([edited]);
    await editor.locator('#gradient-draft-pos').fill('40');
    await editor.locator('#gradient-draft-color').fill('#00aa00');
    await editor.locator('button[data-action="add-gradient-stop"]').click();
    await expect(positions).toHaveCount(4);

    await editor.evaluate(el => {
      const controls = [...el.shadowRoot.querySelectorAll('input[data-kind="gradient-pos"]')];
      window.__insertedGreenStop = controls.find(node => node.value === '40'
        && node.closest('.gradient-stop-row').querySelector('input[data-kind="gradient-color"]').value === '#00aa00');
      window.__editedGreenStop = controls.find(node => node.value === '45'
        && node.closest('.gradient-stop-row').querySelector('input[data-kind="gradient-color"]').value === '#00aa00');
    });
    const getPaletteEpochs = () => positions.evaluateAll(controls => controls.map(node => {
      const row = node.closest('.gradient-stop-row');
      return row.dataset.paletteGeneration;
    }));
    const epochsBeforeRefresh = await getPaletteEpochs();
    expect(new Set(epochsBeforeRefresh).size).toBe(1);
    expect(await editor.evaluate(() => !!window.__insertedGreenStop && !!window.__editedGreenStop
      && window.__insertedGreenStop !== window.__editedGreenStop)).toBe(true);
    await editor.evaluate(() => {
      window.__insertedGreenStop.focus();
      window.__insertedGreenStop.value = '42';
      window.__insertedGreenStop.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const eventsBeforeRefresh = await page.evaluate(() => window.__paintEvents.length);
    const configBeforeRefresh = await saved(editor);
    expect(eventsBeforeRefresh).toBe(3);
    expect(configBeforeRefresh.bar.paint.gradient_stops).toHaveLength(4);
    expect(configBeforeRefresh.bar.paint.gradient_stops).toEqual(expect.arrayContaining([
      ...gradientStops(45), { pos: 42, color: '#00aa00' },
    ]));
    await editor.evaluate(el => { el.hass = { states: { 'sensor.power': { state: '1', attributes: {} } } }; });

    expect(await editor.evaluate(() => window.__insertedGreenStop.value)).toBe('42');
    expect(await editor.evaluate(() => window.__editedGreenStop.value)).toBe('45');
    expect(await editor.evaluate(() => window.__insertedGreenStop.closest('.gradient-stop-row')
      .querySelector('input[data-kind="gradient-color"]').value)).toBe('#00aa00');
    expect(await getPaletteEpochs()).toEqual(epochsBeforeRefresh);
    expect(await saved(editor)).toEqual(configBeforeRefresh);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventsBeforeRefresh);
  });

  test(`${host} keeps duplicate-start segment drafts unique through palette structure changes (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [
        { from: '10%', to: '30%', color: '#aa0000' },
        { from: '10%', to: '60%', color: '#00aa00' },
        { from: '10%', to: '90%', color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await editor.evaluate(el => {
      const row = [...el.shadowRoot.querySelectorAll('.segment-editor-row')]
        .find(item => item.querySelector('input[data-kind="segment-color"]')?.value === '#00aa00');
      const input = row.querySelector('input[data-kind="segment-to"]');
      window.__sameStartDraftControl = input;
      input.focus();
      input.value = '65%';
      input.setSelectionRange(2, 4);
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    const getRows = () => editor.locator('.segment-editor-row');
    await expect(getRows()).toHaveCount(3);

    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '10%', to: '90%', color: '#0000aa' },
      { from: '10%', to: '75%', color: '#ffff00' },
      { from: '10%', to: '60%', color: '#00aa00' },
      { from: '10%', to: '30%', color: '#aa0000' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments.length)).toBe(4);
    await expect(getRows()).toHaveCount(3);
    expect(await editor.evaluate(() => window.__sameStartDraftControl.isConnected)).toBe(true);

    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '10%', to: '60%', color: '#00aa00' },
      { from: '10%', to: '90%', color: '#0000aa' },
      { from: '10%', to: '75%', color: '#ffff00' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments.length)).toBe(3);
    await expect(getRows()).toHaveCount(3);
    expect(await editor.evaluate(() => window.__sameStartDraftControl.isConnected)).toBe(true);
    const ends = getRows().locator('input[data-kind="segment-to"]');
    expect(await getRows().locator('input[data-kind="segment-color"]').evaluateAll(nodes => nodes.map(n => n.value)))
      .toEqual(['#aa0000', '#00aa00', '#0000aa']);
    await expectInherited(ends.first(), '30%');
    await expect(ends.nth(1)).toHaveValue('65%');
    await expect(ends.nth(1)).toBeFocused();
    expect(await ends.nth(1).evaluate(node => [node === window.__sameStartDraftControl, node.selectionStart, node.selectionEnd]))
      .toEqual([true, 2, 3]);
    await expectInherited(ends.last(), '90%');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });

  for (const focusedIndex of [0, 1, 2]) {
    test(`${host} invalidates the ${['first', 'middle', 'final'][focusedIndex]} duplicate segment edit (${source})`, async ({ page }) => {
      const config = { bar: { paint: { preset: 'night' } } };
      if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
      const duplicate = { from: '10%', to: '30%', color: '#aa0000' };
      const editor = await mountWithPaintPresets(page, host, source, {
        night: { fill_style: 'bands', segments: [duplicate, duplicate, duplicate,
          { from: '70%', to: '100%', color: '#0000aa' }] },
      }, config);
      await editor.locator('#card-paint-editor summary').click();
      await ensureDisclosureOpen(editor.locator('#card-group-segments'));
      const ends = editor.locator('input[data-kind="segment-to"]');
      const unrelated = ends.nth(3);
      const unrelatedInput = await unrelated.elementHandle();
      await unrelated.evaluate(node => { node.value = '95%'; node.dispatchEvent(new Event('input', { bubbles: true })); });
      const repeated = presetSegment(percent(10), percent(30), '#aa0000');
      const edited = withPalette(config, 'segments', [
        repeated, repeated, repeated, presetSegment(percent(70), '95%', '#0000aa'),
      ]);
      expect(await paintEvents(page)).toEqual([edited]);
      const staleInput = await ends.nth(focusedIndex).elementHandle();
      await staleInput.evaluate(node => {
        node.focus();
        node.value = '25%';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });
      expect(await staleInput.evaluate(node => node.validationMessage)).toBe('Duplicate segment start.');
      expect(await saved(editor)).toEqual(edited);
      expect(await paintEvents(page)).toEqual([edited]);
      const replacement = await replaceAuthoredPalette(editor, config, 'segments', [
        duplicate, duplicate, { from: '70%', to: '100%', color: '#0000aa' },
      ]);
      await expect(ends).toHaveCount(3);
      expect(await staleInput.evaluate(node => node.isConnected)).toBe(false);
      expect(await ends.evaluateAll(nodes => nodes.map(node => node.value))).toEqual(['30%', '30%', '100%']);
      expect(await unrelatedInput.evaluate(node => node.isConnected)).toBe(false);

      await expectStaleEventsIgnored(editor, staleInput, replacement, [edited]);
    });
  }

  for (const focusedIndex of [0, 1, 2]) {
    test(`${host} invalidates the ${['first', 'middle', 'final'][focusedIndex]} duplicate gradient stop edit (${source})`, async ({ page }) => {
      const config = { bar: { paint: { preset: 'night' } } };
      if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
      const duplicate = { pos: 40, color: '#00aa00' };
      const editor = await mountWithPaintPresets(page, host, source, {
        night: { fill_style: 'gradient', gradient_stops: [duplicate, duplicate, duplicate,
          { pos: 100, color: '#0000aa' }] },
      }, config);
      await editor.locator('#card-paint-editor summary').click();
      await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
      const positions = editor.locator('input[data-kind="gradient-pos"]');
      const unrelated = positions.nth(3);
      const unrelatedInput = await unrelated.elementHandle();
      await unrelated.evaluate(node => { node.value = '95'; node.dispatchEvent(new Event('input', { bubbles: true })); });
      const stops = [duplicate, duplicate, duplicate, { pos: 95, color: '#0000aa' }];
      const firstEdit = withPalette(config, 'gradient_stops', stops);
      expect(await paintEvents(page)).toEqual([firstEdit]);
      const staleInput = await positions.nth(focusedIndex).elementHandle();
      await staleInput.evaluate(node => {
        node.focus();
        node.value = '42';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });
      // The Card serializes by position. The Feature patches in raw order.
      const next = stops.slice();
      next[host === 'Card' ? 2 : focusedIndex] = { ...duplicate, pos: 42 };
      const secondEdit = withPalette(config, 'gradient_stops', next);
      expect(await saved(editor)).toEqual(secondEdit);
      expect(await paintEvents(page)).toEqual([firstEdit, secondEdit]);
      const replacement = await replaceAuthoredPalette(editor, config, 'gradient_stops', [
        duplicate, duplicate, { pos: 100, color: '#0000aa' },
      ]);
      await expect(positions).toHaveCount(3);
      expect(await staleInput.evaluate(node => node.isConnected)).toBe(false);
      expect(await positions.evaluateAll(nodes => nodes.map(node => node.value))).toEqual(['40', '40', '100']);
      expect(await unrelatedInput.evaluate(node => node.isConnected)).toBe(false);

      await expectStaleEventsIgnored(editor, staleInput, replacement, [firstEdit, secondEdit]);
    });
  }

  test(`${host} preserves a focused segment draft when effective preset rows change (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [{ from: '10%', to: '100%', color: '#aa0000' }] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const starts = editor.locator('input[data-kind="segment-from"]');
    const start = starts.first();
    await start.focus();
    // From equal to To is invalid without changing the leading gap. The
    // mounted row must stay pinned while the registry replaces its source.
    await start.fill('100%');
    expect(await start.evaluate(node => node.validity.customError)).toBe(true);
    await expect(start).toBeFocused();
    await start.evaluate(node => node.setSelectionRange(0, 1));
    await editor.evaluate(el => { window.__focusedSegmentStart = el.shadowRoot.querySelector('input[data-kind="segment-from"]'); });
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '10%', to: '55%', color: '#aa0000' }, { from: '55%', to: '100%', color: '#00aa00' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments.length)).toBe(2);
    await expect(starts).toHaveCount(1);
    expect(await start.evaluate(node => node === window.__focusedSegmentStart)).toBe(true);
    await expect(start).toBeFocused();
    await expect(start).toHaveValue('100%');
    expect(await start.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([0, 1]);
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);

    await start.fill('37%');
    const edited = withPalette(config, 'segments', [presetSegment('37%', percent(100), '#aa0000')]);
    expect(await paintEvents(page)).toEqual([edited]);
    await start.evaluate(node => node.setSelectionRange(2, 3));
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '0%', to: '100%', color: '#0000aa' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments.length)).toBe(1);
    expect(await start.evaluate(node => node === window.__focusedSegmentStart)).toBe(true);
    await expect(start).toBeFocused();
    await expect(start).toHaveValue('37%');
    expect(await start.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([2, 3]);
    expect(await paintEvents(page)).toEqual([edited]);
    await start.press('Enter');
    expect(await saved(editor)).toEqual(edited);
    const segments = (await saved(editor)).bar.paint.segments;
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({ from: '37%', color: '#aa0000' });
    await expect(editor.locator('input[data-kind="segment-to"]')).toHaveValue('100%');
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(1);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} preserves duplicate-start segment drafts when preset rows reorder (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [
        { from: '10%', to: '30%', color: '#aa0000' },
        { from: '10%', to: '60%', color: '#00aa00' },
        { from: '70%', to: '100%', color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const ends = editor.locator('input[data-kind="segment-to"]');
    await ends.nth(0).evaluate(node => { node.focus(); node.value = '25%'; node.setSelectionRange(2, 3); node.dispatchEvent(new Event('input', { bubbles: true })); });
    await editor.evaluate(el => { window.__duplicateDraftEnd = el.shadowRoot.querySelectorAll('input[data-kind="segment-to"]')[0]; });
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '70%', to: '100%', color: '#0000aa' },
      { from: '10%', to: '60%', color: '#00aa00' },
      { from: '10%', to: '30%', color: '#aa0000' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments[0].from)).toBe('70%');
    expect(await ends.first().evaluate(node => node === window.__duplicateDraftEnd)).toBe(true);
    await expect(ends).toHaveCount(3);
    await expect(ends.first()).toHaveValue('25%');
    await expect(editor.locator('input[data-kind="segment-color"]').first()).toHaveValue('#aa0000');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });

  test(`${host} rejects a gradient event after switching paint source (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'gradient', gradient_stops: gradientStops(60) },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const position = editor.locator('input[data-kind="gradient-pos"]').nth(1);
    const preset = editor.locator('#bar-paint-preset');
    // An unfinished edit still belongs to the old preset. A late, now valid
    // value from the retired control must not create an override on None.
    await position.fill('101');
    const retired = await position.elementHandle();
    expect(await saved(editor)).toEqual(config);
    expect(await paintEvents(page)).toEqual([]);
    await preset.selectOption('');
    const none = { ...config, bar: { paint: { preset: null } } };
    expect(await retired.evaluate(node => node.isConnected)).toBe(false);
    await retired.evaluate(node => { node.value = '45'; });
    await expectStaleEventsIgnored(editor, retired, none, [none]);
    await expectInherited(position, '50');

    // A valid edit already owns its list. None must retain it even on replay.
    await preset.selectOption('night');
    await expectInherited(position, '60');
    expect(await paintEvents(page)).toEqual([none, config]);
    await position.fill('45');
    const edited = withPalette(config, 'gradient_stops', gradientStops(45));
    expect(await paintEvents(page)).toEqual([none, config, edited]);
    const oldControl = await position.elementHandle();
    await preset.selectOption('');
    const retained = withPalette(none, 'gradient_stops', gradientStops(45));
    expect(await saved(editor)).toEqual(retained);
    await editor.evaluate((el, node) => el._handleChange
      ? el._handleChange({ target: node }) : el._handleField({ type: 'change', target: node }), oldControl);
    expect(await saved(editor)).toEqual(retained);
    expect(await paintEvents(page)).toEqual([none, config, edited, retained]);
  });

  test(`${host} rejects a pending palette event after external config replacement (${source})`, async ({ page }) => {
    const config = { bar: { fill_style: 'gradient', gradient_stops: [
      { pos: 0, color: '#aa0000' }, { pos: 60, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
    ] } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mount(page, host, source);
    await editor.evaluate((el, next) => el.setConfig(next), config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const oldControl = await editor.locator('input[data-kind="gradient-pos"]').nth(1).elementHandle();
    await oldControl.evaluate(node => { node.focus(); node.value = '45'; node.dispatchEvent(new Event('input', { bubbles: true })); });
    const replacement = host === 'Card' ? { bar: { fill_style: 'solid', color: '#123456' } }
      : { type: 'custom:sensor-bar-card-plus-feature', bar: { fill_style: 'solid', color: '#123456' } };
    const eventsBefore = await page.evaluate(() => window.__paintEvents.length);
    await editor.evaluate((el, next) => el.setConfig(next), replacement);
    await expect.poll(() => saved(editor)).toEqual(replacement);
    await editor.evaluate((el, node) => el._handleChange
      ? el._handleChange({ target: node }) : el._handleField({ type: 'change', target: node }), oldControl);
    expect(await saved(editor)).toEqual(replacement);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventsBefore);
  });

  test(`${host} commits a focused gradient draft against its source after preset removal (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'gradient', gradient_stops: [
        { pos: 0, color: '#aa0000' }, { pos: 45, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const positions = editor.locator('input[data-kind="gradient-pos"]');
    await expect(positions).toHaveCount(3);
    const removed = positions.nth(1);
    await removed.fill('55');
    const edited = withPalette(config, 'gradient_stops', gradientStops(55));
    expect(await paintEvents(page)).toEqual([edited]);
    const removedHandle = await removed.elementHandle();
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'gradient', gradient_stops: [
      { pos: 0, color: '#aa0000' }, { pos: 100, color: '#0000aa' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.gradient_stops.length)).toBe(2);
    await expect(positions).toHaveCount(3);
    expect(await removedHandle.evaluate(node => node.isConnected)).toBe(true);
    await expect(removed).toHaveValue('55');
    await expect(removed).toBeFocused();
    expect(await saved(editor)).toEqual(edited);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
    await editor.evaluate((el, node) => el._handleChange
      ? el._handleChange({ target: node }) : el._handleField({ type: 'change', target: node }), removedHandle);
    expect(await saved(editor)).toEqual(edited);
    expect(await paintEvents(page)).toEqual([edited]);
  });

  test(`${host} retains a gradient draft when preset rows are replaced (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'gradient', gradient_stops: [
        { pos: 0, color: '#aa0000' }, { pos: 60, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const positions = editor.locator('input[data-kind="gradient-pos"]');
    const originalPosition = positions.nth(1);
    const originalColor = editor.locator('input[data-kind="gradient-color"]').nth(1);
    await editor.evaluate(el => {
      window.__originPosition = el.shadowRoot.querySelectorAll('input[data-kind="gradient-pos"]')[1];
      window.__originColor = el.shadowRoot.querySelectorAll('input[data-kind="gradient-color"]')[1];
    });
    // Leave an invalid position pending while the registry changes. Completing
    // the edit must use the captured rows, including the original neighbors.
    await originalPosition.fill('101');
    expect(await originalPosition.evaluate(node => node.validity.customError)).toBe(true);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'gradient', gradient_stops: [
      { pos: 100, color: '#0000aa' }, { pos: 30, color: '#ffff00' },
      { pos: 60, color: '#00aa00' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.gradient_stops[0].pos)).toBe(100);
    await expect(positions).toHaveCount(3);
    expect(await originalPosition.evaluate(node => node === window.__originPosition)).toBe(true);
    expect(await originalColor.evaluate(node => node === window.__originColor)).toBe(true);
    await expect(originalPosition).toBeFocused();
    await expect(originalPosition).toHaveValue('101');
    await expect(originalColor).toHaveValue('#00aa00');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
    await originalPosition.fill('45');
    const edited = withPalette(config, 'gradient_stops', gradientStops(45));
    expect(await paintEvents(page)).toEqual([edited]);
    await originalPosition.press('Enter');
    await expect(originalPosition).toHaveValue('45');
    await expect(originalColor).toHaveValue('#00aa00');
    expect(await saved(editor)).toEqual(edited);
    expect(await paintEvents(page)).toEqual([edited]);
  });

  test(`${host} preserves typing when preset gradient rows change (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'gradient', gradient_stops: [
        { pos: 0, color: '#aa0000' }, { pos: 60, color: '#00aa00' }, { pos: 100, color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const position = editor.locator('input[data-kind="gradient-pos"]').nth(1);
    await position.fill('4');
    const firstDigit = withPalette(config, 'gradient_stops', gradientStops(4));
    expect(await paintEvents(page)).toEqual([firstDigit]);
    await editor.evaluate(el => { window.__typingPosition = el.shadowRoot.querySelectorAll('input[data-kind="gradient-pos"]')[1]; });
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'gradient', gradient_stops: [
      { pos: 0, color: '#aa0000' }, { pos: 60, color: '#00aa00' },
      { pos: 80, color: '#ffff00' }, { pos: 100, color: '#0000aa' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.gradient_stops.length)).toBe(4);
    expect(await position.evaluate(node => node === window.__typingPosition)).toBe(true);
    await expect.poll(() => editor.locator('input[data-kind="gradient-pos"]').evaluateAll(nodes => nodes.map(node => node.value)))
      .toEqual(['0', '4', '100']);
    await expect(position).toBeFocused();
    expect(await saved(editor)).toEqual(firstDigit);
    expect(await paintEvents(page)).toEqual([firstDigit]);
    await position.press('5');
    const completed = withPalette(config, 'gradient_stops', gradientStops(45));
    expect(await paintEvents(page)).toEqual([firstDigit, completed]);
    await position.press('Tab');
    expect(await saved(editor)).toEqual(completed);
    expect(await paintEvents(page)).toEqual([firstDigit, completed]);
  });

  test(`${host} commits a segment draft against its source after preset removal (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [
        { from: '0%', to: '30%', color: '#aa0000' },
        { from: '30%', to: '65%', color: '#00aa00' },
        { from: '65%', to: '100%', color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const starts = editor.locator('input[data-kind="segment-from"]');
    await expect(starts).toHaveCount(3);
    const removedStart = starts.nth(2);
    await removedStart.focus();
    await removedStart.fill('72%');
    const edited = withPalette(config, 'segments', [
      presetSegment(percent(0), percent(30), '#aa0000'),
      presetSegment(percent(30), percent(65), '#00aa00'),
      presetSegment('72%', percent(100), '#0000aa'),
    ]);
    expect(await paintEvents(page)).toEqual([edited]);
    const original = await removedStart.elementHandle();
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '0%', to: '50%', color: '#aa0000' },
      { from: '50%', to: '100%', color: '#00aa00' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments.length)).toBe(2);
    await expect(starts).toHaveCount(3);
    await expect(removedStart).toHaveValue('72%');
    await expect(removedStart).toBeFocused();
    expect(await removedStart.evaluate((node, previous) => node === previous, original)).toBe(true);
    expect(await saved(editor)).toEqual(edited);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
    await removedStart.press('Enter');
    const segments = (await saved(editor)).bar.paint.segments;
    expect(segments.map(row => row.color)).toEqual(['#aa0000', '#00aa00', '#0000aa']);
    expect(segments[2].from).toBe('72%');
    expect(await saved(editor)).toEqual(edited);
    expect(await paintEvents(page)).toEqual([edited]);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} removes obsolete Undefined segment gaps and actions (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [{ from: '10%', to: '90%', color: '#aa0000' }] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const gaps = editor.locator('.segment-undefined-row');
    await expect(gaps).toHaveCount(2);
    await expect(gaps.locator('button[data-action$="from-undefined"]')).toHaveCount(2);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '0%', to: '100%', color: '#aa0000' },
    ] } }));
    await expect(gaps).toHaveCount(0);
    await expect(editor.locator('button[data-action$="from-undefined"]')).toHaveCount(0);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '10%', to: '90%', color: '#aa0000' },
    ] } }));
    await expect(gaps).toHaveCount(2);
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} ignores an obsolete Undefined gap action while rows are deferred (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [{ from: '10%', to: '90%', color: '#aa0000' }] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const start = editor.locator('input[data-kind="segment-from"]').first();
    const gapAction = editor.locator('.segment-undefined-row button[data-action$="from-undefined"]').first();
    await gapAction.hover();
    const staleAction = await gapAction.elementHandle();
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    await page.mouse.down();
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '0%', to: '100%', color: '#aa0000' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments[0].to)).toBe('100%');
    expect(await staleAction.evaluate(button => button.isConnected)).toBe(true);
    await page.mouse.up();
    await expect(editor.locator('.segment-undefined-row')).toHaveCount(0);
    await expectInherited(start, '0%');
    await expect(editor.locator('#segment-draft-from')).toHaveValue('');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} retains focused boundary drafts during preset reorder (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [
        { from: '0%', to: '30%', color: '#aa0000' },
        { from: { fixed: 40 }, to: { fixed: 60 }, color: '#00aa00' },
        { from: '70%', to: '100%', color: '#0000aa' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const ends = editor.locator('input[data-kind="segment-to"]');
    await expect(ends).toHaveCount(3);
    await editor.evaluate(el => {
      window.__firstSegmentEnd = el.shadowRoot.querySelectorAll('input[data-kind="segment-to"]')[0];
    });
    await ends.nth(0).fill('25%');
    const edited = withPalette(config, 'segments', [
      presetSegment(percent(0), '25%', '#aa0000'),
      presetSegment({ fixed: 40, entity: null }, { fixed: 60, entity: null }, '#00aa00'),
      presetSegment(percent(70), percent(100), '#0000aa'),
    ]);
    expect(await paintEvents(page)).toEqual([edited]);
    await editor.evaluate(() => {
      window.__firstSegmentSelection = [window.__firstSegmentEnd.selectionStart, window.__firstSegmentEnd.selectionEnd, window.__firstSegmentEnd.selectionDirection];
    });
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '70%', to: '100%', color: '#0000aa' },
      { from: { fixed: 40 }, to: { fixed: 60 }, color: '#00aa00' },
      { from: '0%', to: '30%', color: '#aa0000' },
    ] } }));
    await expect.poll(() => editor.evaluate(el => el._paintPresetRegistry.presets.night.segments[0].from)).toBe('70%');
    expect(await ends.first().evaluate(node => node === window.__firstSegmentEnd)).toBe(true);
    await expect.poll(() => ends.evaluateAll(nodes => nodes.map(node => node.value))).toEqual(['25%', '60', '100%']);
    expect(await ends.first().evaluate(node => [node.selectionStart, node.selectionEnd, node.selectionDirection]))
      .toEqual(await page.evaluate(() => window.__firstSegmentSelection));
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
    await expect(ends.first()).toBeFocused();
    expect(await saved(editor)).toEqual(edited);
    await ends.first().press('Enter');
    expect(await paintEvents(page)).toEqual([edited]);
  });
}

for (const source of ['src', 'dist']) for (const commit of ['blur', 'enter']) test(`Feature rejects a focused boundary ${commit} after authoritative palette replacement (${source})`, async ({ page }) => {
  const config = { type: 'custom:sensor-bar-card-plus-feature', bar: { paint: { preset: 'night' } } };
  const editor = await mountWithPaintPresets(page, 'Feature', source, {
    night: { fill_style: 'bands', segments: [
      { from: '0%', to: '30%', color: '#aa0000' },
      { from: '40%', to: '60%', color: '#00aa00' },
      { from: '70%', to: '100%', color: '#0000aa' },
    ] },
  }, config);
  await editor.locator('#card-paint-editor summary').click();
  await ensureDisclosureOpen(editor.locator('#card-group-segments'));
  const firstEnd = editor.locator('input[data-kind="segment-to"]').first();
  await firstEnd.fill('2');
  await editor.evaluate(el => { window.__focusedEnd = el.shadowRoot.querySelector('input[data-kind="segment-to"]'); });
  const eventCount = await page.evaluate(() => window.__paintEvents.length);
  const replacement = await replaceAuthoredPalette(editor, config, 'segments', [
    { from: '0%', to: '30%', color: '#aa0000' },
    { from: '40%', to: '60%', color: '#00aa00' },
  ]);
  await expect(editor.locator('input[data-kind="segment-to"]')).toHaveCount(2);
  await expect(firstEnd).toHaveValue('30%');
  expect(await firstEnd.evaluate(node => node !== window.__focusedEnd)).toBe(true);
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
  await editor.evaluate((_, commit) => {
    const event = new Event(commit === 'enter' ? 'keydown' : 'change', { bubbles: true });
    if (commit === 'enter') Object.defineProperty(event, 'key', { value: 'Enter' });
    window.__focusedEnd.dispatchEvent(event);
    window.__focusedEnd.blur();
  }, commit);
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
  expect(await saved(editor)).toEqual(replacement);
});

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} formats canonical absolute segment boundaries (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'numeric' } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      numeric: { fill_style: 'bands', segments: [
        { from: { fixed: 25 }, to: { fixed: 75 }, color: '#123456' },
      ] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await expectInherited(editor.locator('.segment-editor-row input[data-kind="segment-from"]'), '25');
    await expectInherited(editor.locator('.segment-editor-row input[data-kind="segment-to"]'), '75');
    expect(await saved(editor)).toEqual(config);
    expect(await paintEvents(page)).toEqual([]);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} keeps explicit local segments over preset palette updates (${source})`, async ({ page }) => {
    const local = [{ from: '25%', to: '100%', color: '#123456' }];
    const config = { bar: { paint: { preset: 'night', segments: local } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', segments: [{ from: '0%', to: '100%', color: '#aa0000' }] },
    }, config);
    await editor.locator('#card-paint-editor summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const starts = editor.locator('input[data-kind="segment-from"]');
    await expect(starts).toHaveCount(1);
    await expect(starts.first()).toHaveValue('25%');
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
      { from: '0%', to: '40%', color: '#aa0000' },
      { from: '40%', to: '100%', color: '#00aa00' },
    ] } }));
    await expect(starts).toHaveCount(1);
    await expect(starts.first()).toHaveValue('25%');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });
}

for (const source of ['src', 'dist']) {
  test(`Card preserves legacy Solid inference beside an unrelated preset entity (${source})`, async ({ page }) => {
    const config = { entities: [
      { entity: 'sensor.preset', bar: { paint: { preset: 'night' } } },
      { entity: 'sensor.power', color: '#123456' },
    ] };
    const editor = await mountWithPaintPresets(page, 'Card', source, {
      night: { fill_style: 'bands', segments: [{ from: '0%', to: '100%', color: '#aa0000' }] },
    }, config);
    await expandEntityBar(editor, 1);
    await editor.locator('#entity-1-paint-editor summary').click();
    await expectFillHint(editor.locator('#entity-1-bar-fill-style'), 'Default (Solid)');
    await expect(editor.locator('#entity-1-paint-editor .paint-editor-swatch')).toHaveCSS('background-image',
      'linear-gradient(to right, rgb(18, 52, 86) 0%, rgb(18, 52, 86) 100%)');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });

  test(`Feature preserves legacy Solid inference for color-only paint (${source})`, async ({ page }) => {
    const config = { type: 'custom:sensor-bar-card-plus-feature', color: '#123456' };
    const editor = await mountWithPaintPresets(page, 'Feature', source, {}, config);
    await editor.locator('#card-paint-editor summary').click();
    await expectFillHint(editor.locator('#bar-fill-style'), 'Default (Solid)');
    await expect(editor.locator('#card-paint-editor .paint-editor-swatch')).toHaveCSS('background-image',
      'linear-gradient(to right, rgb(18, 52, 86) 0%, rgb(18, 52, 86) 100%)');
    expect(await saved(editor)).toEqual(config);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} explicitly suppresses preset inheritance without discarding local paint (${source})`, async ({ page }) => {
    const config = { bar: { paint: { preset: 'night', fill_style: 'bands', color: '#123456', segments: [
      { from: '0%', to: '100%', color: '#abcdef' },
    ] } } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    const editor = await mountWithPaintPresets(page, host, source, { night: { fill_style: 'solid', color: '#abcdef' } }, config);
    await editor.locator('#card-paint-editor summary').click();
    const preset = editor.locator('#bar-paint-preset');
    await preset.selectOption('');
    expect((await saved(editor)).bar.paint).toEqual({ preset: null, fill_style: 'bands', color: '#123456', segments: [
      { from: '0%', to: '100%', color: '#abcdef' },
    ] });
    await expect(editor.locator('#bar-color')).toHaveValue('#123456');
    await expect(editor.locator('#card-group-segments-summary')).toContainText('1 segment');
    expect(await page.evaluate(() => window.__paintEvents.length)).toBeGreaterThan(0);
  });
}

for (const source of ['src', 'dist']) test(`Feature setConfig replaces the effective preset palette without localizing it (${source})`, async ({ page }) => {
  const initial = { type: 'custom:sensor-bar-card-plus-feature', bar: { paint: { preset: 'night' } } };
  const editor = await mountWithPaintPresets(page, 'Feature', source, {
    night: { fill_style: 'bands', segments: [{ from: '10%', to: '100%', color: '#aa0000' }] },
    day: { fill_style: 'gradient', gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 50, color: '#888888' }, { pos: 100, color: '#ffffff' }] },
  }, initial);
  await editor.locator('#card-paint-editor summary').click();
  await editor.evaluate(el => el.setConfig({ type: 'custom:sensor-bar-card-plus-feature', bar: { paint: { preset: 'day' } } }));
  await expectFillHint(editor.locator('#bar-fill-style'), 'Preset (Gradient)');
  const positions = editor.locator('input[data-kind="gradient-pos"]');
  await expect(positions).toHaveCount(3);
  for (const [index, hint] of ['0', '50', '100'].entries()) await expectInherited(positions.nth(index), hint);
  expect(await saved(editor)).toEqual({ type: 'custom:sensor-bar-card-plus-feature', bar: { paint: { preset: 'day' } } });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);
});

for (const source of ['src', 'dist']) test(`Card registry updates reconcile inherited entity palettes (${source})`, async ({ page }) => {
  const editor = await mountWithPaintPresets(page, 'Card', source, {
    night: { fill_style: 'bands', segments: [{ from: '10%', to: '100%', color: '#aa0000' }] },
  }, { bar: { paint: { preset: 'night' } }, entities: ['sensor.power'] });
  await expandEntityBar(editor);
  const childPaint = editor.locator('#entity-0-paint-editor');
  await childPaint.locator('summary').click();
  await editor.locator('#card-paint-editor summary').click();
  await ensureDisclosureOpen(editor.locator('#card-group-segments'));
  const entityRows = editor.locator('input[data-kind="entity-segment-from"][data-index="0"]');
  await expect(entityRows).toHaveCount(1);
  const events = await page.evaluate(() => window.__paintEvents.length);
  await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'bands', segments: [
    { from: '10%', to: '55%', color: '#aa0000' }, { from: '55%', to: '100%', color: '#00aa00' },
  ] } }));
  await expect(entityRows).toHaveCount(2);
  await expect(childPaint.locator('.paint-editor-description')).toContainText('2 segments');
  expect(await saved(editor)).toEqual({ bar: { paint: { preset: 'night' } }, entities: ['sensor.power'] });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events);
});

for (const source of ['src', 'dist']) test(`Card external entity palette replacement rebuilds only that palette (${source})`, async ({ page }) => {
  const editor = await mount(page, 'Card', source);
  const config = { bar: { fill_style: 'bands', segments: [{ from: 0, to: 100, color: '#123456' }] }, entities: [
    { entity: 'sensor.a', bar: { segments: [{ from: 0, to: 100, color: '#aa0000' }] } },
    { entity: 'sensor.b', bar: { segments: [{ from: 0, to: 100, color: '#0000aa' }] } },
  ] };
  await editor.evaluate((el, value) => el.setConfig(value), config);
  await editor.locator('#card-paint-editor summary').click();
  await ensureDisclosureOpen(editor.locator('#card-group-segments'));
  for (const index of [0, 1]) {
    await openEntityPalette(editor, index, 'segments');
    await editor.locator(`#entity-${index}-segment-draft-from`).fill(`draft-${index}`);
  }
  await editor.evaluate(el => { window.__cardPaletteControls = {
    root: el.shadowRoot.querySelector('input[data-kind="segment-from"]'),
    changed: el.shadowRoot.querySelector('input[data-kind="entity-segment-from"][data-index="0"]'),
    stable: el.shadowRoot.querySelector('input[data-kind="entity-segment-from"][data-index="1"]'),
  }; });
  const events = await page.evaluate(() => window.__paintEvents.length);
  expect(events).toBe(0);

  await editor.evaluate(el => el.setConfig({ ...el._config, entities: [
    { entity: 'sensor.a', bar: { segments: [{ from: 0, to: 40, color: '#aa0000' }, { from: 40, to: 100, color: '#00aa00' }] } },
    structuredClone(el._config.entities[1]),
  ] }));

  expect(await editor.evaluate(el => el.shadowRoot.querySelector('input[data-kind="segment-from"]') === window.__cardPaletteControls.root)).toBe(true);
  expect(await editor.evaluate(el => el.shadowRoot.querySelector('input[data-kind="entity-segment-from"][data-index="0"]') === window.__cardPaletteControls.changed)).toBe(false);
  expect(await editor.evaluate(el => el.shadowRoot.querySelector('input[data-kind="entity-segment-from"][data-index="1"]') === window.__cardPaletteControls.stable)).toBe(true);
  await openEntityPalette(editor, 0, 'segments');
  await expect(editor.locator('#entity-0-segment-draft-from')).toHaveValue('');
  await openEntityPalette(editor, 1, 'segments');
  await expect(editor.locator('#entity-1-segment-draft-from')).toHaveValue('draft-1');
  expect(await editor.evaluate(el => el.shadowRoot.querySelector('input[data-kind="entity-segment-from"][data-index="1"]') === window.__cardPaletteControls.stable)).toBe(true);
  expect(await saved(editor)).toEqual({ ...config, entities: [
    { entity: 'sensor.a', bar: { segments: [{ from: 0, to: 40, color: '#aa0000' }, { from: 40, to: 100, color: '#00aa00' }] } },
    config.entities[1],
  ] });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events);
});

for (const source of ['src', 'dist']) for (const palette of ['segments', 'gradient_stops']) {
  const segment = palette === 'segments';
  const label = segment ? 'Segments' : 'Gradient Stops';
  test(`Card entity ${label} draft colors stay scoped and match Add (${source})`, async ({ page }) => {
    const editor = await mount(page, 'Card', source);
    const fillStyle = segment ? 'bands' : 'gradient';
    const config = { bar: { fill_style: fillStyle, color: '#998877', [palette]: segment
      ? [{ from: 0, to: 100, color: '#998877' }]
      : [{ pos: 0, color: '#998877' }, { pos: 100, color: '#998877' }] }, entities: [
      { entity: 'sensor.a', bar: { color: '#dd0000', [palette]: segment
        ? [{ from: 0, to: 50, color: '#dd0000' }]
        : [{ pos: 0, color: '#dd0000' }, { pos: 100, color: '#dd0000' }] } },
      { entity: 'sensor.b', bar: { color: '#0000dd', [palette]: segment
        ? [{ from: 0, to: 50, color: '#0000dd' }]
        : [{ pos: 0, color: '#0000dd' }, { pos: 100, color: '#0000dd' }] } },
    ] };
    await editor.evaluate((el, value) => el.setConfig(value), config);
    const group = segment ? 'segments' : 'gradient-stops';
    await ensureDisclosureOpen(editor.locator('#card-paint-editor'));
    await ensureDisclosureOpen(editor.locator(`#card-group-${segment ? 'segments' : 'gradient-stops'}`));
    const colorSelector = index => segment ? `input[data-kind="entity-segment-draft-color"][data-index="${index}"]`
      : `#entity-${index}-gradient-draft-color`;
    for (const [index, color] of ['#dd0000', '#0000dd'].entries()) {
      await openEntityPalette(editor, index, group);
      await expect(editor.locator(colorSelector(index))).toHaveValue(color);
    }
    const rootColorKind = segment ? 'segment-draft-color' : 'gradient-draft-color';
    const rootColor = await editor.locator(`input[data-kind="${rootColorKind}"]`).first().inputValue();
    const events = await page.evaluate(() => window.__paintEvents.length);

    const replacement = structuredClone(config);
    replacement.entities[0].bar[palette] = segment
      ? [{ from: 0, to: 60, color: '#dd0000' }]
      : [{ pos: 0, color: '#dd0000' }, { pos: 100, color: '#dd0000' }];
    replacement.entities[1].bar[palette] = segment
      ? [{ from: 0, to: 70, color: '#0000dd' }]
      : [{ pos: 0, color: '#0000dd' }, { pos: 100, color: '#0000dd' }];
    await editor.evaluate((el, value) => el.setConfig(value), replacement);

    await openEntityPalette(editor, 1, group);
    await expect(editor.locator(colorSelector(1))).toHaveValue('#0000dd');
    await openEntityPalette(editor, 0, group);
    await expect(editor.locator(colorSelector(0))).toHaveValue('#dd0000');
    expect(await editor.locator(`input[data-kind="${rootColorKind}"]`).first().inputValue()).toBe(rootColor);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events);

    await editor.locator(colorSelector(0)).fill('#00aa00');
    await expect(editor.locator(colorSelector(1))).toHaveValue('#0000dd');
    if (segment) {
      await editor.locator('#entity-0-segment-draft-from').fill('60%');
      await editor.locator('#entity-0-segment-draft-to').fill('100%');
      await editor.locator('button[data-action="add-entity-segment"][data-index="0"]').click();
      expect((await saved(editor)).entities[0].bar.paint.segments.at(-1).color).toBe('#00aa00');
    } else {
      await editor.locator('#entity-0-gradient-draft-pos').fill('50');
      await editor.locator('button[data-action="add-entity-gradient-stop"][data-index="0"]').click();
      expect((await saved(editor)).entities[0].bar.paint.gradient_stops.find(stop => stop.pos === 50).color).toBe('#00aa00');
    }
    expect((await saved(editor)).entities[1].bar[palette].every(row => row.color !== '#00aa00')).toBe(true);
    const expected = structuredClone(replacement);
    const bar = expected.entities[0].bar;
    const rows = bar[palette];
    delete bar[palette];
    rows.splice(1, 0, segment ? { from: '60%', to: '100%', color: '#00aa00' } : { pos: 50, color: '#00aa00' });
    bar.paint = { [palette]: rows };
    expect(await saved(editor)).toEqual(expected);
    expect(await paintEvents(page)).toEqual([expected]);
    await openEntityPalette(editor, 1, group);
    await expect(editor.locator(colorSelector(1))).toHaveValue('#0000dd');
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) for (const palette of ['segments', 'gradient_stops']) {
  const segment = palette === 'segments';
  test(`${host} ${segment ? 'segment' : 'gradient'} draft color stays aligned with Add (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source);
    const type = segment ? 'bands' : 'gradient';
    const config = { bar: { fill_style: type, color: '#556677', [palette]: segment
      ? [{ from: 0, to: 50, color: '#556677' }]
      : [{ pos: 0, color: '#112233' }, { pos: 100, color: '#445566' }] } };
    if (host === 'Feature') config.type = 'custom:sensor-bar-card-plus-feature';
    await editor.evaluate((el, value) => el.setConfig(value), config);
    await ensureDisclosureOpen(editor.locator('#card-paint-editor'));
    await ensureDisclosureOpen(editor.locator(`#card-group-${segment ? 'segments' : 'gradient-stops'}`));
    const color = editor.locator(`input[data-kind="${segment ? 'segment-draft-color' : 'gradient-draft-color'}"]`).first();
    const expectedColor = segment ? '#556677' : '#445566';
    await expect(color).toHaveValue(expectedColor);
    const events = await page.evaluate(() => window.__paintEvents.length);
    const replacement = structuredClone(config);
    replacement.bar[palette] = segment
      ? [{ from: 0, to: 60, color: '#556677' }]
      : [{ pos: 0, color: '#112233' }, { pos: 100, color: '#abcdef' }];
    await editor.evaluate((el, value) => el.setConfig(value), replacement);
    const afterSyncColor = segment ? '#556677' : '#abcdef';
    await expect(color).toHaveValue(afterSyncColor);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events);
    if (segment) {
      await editor.locator('#segment-draft-from').fill('60%');
      await editor.locator('#segment-draft-to').fill('100%');
      await editor.locator('button[data-action="add-segment"]').click();
      expect((await saved(editor)).bar.paint.segments.at(-1).color).toBe(afterSyncColor);
    } else {
      await editor.locator('#gradient-draft-pos').fill('50');
      await editor.locator('button[data-action="add-gradient-stop"]').click();
      expect((await saved(editor)).bar.paint.gradient_stops.find(stop => stop.pos === 50).color).toBe(afterSyncColor);
    }
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} selects dashboard paint by reference and refreshes live without losing drafts (${source})`, async ({ page }) => {
    const editor = await mountWithPaintPresets(page, host, source, {
      night: { fill_style: 'bands', color: '#123456', segments: [{ from: '10%', to: '90%', color: '#345678' }],
        gradient_stops: [{ pos: 0, color: '#123456' }, { pos: 100, color: '#abcdef' }] },
      soft: { fill_style: 'soft_bands', color: '#abcdef' },
    }, { bar: { paint: { opacity: 35, future: true } } });
    const paint = editor.locator('#card-paint-editor');
    await paint.locator('summary').click();
    const preset = paint.locator('[data-paint-preset="true"]');
    await expect(preset.locator('option')).toContainText(['None', 'night', 'soft']);
    page.once('dialog', async dialog => { await dialog.accept(); });
    await preset.selectOption('night');
    expect((await saved(editor)).bar.paint).toEqual({ preset: 'night' });
    await expect(paint.locator('.paint-editor-description')).toContainText('Preset · night · Bands · 1 segment');
    await expect(paint.locator('[data-paint-source="opacity"]')).toHaveText('Default');
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await expectInherited(editor.locator('input[data-kind="segment-from"]').first(), '10%');
    await expectInherited(editor.locator('input[data-kind="segment-to"]').first(), '90%');
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    await expectInherited(editor.locator('input[data-kind="gradient-pos"]').first(), '0');
    await expectInherited(editor.locator('input[data-kind="gradient-pos"]').last(), '100');
    const opacity = paint.locator('#bar-opacity');
    await opacity.focus();
    await opacity.fill('37.0');
    const eventCount = await page.evaluate(() => window.__paintEvents.length);
    expect(eventCount).toBe(2);
    expect((await saved(editor)).bar.paint).toEqual({ preset: 'night', opacity: 37 });
    await page.evaluate(() => window.__updatePaintRegistry({ night: { fill_style: 'solid', color: '#00aa88' }, soft: { fill_style: 'soft_bands', color: '#abcdef' }, added: { fill_style: 'gradient' } }));
    await expect(preset.locator('option[value="added"]')).toHaveCount(1);
    await expectFillHint(editor.locator('#bar-fill-style'), 'Preset (Solid)');
    await expect(opacity).toBeFocused();
    await expect(opacity).toHaveValue('37.0');
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount);
    await opacity.fill('0'); await opacity.press('Tab');
    expect((await saved(editor)).bar.paint.opacity).toBe(0);
    await paint.locator('button[data-action="clear-paint-property"][data-property="opacity"]').click();
    expect((await saved(editor)).bar.paint).toEqual({ preset: 'night' });
    await editor.locator('#bar-color').fill('#abcdef');
    expect((await saved(editor)).bar.paint.color).toBe('#abcdef');
    await expect(paint.locator('[data-paint-source="color"]')).toHaveText('Override');
    await paint.locator('button[data-action="clear-paint-property"][data-property="color"]').click();
    expect((await saved(editor)).bar.paint.color).toBeUndefined();
    const roundTrip = await saved(editor);
    await editor.evaluate((node, value) => node.setConfig(structuredClone(value)), roundTrip);
    expect(await saved(editor)).toEqual(roundTrip);
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventCount + 4);
  });
}

for (const source of ['src', 'dist']) test(`Card preset switching confirms replacement and applies atomically (${source})`, async ({ page }) => {
  const config = { extra: { keep: true }, color_mode: 'gradient', color: '#111111',
    segments: [{ from: '0%', to: '100%', color: '#222222' }],
    bar: { direction: 'reverse', fill_style: 'bands', color: '#333333', segments: [
      { from: '0%', to: '100%', color: '#444444' },
    ] },
    entities: [{ entity: 'sensor.power', bar: { paint: { color: '#abcdef', opacity: 25 } } }],
  };
  const editor = await mountWithPaintPresets(page, 'Card', source, {
    first: { fill_style: 'solid', color: '#00aa00' },
    second: { fill_style: 'gradient', gradient_stops: [
      { pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' },
    ] },
  }, config);
  const paint = editor.locator('#card-paint-editor');
  await paint.locator('summary').click();
  const preset = editor.locator('#bar-paint-preset');

  page.once('dialog', async dialog => { await dialog.dismiss(); });
  await preset.selectOption('first');
  expect(await saved(editor)).toEqual(config);
  await expect(preset).toHaveValue('');
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);

  page.once('dialog', async dialog => { await dialog.accept(); });
  await preset.selectOption('first');
  expect(await saved(editor)).toEqual({ extra: config.extra,
    bar: { direction: 'reverse', paint: { preset: 'first' } }, entities: config.entities });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(1);
  await editor.locator('#bar-color').fill('#00bb00');
  expect((await saved(editor)).bar.paint).toEqual({ preset: 'first', color: '#00bb00' });
  const eventsBeforeSamePreset = await page.evaluate(() => window.__paintEvents.length);
  let unexpectedConfirm = false;
  const acceptUnexpectedConfirm = dialog => { unexpectedConfirm = true; void dialog.accept(); };
  page.on('dialog', acceptUnexpectedConfirm);
  await preset.evaluate(node => { node.dispatchEvent(new Event('change', { bubbles: true })); });
  page.off('dialog', acceptUnexpectedConfirm);
  expect((await saved(editor)).bar.paint).toEqual({ preset: 'first', color: '#00bb00' });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventsBeforeSamePreset);
  expect(unexpectedConfirm).toBe(false);

  page.once('dialog', async dialog => { await dialog.dismiss(); });
  await preset.selectOption('second');
  expect((await saved(editor)).bar.paint).toEqual({ preset: 'first', color: '#00bb00' });
  await expect(preset).toHaveValue('first');
  const eventsBeforeSwitch = await page.evaluate(() => window.__paintEvents.length);
  page.once('dialog', async dialog => { await dialog.accept(); });
  await preset.selectOption('second');
  expect((await saved(editor)).bar.paint).toEqual({ preset: 'second' });
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(eventsBeforeSwitch + 1);

  expect((await saved(editor)).bar.paint).toEqual({ preset: 'second' });
  await editor.locator('#bar-opacity').fill('0');
  await preset.selectOption('');
  expect((await saved(editor)).bar.paint).toEqual({ opacity: 0, preset: null });
  await editor.locator('#bar-color').fill('#00bb00');
  expect((await saved(editor)).bar.paint).toEqual({ opacity: 0, preset: null, color: '#00bb00' });
  expect((await saved(editor)).entities).toEqual(config.entities);
});

for (const source of ['src', 'dist']) test(`Card entity inherits preset paint while opacity overrides stay local (${source})`, async ({ page }) => {
  const editor = await mountWithPaintPresets(page, 'Card', source, {
    night: { fill_style: 'solid', color: '#123456' },
  }, { bar: { paint: { preset: 'night', opacity: 35 } }, entities: ['sensor.power'] });
  await expandEntityBar(editor);
  const child = editor.locator('#entity-0-paint-editor');
  await expect(child.locator('.paint-editor-description')).toContainText('Inherited · Preset · night · Solid');
  await child.locator('summary').click();
  await editor.locator('#card-paint-editor summary').click();
  await expect(editor.locator('#bar-fill-style option:checked')).toHaveText('Preset (Solid)');
  await expect(child.locator('[data-paint-property="fill_style"] option:checked')).toHaveText('Inherit (Solid)');
  const opacity = child.locator('#entity-0-bar-opacity');
  await expect(opacity).toHaveValue('');
  await expect(opacity).toHaveAttribute('placeholder', '35');
  const rootOpacity = editor.locator('#bar-opacity');
  await rootOpacity.fill('60'); await rootOpacity.press('Tab');
  await expect(opacity).toHaveValue('');
  await expect(opacity).toHaveAttribute('placeholder', '60');
  await opacity.fill('0'); await opacity.press('Tab');
  expect((await saved(editor)).entities[0].bar.paint.opacity).toBe(0);
  await rootOpacity.fill('70'); await rootOpacity.press('Tab');
  await expect(opacity).toHaveValue('0');
  await child.locator('button[data-action="clear-paint-property"][data-property="opacity"]').click();
  await expect(opacity).toHaveValue('');
  await expect(opacity).toHaveAttribute('placeholder', '70');
  expect((await saved(editor)).entities[0].bar).toBeUndefined();
});

for (const source of ['src', 'dist']) test(`Card entity selects and clears a preset while keeping local paint (${source})`, async ({ page }) => {
  const config = { bar: { paint: { color: '#123456' } }, entities: [
    { entity: 'sensor.power', bar: { paint: { opacity: 35 } } },
  ] };
  const editor = await mountWithPaintPresets(page, 'Card', source, {
    night: { fill_style: 'solid', color: '#abcdef' },
  }, config);
  await expandEntityBar(editor);
  const paint = editor.locator('#entity-0-paint-editor');
  await paint.locator('summary').click();
  const preset = editor.locator('#entity-0-bar-paint-preset');
  page.once('dialog', async dialog => { await dialog.accept(); });
  await preset.selectOption('night');
  expect((await saved(editor)).entities[0].bar.paint).toEqual({ preset: 'night' });
  await preset.selectOption('');
  expect((await saved(editor)).entities[0].bar.paint).toEqual({ preset: null });
  await expectInherited(editor.locator('#entity-0-bar-opacity'), '100');
  await expectInherited(editor.locator('#entity-0-bar-color-text-fallback'), '#123456');
  await expect(paint.locator('.paint-editor-swatch')).toHaveCSS('opacity', '1');
  await expect(editor.locator('#entity-0-bar-color')).toHaveValue('#123456');
  expect((await saved(editor)).bar).toEqual(config.bar);
  expect(await paintEvents(page)).toHaveLength(2);
});

for (const source of ['src', 'dist']) test(`Card reset confirms and clears only card paint (${source})`, async ({ page }) => {
  const config = {
    extra: { keep: true }, color_mode: 'gradient', color: '#101010',
    severity: [{ from: 0, to: 100, color: '#202020' }],
    bar: { direction: 'reverse', animated: false, color_mode: 'single', fill_style: 'solid', color: '#303030',
      solid_fill: true, segments: [{ from: '0%', to: '100%', color: '#404040' }],
      gradient_stops: [{ pos: 0, color: '#505050' }, { pos: 100, color: '#606060' }],
      paint: { preset: 'missing', opacity: 0, color: '#707070', future: true }, needle: { show: true } },
    entities: [{ entity: 'sensor.power', bar: { paint: { preset: 'row', color: '#808080', opacity: 55 } } }],
  };
  const editor = await mountWithPaintPresets(page, 'Card', source, {}, config);
  const paint = editor.locator('#card-paint-editor');
  await paint.locator('summary').click();
  const reset = paint.locator('[data-action="reset-paint"]');
  await expect(reset).toHaveText('Reset to default paint settings');
  await expect(reset).toBeEnabled();

  page.once('dialog', async dialog => {
    expect(dialog.type()).toBe('confirm');
    await dialog.dismiss();
  });
  await reset.click();
  expect(await saved(editor)).toEqual(config);
  expect(await page.evaluate(() => window.__paintEvents.length)).toBe(0);

  page.once('dialog', async dialog => { await dialog.accept(); });
  await reset.click();
  expect(await saved(editor)).toEqual({
    extra: { keep: true },
    bar: { direction: 'reverse', animated: false, needle: { show: true } },
    entities: config.entities,
  });
  await expectFillHint(editor.locator('#bar-fill-style'), 'Default (Bands)');
  await expect(editor.locator('#bar-color')).toHaveValue('#4a9eff');
  await expectInherited(editor.locator('#bar-opacity'), '100');
  await expect(paint.locator('.paint-editor-swatch')).toHaveCSS('opacity', '1');
  expect(await paintEvents(page)).toHaveLength(1);
  await expect(reset).toBeDisabled();
});

for (const source of ['src', 'dist']) test(`Entity reset returns to Card paint and preserves unrelated configuration (${source})`, async ({ page }) => {
  const config = { extra: { keep: true }, bar: { paint: { preset: 'card', opacity: 40, color: '#123456' } }, entities: [
    { entity: 'sensor.power', future: true, bar: { paint: { preset: 'row', opacity: 0, segments: [
      { from: '10%', to: '90%', color: '#abcdef' },
    ] }, color: '#fedcba', direction: 'normal', futureBar: true } },
  ] };
  const editor = await mountWithPaintPresets(page, 'Card', source, {
    card: { fill_style: 'solid', color: '#123456' }, row: { fill_style: 'gradient' },
  }, config);
  await expandEntityBar(editor);
  const paint = editor.locator('#entity-0-paint-editor');
  await paint.locator('summary').click();
  const reset = paint.locator('[data-action="reset-paint"]');
  await expect(reset).toHaveText('Reset to Card paint settings');
  await expect(reset).toBeEnabled();
  page.once('dialog', async dialog => { await dialog.accept(); });
  await reset.click();
  expect(await saved(editor)).toEqual({
    extra: { keep: true }, bar: config.bar,
    entities: [{ entity: 'sensor.power', future: true, bar: { direction: 'normal', futureBar: true } }],
  });
  await expect(editor.locator('#entity-0-bar-color')).toHaveValue('#123456');
  await expect(reset).toBeDisabled();
});

for (const source of ['src', 'dist']) test(`Tile Feature reset clears legacy and grouped paint after confirmation (${source})`, async ({ page }) => {
  const config = { type: 'custom:sensor-bar-card-plus-feature', extra: { keep: true }, color: '#101010',
    severity: [{ from: 0, to: 100, color: '#202020' }],
    bar: { direction: 'reverse', animated: false, fill_style: 'gradient', color: '#303030',
      paint: { preset: 'missing', opacity: 35, gradient_stops: [{ pos: 0, color: '#404040' }] }, needle: { show: true } } };
  const editor = await mountWithPaintPresets(page, 'Feature', source, {}, config);
  const paint = editor.locator('#card-paint-editor');
  await paint.locator('summary').click();
  const reset = paint.locator('[data-action="reset-paint"]');
  await expect(reset).toHaveText('Reset to default paint settings');
  page.once('dialog', async dialog => { await dialog.accept(); });
  await reset.click();
  expect(await saved(editor)).toEqual({
    type: config.type, extra: { keep: true },
    bar: { direction: 'reverse', animated: false, needle: { show: true } },
  });
  await expectFillHint(editor.locator('#bar-fill-style'), 'Default (Bands)');
  await expectInherited(editor.locator('#bar-opacity'), '100');
  await expect(paint.locator('.paint-editor-swatch')).toHaveCSS('opacity', '1');
  expect(await paintEvents(page)).toHaveLength(1);
  await expect(reset).toBeDisabled();
});

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} reports an unavailable dashboard preset and preserves its reference (${source})`, async ({ page }) => {
    const editor = await mountWithPaintPresets(page, host, source, { known: { fill_style: 'solid', color: 'red' } }, {
      bar: { paint: { preset: 'missing', opacity: 0 } },
    });
    const paint = editor.locator('#card-paint-editor');
    await paint.locator('summary').click();
    await expect(paint.locator('.paint-preset-feedback')).toContainText('Preset “missing” was not found');
    expect((await saved(editor)).bar.paint).toEqual({ preset: 'missing', opacity: 0 });
    await expect(paint.locator('#bar-opacity')).toHaveValue('0');
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} explains an invalid dashboard paint definition (${source})`, async ({ page }) => {
    const editor = await mountWithPaintPresets(page, host, source, {
      broken: { fill_style: 'not-a-fill-style', color: '#123456' },
    }, { bar: { paint: { preset: 'broken' } } });
    const paint = editor.locator('#card-paint-editor');
    await paint.locator('summary').click();
    await expect(paint.locator('.paint-preset-feedback')).toContainText('Preset “broken” is invalid');
    expect((await saved(editor)).bar.paint.preset).toBe('broken');
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} Paint disclosure, styles and round-trips (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source);
    const paint = editor.locator('#card-paint-editor');
    await expect(paint).not.toHaveAttribute('open');
    await expect(paint.locator('.paint-editor-description')).toHaveText('Bands · 1 segment');
    await expect(paint.locator('.paint-editor-swatch')).toHaveCSS('background-image', /linear-gradient/);
    await expect(editor.locator('#bar-fill-style')).toHaveCount(1);
    await expect(editor.locator('#bar-fill-style')).toBeHidden();
    expect(await page.evaluate(() => window.__paintEvents)).toEqual([]);
    await paint.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(editor.locator('#bar-fill-style')).toBeVisible();
    for (const style of ['solid', 'gradient', 'bands', 'soft_bands', 'band_gradient']) {
      await editor.locator('#bar-fill-style').selectOption(style);
      await expect(editor.locator('#bar-fill-style')).toHaveValue(style);
      await expect(paint).toHaveAttribute('open');
      await expect(paint.locator('.paint-editor-description')).toContainText({ solid: 'Solid', gradient: 'Gradient', bands: 'Bands', soft_bands: 'Soft bands', band_gradient: 'Band gradient' }[style]);
      const config = await saved(editor), original = await page.evaluate(() => window.__paintOriginal);
      const { fill_style, ...unchangedBar } = original.bar;
      expect(config.bar).toEqual({ ...unchangedBar, paint: { fill_style: style } });
      expect(config.extra).toEqual(original.extra);
    }
    await editor.locator('#bar-solid-fill').check();
    expect((await saved(editor)).bar.paint.solid_fill).toBe(true);
    await expect(paint.locator('.paint-editor-description')).toContainText('Sampled color');
    // Structural palette updates preserve the parent disclosure and manual data.
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    await editor.locator('#gradient-draft-pos').fill('50');
    await editor.locator('button[data-action="add-gradient-stop"]').click();
    await expect(paint).toHaveAttribute('open');
    expect((await saved(editor)).bar.paint.gradient_stops).toHaveLength(3);
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await editor.locator('#segment-draft-from').fill('100%');
    await editor.locator('#segment-draft-to').fill('120%');
    await editor.locator('button[data-action="add-segment"]').click();
    expect((await saved(editor)).bar.paint.segments).toHaveLength(2);
    const roundTrip = await saved(editor);
    await editor.evaluate(el => { el.setConfig(structuredClone(el._draftConfig ?? el._config)); });
    expect(await saved(editor)).toEqual(roundTrip);
    await paint.locator('summary').click();
    await expect(editor.locator('#bar-fill-style')).toBeHidden();
    expect(await saved(editor)).toEqual(roundTrip);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} edits canonical Paint opacity at narrow width (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source, 240);
    const paint = editor.locator('#card-paint-editor');
    const opacity = paint.locator('#bar-opacity');
    await expect(paint).not.toHaveAttribute('open');
    await expect(opacity).toBeHidden();
    await expect(paint.locator('.paint-editor-description')).not.toContainText('opacity');
    await paint.locator('summary').focus(); await page.keyboard.press('Enter');
    await expect(opacity).toBeVisible();
    await expectInherited(opacity, '100');
    await expect(opacity).toHaveAttribute('min', '0');
    await expect(opacity).toHaveAttribute('max', '100');
    await expect(opacity).toHaveAttribute('step', 'any');

    for (const value of ['37', '0', '100']) {
      await opacity.fill(value);
      await opacity.press('Tab');
      expect((await saved(editor)).bar.paint.opacity).toBe(Number(value));
    }
    const roundTrip = await saved(editor);
    await editor.evaluate((el, config) => el.setConfig(structuredClone(config)), roundTrip);
    expect(await saved(editor)).toEqual(roundTrip);
    expect(await opacity.evaluate(node => {
      const paintBox = node.closest('.paint-editor').getBoundingClientRect();
      const bounds = node.getBoundingClientRect();
      return bounds.width > 0 && bounds.left >= paintBox.left && bounds.right <= paintBox.right;
    })).toBe(true);
    expect(await page.evaluate(() => window.__paintEvents)).toHaveLength(3);
  });
}

for (const host of ['Card', 'Feature']) for (const width of [240, 360]) {
  test(`${host} Paint fits ${width}px collapsed and expanded`, async ({ page, browserName }) => {
    const browserSuffix = browserName === 'webkit' ? '-webkit' : '';
    const editor = await mount(page, host, 'src', width);
    const paint = editor.locator('#card-paint-editor');
    await expectEditorLayout(paint, expect);
    await paint.locator('summary').click();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    expect(await paint.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('input, select, button')].every(control => {
        const rect = control.getBoundingClientRect();
        return !rect.width || (rect.left >= bounds.left && rect.right <= bounds.right);
      });
    })).toBe(true);
    expect(await paint.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await editor.evaluate(el => el.shadowRoot.activeElement?.blur());
    await page.mouse.move(0, 0);
    await expectEditorLayout(paint, expect);
  });
}

test('Card row Paint inherits without promotion, promotes on edit and clears only its owned appearance', async ({ page }) => {
  const editor = await mount(page, 'Card', 'src');
  await expandEntityBar(editor);
  const paint = editor.locator('#entity-0-paint-editor');
  await expect(paint.locator('.paint-editor-description')).toHaveText('Inherited · Bands · 1 segment');
  await paint.locator('summary').click();
  expect((await saved(editor)).entities).toEqual(['sensor.power']);
  await expect(editor.locator('#entity-0-bar-color')).toHaveValue('#123456');
  await editor.locator('#entity-0-bar-fill-style').selectOption('solid');
  await expect(paint.locator('.paint-editor-description')).toHaveText('Solid · #123456');
  const original = await page.evaluate(() => window.__paintOriginal);
  const promoted = { ...original, entities: [{ entity: 'sensor.power', bar: { paint: { fill_style: 'solid' } } }] };
  expect(await saved(editor)).toEqual(promoted);
  expect(await paintEvents(page)).toEqual([promoted]);
  await editor.locator('#entity-0-bar-inherit').check();
  await expect(paint.locator('.paint-editor-description')).toHaveText('Inherited · Bands · 1 segment');
  expect((await saved(editor)).entities[0].bar).toBeUndefined();
  await expectFillHint(editor.locator('#entity-0-bar-fill-style'), 'Inherit (Bands)');
  expect(await paintEvents(page)).toHaveLength(2);
  expect((await saved(editor)).bar).toEqual((await page.evaluate(() => window.__paintOriginal)).bar);
  await expect(paint).toHaveAttribute('open');
});

for (const host of ['Card', 'Feature']) for (const solid_fill of [false, true]) test(`${host} ${solid_fill ? 'sampled swatch follows dynamic Scale' : 'swatch keeps the full authored palette through dynamic Scale'} without rebuilding controls`, async ({ page }) => {
  const editor = await mount(page, host, 'src');
  await editor.evaluate(async (el, solid_fill) => {
    const config = structuredClone(el._draftConfig ?? el._config);
    config.scale = { max: { entity: 'sensor.maximum' } };
    config.bar.solid_fill = solid_fill;
    config.bar.segments = [{ from: 0, to: 75, color: '#123456' }, { from: 75, to: 200, color: '#abcdef' }];
    el.setConfig(config);
    el.hass = { states: { 'sensor.maximum': { state: '100', attributes: {} } } };
    await el.updateComplete;
  }, solid_fill);
  const swatch = editor.locator('#card-paint-editor .paint-editor-swatch');
  const initial = await swatch.evaluate(node => { window.__swatchNode = node; return node.style.backgroundImage; });
  await editor.evaluate(async el => {
    el.hass = { states: { 'sensor.maximum': { state: '200', attributes: {} } } };
    await el.updateComplete;
  });
  const updated = await swatch.evaluate(node => node.style.backgroundImage);
  if (solid_fill) {
    expect(initial).toContain('rgb(18, 52, 86)');
    expect(updated).toContain('rgb(171, 205, 239)');
    expect(updated).not.toBe(initial);
  } else {
    expect(updated).toBe(initial);
    expect(updated).toContain('37.5%');
  }
  expect(await swatch.evaluate(node => node === window.__swatchNode)).toBe(true);
  expect(await page.evaluate(() => window.__paintEvents)).toEqual([]);
});

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} swatches composite translucent and opaque paint once (${source})`, async ({ page, browserName }) => {
    const editor = await mount(page, host, source);
    await editor.evaluate(el => el.style.setProperty('--card-background-color', '#fff'));
    const swatch = editor.locator('#card-paint-editor .paint-editor-swatch');
    for (const [paint, expected] of [
      [{ fill_style: 'solid', color: 'rgba(255, 0, 0, 0.5)' }, 'rgba(255, 0, 0, 0.5)'],
      [{ fill_style: 'solid', color: 'rgba(0, 255, 0, 0.25)' }, 'rgba(0, 255, 0, 0.25)'],
      [{ fill_style: 'bands', solid_fill: true, color: 'rgba(255, 0, 0, 0.5)',
        segments: [{ from: '0%', to: '100%', color: 'rgba(0, 0, 255, 0.25)' }] }, 'rgba(0, 0, 255, 0.25)'],
      [{ fill_style: 'solid', color: '#123456' }, '#123456'],
    ]) {
      await editor.evaluate(async (el, paint) => {
        el.setConfig({ ...(el._draftConfig ?? el._config), bar: paint });
        await el.updateComplete;
      }, paint);
      await swatch.scrollIntoViewIfNeeded();
      // Compare actual browser pixels against a single CSS color layer over white.
      // The reference is test-only and does not use the paint compiler.
      await page.evaluate(color => {
        document.querySelector('#swatch-reference')?.remove();
        const backdrop = document.createElement('div');
        backdrop.id = 'swatch-reference';
        backdrop.style.cssText = 'position:fixed;left:0;top:0;width:4px;height:4px;background:white;z-index:9999';
        const layer = document.createElement('div');
        layer.style.cssText = 'width:100%;height:100%';
        layer.style.backgroundColor = color;
        backdrop.append(layer); document.body.append(backdrop);
      }, expected);
      const bounds = await swatch.boundingBox();
      const actualPixels = await page.screenshot({ clip: { x: Math.floor(bounds.x + bounds.width / 2), y: Math.floor(bounds.y + bounds.height / 2), width: 2, height: 2 } });
      const expectedPixels = await page.screenshot({ clip: { x: 1, y: 1, width: 2, height: 2 } });
      const actualImage = PNG.sync.read(actualPixels);
      const expectedImage = PNG.sync.read(expectedPixels);
      expect([actualImage.width, actualImage.height]).toEqual([expectedImage.width, expectedImage.height]);
      for (const [index, channel] of actualImage.data.entries()) {
        // WebKit can round RGB by one level when compositing the two surfaces.
        const tolerance = browserName === 'webkit' && index % 4 !== 3 ? 1 : 0;
        expect(Math.abs(channel - expectedImage.data[index]), `${expected}, channel ${index}`).toBeLessThanOrEqual(tolerance);
      }
    }
    expect(await page.evaluate(() => window.__paintEvents)).toEqual([]);
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} promotes null bar on an explicit paint edit (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source);
    const original = await saved(editor);
    for (const [property, value] of [['fill_style', 'gradient'], ['color', '#abcdef'], ['solid_fill', true]]) {
      await editor.evaluate(async (el, config) => { el.setConfig({ ...config, bar: null }); await el.updateComplete; }, original);
      expect((await saved(editor)).bar).toBeNull();
      const events = await page.evaluate(() => window.__paintEvents.length);
      const paint = editor.locator('#card-paint-editor');
      if (!await paint.evaluate(node => node.open)) await paint.locator('summary').click();
      expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events);
      if (property === 'fill_style') await editor.locator('#bar-fill-style').selectOption(value);
      else if (property === 'solid_fill') await editor.locator('#bar-solid-fill').check();
      else await editor.locator('#bar-color').evaluate((node, value) => {
        node.value = value; node.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);
      expect(await page.evaluate(() => window.__paintEvents.length)).toBe(events + 1);
      expect(await saved(editor)).toEqual({ ...original, bar: { paint: { [property]: value } } });
    }
  });
}

for (const source of ['src', 'dist']) for (const width of [240, 360]) {
  test(`Card entity Paint navigation and editing at ${width}px (${source})`, async ({ page }) => {
    const editor = await mount(page, 'Card', source, width);
    const original = await saved(editor);
    const overrides = editor.locator('button[data-action="toggle-entity-overrides"]');
    await overrides.focus(); await page.keyboard.press('Space');
    const bar = editor.locator('#entity-0-group-bar');
    await expect(bar).toHaveAttribute('aria-expanded', 'false');
    await bar.click();
    const group = editor.getByRole('group', { name: 'Bar Appearance', exact: true });
    const paint = group.locator('#entity-0-paint-editor');
    await expect(group.locator('#entity-0-bar-direction')).toBeVisible();
    await expect(paint.locator('summary')).toBeVisible();
    await expect(paint).not.toHaveAttribute('open');
    expect(await page.evaluate(() => window.__paintEvents)).toEqual([]);
    const geometry = await group.evaluate(el => {
      const body = el.closest('.override-group-body'), bounds = el.getBoundingClientRect();
      const style = getComputedStyle(body), bodyBounds = body.getBoundingClientRect();
      return { width: bounds.width, available: body.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight),
        paintWidth: el.querySelector('.paint-editor').getBoundingClientRect().width,
        inset: bounds.left - bodyBounds.left - parseFloat(style.borderLeftWidth) - parseFloat(style.paddingLeft) };
    });
    expect(geometry.width).toBeCloseTo(geometry.available, 0);
    expect(geometry.paintWidth).toBeCloseTo(geometry.width, 0);
    expect(geometry.inset).toBeCloseTo(0, 0);
    if (source === 'src') await expectEditorLayout(group, expect);
    const direction = group.locator('#entity-0-bar-direction');
    await direction.selectOption('reverse');
    expect((await saved(editor)).entities[0]).toEqual({ entity: 'sensor.power', bar: { direction: 'reverse' } });
    await direction.focus(); await page.keyboard.press('Tab');
    await expect(group.locator('#entity-0-bar-animated')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(paint.locator('summary')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(paint).toHaveAttribute('open');
    for (const name of ['segments', 'gradient-stops']) {
      const toggle = paint.locator(`#entity-0-group-${name}`);
      const initiallyExpanded = name === 'segments';
      await expect(toggle).toHaveAttribute('aria-expanded', String(initiallyExpanded));
      await toggle.focus(); await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', String(!initiallyExpanded));
      if (initiallyExpanded) await page.keyboard.press('Enter');
      await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    }
    expect(await page.evaluate(() => window.__paintEvents.length)).toBe(1);
    expect(await group.evaluate(el => {
      const bounds = el.getBoundingClientRect();
      return [...el.querySelectorAll('input, select, button')].every(control => {
        const rect = control.getBoundingClientRect();
        return !rect.width || (rect.left >= bounds.left && rect.right <= bounds.right);
      });
    })).toBe(true);
    expect(await editor.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    for (const id of ['paint-editor', 'bar-direction', 'bar-fill-style', 'bar-color', 'bar-solid-fill', 'bar-opacity']) {
      await expect(editor.locator(`#entity-0-${id}`)).toHaveCount(1);
    }
    if (source === 'src') {
      await editor.evaluate(el => el.shadowRoot.activeElement?.blur()); await page.mouse.move(0, 0);
      await expectEditorLayout(group, expect);
    }
    await paint.locator('#entity-0-bar-fill-style').selectOption('gradient');
    await paint.locator('#entity-0-bar-color').evaluate(node => {
      node.value = '#abcdef'; node.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await paint.locator('#entity-0-bar-solid-fill').check();
    expect((await saved(editor)).entities[0]).toEqual({ entity: 'sensor.power', bar: { direction: 'reverse', paint: { fill_style: 'gradient', color: '#abcdef', solid_fill: true } } });
    expect((await saved(editor)).bar).toEqual(original.bar);
    const edited = await saved(editor);
    await editor.evaluate(el => el.setConfig(structuredClone(el._draftConfig)));
    expect(await saved(editor)).toEqual(edited);
    await expect(paint).toHaveAttribute('open');
    await group.locator('#entity-0-bar-inherit').check();
    expect((await saved(editor)).entities[0].bar).toBeUndefined();
    await expect(direction).toHaveValue('inherit');
    await expect(paint.locator('.paint-editor-description')).toHaveText('Inherited · Bands · 1 segment');
    await paint.locator('summary').focus(); await page.keyboard.press('Space');
    await expect(paint).not.toHaveAttribute('open');
  });
}

for (const source of ['src', 'dist']) for (const host of ['Card', 'Feature']) {
  test(`${host} grouped/mixed paint saves and reopens (${source})`, async ({ page }) => {
    const editor = await mount(page, host, source, 240);
    await editor.evaluate(async el => {
      const config = structuredClone(el._draftConfig ?? el._config);
      config.bar.paint = { color: null, opacity: 35, future: { keep: true } };
      config.bar.segments[0].metadata = { keep: true };
      config.bar.gradient_stops[0].metadata = { keep: true };
      window.__groupedOriginal = structuredClone(config);
      el.setConfig(config); await el.updateComplete;
    });
    const paint = editor.locator('#card-paint-editor');
    await paint.locator('summary').click();
    await expect(editor.locator('#bar-color')).toHaveValue('#123456');
    for (const style of ['solid', 'gradient', 'bands', 'soft_bands', 'band_gradient']) {
      await editor.locator('#bar-fill-style').selectOption(style);
      expect((await saved(editor)).bar.paint.fill_style).toBe(style);
      expect((await saved(editor)).bar.fill_style).toBeUndefined();
    }
    await editor.locator('#bar-solid-fill').check(); await editor.locator('#bar-solid-fill').uncheck();
    expect((await saved(editor)).bar.paint.solid_fill).toBe(false);
    await editor.locator('#bar-color').evaluate(node => { node.value = '#4a9eff'; node.dispatchEvent(new Event('input', { bubbles: true })); });
    expect((await saved(editor)).bar.paint.color).toBe('#4a9eff');
    expect((await saved(editor)).bar.color).toBeUndefined();
    await ensureDisclosureOpen(editor.locator('#card-group-segments'));
    const from = editor.locator('input[data-kind="segment-from"]').first();
    await from.fill('10%'); await from.press('Enter');
    expect((await saved(editor)).bar.paint.segments[0]).toMatchObject({ from: '10%', metadata: { keep: true } });
    await editor.locator('button[data-action="remove-segment"]').first().click();
    expect((await saved(editor)).bar.paint.segments).toEqual([]);
    await editor.locator('#bar-fill-style').selectOption('gradient');
    await ensureDisclosureOpen(editor.locator('#card-group-gradient-stops'));
    const pos = editor.locator('input[data-kind="gradient-pos"]').first();
    await pos.fill('25'); await pos.press('Enter');
    expect((await saved(editor)).bar.paint.gradient_stops[0]).toMatchObject({ pos: 25, metadata: { keep: true } });
    const config = await saved(editor);
    expect(config.bar.paint.opacity).toBe(35); expect(config.bar.paint.future).toEqual({ keep: true });
    expect(config.bar.future).toBe(true);
    expect(config.bar.gradient_stops).toBeUndefined(); expect(config.bar.segments).toBeUndefined();
    await editor.evaluate(async el => {
      const next = document.createElement(el.tagName.toLowerCase());
      next.setConfig(structuredClone(el._draftConfig ?? el._config)); next.hass = { states: {} };
      if (el._context) next.context = el._context;
      el.replaceWith(next); await next.updateComplete;
    });
    await editor.locator('#card-paint-editor > summary').click();
    await expect(editor.locator('#bar-fill-style')).toHaveValue('gradient');
    await expect(editor.locator('#bar-solid-fill')).not.toBeChecked();
    expect(await saved(editor)).toEqual(config);
  });
}

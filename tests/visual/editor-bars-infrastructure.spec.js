const { test, expect } = require('./visual-test.cjs');

async function mount(page, source, config, { height = 520, pageScroll = false } = {}) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async ({ config, height, pageScroll }) => {
    const tag = 'sensor-bar-card-plus';
    await customElements.whenDefined(tag);
    const editor = await customElements.get(tag).getConfigElement();
    window.__barEvents = [];
    editor.addEventListener('config-changed', event => {
      window.__barEvents.push(structuredClone(event.detail.config));
      if (window.__echoBarConfig !== false) editor.setConfig(event.detail.config);
    });
    editor.setConfig(config);
    editor.hass = { states: {} };
    const mount = document.querySelector('#mount');
    mount.style.cssText = pageScroll
      ? 'width:360px;position:relative'
      : `width:360px;height:${height}px;overflow:auto;position:relative`;
    const before = document.createElement('div');
    before.style.height = '40px';
    const after = document.createElement('div');
    after.style.height = '1200px';
    mount.append(before, editor, after);
    window.__mount = mount;
    window.__editor = editor;
    await editor.updateComplete;
  }, { config, height, pageScroll });
  return page.locator('sensor-bar-card-plus-editor');
}

function defineSourcePickers() {
  for (const tag of ['ha-entity-picker', 'ha-entity-attribute-picker']) {
    customElements.define(tag, class extends HTMLElement {});
  }
}

function chooseSource(el, value) {
  el.value = value;
  el.dispatchEvent(new CustomEvent('value-changed', { detail: { value }, bubbles: el.localName !== 'ha-entity-picker' }));
}

const keys = editor => editor.evaluate(el => ({
  entities: el._barSession.entities.map(entry => entry.key),
  stacks: el._barSession.stacks.map(entry => entry?.key ?? null),
}));

async function rowBox(editor, key) {
  return (await editor.locator(`.bar-shell[data-item-key="${key}"]`).boundingBox());
}

test.describe('shared bar infrastructure', () => {
  for (const source of ['src', 'dist']) {
    test(`Automatic sorting editor preserves independent definitions, positions and live preview (${source})`, async ({ page }) => {
      const config = {
        entities: ['sensor.oven', { entity: 'sensor.pump', position: 'first' }],
        stacks: [null, { name: 'Zone 2', mode: 'actual', components: [
          { name: 'Two', value: 2 }, { name: 'Ten', value: 10, position: 'last' }, { available: true },
        ] }, { name: 'Zone 1', mode: 'actual', components: [{ value: 30 }] }],
        sort: { future: true }, title: 'Kitchen',
      };
      const editor = await mount(page, source, config);
      const output = () => page.evaluate(() => window.__barEvents.at(-1));
      const key = scope => editor.locator(`[data-sort="${scope}"] [data-kind="sort-by"]`);
      const direction = scope => editor.locator(`[data-sort="${scope}"] [data-kind="sort-direction"]`);
      await expect(key('entities')).toHaveCount(1, { timeout: 1500 });
      await editor.evaluate(el => {
        const card = document.createElement('sensor-bar-card-plus');
        card.hass = { states: { 'sensor.oven': window.__sbcpCreateState(2), 'sensor.pump': window.__sbcpCreateState(10) } };
        el.addEventListener('config-changed', e => card.setConfig(e.detail.config));
        document.body.append(card);
      });
      const original = await keys(editor);
      expect(await output()).toBeUndefined();
      const exercise = async scope => {
        const read = async () => scope === 'components' ? (await output()).stacks[1].sort : (await output()).sort[scope];
        const by = key(scope).first(), dir = direction(scope).first();
        await expect(by).toHaveValue('');
        await expect(dir).toBeDisabled();
        for (const field of ['name', 'value', 'abs_value', ...scope === 'stacks' ? ['magnitude', 'utilization'] : []]) {
          await by.selectOption(field);
          await expect(dir.locator('option').first()).toHaveText(field === 'name' ? 'Default (Ascending)' : 'Default (Descending)');
          expect(await read()).toEqual({ by: field });
          for (const value of ['asc', 'desc', '']) {
            await dir.selectOption(value);
            expect(await read()).toEqual(value ? { by: field, direction: value } : { by: field });
          }
        }
      };
      await exercise('entities');
      await key('entities').focus();
      await page.keyboard.press('Tab');
      await expect(direction('entities')).toBeFocused();
      await exercise('stacks');
      await expect(editor.locator('[data-sort="stacks"]')).toContainText('higher');
      expect(await output()).toEqual({ ...config, sort: {
        future: true, entities: { by: 'abs_value' }, stacks: { by: 'utilization' },
      } });
      await expect.poll(() => page.locator('sensor-bar-card-plus [data-bar-key]').evaluateAll(rows =>
        rows.map(row => row.dataset.barKey))).toEqual(['entity:1', 'entity:0', 'stack:2', 'stack:1']);
      const reserve = async (row, conflict) => {
        const position = row.locator('[data-kind="sort-position"]').first();
        const slot = row.locator('[data-kind="sort-slot"]').first();
        await position.selectOption('first');
        await position.selectOption('last');
        await position.selectOption('specific');
        await slot.fill('3');
        await expect(slot).toBeFocused();
        await expect(row).toContainText('from 1 to 2');
        const valid = await output();
        await slot.fill('1.5');
        expect(await output()).toEqual(valid);
        await slot.press('Tab');
        await expect(slot).toHaveValue('3');
        await slot.fill(conflict);
        await expect(row).toContainText('Multiple');
        await slot.fill('');
        await slot.press('Tab');
        await expect(position).toHaveValue('');
        await expect(row).not.toContainText('Multiple');
        await position.selectOption('last');
        await position.selectOption('');
        await position.selectOption('first');
      };
      const entity = editor.locator('.bar-shell[data-bar-kind="entity"]').first();
      await reserve(entity, '1');
      await key('entities').selectOption('');
      await expect(entity).toContainText('inactive', { ignoreCase: true });
      expect((await output()).sort).toEqual({ future: true, stacks: { by: 'utilization' } });
      await key('entities').selectOption('value');
      const stack = editor.locator('.bar-shell[data-bar-kind="stack"]').first();
      await stack.locator('[data-action="toggle-bar"]').click();
      await exercise('components');
      const stackPosition = stack.locator('[data-kind="sort-position"]').first();
      await stackPosition.selectOption('first');
      await stackPosition.selectOption('last');
      await stackPosition.selectOption('specific');
      const stackSlot = stack.locator('[data-kind="sort-slot"]').first();
      await stackSlot.fill('2');
      await stackSlot.press('Tab');
      expect((await output()).stacks[1].position).toBe(2);
      await stackPosition.selectOption('');
      await stackPosition.selectOption('last');
      const components = stack.locator('.stack-component-shell');
      const expand = async row => {
        const toggle = row.locator('[data-action="toggle-stack-component"]');
        if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.press('Enter');
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      };
      await expand(components.first());
      await reserve(components.first(), '2');
      const saved = await output();
      expect(saved.stacks[0]).toBeNull();
      expect(saved.stacks[1]).toEqual({ ...config.stacks[1], position: 'last', sort: { by: 'abs_value' },
        components: [{ ...config.stacks[1].components[0], position: 'first' }, ...config.stacks[1].components.slice(1)] });
      expect(saved.entities).toEqual([{ entity: 'sensor.oven', position: 'first' }, config.entities[1]]);
      expect(await keys(editor)).toEqual(original);
      await expand(components.last());
      await expect(components.last().locator('[data-kind="sort-position"]')).toHaveCount(0);
      await key('components').first().selectOption('');
      await key('stacks').selectOption('');
      expect((await output()).sort).toEqual({ future: true, entities: { by: 'value' } });
      expect((await output()).stacks[1]).toEqual(expect.objectContaining({ position: 'last', components: saved.stacks[1].components }));
      expect((await output()).stacks[1].sort).toBeUndefined();
      await page.evaluate(() => { window.__mount.style.width = '280px'; });
      expect(await editor.locator('[data-sort]').evaluateAll(nodes => nodes.every(node =>
        node.scrollWidth <= node.clientWidth + 1))).toBe(true);
    });

    test(`Automatic sorting editor reopens YAML, repairs invalid options and preserves singular Entity (${source})`, async ({ page }) => {
      const config = { entity: 'sensor.room', attribute: 'power',
        sort: { entities: { by: 'value', direction: 'desc', extra: 7 }, stacks: { by: 'bad' } } };
      const editor = await mount(page, source, config);
      const by = editor.locator('[data-sort="stacks"] [data-kind="sort-by"]');
      const dir = editor.locator('[data-sort="entities"] [data-kind="sort-direction"]');
      await expect(dir).toHaveValue('desc', { timeout: 1500 });
      await expect(editor.locator('[data-sort="stacks"]')).toContainText('Keeping manual order');
      await by.selectOption('name');
      await dir.selectOption('');
      const edited = { ...config, sort: { entities: { by: 'value', extra: 7 }, stacks: { by: 'name' } } };
      expect(await page.evaluate(() => window.__barEvents)).toEqual([
        { ...config, sort: { ...config.sort, stacks: { by: 'name' } } }, edited,
      ]);
      await editor.evaluate((el, original) => el.setConfig(original), config);
      await expect(dir).toHaveValue('desc');
      await by.selectOption('');
      await editor.locator('[data-sort="entities"] [data-kind="sort-by"]').selectOption('');
      expect(await page.evaluate(() => window.__barEvents.at(-1))).toEqual({ entity: 'sensor.room', attribute: 'power' });
    });

    test(`Automatic sorting editor tracks current sides, duplicate and reordered Components (${source})`, async ({ page }) => {
      const sort = { by: 'value', direction: 'asc' };
      const config = {
        sort: { stacks: { by: 'magnitude' } },
        stacks: [{ name: 'Phases', mode: 'actual', position: 0, scale: { min: -50, max: 50 }, sort,
          components: [false, { name: 'A', value: 'sensor.a', position: 1 }, { name: 'B', value: 10, position: 'first' }] }],
      };
      const editor = await mount(page, source, config);
      const rows = editor.locator('.stack-component-shell');
      const output = () => page.evaluate(() => window.__barEvents.at(-1));
      const setReading = value => editor.evaluate((el, reading) => {
        el.hass = { states: { 'sensor.a': window.__sbcpCreateState(reading) } };
      }, value);
      const stackPosition = editor.locator('.stack-core-fields [data-kind="sort-position"]');
      await expect(stackPosition).toHaveValue('configured');
      await expect(editor.locator('.stack-core-fields')).toContainText('positive whole number');
      await stackPosition.selectOption('first');
      await rows.first().locator('[data-action="toggle-stack-component"]').press('Enter');
      const position = rows.first().locator('[data-kind="sort-position"]');
      await position.focus();
      await setReading(5);
      await expect(rows.first()).toContainText('Multiple Components');
      await setReading(-5);
      await expect(rows.first()).not.toContainText('Multiple Components');
      await expect(position).toBeFocused();
      expect((await output()).stacks[0]).toEqual({ ...config.stacks[0], position: 'first' });
      await position.selectOption('last');
      await rows.first().locator('[data-action="move-stack-component-down"]').press('Enter');
      const switched = (await output()).stacks[0].components;
      expect(switched).toEqual([false, config.stacks[0].components[2], { ...config.stacks[0].components[1], position: 'last' }]);
      await rows.last().locator('[data-action="duplicate-stack-component"]').press('Enter');
      expect((await output()).stacks[0].components.at(-1).position).toBe('last');
      await expect(rows.last()).toContainText('Multiple Components');
      page.once('dialog', dialog => dialog.accept());
      await rows.last().locator('[data-action="remove-stack-component"]').press('Enter');
      await expect(rows).toHaveCount(2);
      await expect(rows.last()).not.toContainText('Multiple Components');
      await editor.locator('[data-action="add-stack-component"]').press('Enter');
      expect((await output()).stacks[0].components.slice(0, 3)).toEqual(switched);
      expect((await output()).stacks[0].sort).toEqual(sort);
      expect((await output()).sort).toEqual(config.sort);
    });

    test(`Stack presentation edits preserve inherited and untouched fields (${source})`, async ({ page }) => {
      const config = {
        legend: { mode: 'expanded', future: { keep: true } },
        stacks: [{ name: 'Storage', mode: 'actual', components: [{ value: 30 }],
          segment_labels: { show_unit: 'future', extra: 1 } }],
      };
      const editor = await mount(page, source, config);
      const cardName = editor.locator('[data-field="segment-label"][data-segment-label="show_name"]');
      const stack = editor.locator('.bar-shell[data-bar-kind="stack"]');
      const disclosure = stack.locator('button[data-group="segment-labels"]');
      await disclosure.click();
      const name = stack.locator('[data-kind="stack-segment-label"][data-segment-label="show_name"]');
      const unit = stack.locator('[data-kind="stack-segment-label"][data-segment-label="show_unit"]');
      await expect(name.locator('option').first()).toHaveText('Inherit (off)');
      await expect(unit).toHaveValue('configured');
      await cardName.selectOption('true');
      await expect(name.locator('option').first()).toHaveText('Inherit (on)');
      await name.selectOption('false');
      await expect(name).toHaveValue('false');
      await name.selectOption('');
      const mode = editor.locator('[data-field="stack-legend-mode"]');
      await expect(mode).toHaveValue('expanded');
      await mode.selectOption('collapsed');
      const outgoing = await page.evaluate(() => window.__barEvents.at(-1));
      expect(outgoing).toEqual({ ...config, segment_labels: { show_name: true },
        legend: { ...config.legend, mode: 'collapsed' } });
      await page.evaluate(config => window.__editor.setConfig({ ...config, title: 'Reopened' }), outgoing);
      await expect(mode).toHaveValue('collapsed');
      await expect(cardName).toHaveValue('true');
      await expect(unit).toHaveValue('configured');
      await mode.selectOption('');
      expect(await page.evaluate(() => window.__barEvents.at(-1))).toEqual({
        ...outgoing, title: 'Reopened', legend: { future: { keep: true } },
      });
    });

    test(`Range authoring on a single-Entity Card preserves Band gradient and tracks the live value (${source})`, async ({ page }) => {
      const paint = { fill_style: 'band_gradient', color: '#3479ab', opacity: 73 };
      const config = { entities: ['sensor.room'], bar: { paint, animated: false } };
      const editor = await mount(page, source, config);
      await editor.evaluate(el => {
        const card = document.createElement('sensor-bar-card-plus');
        el.addEventListener('config-changed', event => {
          card.setConfig(event.detail.config);
          card.hass = { states: { 'sensor.room': window.__sbcpCreateState(35) } };
          document.body.append(card);
        });
      });
      const ranges = editor.locator('#card-ranges');
      const automatic = editor.locator('#stack-legend-mode option').first();
      await expect(automatic).toHaveText('Automatic (Off)');
      await editor.locator('#card-group-ranges').click();
      await ranges.locator('[data-action="range-add"]').click();
      await expect(automatic).toHaveText('Automatic (Compact)');
      const needle = { show: true, fill_extent: 'value' };
      expect(await page.evaluate(() => window.__barEvents)).toEqual([{
        ...config, bar: { ...config.bar, needle }, ranges: [{ start: '25%', end: '75%', paint: { opacity: 0 } }],
      }]);
      const track = page.locator('sensor-bar-card-plus .bar-track');
      await expect(track.locator('.needle-marker')).toBeVisible();
      await expect(track.locator('.bar-range-fills > div')).toHaveCSS('opacity', '0');
      await expect(track.locator('.bar-range-outlines > div')).toBeVisible();
      await expect(track.locator('.bar-fill-reveal')).toHaveCSS('clip-path', /65%/);
      await expect(editor.locator('#bar-needle-fill-extent')).toHaveValue('value');
      await expect(editor.locator('#bar-needle-fill-extent').locator('..')).toContainText('Baseline takes precedence');
      await ranges.locator('summary').first().click();
      const opacity = ranges.locator('[data-paint-property="opacity"]');
      await expect(opacity).toHaveValue('0');
      await opacity.fill('');
      await expect(opacity).toHaveAttribute('placeholder', '100');
      await expect(track.locator('.bar-range-fills > div')).toHaveCSS('opacity', '1');
      await opacity.press('ArrowDown');
      await expect(track.locator('.bar-range-fills > div')).toHaveCSS('opacity', '0.99');
      await ranges.locator('[data-action="range-remove"]').click();
      await expect(automatic).toHaveText('Automatic (Off)');
      expect((await page.evaluate(() => window.__barEvents.at(-1))).bar).toEqual({ ...config.bar, needle });
    });

    test(`Range authoring keeps local lists, endpoint sources and Paint independent through preview and reopen (${source})`, async ({ page }) => {
      const config = {
        entities: ['sensor.room'],
        stacks: [{ mode: 'actual', name: 'Storage', components: [{ value: 30 }] },
          { mode: 'proportional', ranges: [{ future: true }], components: [{ value: 70 }] }],
        future: { preserve: true },
      };
      const editor = await mount(page, source, config);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await editor.evaluate((el, raw) => {
        const card = document.createElement('sensor-bar-card-plus');
        card.setConfig(raw);
        el.hass = card.hass = { states: { 'sensor.room': { state: '35', attributes: { high: 65, unit_of_measurement: 'W' } } } };
        document.body.append(card);
        el.addEventListener('config-changed', event => card.setConfig(event.detail.config));
        el._paintPresetRegistry = { status: 'ready', presets: { ocean: { fill_style: 'solid', color: '#008080' } } };
      }, config);
      const payload = () => page.evaluate(() => window.__barEvents.at(-1));
      const entity = editor.locator('.entity-shell');
      const stack = editor.locator('.stack-shell').first();
      const card = editor.locator('#card-ranges');
      const panel = entity.locator('.range-panel');
      const row = panel.locator('[data-range-key]').first();
      const button = (root, action) => root.locator(`[data-action="range-${action}"]`);
      const control = (root, kind) => root.locator(`[data-kind="range-${kind}"]`);
      const disclose = async locator => {
        if (await locator.getAttribute('aria-expanded') === 'false') await locator.click();
      };
      await disclose(entity.locator('[data-action="toggle-entity-overrides"]'));
      await disclose(entity.locator('button[data-group="ranges"]'));
      await button(panel, 'add').press('Enter');
      const bar = { needle: { show: true, fill_extent: 'value' } };
      expect(await page.evaluate(() => window.__barEvents)).toEqual([{ ...config,
        entities: [{ entity: 'sensor.room', bar, ranges: [{ start: '25%', end: '75%', paint: { opacity: 0 } }] }] }]);
      await expect(row.locator('button.override-group-toggle').first()).toBeFocused();
      const track = page.locator('sensor-bar-card-plus .bar-track').first();
      const fill = track.locator('.bar-range-fills > div');
      await expect(track.locator('.needle-marker')).toHaveCount(1);
      await expect(fill).toHaveCSS('opacity', '0');
      await expect(control(row, 'paint-opacity')).toHaveValue('0');
      const name = control(row, 'name');
      await name.fill('Comfort');
      await expect(name).toBeFocused();
      await expect(page.locator('sensor-bar-card-plus .sbcp-stack-legend')).toContainText('Comfort');
      await name.fill('');
      expect((await payload()).entities[0].ranges[0]).not.toHaveProperty('name');
      const start = control(row, 'start-value');
      await start.fill('-');
      await expect(start).toBeFocused();
      expect((await payload()).entities[0].ranges[0].start).toBe('25%');
      await start.fill('80');
      await expect(fill).toHaveCount(0);
      await start.fill('');
      expect((await payload()).entities[0].ranges[0]).not.toHaveProperty('start');
      await expect(panel.locator('.range-diagnostics')).toContainText('start');
      await start.fill('10%');
      await expect(fill).toHaveCount(1);
      await control(row, 'end-entity').fill('sensor.room');
      expect(await control(row, 'end-value').inputValue()).toBe('75%');
      await control(row, 'end-attribute').fill('high');
      expect(await fill.evaluate(node => node.style.width)).toBe('55%');
      await control(row, 'end-value').fill('');
      expect((await payload()).entities[0].ranges[0].end).toEqual({ entity: { id: 'sensor.room', attribute: 'high' } });
      expect(await fill.evaluate(node => node.style.width)).toBe('55%');
      await control(row, 'end-value').fill('70');
      expect(await fill.evaluate(node => node.style.width)).toBe('55%');
      await control(row, 'end-entity').fill('');
      expect(await fill.evaluate(node => node.style.width)).toBe('60%');
      await control(row, 'end-entity').fill('sensor.room');
      await control(row, 'end-attribute').fill('high');
      const paint = row.locator('.paint-editor');
      await paint.locator('summary').click();
      page.once('dialog', dialog => dialog.dismiss());
      await control(row, 'paint-preset').selectOption('ocean');
      expect((await payload()).entities[0].ranges[0].paint).toEqual({ opacity: 0 });
      page.once('dialog', dialog => dialog.accept());
      await control(row, 'paint-preset').selectOption('ocean');
      expect((await payload()).entities[0].ranges[0].paint).toEqual({ preset: 'ocean' });
      await control(row, 'paint-opacity').fill('45');
      await expect(fill).toHaveCSS('opacity', '0.45');
      expect((await payload()).entities[0]).toEqual({ entity: 'sensor.room', bar, ranges: [
        { start: { percent: 10 }, end: { entity: { id: 'sensor.room', attribute: 'high' }, fixed: 70 }, paint: { preset: 'ocean', opacity: 45 } },
      ] });
      await page.evaluate(() => { window.__mount.style.width = '240px'; });
      expect(await panel.evaluate(node => {
        const { left, right } = node.getBoundingClientRect();
        return [...node.querySelectorAll('input, select, button')].filter(el => el.checkVisibility())
          .filter(el => el.getBoundingClientRect().right > right + 1 || el.getBoundingClientRect().left < left - 1)
          .map(el => el.id || el.dataset.action);
      })).toEqual([]);
      await page.evaluate(() => { window.__mount.style.width = '360px'; });
      await button(panel, 'add').click();
      const first = await name.elementHandle();
      await button(row, 'down').click();
      expect(await first.evaluate(el => el.isConnected)).toBe(true);
      expect((await payload()).entities[0].ranges[1].paint.preset).toBe('ocean');
      await button(row, 'remove').click();
      await button(row, 'remove').click();
      expect((await payload()).entities[0]).toEqual({ entity: 'sensor.room', bar, ranges: [] });
      await disclose(editor.locator('#card-group-ranges'));
      await button(card, 'add').click();
      await control(card, 'name').fill('Shared');
      await control(card, 'start-entity').fill('sensor.low');
      await expect(control(card, 'start-value')).toHaveValue('25%');
      await expect(fill).toHaveCount(0);
      await button(panel, 'inherit').click();
      await expect(fill).toHaveCount(1);
      await expect(panel.locator('[data-range-key]')).toHaveCount(0);
      await button(panel, 'override').click();
      await disclose(row.locator('button.override-group-toggle').first());
      await control(row, 'name').fill('Local');
      await control(row, 'start-value').fill('20%');
      await disclose(stack.locator('[data-action="toggle-bar"]'));
      await disclose(stack.locator('button[data-group="ranges"]'));
      await button(stack, 'clear').click();
      expect((await payload()).stacks[0].ranges).toEqual([]);
      await button(stack, 'add').click();
      await control(stack, 'start-value').fill('');
      await stack.locator('[data-action="toggle-bar"]').click();
      await stack.locator('[data-action="toggle-bar"]').click();
      await expect(stack.locator('.stack-diagnostic').filter({ hasText: 'valid start' })).toHaveCount(1);
      await control(stack, 'start-value').fill('15');
      await control(stack, 'start-entity').fill('sensor.room');
      await control(stack, 'start-attribute').fill('high');
      await expect(stack.locator('.stack-diagnostic').filter({ hasText: 'valid start' })).toHaveCount(0);
      await control(stack, 'name').fill('Reserve');
      await stack.locator('[data-paint-destination="range"] summary').click();
      await expect(control(stack, 'paint-opacity')).toHaveValue('0');
      await control(stack, 'paint-opacity').fill('36');
      await expect(editor.locator('.stack-shell').last().locator('.range-panel')).toHaveCount(0);
      const saved = await payload();
      expect(saved).toEqual({ ...config, ranges: [{ name: 'Shared', start: { entity: 'sensor.low', percent: 25 }, end: '75%', paint: { opacity: 0 } }],
        entities: [{ entity: 'sensor.room', bar, ranges: [{ name: 'Local', start: { entity: 'sensor.low', percent: 20 }, end: '75%', paint: { opacity: 0 } }] }],
        stacks: [{ ...config.stacks[0], ranges: [{ name: 'Reserve', start: { entity: { id: 'sensor.room', attribute: 'high' }, fixed: 15 }, end: '75%', paint: { opacity: 36 } }] }, config.stacks[1]],
      });
      await control(stack, 'name').fill('Discard');
      await editor.evaluate((el, raw) => el.setConfig(raw), saved);
      await expect(control(stack, 'name')).toHaveValue('Reserve');
      const reopened = await mount(page, source, saved);
      await expect(control(reopened.locator('#card-ranges'), 'name')).toHaveValue('Shared');
      await expect(control(reopened.locator('#card-ranges'), 'start-value')).toHaveValue('25%');
      await expect(control(reopened.locator('.entity-shell'), 'start-value')).toHaveValue('20%');
      await expect(control(reopened.locator('.stack-shell').first(), 'start-value')).toHaveValue('15');
      await expect(control(reopened.locator('.stack-shell').first(), 'start-attribute')).toHaveValue('high');
      expect(await page.evaluate(() => window.__barEvents)).toEqual([]);
      expect(errors).toEqual([]);
    });

    test(`Range authoring retains picker context and calibrated Paint coordinates when an Entity moves (${source})`, async ({ page }) => {
      const segments = [{ from: 0, to: 40, color: '#ff0000' }, { from: 40, to: 100, color: '#00ff00' }];
      const gradient_stops = [{ pos: 0, color: '#000000' }, { pos: 90, color: '#ffffff' }];
      const config = { ranges: [{ start: '5%', end: 42, paint: { opacity: 30 } }], entities: [
        { entity: 'sensor.a', ranges: [
          { start: { value: 5 }, end: 'sensor.b', paint: { fill_style: 'bands', segments }, extra: 'keep' },
          { start: 8, end: { percent: 60 }, paint: { fill_style: 'gradient', gradient_stops } },
        ] }, { entity: 'sensor.b', ranges: [] },
      ] };
      const editor = await mount(page, source, config);
      const key = (await keys(editor)).entities[0];
      const owner = editor.locator(`[data-item-key="${key}"]`);
      await owner.locator('[data-action="toggle-entity-overrides"]').click();
      await owner.locator('button[data-group="ranges"]').click();
      const rows = owner.locator('[data-range-key]');
      for (const row of await rows.all()) {
        await row.locator('.override-group-toggle').first().click();
        await row.locator('.paint-editor summary').click();
      }
      await page.evaluate(defineSourcePickers);
      const picker = rows.first().locator('ha-entity-picker[data-kind="range-end-entity"]');
      expect(await picker.evaluate(el => el.value)).toBe('sensor.b');
      await picker.evaluate(chooseSource, 'sensor.b');
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(0);
      await picker.evaluate(chooseSource, 'sensor.limit');
      const attribute = rows.first().locator('ha-entity-attribute-picker');
      expect(await attribute.evaluate(el => [el.entityId, !!el.hass])).toEqual(['sensor.limit', true]);
      await attribute.evaluate(chooseSource, 'high');
      expect(await page.evaluate(() => window.__barEvents.at(-1).entities[0].ranges[0])).toMatchObject({
        start: { value: 5 }, end: { entity: { id: 'sensor.limit', attribute: 'high' } },
      });
      const start = rows.first().locator('ha-entity-picker[data-kind="range-start-entity"]');
      await start.evaluate(chooseSource, 'sensor.limit');
      await start.evaluate(chooseSource, undefined);
      await expect(rows.first().locator('[data-kind="range-start-value"]')).toHaveValue('5');
      const handle = owner.locator('[data-action="drag-bar"]');
      await handle.press('Space');
      await handle.press('ArrowDown');
      await handle.press('Enter');
      const segment = rows.first().locator('[data-kind="segment-to"]').first();
      const stop = rows.last().locator('[data-kind="gradient-pos"]').last();
      await segment.fill('35');
      await segment.press('Enter');
      await stop.fill('95');
      await stop.press('Enter');
      const result = await page.evaluate(() => window.__barEvents.at(-1));
      expect(result.entities[1].ranges).toEqual([
        { start: { fixed: 5 }, end: { entity: { id: 'sensor.limit', attribute: 'high' } }, extra: 'keep',
          paint: { fill_style: 'bands', segments: [{ ...segments[0], to: 35 }, segments[1]] } },
        { start: 8, end: { percent: 60 }, paint: { fill_style: 'gradient', gradient_stops: [gradient_stops[0], { ...gradient_stops[1], pos: 95 }] } },
      ]);
      expect(result.ranges).toEqual(config.ranges);
      await editor.locator('#card-group-ranges').click();
      const defaults = editor.locator('#card-ranges');
      await defaults.locator('button.override-group-toggle').first().click();
      await defaults.locator('summary').click();
      await defaults.locator('[data-paint-property="opacity"]').fill('20');
      expect(await page.evaluate(() => window.__barEvents.at(-1))).toEqual({
        ...result, ranges: [{ start: '5%', end: 42, paint: { opacity: 20 } }],
      });
    });

    test(`Legend edits preview, echo and reopen without changing unrelated bar settings (${source})`, async ({ page }) => {
      const config = {
        entities: [{ entity: 'sensor.room', name: 'Room', bar: { needle: true }, target: { at: 21 }, extra: [true, 5] }],
        stacks: [{ name: 'Demand', mode: 'actual', components: [{ value: 30 }], segment_labels: { show_unit: true } }],
        future: { keep: '  unchanged  ' },
      };
      const editor = await mount(page, source, config);
      await editor.evaluate((el, raw) => {
        const preview = document.createElement('sensor-bar-card-plus');
        preview.setConfig(raw);
        preview.hass = { states: { 'sensor.room': { state: '19', attributes: { unit_of_measurement: '°C' } } } };
        preview.preview = true;
        document.body.append(preview);
        el.addEventListener('config-changed', event => preview.setConfig(event.detail.config));
      }, config);
      const mode = editor.locator('[data-field="stack-legend-mode"]');
      const entity = editor.locator('.entity-shell [data-kind="bar-legend"]');
      const stack = editor.locator('[data-bar-kind="stack"] [data-kind="bar-legend"]');
      const legend = page.locator('sensor-bar-card-plus .sbcp-stack-legend');
      const groups = legend.locator('.sbcp-stack-legend-group');
      const edits = [];
      const choose = async (control, value, payload) => {
        await control.focus();
        await control.selectOption(value);
        edits.push(payload);
        expect(await page.evaluate(() => window.__barEvents)).toEqual(edits);
        await expect(control).toBeFocused();
        await expect(control).toHaveValue(value);
      };
      await expect(mode.locator('option')).toHaveText(['Automatic (Compact)', 'Off', 'Collapsed', 'Compact', 'Expanded']);
      await expect(entity.locator('option')).toHaveText(['Automatic (On)', 'On', 'Off']);
      await expect(groups).toHaveCount(2);
      await legend.locator('[data-command="details"]').click();
      await groups.last().locator('[data-command="cycle"]').click();
      await legend.getByRole('button', { name: 'Legend' }).click();
      expect(await page.evaluate(() => Object.keys(localStorage).filter(key => key.startsWith('sbcp.legend:')))).toEqual([]);
      const on = { ...config, entities: [{ ...config.entities[0], legend: true }] };
      await choose(entity, 'true', on);
      const showStack = async () => {
        const toggle = editor.locator('[data-bar-kind="stack"] [data-action="toggle-bar"]');
        if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
      };
      await showStack();
      await expect(stack.locator('option')).toHaveText(['Automatic (On)', 'On', 'Off']);
      const onlyRoom = { ...on, stacks: [{ ...config.stacks[0], legend: false }] };
      await choose(stack, 'false', onlyRoom);
      await expect(groups).toHaveCount(1);
      await expect(entity.locator('option').first()).toHaveText('Automatic (Off)');
      await expect(groups.first()).toHaveAttribute('data-key', 'entity:0');
      await choose(mode, 'off', { ...onlyRoom, legend: { mode: 'off' } });
      await expect(legend).toHaveCount(0);
      await expect(stack.locator('option').first()).toHaveText('Automatic (Off)');
      await choose(mode, '', onlyRoom);
      await expect(legend).toHaveAttribute('data-mode', 'compact');
      await choose(stack, '', on);
      await expect(groups).toHaveCount(2);
      await choose(stack, 'true', { ...on, stacks: [{ ...config.stacks[0], legend: true }] });
      await choose(stack, 'false', onlyRoom);
      const saved = { ...onlyRoom, legend: { mode: 'expanded' } };
      await choose(mode, 'expanded', saved);
      await expect(legend).toHaveAttribute('data-details', '');
      // Simulate Save with a fresh editor and Cancel by reloading its last saved payload.
      await mount(page, source, await page.evaluate(() => window.__barEvents.at(-1)));
      edits.length = 0;
      await expect(mode).toHaveValue('expanded');
      await expect(entity).toHaveValue('true');
      const reset = { ...saved, entities: config.entities };
      await choose(entity, '', reset);
      await expect(mode.locator('option').first()).toHaveText('Automatic (Off)');
      await expect(entity.locator('option').first()).toHaveText('Automatic (On)');
      await choose(entity, 'false', { ...reset, entities: [{ ...config.entities[0], legend: false }] });
      await editor.evaluate((el, raw) => el.setConfig(raw), saved);
      await expect(entity).toHaveValue('true');
      await showStack();
      await expect(stack).toHaveValue('false');
      expect(await page.evaluate(() => window.__barEvents)).toEqual(edits);
    });

    test(`clearing and reselecting a shorthand Entity preserves its Attribute (${source})`, async ({ page }) => {
      const config = {
        entity: 'sensor.first', name: ' Power ', attribute: 'watts', icon: false,
        target: { enabled: false, value: 74 }, future: { keep: [1, false] },
      };
      const editor = await mount(page, source, config);
      const row = editor.locator('.entity-shell');
      const fallback = row.locator('input[data-kind="entity-input"]');
      const attribute = row.locator('input[data-kind="entity-attribute"]');
      const emitted = () => page.evaluate(() => window.__barEvents);
      const reading = payload => page.evaluate(async config => {
        const card = document.createElement('sensor-bar-card-plus');
        card.setConfig(config);
        card.hass = { states: {
          'sensor.first': { state: '3', attributes: { watts: 31 } },
          'sensor.second': { state: '9', attributes: { watts: 92 } },
        } };
        document.querySelector('#mount').append(card);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const value = card.shadowRoot.querySelector('.row[data-entity] .value-right-number')?.textContent;
        card.remove();
        return value ?? null;
      }, payload);

      const blank = { ...config, entity: '' };
      const selected = { ...config, entity: 'sensor.second' };
      expect(await reading(config)).toBe('31');
      await fallback.fill('');
      expect(await emitted()).toEqual([blank]);
      await fallback.press('Tab');
      await fallback.fill('sensor.second');
      await fallback.press('Tab');
      const fallbackEvents = await emitted();
      expect.soft(fallbackEvents).toEqual([blank, selected]);
      expect.soft(await reading(fallbackEvents.at(-1))).toBe('92');

      // Start a native-style picker session with delayed acknowledgement.
      await page.addInitScript(() => customElements.define('ha-entity-picker', class extends HTMLElement {}));
      await mount(page, source, config);
      await page.evaluate(() => { window.__echoBarConfig = false; });
      const picker = row.locator('ha-entity-picker[data-kind="entity-picker"]');
      const pickerNode = await picker.elementHandle();
      const select = (node, value) => node.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
      await picker.evaluate(select, '');
      await expect(row.locator('.entity-subtitle')).toHaveText('Configure entity');
      await picker.evaluate(select, 'sensor.second');
      const pickerEvents = await emitted();
      expect.soft(pickerEvents).toEqual([blank, selected]);
      expect.soft(await reading(pickerEvents.at(-1))).toBe('92');
      await editor.evaluate((node, [older, newer]) => {
        node.setConfig(older);
        node.setConfig(newer);
      }, [blank, selected]);
      expect(await picker.evaluate((node, old) => node === old, pickerNode)).toBe(true);
      expect(await picker.evaluate(node => node.value)).toBe('sensor.second');
      await expect(attribute).toHaveValue('watts');
      await picker.evaluate(select, 'sensor.second');
      expect(await emitted()).toEqual([blank, selected]);
    });

    test(`shorthand Icon agrees with the live row before and after promotion (${source})`, async ({ page }) => {
      const config = { entity: 'sensor.power', attribute: 'watts', name: 'Power', icon: false };
      const editor = await mount(page, source, config);
      const mode = value => editor.locator(`[data-kind="entity-icon-mode"][data-index="0"][value="${value}"]`);
      const preview = payload => page.evaluate(config => {
        const card = document.createElement('sensor-bar-card-plus');
        card.setConfig(config);
        document.body.append(card);
        const icons = ['mdi:fan', 'mdi:flash'].map(icon => {
          card.hass = { states: { 'sensor.power': { state: '3', attributes: { watts: 42, icon } } } };
          return card.shadowRoot.querySelector('.row[data-entity="sensor.power"] ha-icon')?.getAttribute('icon') ?? null;
        });
        card.remove();
        return icons;
      }, payload);
      await expect(mode('off')).toBeChecked();
      expect.soft(await preview(config)).toEqual([null, null]);
      const custom = { ...config, icon: 'mdi:star' };
      await editor.evaluate((el, raw) => el.setConfig(raw), custom);
      await expect(mode('custom')).toBeChecked();
      expect.soft(await preview(custom)).toEqual(['mdi:star', 'mdi:star']);
      expect(await page.evaluate(() => window.__barEvents)).toEqual([]);
      await editor.locator('[data-action="add-entity"]').click();
      const saved = { entities: [custom, { entity: '' }] };
      expect(await page.evaluate(() => window.__barEvents)).toEqual([saved]);
      await mount(page, source, saved);
      await expect(mode('custom')).toBeChecked();
      expect(await preview(saved)).toEqual(['mdi:star', 'mdi:star']);
      await mode('default').check();
      const automatic = await page.evaluate(() => window.__barEvents.at(-1));
      expect(automatic.entities[0]).not.toHaveProperty('icon');
      expect(await preview(automatic)).toEqual(['mdi:fan', 'mdi:flash']);
    });

    test(`mouse drag reorders a mixed list once (${source})`, async ({ page }) => {
      await page.addInitScript(() => customElements.define('ha-entity-picker', class extends HTMLElement {}));
      const editor = await mount(page, source, {
        entities: [{ entity: 'sensor.one', name: 'One' }, { entity: 'sensor.two', name: 'Two' }, { entity: 'sensor.three', name: 'Three' }],
        stacks: [{ name: 'Power stack', mode: 'actual', order: 150, components: [] }],
      }, { height: 800 });
      const current = await keys(editor);
      const entityKey = current.entities[0];
      const movedRow = editor.locator(`.bar-shell[data-item-key="${entityKey}"]`);
      const movedPicker = await movedRow.locator('[data-kind="entity-picker"]').elementHandle();
      const selectEntity = (node, value) => node.dispatchEvent(new CustomEvent('value-changed', { detail: { value } }));
      const beforeEvents = await page.evaluate(() => window.__barEvents.length);
      const handle = editor.locator(`.bar-shell[data-item-key="${entityKey}"] [data-action="drag-bar"]`);
      await handle.scrollIntoViewIfNeeded();
      const targetBox = await rowBox(editor, current.entities[2]);
      await handle.hover();
      await page.mouse.down();
      await page.mouse.move(targetBox.x + 20, targetBox.y + targetBox.height - 8, { steps: 8 });
      await page.mouse.up();
      await expect.poll(() => page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 1);
      const after = await editor.evaluate(el => ({
        bodies: el.shadowRoot.querySelectorAll('.bar-shell').length,
        firstKey: el.shadowRoot.querySelector('.bar-shell')?.dataset.itemKey,
        keys: el._barSession.entities.map(entry => entry.key),
      }));
      expect(after.bodies).toBe(4);
      expect(after.firstKey).toBe(current.stacks[0]);
      expect(after.keys[2]).toBe(entityKey);
      const emitted = await page.evaluate(() => window.__barEvents.at(-1));
      expect(emitted).toEqual({
        entities: [{ entity: 'sensor.two', name: 'Two', order: 2 }, { entity: 'sensor.three', name: 'Three', order: 3 },
          { entity: 'sensor.one', name: 'One', order: 4 }],
        stacks: [{ name: 'Power stack', mode: 'actual', order: 1, components: [] }],
      });

      expect(await movedPicker.evaluate(node => [node.isConnected, node.label])).toEqual([true, 'Entity 3']);
      await movedPicker.evaluate(selectEntity, 'sensor.moved');
      expect(await page.evaluate(() => window.__barEvents.at(-1).entities[2].entity)).toBe('sensor.moved');
      await movedRow.locator('[data-action="duplicate-entity"]').click();
      const copyRow = editor.locator('.bar-shell[data-expanded="true"]');
      const copyPicker = await copyRow.locator('[data-kind="entity-picker"]').elementHandle();
      expect(await copyPicker.evaluate(node => node.value)).toBe('sensor.moved');
      await movedPicker.evaluate(selectEntity, 'sensor.hidden');
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 3);
      await copyPicker.evaluate(selectEntity, 'sensor.copy');
      expect(await page.evaluate(() => window.__barEvents.at(-1).entities[3].entity)).toBe('sensor.copy');
      page.once('dialog', dialog => dialog.accept());
      await copyRow.locator('[data-action="remove-entity"]').click();
      expect(await copyPicker.evaluate(node => node.isConnected)).toBe(false);
      await copyPicker.evaluate(selectEntity, 'sensor.obsolete');
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 5);
      expect(await page.evaluate(() => window.__barEvents.at(-1).entities.map(entry => entry.entity)))
        .toEqual(['sensor.two', 'sensor.three', 'sensor.moved']);
    });

    test(`a focused Attribute upgrades after dragging the expanded second bar above the first (${source})`, async ({ page }) => {
      const editor = await mount(page, source, {
        entities: [{ entity: 'sensor.one', attribute: 'one' }, { entity: 'sensor.two', attribute: 'two' }],
      }, { height: 800 });
      const [first, second] = (await keys(editor)).entities;
      const row = editor.locator(`.bar-shell[data-item-key="${second}"]`);
      await row.locator('[data-action="toggle-bar"]').click();
      const fallback = row.locator('input[data-kind="entity-attribute"]');
      await fallback.focus();
      const original = await fallback.elementHandle();
      await page.evaluate(() => customElements.define('ha-entity-attribute-picker', class extends HTMLElement {}));
      await row.locator('[data-action="drag-bar"]').hover();
      const target = await rowBox(editor, first);
      await page.mouse.down();
      await page.mouse.move(target.x + 20, target.y + 6, { steps: 8 });
      await page.mouse.up();

      expect(await editor.locator('.bar-shell').first().getAttribute('data-item-key')).toBe(second);
      expect(await original.evaluate(node => node.getRootNode().activeElement === node)).toBe(true);
      await fallback.fill('two_complete');
      await fallback.press('Tab');
      const attribute = row.locator('[data-kind="entity-attribute"]');
      expect(await attribute.evaluate(node => [node.localName, node.value, node.entityId]))
        .toEqual(['ha-entity-attribute-picker', 'two_complete', 'sensor.two']);
      expect(await page.evaluate(() => window.__barEvents.map(config => config.entities[0].attribute)))
        .toEqual(['two', 'two_complete']);
    });

    test(`keyboard reorder preserves disclosure, draft, focus and viewport (${source})`, async ({ page }) => {
      const editor = await mount(page, source, {
        entities: [{ entity: 'sensor.one', order: 50, target: { at: 23 } }, { entity: 'sensor.two' }, { entity: 'sensor.three', order: 'invalid' }],
      });
      const before = await keys(editor);
      const key = before.entities[0];
      await editor.locator(`.bar-shell[data-item-key="${key}"] [data-action="toggle-entity-overrides"]`).click();
      await editor.locator(`.bar-shell[data-item-key="${key}"] #entity-0-group-target`).click();
      const draft = editor.locator(`.bar-shell[data-item-key="${key}"] #entity-0-target-value`);
      await draft.fill('-');
      await draft.focus();
      await editor.evaluate(el => { el.hass = { states: { 'sensor.unrelated': { state: '1' } } }; });
      await expect(draft).toHaveValue('-');
      const beforeEvents = await page.evaluate(() => window.__barEvents.length);
      const handle = editor.locator(`.bar-shell[data-item-key="${key}"] [data-action="drag-bar"]`);
      await handle.focus();
      await handle.scrollIntoViewIfNeeded();
      const beforeScroll = await page.evaluate(() => window.__mount.scrollTop);
      await handle.press('Space');
      await page.keyboard.press('ArrowDown');
      await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
      await page.keyboard.press('Escape');
      await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
      await expect(handle).toBeFocused();
      await expect(draft).toHaveValue('23');
      expect(await page.evaluate(() => window.__mount.scrollTop)).toBe(beforeScroll);
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents);

      await handle.press('Space');
      await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
      await page.keyboard.down('Enter');
      expect(await editor.locator('.bar-drop-indicator').count()).toBe(0);
      await page.keyboard.down('Enter'); // Playwright marks a second down without up as auto-repeat.
      await page.keyboard.up('Enter');
      expect(await editor.locator('.bar-drop-indicator').count()).toBe(0);
      await expect(editor.locator('.is-reordering')).toHaveCount(0);
      await expect(handle).toBeFocused();
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents);

      await handle.press('Space');
      await handle.press('ArrowDown');
      await page.keyboard.press('Enter');
      await expect.poll(() => page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 1);
      await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
      await expect(editor.locator('.is-reordering')).toHaveCount(0);
      const after = await editor.evaluate(el => {
        const row = el.shadowRoot.querySelector(`.bar-shell[data-item-key="${el._barSession.entities[1].key}"]`);
        return {
          expanded: row.querySelector('#entity-1-group-target')?.getAttribute('aria-expanded'),
          draft: row.querySelector('[data-kind="entity-target-value"]')?.value,
          focused: el.shadowRoot.activeElement?.dataset?.action,
          scroll: window.__mount.scrollTop,
          keys: el._barSession.entities.map(entry => entry.key),
        };
      });
      expect(after.keys[0]).toBe(before.entities[1]);
      expect(after.keys[1]).toBe(key);
      expect(after.expanded).toBe('true');
      expect(after.draft).toBe('23');
      expect(after.focused).toBe('drag-bar');
      expect(after.scroll).toBe(beforeScroll);
      expect(await page.evaluate(() => window.__barEvents.at(-1).entities)).toEqual([
        { entity: 'sensor.two', order: 1 }, { entity: 'sensor.one', order: 2, target: { at: 23 } }, { entity: 'sensor.three', order: 3 },
      ]);

      if (source === 'src') {
        await handle.press('Space');
        await handle.press('ArrowDown');
        await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
        const replacement = { title: 'Replacement', entities: ['sensor.new', 'sensor.one', 'sensor.other'] };
        await editor.evaluate((el, config) => el.setConfig(config), replacement);
        const indicatorCountAfterReplacement = await editor.locator('.bar-drop-indicator').count();
        await editor.locator('#title').press('Enter');
        expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 1);
        expect(indicatorCountAfterReplacement).toBe(0);
        await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
        expect(await editor.evaluate(el => el._draftConfig)).toEqual(replacement);

        const newKey = (await keys(editor)).entities[0];
        const newHandle = editor.locator(`.bar-shell[data-item-key="${newKey}"] [data-action="drag-bar"]`);
        await newHandle.press('Space');
        await newHandle.press('ArrowDown');
        await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
        const replacedGrabbedRow = await editor.evaluate((el, key) => {
          const previous = el._barRowByKey(key);
          el._rerenderBarItem(key);
          return el._barRowByKey(key) !== previous && !previous.isConnected;
        }, newKey);
        expect(replacedGrabbedRow).toBe(true);
        await editor.locator('#title').press('Enter');
        await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
        expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeEvents + 1);
      }
    });

    test(`rejected bar drops end the gesture and explain malformed Entity entries (${source})`, async ({ page }) => {
      const config = {
        entities: [{ entity: 'sensor.good', name: 'Good' }, null, false],
        stacks: [false, { name: 'Stack', mode: 'actual', order: 250 }],
      };
      const editor = await mount(page, source, config, { height: 660 });
      const [goodKey, nullKey, falseKey] = (await keys(editor)).entities;
      const good = editor.locator(`.bar-shell[data-item-key="${goodKey}"]`);
      const handle = editor.locator(`.bar-shell[data-item-key="${falseKey}"] [data-action="drag-bar"]`);
      await good.locator('[data-action="toggle-entity-overrides"]').click();
      await good.locator('#entity-0-group-layout').click();
      await good.locator('#entity-0-group-target').click();
      const height = good.locator('#entity-0-height');
      await height.focus();
      await page.keyboard.type('-');
      await expect.poll(() => height.evaluate(node => node.validity.badInput)).toBe(true);
      await good.locator('#entity-0-target-value').fill('-');
      await expect.poll(() => height.evaluate(node => node.validity.badInput)).toBe(false);
      await handle.focus();
      await handle.scrollIntoViewIfNeeded();
      await editor.evaluate(el => {
        const root = el.shadowRoot;
        window.__beforeRejectedDrop = {
          draft: el._draftConfig,
          rows: [...root.querySelectorAll('.bar-shell')],
          height: root.querySelector('#entity-0-height'),
          expanded: el._expandedBarKey,
          scroll: window.__mount.scrollTop,
        };
      });

      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
      await page.keyboard.press('Enter');
      expect(await editor.locator('.bar-drop-indicator').count()).toBe(0);
      await expect(editor.locator('.is-reordering')).toHaveCount(0);
      await expect(handle).toBeFocused();
      const warning = editor.getByRole('status').filter({ hasText: /malformed Entity entries/i });
      await expect(warning).toBeVisible();
      await expect(warning).toBeInViewport();
      await expect(warning).toContainText('Correct these entries in YAML');
      await expect(warning).toHaveAttribute('aria-live', 'polite');
      expect(await editor.evaluate(el => {
        const before = window.__beforeRejectedDrop;
        const root = el.shadowRoot;
        const rows = [...root.querySelectorAll('.bar-shell')];
        return {
          sameDraft: el._draftConfig === before.draft,
          sameRows: rows.length === before.rows.length && rows.every((row, i) => row === before.rows[i]),
          sameExpanded: el._expandedBarKey === before.expanded,
          sameScroll: window.__mount.scrollTop === before.scroll,
          sameHeight: root.querySelector('#entity-0-height') === before.height,
          nativeDraft: before.height.validity.badInput,
          targetDraft: root.querySelector('#entity-0-target-value').value,
          events: window.__barEvents.length,
        };
      })).toEqual({ sameDraft: true, sameRows: true, sameExpanded: true, sameScroll: true, sameHeight: true, nativeDraft: false, targetDraft: '', events: 0 });

      await handle.hover();
      const rejectedTarget = await rowBox(editor, nullKey);
      await page.mouse.down();
      await page.mouse.move(rejectedTarget.x + 18, rejectedTarget.y + 3, { steps: 6 });
      await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
      await page.mouse.up();
      await expect(warning).toBeInViewport();
      await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
      await expect(editor.locator('.is-reordering')).toHaveCount(0);
      expect(await page.evaluate(() => window.__barEvents)).toEqual([]);

      await handle.press('Space');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
      await expect(warning).toHaveCount(0);
      await expect(handle).toBeFocused();
      const result = await page.evaluate(async () => {
        const { normalizeCardConfig } = await import('/src/config/normalize.js');
        const { buildBarDescriptors } = await import('/src/view-model/bar-descriptor.js');
        const payload = window.__barEvents[0];
        return {
          count: window.__barEvents.length,
          rejectedSlots: [payload.entities[1], payload.entities[2], payload.stacks[0]],
          sequence: buildBarDescriptors(normalizeCardConfig(payload), payload).map(bar => bar.key),
        };
      });
      expect(result).toEqual({ count: 1, rejectedSlots: [null, false, false], sequence: ['entity:0', 'entity:1', 'entity:2', 'stack:1'] });
      await expect.poll(() => height.evaluate(node => node.validity.badInput)).toBe(false);
    });
  }

  test('the dense Assignment 142 move is rejected atomically by the existing projection', async ({ page }) => {
    const config = {
      entities: [{ entity: 'sensor.e1', order: 201 }, null, false,
        ...Array.from({ length: 98 }, (_, i) => ({ entity: `sensor.e${i + 2}`, order: i + 202 })),
        { entity: 'sensor.e100', order: 301 }],
      stacks: Array.from({ length: 100 }, (_, i) => ({ name: `S${i + 1}`, mode: 'actual', order: i + 200 })),
    };
    const editor = await mount(page, 'src', config);
    const before = await keys(editor);
    const handle = editor.locator(`.bar-shell[data-item-key="${before.entities.at(-1)}"] [data-action="drag-bar"]`);
    await handle.press('Space');
    await page.keyboard.press('ArrowUp');
    await expect(editor.locator('.bar-drop-indicator')).toBeAttached();
    await page.keyboard.press('Enter');
    await expect(editor.locator('.bar-drop-indicator')).toHaveCount(0);
    await expect(editor.locator('.is-reordering')).toHaveCount(0);
    await expect(editor.getByRole('status').filter({ hasText: 'Correct these entries in YAML' })).toBeVisible();
    await expect(handle).toBeFocused();
    expect(await page.evaluate(() => window.__barEvents)).toEqual([]);
    expect(await editor.evaluate(el => el._draftConfig)).toEqual(config);
    expect(await keys(editor)).toEqual(before);
  });

  test('dragging near the bottom edge auto-scrolls the nested editor viewport', async ({ page }) => {
    const entities = Array.from({ length: 14 }, (_, index) => ({ entity: `sensor.s${index}`, name: `Sensor ${index}` }));
    const editor = await mount(page, 'src', { entities }, { height: 300 });
    const current = await keys(editor);
    const firstKey = current.entities[0];
    const handle = editor.locator(`.bar-shell[data-item-key="${firstKey}"] [data-action="drag-bar"]`);
    await handle.scrollIntoViewIfNeeded();
    const mountBox = await page.evaluate(() => {
      const rect = window.__mount.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    await handle.hover();
    const beforeScroll = await page.evaluate(() => window.__mount.scrollTop);
    await page.mouse.down();
    await page.mouse.move(mountBox.x + mountBox.width / 2, mountBox.y + mountBox.height - 6, { steps: 6 });
    await page.waitForTimeout(350);
    expect(await page.evaluate(() => window.__mount.scrollTop)).toBeGreaterThan(beforeScroll);
    await expect.poll(() => page.evaluate(() => window.__mount.scrollTop)).toBeGreaterThan(beforeScroll + 540);
    // Let the drag carry Sensor 3 into reach, then leave the edge band.
    const target = editor.locator(`.bar-shell[data-item-key="${current.entities[3]}"]`);
    await expect.poll(async () => {
      const box = await target.boundingBox();
      return box.y + box.height / 2;
    }, { intervals: [25, 50, 100] }).toBeLessThan(mountBox.y + mountBox.height - 80);
    await page.mouse.move(mountBox.x + 20, mountBox.y + mountBox.height / 2);
    const targetBox = await target.boundingBox();
    const nextBox = await rowBox(editor, current.entities[4]);
    // Drop between the two row midpoints, clear of both auto-scroll bands.
    const start = Math.max(targetBox.y + targetBox.height / 2, mountBox.y + 64);
    const end = Math.min(nextBox.y + nextBox.height / 2, mountBox.y + mountBox.height - 64);
    expect(end - start, 'Reachable drop interval after Sensor 3').toBeGreaterThan(2);
    await page.mouse.move(targetBox.x + 20, (start + end) / 2);
    const dropScroll = await page.evaluate(() => window.__mount.scrollTop);
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => window.__barEvents.length)).toBe(1);
    expect(await page.evaluate(async () => {
      for (let frame = 0; frame < 3; frame += 1) await new Promise(requestAnimationFrame);
      return { payloads: window.__barEvents.map(config => config.entities.map(item => item.entity)),
        scroll: window.__mount.scrollTop };
    })).toEqual({
      payloads: [[...entities.slice(1, 4), entities[0], ...entities.slice(4)].map(item => item.entity)],
      scroll: dropScroll,
    });
  });

  test('page-scrolled drag auto-scrolls with bounded speed, stops at limits and cancels on Escape', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 520 });
    const entities = Array.from({ length: 16 }, (_, index) => ({ entity: `sensor.p${index}`, name: `Page ${index}` }));
    const editor = await mount(page, 'src', { entities }, { pageScroll: true });
    const current = await keys(editor);
    const firstKey = current.entities[0];
    const handle = editor.locator(`.bar-shell[data-item-key="${firstKey}"] [data-action="drag-bar"]`);
    await handle.hover();
    const handleBox = await handle.boundingBox();

    const beforeScroll = await page.evaluate(() => {
      window.__rafSteps = [];
      window.__rafCallsAtLimit = 0;
      let lastY = window.scrollY;
      const origRaf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => origRaf(ts => {
        const before = window.scrollY;
        callback(ts);
        const step = Math.abs(window.scrollY - before);
        if (step > 0) window.__rafSteps.push(step);
        const maxY = document.scrollingElement.scrollHeight - window.innerHeight;
        if (before >= maxY - 1) window.__rafCallsAtLimit += 1;
        lastY = window.scrollY;
      });
      return window.scrollY;
    });

    await page.mouse.down();
    // Move past the bottom viewport edge to exercise both page-edge detection and speed clamping.
    await page.mouse.move(handleBox.x + handleBox.width / 2, 560, { steps: 6 });
    await page.waitForTimeout(300);

    const scrollMetrics = await page.evaluate(() => ({
      scrollY: window.scrollY,
      maxStep: window.__rafSteps.length ? Math.max(...window.__rafSteps) : 0,
      reordering: !!window.__editor.shadowRoot.querySelector('.bar-shell.is-reordering'),
    }));
    expect(scrollMetrics.scrollY).toBeGreaterThan(beforeScroll);
    expect(scrollMetrics.maxStep).toBeLessThanOrEqual(14);
    expect(scrollMetrics.reordering).toBe(true);

    // Jump to the bottom scroll limit and confirm the edge rAF loop terminates instead of spinning.
    await page.evaluate(() => {
      window.scrollTo(0, document.scrollingElement.scrollHeight);
      window.__rafCallsAtLimit = 0;
    });
    await page.mouse.move(handleBox.x + handleBox.width / 2, 518);
    await page.waitForTimeout(180);
    expect(await page.evaluate(() => window.__rafCallsAtLimit)).toBeLessThanOrEqual(2);

    // Pressing Escape during pointer drag must cancel immediately and emit nothing on mouse-up.
    await page.keyboard.press('Escape');
    const afterEscape = await editor.evaluate(el => ({
      reordering: !!el.shadowRoot.querySelector('.bar-shell.is-reordering'),
      indicator: !!el.shadowRoot.querySelector('.bar-drop-indicator'),
    }));
    expect(afterEscape).toEqual({ reordering: false, indicator: false });

    await page.mouse.up();
    await page.waitForTimeout(40);
    expect(await page.evaluate(() => window.__barEvents.length)).toBe(0);
    expect((await keys(editor)).entities).toEqual(current.entities);
  });

  test('row-local replacement preserves native number badInput buffer and visible drafts', async ({ page }) => {
    const editor = await mount(page, 'src', {
      layout: { label: { position: 'hero' }, hero: { value_size: 42 } },
      entities: [{ entity: 'sensor.one', name: 'One' }, { entity: 'sensor.two', name: 'Two' }],
    });
    const current = await keys(editor);
    const key = current.entities[0];
    const row = editor.locator(`.bar-shell[data-item-key="${key}"]`);
    await row.locator('[data-action="toggle-entity-overrides"]').click();
    await row.locator('#entity-0-group-layout').click();
    await row.locator('#entity-0-group-target').click();

    const targetInput = row.locator('#entity-0-target-value');
    await targetInput.fill('-');

    const heightInput = row.locator('#entity-0-height');
    await heightInput.evaluate(node => { window.__heightDraftNode = node; });
    await heightInput.focus();
    await page.keyboard.type('-');
    expect(await heightInput.evaluate(node => node.validity.badInput)).toBe(true);

    await row.locator('#entity-0-label-position').selectOption('hero');
    await expect(row.locator('#entity-0-label-hero-size')).toBeAttached();
    await expect(row.locator('#entity-0-target-value')).toHaveValue('');
    expect(await row.locator('#entity-0-height').evaluate(node => ({
      sameNode: node === window.__heightDraftNode,
      badInput: node.validity.badInput,
    }))).toEqual({ sameNode: true, badInput: true });

    const maximum = row.locator('#entity-0-hero-value-size');
    await maximum.press('-');
    await row.locator('#entity-0-label-position').selectOption('');
    await expect(maximum).toBeFocused();
    expect.soft(await maximum.evaluate(node => node.validity.badInput)).toBe(true);
    await maximum.fill('3');
    await maximum.press('Enter');
    expect.soft(await maximum.inputValue()).toBe('12');
    await expect(maximum).toBeFocused();

    await editor.locator('#title').fill('Edited before reconnect');
    expect(await heightInput.evaluate(node => node.validity.badInput)).toBe(false);
    await heightInput.evaluate(node => { window.__heightDraftNode = node; });
    await editor.evaluate(el => {
      const { parentNode, nextSibling } = el;
      el.remove();
      parentNode.insertBefore(el, nextSibling);
    });
    expect(await heightInput.evaluate(node => ({
      sameNode: node === window.__heightDraftNode,
      badInput: node.validity.badInput,
    }))).toEqual({ sameNode: true, badInput: false });

    // Keep an explicitly Hero Entity eligible across a whole Card Layout render.
    await row.locator('#entity-0-label-position').selectOption('hero');
    await maximum.evaluate(node => node.select());
    await maximum.press('-');
    await editor.locator('#layout-label-position').selectOption('left');
    await expect(editor.locator('#layout-hero-value-size')).toHaveCount(0);
    await expect(maximum).toBeFocused();
    expect(await maximum.evaluate(node => node.validity.badInput)).toBe(true);
    await maximum.press('Tab');
    await expect(maximum).toHaveValue('12');
  });


  for (const source of ['src', 'dist']) {
    test(`Layout controls follow runtime position and Stack Hero eligibility (${source})`, async ({ page }, testInfo) => {
      const config = {
        layout: { label: { position: 'hero' }, hero: { size: 'large', value_size: 42 } },
        entities: [{ entity: 'sensor.local', label_position: null }],
        stacks: [
          { mode: 'actual', name: 'Local', components: [{ value: 30 }], label_position: null },
          { mode: 'actual', name: 'Inherited', components: [{ value: 20 }] },
        ],
      };
      const editor = await mount(page, source, config);
      await editor.evaluate((el, raw) => {
        const preview = document.createElement('sensor-bar-card-plus');
        preview.setConfig(raw);
        preview.hass = { states: { 'sensor.local': { entity_id: 'sensor.local', state: '25', attributes: {} } } };
        document.body.append(preview);
        el.addEventListener('config-changed', event => preview.setConfig(event.detail.config));
      }, config);

      const entity = editor.locator('.bar-shell[data-bar-kind="entity"]');
      const stacks = editor.locator('.stack-shell');
      const entityPreview = page.locator('sensor-bar-card-plus .row[data-entity="sensor.local"]');
      const stackPreview = page.locator('sensor-bar-card-plus .row[data-bar-kind="stack"]');
      const heroFields = '[id$="-label-hero-size"], [id$="-hero-value-size"]';
      const position = row => row.locator('[data-kind="entity-layout-label-position"]');
      const option = row => position(row).locator('option:checked');
      const selectedText = row => option(row).textContent();
      const emissions = () => page.evaluate(() => window.__barEvents);
      const showStackLayout = async index => {
        const row = stacks.nth(index);
        const toggle = row.locator('[data-action="toggle-bar"]');
        if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
        const layout = row.locator('[data-group="layout"] button[data-action="toggle-override-group"]');
        if (await layout.getAttribute('aria-expanded') === 'false') await layout.click();
      };
      const install = raw => editor.evaluate((el, saved) => {
        el.setConfig(saved);
        document.querySelector('sensor-bar-card-plus').setConfig(saved);
        window.__barEvents.length = 0;
      }, raw);

      await entity.locator('[data-action="toggle-entity-overrides"]').click();
      await entity.locator('#entity-0-group-layout').click();
      await expect(entityPreview.locator('.label-left')).toBeVisible();
      const entityLegacyNull = await selectedText(entity);
      expect.soft(entityLegacyNull).toBe('configured (left)');
      expect.soft(await entity.locator(heroFields).count()).toBe(0);
      await position(entity).selectOption('');
      const expected = structuredClone(config);
      delete expected.entities[0].label_position;
      const entityClear = await emissions();
      expect.soft(entityClear).toEqual([structuredClone(expected)]);

      await showStackLayout(0);
      await expect(stackPreview.nth(0).locator('.above-line')).toBeVisible();
      const stackLegacyNull = await selectedText(stacks.nth(0));
      const wrongStackFields = await stacks.nth(0).locator(heroFields).count();
      expect.soft(stackLegacyNull).toBe('configured (above)');
      expect.soft(wrongStackFields).toBe(0);
      if (wrongStackFields) await stacks.nth(0).locator('[id$="-label-hero-size"]').selectOption('small');
      await position(stacks.nth(0)).selectOption('');
      delete expected.stacks[0].label_position;
      const stackClear = await emissions();
      expect.soft(stackClear).toEqual([...entityClear, expected]);

      await showStackLayout(1);
      const inheriting = stacks.nth(1);
      const inheritedHero = stackPreview.nth(1).locator('.hero-line');
      await expect(inheritedHero).toHaveAttribute('data-hero-size', 'large');
      expect(await inheritedHero.evaluate(node => node.style.getPropertyValue('--sbcp-hero-base-size'))).toBe('42px');
      expect.soft(await selectedText(inheriting)).toBe('inherit (hero)');
      const inheritedFields = await inheriting.locator(heroFields).evaluateAll(nodes => nodes.map(node => node.value));
      expect.soft(inheritedFields).toEqual([]);
      await position(inheriting).selectOption('hero');
      await expect(inheriting.locator('[id$="-hero-value-size"]')).toBeVisible();
      const preset = inheriting.locator('[id$="-label-hero-size"]');
      expect(await preset.inputValue()).toBe('');
      await expect(preset.locator('option:checked')).toHaveText('inherit (large)');
      await expect(inheriting.locator('[id$="-hero-value-size"]')).toHaveValue('');
      await expect(inheriting.locator('[id$="-hero-value-size"]')).toHaveAttribute('placeholder', '42 px');
      const count = (await emissions()).length;
      const stale = await inheriting.locator('[id$="-label-hero-size"]').elementHandle();
      await position(inheriting).selectOption('');
      await stale.evaluate(node => {
        node.value = 'small';
        node.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect.soft((await emissions()).length).toBe(count + 1);
      await stale.dispose();

      // Exercise sizing without rebuilding the mounted controls via a position edit.
      const localHero = structuredClone(config);
      localHero.stacks[1].layout = { label: { position: 'hero' } };
      const maximum = inheriting.locator('[id$="-hero-value-size"]');
      const cardMaximum = editor.locator('#layout-hero-value-size');
      const sizing = () => inheriting.locator(heroFields).evaluateAll(([preset, maximum]) =>
        [preset.value, preset.selectedOptions[0].textContent, maximum.value, maximum.placeholder]);
      const renderedSizing = () => inheritedHero.evaluate(node => [
        node.dataset.heroSize, node.style.getPropertyValue('--sbcp-hero-base-size'),
      ]);
      const automatic = structuredClone(localHero);
      delete automatic.layout.hero.value_size;
      await install(automatic);
      await showStackLayout(1);
      const recordNative = () => maximum.evaluate(node => {
        window.__maximumEvents = [];
        for (const type of ['input', 'change', 'blur']) {
          node.addEventListener(type, () => window.__maximumEvents.push([type, node.value, node.validity.badInput]));
        }
      });
      await recordNative();
      await maximum.fill('31');
      const entered = structuredClone(automatic);
      entered.stacks[1].layout.hero = { value_size: 31 };
      expect(await emissions()).toEqual([entered]);
      await expect.poll(renderedSizing).toEqual(['large', '31px']);
      await maximum.evaluate(node => node.select());
      await maximum.press('Delete');
      await expect(maximum).toBeFocused();
      const beforeBlur = await emissions();
      expect.soft(beforeBlur, 'deletion clears the authored maximum during input').toEqual([entered, automatic]);
      await expect.configure({ soft: true }).poll(renderedSizing, { timeout: 1000 }).toEqual(['large', '']);
      await maximum.press('Tab');
      const afterBlur = await emissions();
      const afterDeletePreview = await renderedSizing();
      expect.soft(afterBlur).toEqual([entered, automatic]);
      const firstTrace = await page.evaluate(() => window.__maximumEvents);

      const abandoned = { ...automatic, title: 'Erase an incomplete number' };
      await install(abandoned);
      await showStackLayout(1);
      await recordNative();
      await maximum.press('-');
      expect(await maximum.evaluate(node => node.validity.badInput)).toBe(true);
      await maximum.press('Backspace');
      expect(await maximum.evaluate(node => node.validity.badInput)).toBe(false);
      await maximum.press('Tab');
      expect(await emissions()).toEqual([]);
      const abandonedDrafts = await editor.evaluate(el => [...el._numericDrafts.values]);
      expect.soft(abandonedDrafts, 'a completed empty edit leaves no draft').toEqual([]);
      await cardMaximum.fill('55');
      await expect.poll(renderedSizing).toEqual(['large', '55px']);
      await expect(maximum).toHaveValue('');
      expect.soft(await maximum.getAttribute('placeholder')).toBe('55 px');
      await testInfo.attach('Native maximum input lifecycle', { contentType: 'application/json',
        body: JSON.stringify({ firstTrace, beforeBlur, afterBlur, afterDeletePreview, abandonedDrafts,
          secondTrace: await page.evaluate(() => window.__maximumEvents), parentEdits: await emissions(),
          mounted: await maximum.inputValue(), placeholder: await maximum.getAttribute('placeholder'),
          preview: await renderedSizing() }) });

      await install(localHero);
      await showStackLayout(1);
      expect(await sizing()).toEqual(['', 'inherit (large)', '', '42 px']);
      await editor.locator('#layout-label-hero-size').selectOption('small');
      await cardMaximum.fill('55');
      await cardMaximum.press('Tab');
      const parentEdits = await emissions();
      const small = { ...localHero, layout: { ...localHero.layout, hero: { size: 'small', value_size: 42 } } };
      const resized = { ...small, layout: { ...small.layout, hero: { size: 'small', value_size: 55 } } };
      expect(parentEdits).toEqual([small, resized]);
      await expect.poll(renderedSizing).toEqual(['small', '55px']);
      const parentPreview = await renderedSizing();
      const afterParent = await sizing();
      expect.soft(afterParent, 'open Stack follows Card sizing').toEqual(['', 'inherit (small)', '', '55 px']);
      const disclosure = inheriting.locator('button[data-action="toggle-override-group"][data-group="layout"]');
      await disclosure.click();
      await disclosure.click();
      expect.soft(await sizing(), 'reopened Stack follows Card sizing').toEqual(['', 'inherit (small)', '', '55 px']);

      // An authoritative replacement starts an independent clear under the original 42 px parent.
      const overridden = structuredClone(localHero);
      overridden.stacks[1].layout.hero = { value_size: 31, vendor_metadata: 'keep' };
      await install(overridden);
      await showStackLayout(1);
      await expect(maximum).toHaveValue('31');
      await maximum.fill('');
      await maximum.press('Tab');
      const cleared = structuredClone(overridden);
      delete cleared.stacks[1].layout.hero.value_size;
      const clearEdits = await emissions();
      expect(clearEdits).toEqual([cleared]);
      await expect.poll(renderedSizing).toEqual(['large', '42px']);
      const afterClear = await sizing();
      expect.soft(afterClear, 'cleared Stack shows the inherited maximum as a hint').toEqual(['', 'inherit (large)', '', '42 px']);
      await testInfo.attach('Mounted Hero sizing', { contentType: 'application/json',
        body: JSON.stringify({ parentEdits, afterParent, parentPreview,
          clearEdits, afterClear, clearPreview: await renderedSizing(), placeholder: await maximum.getAttribute('placeholder') }) });

      // A focused fractional YAML value is a committed maximum, even with a native step mismatch.
      await install({ ...localHero, layout: { ...localHero.layout, hero: { value_size: 42.5 } } });
      await showStackLayout(1);
      await maximum.focus();
      await cardMaximum.evaluate(node => {
        node.value = '56';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await expect(maximum).toBeFocused();
      expect.soft(await maximum.inputValue()).toBe('');
      await expect(maximum).toHaveAttribute('placeholder', '56 px');
      await expect.poll(renderedSizing).toEqual(['medium', '56px']);
      expect(await emissions()).toEqual([{ ...localHero, layout: { ...localHero.layout, hero: { value_size: 56 } } }]);

      // Canonical null at Card scope is explicit in the runtime and passes Left to the Stack.
      const malformed = structuredClone(config);
      malformed.layout.label.position = null;
      malformed.stacks[1].layout = { label: { position: null } };
      await install(malformed);
      await showStackLayout(1);
      const cardNullStack = await selectedText(inheriting);
      await expect(stackPreview.nth(1).locator('.label-left')).toBeVisible();
      expect.soft(await editor.locator('#layout-label-position option:checked').textContent()).toBe('configured (left)');
      expect.soft(cardNullStack).toBe('configured (left)');
      await position(inheriting).selectOption('');
      expect.soft(await selectedText(inheriting)).toBe('inherit (left)');
      delete malformed.stacks[1].layout;
      expect.soft(await emissions()).toEqual([malformed]);

      delete malformed.layout.label;
      await install(malformed);
      await showStackLayout(1);
      await expect(stackPreview.nth(1).locator('.above-line')).toBeVisible();
      expect.soft(await selectedText(inheriting)).toBe('inherit (above)');

      // Enter and erase without leaving the field. The browser need not fire change.
      const height = inheriting.locator('[data-kind="entity-override-height"]');
      const inherit = inheriting.locator('[data-kind="entity-layout-inherit"]');
      const summary = inheriting.locator('[id$="-group-layout-summary"]');
      const taller = structuredClone(malformed);
      taller.stacks[1].layout = { height: 52 };
      await height.fill('52');
      expect(await emissions()).toEqual([taller]);
      await expect(stackPreview.nth(1)).toHaveAttribute('data-base-height', '52');
      expect.soft(await inherit.isChecked()).toBe(false);
      expect.soft(await summary.textContent()).toBe('Height 52');
      await height.selectText();
      await height.press('Backspace');
      await expect(height).toBeFocused();
      expect.soft(await emissions()).toEqual([taller, malformed]);
      expect.soft(await stackPreview.nth(1).getAttribute('data-base-height')).toBe('38');
      await height.press('Tab');
      expect.soft(await emissions()).toEqual([taller, malformed]);
      await expect(inherit).toBeChecked();
      await expect(summary).toHaveText('Inherited');

      // A present canonical invalid value wins over a valid alias. A canonical null can fall through to it.
      const variant = { ...config, entities: [{ entity: 'sensor.local', label_position: 'inside',
        layout: { label: { position: 'unknown', vendor_metadata: 'keep' } } }] };
      await install(variant);
      const entityToggle = entity.locator('[data-action="toggle-bar"]');
      if (await entityToggle.getAttribute('aria-expanded') === 'false') await entityToggle.click();
      if (await entity.locator('#entity-0-group-layout').isHidden()) {
        await entity.locator('[data-action="toggle-entity-overrides"]').click();
      }
      if (await entity.locator('#entity-0-group-layout').getAttribute('aria-expanded') === 'false') {
        await entity.locator('#entity-0-group-layout').click();
      }
      await expect(entityPreview.locator('.label-left')).toBeVisible();
      expect.soft(await selectedText(entity)).toBe('configured (left)');
      await position(entity).dispatchEvent('change');
      expect.soft(await emissions()).toEqual([]);
      await editor.locator('#title').fill('Keep malformed value');
      expect.soft(await emissions()).toEqual([{ ...variant, title: 'Keep malformed value' }]);
      await position(entity).selectOption('');
      const reset = { ...structuredClone(variant), title: 'Keep malformed value' };
      delete reset.entities[0].label_position;
      delete reset.entities[0].layout.label.position;
      expect.soft(await emissions()).toEqual([{ ...variant, title: 'Keep malformed value' }, reset]);
      await expect(entityPreview.locator('.hero-line')).toBeVisible();
      variant.entities[0].layout.label.position = null;
      await install(variant);
      await expect(entityPreview.locator('.inside-value')).toBeVisible();
      expect.soft(await selectedText(entity)).toBe('inside');

      // The Card rerenders on a timer. The previous Hero select is still mounted
      // within the position event's task but its edit is already inapplicable.
      const cardEvents = await editor.evaluate(el => {
        const position = el.shadowRoot.querySelector('#layout-label-position');
        const size = el.shadowRoot.querySelector('#layout-label-hero-size');
        position.value = 'above';
        position.dispatchEvent(new Event('change', { bubbles: true }));
        size.value = 'small';
        size.dispatchEvent(new Event('change', { bubbles: true }));
        return window.__barEvents;
      });
      expect.soft(cardEvents).toEqual([{ ...variant, layout: { ...variant.layout, label: { position: 'above' } } }]);

      await testInfo.attach('Layout observations and actual Inherit payloads', {
        body: JSON.stringify({ entityLegacyNull, stackLegacyNull, wrongStackFields, inheritedFields, cardNullStack,
          entityClear, stackClear }, null, 2),
        contentType: 'application/json',
      });
    });

    test(`Layout position preserves authored Hero settings (${source})`, async ({ page }, testInfo) => {
      const cardHero = { size: 'large', value_size: 42, vendor_metadata: 'keep' };
      const entityHero = { value_size: 36, vendor_metadata: 'entity' };
      const stackHero = { value_size: 30, vendor_metadata: 'stack' };
      const config = {
        label_position: 'hero',
        layout: { hero: cardHero },
        entities: ['sensor.card', {
          entity: 'sensor.local', label_position: 'hero', heroSize: 'large',
          layout: { label: { hero_size: 'small' }, hero: entityHero },
        }],
        stacks: [{ mode: 'actual', components: [{ value: 30 }], label_position: 'hero', hero_size: 'small', layout: { hero: stackHero } }],
      };
      const editor = await mount(page, source, config);
      await editor.evaluate((el, raw) => {
        const preview = document.createElement('sensor-bar-card-plus');
        preview.style.width = '500px';
        preview.setConfig(raw);
        preview.hass = { states: Object.fromEntries(['sensor.card', 'sensor.local'].map(entity_id => [entity_id, {
          entity_id, state: '25', attributes: {},
        }])) };
        document.body.append(preview);
        window.__heroRuntime = [];
        el.addEventListener('config-changed', event => {
          preview.setConfig(event.detail.config);
          window.__heroRuntime.push([preview._config.layout, ...preview._config.entities.map(entity => entity.layout),
            preview._config.stacks[0].layout]);
        });
      }, config);

      const cardPosition = editor.locator('#layout-label-position');
      const cardRow = page.locator('sensor-bar-card-plus .row[data-entity="sensor.card"]');
      const entityRow = page.locator('sensor-bar-card-plus .row[data-entity="sensor.local"]');
      const stackRow = page.locator('sensor-bar-card-plus .row[data-bar-kind="stack"]');
      const expectHero = async (row, size, pixels) => {
        const hero = row.locator('.hero-line');
        await expect(hero).toHaveAttribute('data-hero-size', size);
        expect(await hero.evaluate(node => node.style.getPropertyValue('--sbcp-hero-base-size'))).toBe(`${pixels}px`);
      };
      const events = () => page.evaluate(() => window.__barEvents);
      const unchanged = control => control.evaluate(node => node.dispatchEvent(new Event('change', { bubbles: true })));
      const expected = structuredClone(config);
      const payloads = [];
      const expectEdit = async () => {
        payloads.push(structuredClone(expected));
        expect(await events()).toEqual(payloads);
      };

      await expectHero(cardRow, 'large', 42);
      await cardPosition.scrollIntoViewIfNeeded();
      await cardPosition.focus();
      const cardScroll = await page.evaluate(() => window.__mount.scrollTop);
      await cardPosition.selectOption('above');
      await expect(cardRow.locator('.above-line')).toBeVisible();
      await expect(editor.locator('#layout-hero-value-size, #layout-label-hero-size')).toHaveCount(0);
      await testInfo.attach('Hero to Above payloads and effective layouts', {
        body: JSON.stringify(await page.evaluate(() => ({ emitted: window.__barEvents, effective: window.__heroRuntime })), null, 2),
        contentType: 'application/json',
      });
      delete expected.label_position;
      expected.layout.label = { position: 'above' };
      await expectEdit();
      await expect(cardPosition).toBeFocused();
      expect(await page.evaluate(() => window.__mount.scrollTop)).toBe(cardScroll);
      await unchanged(cardPosition);
      expect(await events()).toEqual(payloads);

      // Reopen a fresh editor from the saved Above payload, then return to Hero.
      await editor.evaluate(async el => {
        const reopened = await customElements.get('sensor-bar-card-plus').getConfigElement();
        reopened.setConfig(window.__barEvents.at(-1));
        reopened.hass = el.hass;
        reopened.addEventListener('config-changed', event => {
          window.__barEvents.push(structuredClone(event.detail.config));
          if (window.__echoBarConfig !== false) reopened.setConfig(event.detail.config);
          document.querySelector('sensor-bar-card-plus').setConfig(event.detail.config);
        });
        el.replaceWith(reopened);
        await reopened.updateComplete;
      });
      await expect(cardPosition).toHaveValue('above');
      await cardPosition.selectOption('hero');
      expected.layout.label.position = 'hero';
      await expectEdit();
      await expectHero(cardRow, 'large', 42);
      await expect(editor.locator('#layout-hero-value-size')).toHaveValue('42');

      const entity = editor.locator('.bar-shell[data-bar-kind="entity"]').nth(1);
      await entity.locator('[data-action="toggle-bar"]').click();
      await entity.locator('[data-action="toggle-entity-overrides"]').click();
      const entityLayout = entity.locator('#entity-1-group-layout');
      await entityLayout.click();
      const entityPosition = entity.locator('#entity-1-label-position');
      await unchanged(entityPosition);
      expect(await events()).toEqual(payloads);
      const height = entity.locator('#entity-1-height');
      await height.focus();
      await page.keyboard.type('-');
      const entityScroll = await page.evaluate(() => { window.__echoBarConfig = false; return window.__mount.scrollTop; });
      await entityPosition.selectOption('inside');
      delete expected.entities[1].label_position;
      expected.entities[1].layout.label.position = 'inside';
      await expectEdit();
      await expect(entityRow.locator('.inside-value')).toBeVisible();
      await expect(entity.locator('#entity-1-hero-value-size, #entity-1-label-hero-size')).toHaveCount(0);
      await entityPosition.selectOption('');
      delete expected.entities[1].layout.label.position;
      await expectEdit();
      await editor.evaluate((el, [older, latest]) => {
        el.setConfig(older);
        el.setConfig(latest);
        window.__echoBarConfig = true;
      }, payloads.slice(-2));
      await expectHero(entityRow, 'small', 36);
      await expect(entityLayout).toHaveAttribute('aria-expanded', 'true');
      await expect(height).toBeFocused();
      expect(await height.evaluate(node => node.validity.badInput)).toBe(true);
      expect(await page.evaluate(() => window.__mount.scrollTop)).toBe(entityScroll);
      await unchanged(entityPosition);
      expect(await events()).toEqual(payloads);
      await entityPosition.selectOption('hero');
      expected.entities[1].layout.label.position = 'hero';
      await expectEdit();

      const stack = editor.locator('.stack-shell');
      await stack.locator('[data-action="toggle-bar"]').click();
      const stackLayout = stack.locator('[data-group="layout"] button[data-action="toggle-override-group"]');
      await stackLayout.click();
      const stackPosition = stack.locator('[data-kind="entity-layout-label-position"]');
      await stackPosition.selectOption('off');
      delete expected.stacks[0].label_position;
      expected.stacks[0].layout.label = { position: 'off' };
      await expectEdit();
      await expect(stackRow.locator('.hero-line, .above-line, .inside-value, .label-left')).toHaveCount(0);
      await expect(stack.locator('[id$="-hero-value-size"], [id$="-label-hero-size"]')).toHaveCount(0);
      await stackPosition.selectOption('');
      delete expected.stacks[0].layout.label;
      await expectEdit();
      await expectHero(stackRow, 'small', 30);
      await expect(stack.locator('[id$="-hero-value-size"], [id$="-label-hero-size"]')).toHaveCount(0);
      await stackPosition.selectOption('hero');
      expected.stacks[0].layout.label = { position: 'hero' };
      await expectEdit();
      await expect(stack.locator('[id$="-hero-value-size"]')).toHaveValue('30');
      await unchanged(stackPosition);
      expect(await events()).toEqual(payloads);
    });
  }
  test('Chromium native touch drag reorders and cancellation leaves the list unchanged', async ({ browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'Native touch dispatch uses Chromium CDP');
    const context = await browser.newContext({ hasTouch: true, baseURL: 'http://127.0.0.1:4173', viewport: { width: 900, height: 720 } });
    try {
      const page = await context.newPage();
      const editor = await mount(page, 'src', {
        entities: [{ entity: 'sensor.one' }, { entity: 'sensor.two' }, { entity: 'sensor.three' }],
      });
      const before = await keys(editor);
      const cdp = await context.newCDPSession(page);
      const dragHandle = editor.locator(`.bar-shell[data-item-key="${before.entities[0]}"] [data-action="drag-bar"]`);
      await dragHandle.scrollIntoViewIfNeeded();
      const handle = await dragHandle.boundingBox();
      expect(await dragHandle.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return node.contains(node.getRootNode().elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      }), 'Touch must start on the drag handle').toBe(true);
      const target = await rowBox(editor, before.entities[2]);
      const point = (x, y) => [{ x, y, id: 1, radiusX: 2, radiusY: 2, force: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(handle.x + handle.width / 2, handle.y + handle.height / 2) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(target.x + 12, target.y + target.height - 4) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(() => page.evaluate(() => window.__barEvents.length)).toBe(1);
      const after = await keys(editor);
      expect(after.entities[0]).not.toBe(before.entities[0]);

      const cancelBefore = await page.evaluate(() => window.__barEvents.length);
      const cancelHandleLocator = editor.locator(`.bar-shell[data-item-key="${after.entities[0]}"] [data-action="drag-bar"]`);
      await cancelHandleLocator.scrollIntoViewIfNeeded();
      const cancelHandle = await cancelHandleLocator.boundingBox();
      const cancelTarget = await rowBox(editor, after.entities[1]);
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: point(cancelHandle.x + cancelHandle.width / 2, cancelHandle.y + cancelHandle.height / 2),
      });
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: point(cancelHandle.x + cancelHandle.width / 2, cancelTarget.y + cancelTarget.height - 4),
      });
      // Verify the touch drag genuinely activated from the drag handle before cancelling.
      expect(await editor.evaluate(el => ({
        reordering: el.shadowRoot.querySelector('.bar-shell')?.classList.contains('is-reordering') ?? false,
        indicator: !!el.shadowRoot.querySelector('.bar-drop-indicator'),
      }))).toEqual({ reordering: true, indicator: true });

      await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await page.waitForTimeout(50);
      expect(await editor.evaluate(el => ({
        reordering: !!el.shadowRoot.querySelector('.bar-shell.is-reordering'),
        indicator: !!el.shadowRoot.querySelector('.bar-drop-indicator'),
      }))).toEqual({ reordering: false, indicator: false });
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(cancelBefore);
      expect((await keys(editor)).entities).toEqual(after.entities);
      await cdp.detach();
    } finally {
      await context.close();
    }
  });

  for (const source of ['src', 'dist']) {
    test(`S5b Stack editor: Add buttons, one expanded bar, mode preservation, components, D25 quantity, Paint and deletion confirmation (${source})`, async ({ page }) => {
      const editor = await mount(page, source, {
        entities: [{ entity: 'sensor.one', name: 'One' }],
        stacks: [{
          name: 'Power',
          mode: 'actual',
          capacity: { positive: { fixed: 100 }, negative: { fixed: 40 } },
          target: { enabled: true, at: { fixed: 75 } },
          components: [{ name: 'Grid', value: { fixed: 30 } }],
        }],
      });

      // Bars heading, Entity vs Stack badges, and one-expanded-bar-at-a-time.
      await expect(editor.locator('h3', { hasText: 'Bars' })).toBeVisible();
      const shells = editor.locator('.bar-shell');
      await expect(shells).toHaveCount(2);
      await expect(shells.nth(0).locator('.bar-kind-badge')).toHaveText('Entity');
      await expect(shells.nth(1).locator('.bar-kind-badge')).toHaveText('Stack');
      await expect(shells.nth(0).locator(':scope > .bar-body')).toBeVisible();
      await expect(shells.nth(1).locator(':scope > .bar-body')).toBeHidden();

      // Expand Stack collapses Entity.
      await shells.nth(1).locator('[data-action="toggle-bar"]').click();
      await expect(shells.nth(0).locator(':scope > .bar-body')).toBeHidden();
      await expect(shells.nth(1).locator(':scope > .bar-body')).toBeVisible();

      // Actual Stack Target has no directional Target Paint editors.
      await shells.nth(1).locator('[data-group="target"] button[data-action="toggle-override-group"]').click();
      await expect(shells.nth(1).locator('[id$="-target-controls"]')).toBeVisible();
      await expect(shells.nth(1).locator('[id$="-target-above-paint-editor"]')).toHaveCount(0);
      await expect(shells.nth(1).locator('[id$="-target-below-paint-editor"]')).toHaveCount(0);

      // Switch to Proportional: hides negative capacity and Target while preserving both in config.
      await shells.nth(1).locator('[data-kind="stack-mode"]').selectOption('proportional');
      await expect(shells.nth(1).locator('.stack-capacity-side[data-capacity-side="negative"]')).toBeHidden();
      const targetGroup = shells.nth(1).locator('.stack-actual-only > .override-group[data-group="target"]');
      await expect(targetGroup).toHaveCount(1);
      await expect(targetGroup).toBeHidden();
      const afterMode = await page.evaluate(() => window.__barEvents.at(-1));
      expect(afterMode.stacks[0].mode).toBe('proportional');
      expect(afterMode.stacks[0].capacity.negative).toEqual({ fixed: 40 });
      expect(afterMode.stacks[0].target).toEqual({ enabled: true, at: { fixed: 75 } });

      // D25 quantity dropdown round-trip + Automatic clears key.
      const automatic = shells.nth(1).locator('[data-kind="stack-display-quantity"] option').first();
      await expect(automatic).toHaveText('Automatic (Value / capacity)');
      await shells.nth(1).locator('[data-kind="stack-display-quantity"]').selectOption('value_capacity');
      expect((await page.evaluate(() => window.__barEvents.at(-1))).stacks[0].display).toEqual({ quantity: 'value_capacity' });
      await shells.nth(1).locator('[data-kind="stack-display-quantity"]').selectOption('');
      expect((await page.evaluate(() => window.__barEvents.at(-1))).stacks[0].display).toBeUndefined();

      // Add Available component & verify Add Available disables in proportional once positive Available exists.
      await shells.nth(1).locator('[data-action="add-stack-available-component"]').click();
      await expect(shells.nth(1).locator('[data-action="add-stack-available-component"]')).toBeDisabled();
      expect((await page.evaluate(() => window.__barEvents.at(-1))).stacks[0].components[1]).toEqual({ available: true, side: 'positive' });

      const addEntity = editor.getByRole('button', { name: '+ Add entity bar', exact: true });
      const addStack = editor.getByRole('button', { name: '+ Add stacked bar', exact: true });
      expect((await addEntity.boundingBox()).y).toBe((await addStack.boundingBox()).y);
      await page.evaluate(() => { window.__mount.style.width = '240px'; });
      expect((await addEntity.boundingBox()).y).toBeLessThan((await addStack.boundingBox()).y);
      expect(await editor.locator('.add-bar-actions').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await addStack.press('Enter');
      await expect(shells.nth(2).locator('[data-kind="stack-name"]')).toBeFocused();
      await expect(shells).toHaveCount(3);
      await expect(shells.nth(2).locator(':scope > .bar-body')).toBeVisible();
      await expect(shells.nth(1).locator(':scope > .bar-body')).toBeHidden();

      // Deletion confirmation: dismiss keeps bar, accept deletes it.
      page.once('dialog', dialog => dialog.dismiss());
      await shells.nth(2).locator('[data-action="remove-stack"]').click();
      await expect(shells).toHaveCount(3);

      page.once('dialog', dialog => dialog.accept());
      await shells.nth(2).locator('[data-action="remove-stack"]').click();
      await expect(shells).toHaveCount(2);

      // Zero unnecessary renders / Paint syncs on unrelated hass updates.
      const counts = await editor.evaluate(el => {
        let renders = 0;
        let paintSyncs = 0;
        const origRender = el._render.bind(el);
        const origPaint = el._syncPaintEditors.bind(el);
        el._render = (...args) => { renders += 1; return origRender(...args); };
        el._syncPaintEditors = (...args) => { paintSyncs += 1; return origPaint(...args); };
        for (let i = 0; i < 10; i += 1) {
          el.hass = {
            ...el.hass,
            states: {
              ...(el.hass?.states ?? {}),
              'sensor.unrelated_noise': { entity_id: 'sensor.unrelated_noise', state: String(i), attributes: {} },
            },
          };
        }
        return { renders, paintSyncs };
      });
      expect(counts).toEqual({ renders: 0, paintSyncs: 0 });
    });

    test(`Stack marker diagnostics follow mounted edits and Home Assistant echoes (${source})`, async ({ page }) => {
      const config = {
        stacks: [{ mode: 'actual', components: [{ value: 30 }], target: { enabled: true, at: 50 },
          markers: [10, 20, 30, 40].map(at => ({ at })), capacity: { positive: { fixed: 100 } } }],
      };
      const editor = await mount(page, source, config);
      const stack = editor.locator('.stack-shell');
      const notes = stack.locator('.stack-root-diagnostics .stack-diagnostic').filter({ hasText: 'lane already has four markers' });
      const targetGroup = stack.locator('.override-group[data-group="target"]');
      await targetGroup.locator('button[data-action="toggle-override-group"]').click();
      const shared = targetGroup.locator('button[data-action="toggle-target-group"]').filter({ hasText: 'Shared Target' });
      if (await shared.getAttribute('aria-expanded') === 'false') await shared.click();
      const show = targetGroup.locator('[data-kind="entity-target-show"]');
      await expect(notes).toBeVisible();
      await expect(show).toBeVisible();

      await editor.evaluate(async el => {
        const preview = document.createElement('sensor-bar-card-plus');
        preview.setConfig(el._draftConfig);
        preview.hass = { states: {} };
        document.body.append(preview);
        el.addEventListener('config-changed', event => preview.setConfig(event.detail.config));
        window.__markerNodes = {
          toggle: el.shadowRoot.querySelector('[data-kind="entity-target-show"]'),
          name: el.shadowRoot.querySelector('[data-kind="stack-name"]'),
        };
      });
      const preview = page.locator('sensor-bar-card-plus .row[data-bar-kind="stack"]');
      const fourth = preview.locator('.generic-marker[data-marker-id="generic-3"]');
      const fourthGlyph = fourth.locator('.marker-shape-svg');
      await expect(fourth).toHaveCount(0);

      await show.focus();
      await page.keyboard.press('Space');
      await expect(fourthGlyph).toBeVisible();
      expect.soft(await notes.count()).toBe(0);
      expect(await editor.evaluate(el => el._getValidationDiagnostics().filter(issue => issue.code === 'markers.excess_capacity'))).toEqual([]);
      expect(await page.evaluate(() => window.__barEvents.map(payload => payload.stacks[0].target.enabled))).toEqual([false]);

      await page.keyboard.press('Space');
      await expect(fourth).toHaveCount(0);
      await expect(notes).toBeVisible();
      await expect(show).toBeFocused();

      const capacity = stack.locator('[data-kind="stack-capacity-fixed"][data-capacity-side="positive"]');
      await capacity.focus();
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('-');
      const scrollTop = await page.evaluate(() => {
        window.__echoBarConfig = false;
        window.__markerNodes.capacity = window.__editor.shadowRoot.activeElement;
        return window.__mount.scrollTop;
      });
      const flip = () => show.evaluate(control => {
        control.checked = !control.checked;
        control.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
      });
      await flip();
      await expect(fourthGlyph).toBeVisible();
      expect.soft(await notes.count()).toBe(0);
      expect(await page.evaluate(() => window.__mount.scrollTop)).toBe(scrollTop);
      await flip();
      await editor.evaluate(el => {
        el.setConfig(window.__barEvents[2]);
        el.setConfig(window.__barEvents[3]);
      });
      await expect(notes).toBeVisible();
      await expect(shared).toHaveAttribute('aria-expanded', 'true');
      await expect(capacity).toBeFocused();
      expect(await editor.evaluate(el => ({
        emissions: window.__barEvents.map(payload => payload.stacks[0].target.enabled),
        capacities: window.__barEvents.map(payload => payload.stacks[0].capacity.positive.fixed),
        sameToggle: window.__markerNodes.toggle === el.shadowRoot.querySelector('[data-kind="entity-target-show"]'),
        sameName: window.__markerNodes.name === el.shadowRoot.querySelector('[data-kind="stack-name"]'),
        sameDraft: window.__markerNodes.capacity === el.shadowRoot.activeElement && el.shadowRoot.activeElement.validity.badInput,
        scrollTop: window.__mount.scrollTop,
      }))).toEqual({ emissions: [false, true, false, true], capacities: [100, 100, 100, 100],
        sameToggle: true, sameName: true, sameDraft: true, scrollTop });

      const markerGroup = stack.locator('.override-group[data-group="markers"]');
      await markerGroup.locator('button[data-action="toggle-override-group"]').click();
      const firstMarker = markerGroup.locator('.generic-marker-item').first();
      await firstMarker.locator('.generic-marker-toggle').click();
      await editor.evaluate(el => {
        window.__echoBarConfig = true;
        const hass = { states: { 'sensor.anchor': { state: '25', attributes: { threshold: 35 } } } };
        el.hass = hass;
        document.querySelector('sensor-bar-card-plus').hass = hass;
      });
      const count = await page.evaluate(() => window.__barEvents.length);
      await firstMarker.locator('[data-kind="generic-marker-entity"]').fill('sensor.anchor');
      const attribute = firstMarker.locator('[data-kind="generic-marker-attribute"]');
      expect(await attribute.count()).toBe(1);
      await attribute.fill('threshold');
      const writes = await page.evaluate(count => window.__barEvents.slice(count), count);
      expect(writes).toHaveLength(2);
      expect(writes[1].stacks[0].markers[0].at).toEqual({ fixed: 10, entity: { id: 'sensor.anchor', attribute: 'threshold' } });
      expect(await preview.locator('[data-marker-id="generic-0"]').evaluate(node => node.style.left)).toBe('35%');

      const cleared = structuredClone(writes[1]);
      cleared.stacks[0].markers[0].at = { fixed: 10 };
      await firstMarker.locator('[data-kind="generic-marker-entity"]').fill('');
      expect(await page.evaluate(count => window.__barEvents.slice(count), count)).toEqual([...writes, cleared]);
      await expect(attribute).toHaveCount(0);
      expect(await preview.locator('[data-marker-id="generic-0"]').evaluate(node => node.style.left)).toBe('10%');
      expect(await firstMarker.locator('.generic-marker-summary').textContent()).toBe('Below · Circle · 10');
      await markerGroup.getByRole('button', { name: 'Add reference marker' }).click();
      const added = structuredClone(cleared);
      added.stacks[0].markers.push({ at: { fixed: 50 } });
      expect(await page.evaluate(count => window.__barEvents.slice(count + 3), count)).toEqual([added]);
      expect(await markerGroup.locator('.override-group-summary').textContent()).toBe('5 reference markers');

      await editor.evaluate((el, raw) => {
        const { markers, ...stack } = raw.stacks[0];
        el.setConfig({ ...raw, floor: { enabled: true }, markers, stacks: [stack] });
      }, config);
      await expect.soft(notes).toBeVisible({ timeout: 1000 });
    });

    test(`Stack acceptance corrections: Component keyboard reorder, palette retirement, native buffer, diagnostics, D22 disabled preset, direct Entity Add and dynamic swatch (${source})`, async ({ page }) => {
      // 1. Component keyboard reorder focus & rejected raw slot preservation (Item 2).
      const editor = await mount(page, source, {
        bar: {
          paint: {
            fill_style: 'bands',
            segments: [
              { from: '0%', to: '50%', color: '#ff0000' },
              { from: '50%', to: '100%', color: '#00ff00' },
            ],
          },
        },
        stacks: [{
          name: 'Load',
          mode: 'actual',
          scale: { min: 0, max: { entity: 'sensor.dyn_max' } },
          capacity: { positive: { fixed: 100 }, negative: { fixed: 20 } },
          components: [
            { name: 'Alpha', value: { fixed: 10 } },
            { name: 'Bravo', value: { fixed: 20 } },
            { name: 'Charlie', value: { fixed: 30 } },
          ],
        }, { mode: 'actual', components: [{ value: { fixed: 4 } }] }],
      }, { height: 760 });

      const load = editor.locator('.stack-shell').first();
      const charlie = load.locator('.stack-component-shell').nth(2);
      const charlieDisclosure = charlie.locator('[data-action="toggle-stack-component"]');
      await charlieDisclosure.click();
      await charlie.locator('details.paint-editor summary').click();
      const secondBoundary = '[data-kind="segment-from"][data-index="1"]';
      await charlie.locator(secondBoundary).evaluate(node => { window.__secondBoundary = node; });

      const componentEventsBefore = await page.evaluate(() => window.__barEvents.length);
      expect(componentEventsBefore).toBe(0);
      await charlie.locator('[data-action="drag-component"]').focus();
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowUp');
      await expect(editor.locator('.bar-drop-indicator')).toHaveCount(1);
      await page.keyboard.press('Shift+Tab');
      await expect(charlieDisclosure).toBeFocused();
      expect.soft(await editor.locator('.bar-drop-indicator').count(), 'Shift+Tab cancels the Component grab').toBe(0);
      await page.keyboard.press('Enter');
      await expect(charlieDisclosure).toHaveAttribute('aria-expanded', 'false');
      await expect(charlieDisclosure).toBeFocused();
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(componentEventsBefore);
      await page.keyboard.press('Space');
      await expect(charlieDisclosure).toHaveAttribute('aria-expanded', 'true');

      const reorderResult = await editor.evaluate(el => {
        window.__stackRowBefore = el.shadowRoot.querySelector('.stack-shell');
        window.__charlieRowBefore = el.shadowRoot.querySelectorAll('.stack-component-shell')[2];
        const handle = window.__charlieRowBefore.querySelector('[data-action="drag-component"]');
        handle.focus();
        return {
          charlieKey: window.__charlieRowBefore.dataset.componentKey,
          scrollBefore: window.__mount.scrollTop,
        };
      });
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Space');
      const afterReorder = await editor.evaluate((el, charlieKey) => ({
        names: window.__barEvents.at(-1).stacks[0].components.map(c => c.name),
        sameStackRow: window.__stackRowBefore === el.shadowRoot.querySelector('.stack-shell'),
        sameCharlieRow: window.__charlieRowBefore === el.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${charlieKey}"]`),
        focusedKey: el.shadowRoot.activeElement?.dataset?.componentKey ?? null,
        focusedAction: el.shadowRoot.activeElement?.dataset?.action ?? null,
      }), reorderResult.charlieKey);
      expect(afterReorder.names).toEqual(['Alpha', 'Charlie', 'Bravo']);
      expect(afterReorder.sameStackRow).toBe(true);
      expect(afterReorder.sameCharlieRow).toBe(true);
      expect(afterReorder.focusedKey).toBe(reorderResult.charlieKey);
      expect(afterReorder.focusedAction).toBe('drag-component');

      const moved = load.locator('.stack-component-shell').nth(1);
      const segments = moved.locator('.override-group-toggle[data-group$="-segments"]');
      await expect(segments).toHaveAttribute('aria-expanded', 'true');
      await segments.click();
      await expect(moved.locator(secondBoundary)).toBeHidden();
      await segments.click();
      await expect(moved.locator(secondBoundary)).toBeVisible();
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(componentEventsBefore + 1);
      const paletteEdit = await editor.evaluate((el, selector) => {
        const input = window.__secondBoundary;
        const row = input.closest('.stack-component-shell');
        const retained = row.querySelector(selector) === input;
        const indices = Array.from(row.querySelectorAll('[data-kind="segment-from"][data-index]'), node => node.dataset.index);
        input.value = '65%';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return { retained, indices, authored: el._draftConfig.stacks[0].components[1].paint?.segments?.[1]?.from ?? '50%' };
      }, secondBoundary);
      expect.soft(paletteEdit).toEqual({ retained: true, indices: ['0', '1'], authored: '65%' });

      // 2. Authoritative replacement retires stale Component palette draft (Item 3).
      const firstComp = load.locator('.stack-component-shell').first();
      await firstComp.locator('[data-action="toggle-stack-component"]').click();
      await firstComp.locator('details.paint-editor summary').click();
      const segTo = firstComp.locator('[data-kind="segment-to"][data-index="0"]');
      await expect(firstComp.locator('.override-group-toggle[data-group$="-segments"]')).toHaveAttribute('aria-expanded', 'true');
      await segTo.fill('abc');
      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        next.stacks[1].components[0].paint = { fill_style: 'solid', color: '#090909' };
        el.setConfig(next);
      });
      expect.soft(await segTo.inputValue(), 'A sibling Paint source change preserves the active boundary draft').toBe('abc');
      const eventsBeforeExternal = await page.evaluate(() => window.__barEvents.length);
      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        next.bar.paint.segments = [
          { from: '0%', to: '65%', color: '#ff0000' },
          { from: '65%', to: '100%', color: '#ff00ff' },
        ];
        el.setConfig(next);
      });
      await expect(segTo).toHaveValue('');
      await expect(segTo).toHaveAttribute('placeholder', '65%');
      await segTo.fill('55%');
      await segTo.dispatchEvent('change');
      await expect.poll(() => page.evaluate(() => window.__barEvents.length)).toBeGreaterThan(eventsBeforeExternal);
      const emittedCompSegs = await page.evaluate(() => window.__barEvents.at(-1).stacks[0].components[0].paint.segments);
      expect(emittedCompSegs[1].color).toBe('#ff00ff');

      // 3. Negative-capacity native badInput buffer survives Actual -> Proportional -> Actual (Item 4).
      const negCap = load.locator('[data-kind="stack-capacity-fixed"][data-capacity-side="negative"]');
      await negCap.evaluate(node => { window.__negCapNode = node; });
      await negCap.focus();
      await page.keyboard.press('ControlOrMeta+a');
      await page.keyboard.type('-');
      const beforeRoundTrip = await negCap.evaluate(el => ({
        badInput: el.validity.badInput,
        authored: window.__editor._draftConfig.stacks[0].capacity.negative.fixed,
      }));
      expect(beforeRoundTrip).toEqual({ badInput: true, authored: 20 });

      await load.locator('[data-kind="stack-mode"]').selectOption('proportional');
      await expect(negCap).toBeHidden();
      const hiddenEdit = await editor.evaluate(el => {
        const node = el.shadowRoot.querySelector('.stack-shell [data-kind="stack-capacity-fixed"][data-capacity-side="negative"]');
        if (!node) return null;
        const before = window.__barEvents.length;
        const mode = node.closest('.stack-capacity-side').querySelector('select');
        mode.value = 'default';
        mode.dispatchEvent(new Event('change', { bubbles: true }));
        return { sameNode: node === window.__negCapNode, badInput: node.validity.badInput, emissions: window.__barEvents.length - before };
      });
      expect.soft(hiddenEdit).toEqual({ sameNode: true, badInput: true, emissions: 0 });
      await load.locator('[data-kind="stack-mode"]').selectOption('actual');
      const afterRoundTrip = await negCap.evaluate(el => ({
        sameNode: el === window.__negCapNode,
        badInput: el.validity.badInput,
        authored: window.__editor._draftConfig.stacks[0].capacity.negative.fixed,
      }));
      expect(afterRoundTrip).toEqual({ sameNode: true, badInput: true, authored: 20 });

      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        next.stacks[0].capacity.negative.fixed = 40;
        el.setConfig(next);
      });
      expect.soft(await negCap.evaluate(node => ({ sameNode: node === window.__negCapNode, value: node.value })))
        .toEqual({ sameNode: false, value: '40' });

      const firstSourceMode = firstComp.locator('[data-kind="stack-component-source-mode"]');
      await firstSourceMode.selectOption('percent');
      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        next.stacks[0].components[0].value = { entity: 'sensor.replacement' };
        el.setConfig(next);
      });
      expect.soft(await firstSourceMode.inputValue(), 'An authoritative source replaces a pending mode').toBe('entity');
      expect.soft(await firstComp.locator('[data-kind="stack-component-entity"]').isVisible()).toBe(true);

      // A negative draft is rejected immediately. Imported invalid capacity still has a diagnostic.
      const posCap = load.locator('[data-kind="stack-capacity-fixed"][data-capacity-side="positive"]');
      await posCap.fill('-5');
      expect(await posCap.evaluate(node => node.validity.rangeUnderflow)).toBe(true);
      expect(await editor.evaluate(el => el._draftConfig.stacks[0].capacity.positive.fixed)).toBe(100);
      await editor.evaluate(el => {
        const config = structuredClone(el._draftConfig);
        config.stacks[0].capacity.positive.fixed = -5;
        el.setConfig(config);
      });
      await expect(load.locator('.stack-capacity-side-diagnostics[data-capacity-side="positive"] .stack-diagnostic')).toHaveCount(1);
      await posCap.fill('100');
      await expect(load.locator('.stack-capacity-side-diagnostics[data-capacity-side="positive"] .stack-diagnostic')).toHaveCount(0);

      // 4b. Available side cardinality guard when an ordinary component has authored side: positive (Item 5)
      //     and authored incompatible D22 preset stays visible but disabled (Item 8).
      const guardCheck = await editor.evaluate(el => {
        el._paintPresetRegistry = {
          status: 'ready',
          presets: {
            pct_ok: { fill_style: 'bands', segments: [{ from: '0%', to: '100%', color: '#00ff00' }] },
            abs_only: { fill_style: 'bands', segments: [{ from: 0, to: 50, color: '#ff0000' }] },
          },
        };
        el.setConfig({
          stacks: [{
            name: 'Guard',
            mode: 'proportional',
            paint: { preset: 'abs_only' },
            components: [
              { name: 'Free', available: true, side: 'positive' },
              { name: 'Load', side: 'positive', value: { fixed: 35 }, paint: { preset: 'abs_only' } },
            ],
          }],
        });
        const beforeEvents = window.__barEvents.length;
        const boxes = el.shadowRoot.querySelectorAll('[data-kind="stack-component-available"]');
        const initiallyDisabled = boxes[1].disabled;
        boxes[1].disabled = false;
        boxes[1].checked = true;
        boxes[1].dispatchEvent(new Event('change', { bubbles: true }));
        const stackPresetOpt = Array.from(el.shadowRoot.querySelector('[data-kind="stack-paint-preset"]').options).find(o => o.value === 'abs_only');
        const compPresetOpt = Array.from(el.shadowRoot.querySelectorAll('[data-kind="component-paint-preset"]')[1].options).find(o => o.value === 'abs_only');
        return {
          initiallyDisabled,
          emitted: window.__barEvents.length - beforeEvents,
          preservedComp: el._draftConfig.stacks[0].components[1],
          stackOptDisabled: stackPresetOpt?.disabled ?? false,
          stackOptText: stackPresetOpt?.textContent ?? '',
          compOptDisabled: compPresetOpt?.disabled ?? false,
          compOptText: compPresetOpt?.textContent ?? '',
        };
      });
      expect(guardCheck.initiallyDisabled).toBe(true);
      expect(guardCheck.emitted).toBe(0);
      expect(guardCheck.preservedComp).toEqual({ name: 'Load', side: 'positive', value: { fixed: 35 }, paint: { preset: 'abs_only' } });
      expect(guardCheck.stackOptDisabled).toBe(true);
      expect(guardCheck.stackOptText).toContain('(incompatible)');
      expect(guardCheck.compOptDisabled).toBe(true);
      expect(guardCheck.compOptText).toContain('(incompatible)');

      // The direct Entity action still reveals and focuses its row after reconnection.
      await editor.evaluate(el => { const parent = el.parentNode; el.remove(); parent.append(el); });
      await editor.locator('[data-action="add-entity"]').press('Space');
      await expect(editor.locator('.entity-shell').last().locator('[data-kind="entity-input"]')).toBeFocused();

      // 6. Dynamic Scale bound update syncs BOTH Stack and Component swatches (Item 12).
      const swatchUpdate = await editor.evaluate(el => {
        el.setConfig({
          stacks: [{
            name: 'Dyn',
            mode: 'actual',
            capacity: { positive: 100 },
            scale: { min: { entity: 'sensor.dyn_min' }, max: { entity: 'sensor.dyn_max' } },
            paint: {
              fill_style: 'bands', solid_fill: true,
              segments: [{ from: 0, to: 75, color: '#123456' }, { from: 75, to: 200, color: '#abcdef' }],
            },
            components: [{
              name: 'Part',
              value: { fixed: 10 },
              paint: {
                fill_style: 'bands', solid_fill: true,
                segments: [{ from: 0, to: 75, color: '#224466' }, { from: 75, to: 200, color: '#88aaee' }],
              },
            }],
          }],
        });
        el.hass = { states: { 'sensor.dyn_min': { state: '0' }, 'sensor.dyn_max': { state: '100' } } };
        const stackKey = el._barSession.keyAt('stack', 0);
        const compKey = el._barSession.componentKeyAt(stackKey, 0);
        const sSwatch = el.shadowRoot.querySelector(`#stack-${stackKey}-paint-editor .paint-editor-swatch`);
        const cSwatch = el.shadowRoot.querySelector(`#stack-${stackKey}-component-${compKey}-paint-editor .paint-editor-swatch`);
        const before = { stack: sSwatch.style.cssText, comp: cSwatch.style.cssText };
        el.hass = { states: { 'sensor.dyn_min': { state: '0' }, 'sensor.dyn_max': { state: '200' } } };
        const after = { stack: sSwatch.style.cssText, comp: cSwatch.style.cssText };
        return { before, after };
      });
      expect(swatchUpdate.after.stack).not.toBe(swatchUpdate.before.stack);
      expect(swatchUpdate.after.comp).not.toBe(swatchUpdate.before.comp);
      const automatic = editor.locator('[data-kind="stack-display-quantity"] option').first();
      await expect(automatic).toHaveText('Automatic (Value / capacity)');
      const beforeScale = await page.evaluate(() => window.__barEvents.length);
      await editor.evaluate(el => { el.hass = { states: { 'sensor.dyn_min': { state: '-10' }, 'sensor.dyn_max': { state: '200' } } }; });
      await expect(automatic).toHaveText('Automatic (Value)');
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(beforeScale);
    });

    test(`proportional Component palette edits use authoritative rows under D22 fallback (${source})`, async ({ page }) => {
      const bands = {
        fill_style: 'bands',
        segments: [{ from: 0, to: 50, color: '#ff0000' }, { from: 50, to: 100, color: '#00ff00' }],
      };
      const editor = await mount(page, source, {
        stacks: [{ mode: 'proportional', components: [
          { value: { fixed: 40 }, paint: bands },
          { value: { fixed: 60 }, paint: {
            ...bands,
            gradient_stops: [{ pos: 0, color: '#ff0000' }, { pos: 50, color: '#00ff00' }],
          } },
        ] }],
      }, { height: 760 });
      const components = editor.locator('.stack-component-shell');
      for (const component of await components.all()) {
        await component.locator('[data-action="toggle-stack-component"]').click();
        await component.locator('details.paint-editor summary').click();
      }
      await components.last().locator('button[id$="-gradient-stops"]').click();
      const segmentEnd = components.first().locator('[data-kind="segment-to"][data-index="0"]');
      const siblingStop = components.last().locator('[data-kind="gradient-pos"][data-index="0"]');
      await siblingStop.evaluate(node => {
        node.value = '101';
        node.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await segmentEnd.fill('abc');
      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        Object.assign(next.stacks[0].components[0].paint.segments[1], { from: 65, color: '#ff00ff' });
        el.setConfig(next);
      });
      expect.soft(await segmentEnd.inputValue()).toBe('50');
      expect(await siblingStop.inputValue()).toBe('101');
      expect(await page.evaluate(() => window.__barEvents.length)).toBe(0);

      await segmentEnd.fill('40');
      await segmentEnd.dispatchEvent('change');
      const savedSegments = await page.evaluate(() => window.__barEvents.at(-1)?.stacks[0].components[0].paint.segments);
      expect.soft(savedSegments).toEqual([
        { from: 0, to: 40, color: '#ff0000' }, { from: 65, to: 100, color: '#ff00ff' },
      ]);

      await editor.evaluate(el => {
        const next = structuredClone(el._draftConfig);
        next.stacks[0].components[1].paint.gradient_stops[1] = { pos: 65, color: '#ff00ff' };
        el.setConfig(next);
      });
      expect.soft(await siblingStop.inputValue()).toBe('0');
      await siblingStop.fill('40');
      await siblingStop.dispatchEvent('change');
      const savedStops = await page.evaluate(() => window.__barEvents.at(-1)?.stacks[0].components[1].paint.gradient_stops);
      expect.soft(savedStops).toEqual([{ pos: 40, color: '#ff0000' }, { pos: 65, color: '#ff00ff' }]);
    });

    test(`Multi-Stack collapsed setup skips unnecessary palette templates and does zero work on unrelated hass updates (${source})`, async ({ page }) => {
      await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
      const metrics = await page.evaluate(async () => {
        const tag = 'sensor-bar-card-plus';
        await customElements.whenDefined(tag);
        const editor = await customElements.get(tag).getConfigElement();
        let stackTemplates = 0;
        let destStates = 0;
        for (const section of [
          editor._paintSections.stack.segments,
          editor._paintSections.stack.gradientStops,
          editor._paintSections.component.segments,
          editor._paintSections.component.gradientStops,
        ]) {
          const orig = section.render.bind(section);
          section.render = (...args) => { stackTemplates += 1; return orig(...args); };
        }
        const origState = editor._getRepeatedPaintEditorState.bind(editor);
        editor._getRepeatedPaintEditorState = (...args) => { destStates += 1; return origState(...args); };

        const stacks = Array.from({ length: 4 }, (_, s) => ({
          name: `Stack ${s + 1}`,
          mode: s % 2 === 0 ? 'actual' : 'proportional',
          components: Array.from({ length: 3 }, (__, c) => ({
            name: `C${s + 1}-${c + 1}`,
            value: { fixed: 10 },
          })),
        }));
        const setupStart = performance.now();
        editor.setConfig({ entities: [{ entity: 'sensor.one' }], stacks });
        editor.hass = { states: { 'sensor.one': { state: '10' } } };
        document.querySelector('#mount').append(editor);
        await editor.updateComplete;
        const setupMetrics = { stackTemplates, destStates, elapsed: performance.now() - setupStart };

        let renders = 0;
        let paintSyncs = 0;
        stackTemplates = 0;
        destStates = 0;
        const origRender = editor._render.bind(editor);
        const origPaint = editor._syncPaintEditors.bind(editor);
        editor._render = (...args) => { renders += 1; return origRender(...args); };
        editor._syncPaintEditors = (...args) => { paintSyncs += 1; return origPaint(...args); };
        const unrelatedStart = performance.now();
        for (let i = 0; i < 100; i += 1) {
          editor.hass = {
            states: {
              'sensor.one': { state: '10' },
              'sensor.unrelated': { state: String(i), attributes: {} },
            },
          };
        }
        return {
          setupMetrics,
          unrelatedElapsed: performance.now() - unrelatedStart,
          unrelatedMetrics: { renders, paintSyncs, stackTemplates, destStates },
        };
      });
      console.log(`Mixed Stack editor ${source} profile: ${JSON.stringify(metrics)}`);
      // All 4 Stacks collapsed: 0 Stack/Component palette templates built on setup!
      expect(metrics.setupMetrics.stackTemplates).toBe(0);
      expect(metrics.unrelatedMetrics).toEqual({
        renders: 0,
        paintSyncs: 0,
        stackTemplates: 0,
        destStates: 0,
      });
    });
  }
});

for (const source of ['src', 'dist']) test(`Stack reference extrema preserve authored sources and inherited windows (${source})`, async ({ page }) => {
  const config = { peak: { enabled: true, window: '15m', window_entity: 'input_select.period', color: '#ff4455' },
    stacks: [{ mode: 'actual', components: [{ value: 4 }], peak: { entity: 'sensor.net', reset: 'daily', extra: 7 },
      floor: { enabled: true, entity: 'sensor.low', attribute: 'limit', reset: 'never', window: 'last_week' } }] };
  const editor = await mount(page, source, config);
  const stack = editor.locator('.stack-shell');
  const control = id => stack.locator(`[id$="-${id}"]`).first();
  const open = async key => {
    const toggle = stack.locator(`button[data-group="${key}"]`);
    expect(await toggle.count()).toBe(1);
    if (await toggle.getAttribute('aria-expanded') === 'false') await toggle.click();
  };
  await open('peak');
  await expect(control('peak-enabled')).toBeChecked();
  await expect(control('peak-window')).toHaveValue('today');
  await expect(control('peak-window-entity')).toHaveValue('inherit');
  const saved = () => page.evaluate(() => window.__barEvents.at(-1));
  expect(await saved()).toBeUndefined();
  await control('peak-attribute').fill('power');
  await control('peak-attribute').press('Tab');
  await control('peak-label-show').check();
  await control('peak-direction').selectOption('outward');
  expect(await saved()).toEqual({ ...config, stacks: [{ ...config.stacks[0], peak: {
    ...config.stacks[0].peak, attribute: 'power', label: { show: true }, direction: 'outward',
  } }] });
  await control('peak-window').selectOption('inherit');
  expect((await saved()).stacks[0].peak).not.toHaveProperty('reset');
  await expect(control('peak-window').locator('option:checked')).toHaveText('Inherit (15m)');
  await open('floor');
  await expect(control('floor-window')).toHaveValue('previous_week');
  await control('floor-entity').fill('sensor.new');
  await control('floor-entity').press('Tab');
  const before = await saved();
  expect(before.stacks[0].floor).toEqual({ ...config.stacks[0].floor, entity: 'sensor.new' });
  await stack.locator('[data-kind="stack-mode"]').selectOption('proportional');
  await expect(stack.locator('button[data-group="peak"], button[data-group="floor"]')).toHaveCount(0);
  await stack.locator('[data-kind="stack-mode"]').selectOption('actual');
  expect(await saved()).toEqual(before);
  await open('floor');
  await expect(control('floor-attribute')).toHaveValue('limit');
  await control('floor-inherit').check();
  expect((await saved()).stacks[0].floor).toEqual({ entity: 'sensor.new', attribute: 'limit' });
  await expect(control('floor-enabled')).not.toBeChecked();
  await control('floor-attribute').fill('low');
  await control('floor-attribute').press('Tab');
  expect((await saved()).stacks[0].floor).toEqual({ entity: 'sensor.new', attribute: 'low' });
  await control('floor-entity').fill('');
  await control('floor-entity').press('Tab');
  expect((await saved()).stacks[0]).not.toHaveProperty('floor');

  // HA can define either picker after the editor has already mounted.
  await page.evaluate(defineSourcePickers);
  const entity = stack.locator('ha-entity-picker[data-kind="entity-floor-entity"]');
  await entity.evaluate(chooseSource, 'sensor.meter');
  const attribute = stack.locator('ha-entity-attribute-picker[data-kind="entity-floor-attribute"]');
  expect(await attribute.evaluate(el => [el.entityId, !!el.hass])).toEqual(['sensor.meter', true]);
  await attribute.evaluate(chooseSource, 'low');
  expect((await saved()).stacks[0].floor).toEqual({ entity: 'sensor.meter', attribute: 'low' });
  expect((await saved()).stacks[0].peak).toEqual(before.stacks[0].peak);
  expect((await saved()).peak).toEqual(config.peak);
});

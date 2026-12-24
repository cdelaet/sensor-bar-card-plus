const { test, expect } = require('./visual-test.cjs');

const { mount: mountWithRuntime } = require('./target-test-utils.cjs');

const config = () => ({
  entities: [{ entity: 'sensor.a' }],
  scale: { min: 10, max: 120 },
  layout: { label: { width: 100 } },
  bar: { animated: false },
  baseline: { enabled: true, at: { fixed: 50 } },
  target: { at: { fixed: 60 }, enabled: true },
  formatting: { unit: 'W', decimal: 2 },
});

async function mountEditor(page, source, saved = config()) {
  await page.goto(`/tests/visual/fixtures/harness.html?source=${source}`);
  await page.evaluate(async savedConfig => {
    await customElements.whenDefined('sensor-bar-card-plus');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    editor.addEventListener('config-changed', event => editor.setConfig(event.detail.config));
    editor.setConfig(savedConfig);
    document.querySelector('#mount').append(editor);
    await editor.updateComplete;
  }, saved);
  return page.locator('sensor-bar-card-plus-editor');
}

async function reopenEditor(page, current, savedOverride) {
  const saved = savedOverride ?? await current.evaluate(editor => structuredClone(editor._draftConfig));
  await page.evaluate(async savedConfig => {
    const current = document.querySelector('sensor-bar-card-plus-editor');
    const editor = await customElements.get('sensor-bar-card-plus').getConfigElement();
    editor.addEventListener('config-changed', event => editor.setConfig(event.detail.config));
    editor.setConfig(savedConfig);
    current.replaceWith(editor);
    await editor.updateComplete;
  }, saved);
  return page.locator('sensor-bar-card-plus-editor');
}

async function openGroup(editor, selector) {
  const button = editor.locator(selector);
  if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

async function expectInherited(control, hint) {
  await expect(control).toHaveValue('');
  await expect(control).toHaveAttribute('placeholder', hint);
}

const scenarios = [
  { name: 'Scale minimum', card: '#scale-min', entity: '#entity-0-min', value: '14', cardValue: el => el._draftConfig.scale.min.fixed, cardGroups: [], groups: ['#entity-0-group-scale'], provenance: '#entity-0-scale-inherit' },
  { name: 'Scale maximum', card: '#scale-max', entity: '#entity-0-max', value: '140', cardValue: el => el._draftConfig.scale.max.fixed, cardGroups: [], groups: ['#entity-0-group-scale'], provenance: '#entity-0-scale-inherit' },
  { name: 'Label width', card: '#layout-label-width', entity: '#entity-0-label-width', value: '135', cardValue: el => el._draftConfig.layout.label.width, cardGroups: [], groups: ['#entity-0-group-layout'], provenance: '#entity-0-layout-inherit' },
  { name: 'Formatting Unit', card: '#formatting-unit', entity: '#entity-0-formatting-unit', value: 'kW', expectedCardValue: 'kW', cardValue: el => el._draftConfig.formatting.unit, cardGroups: [], groups: ['#entity-0-group-formatting'], provenance: '#entity-0-formatting-inherit' },
  { name: 'Formatting Decimals', card: '#formatting-decimal', entity: '#entity-0-formatting-decimal', value: '3', expectedCardValue: 3, cardValue: el => el._draftConfig.formatting.decimal, cardGroups: [], groups: ['#entity-0-group-formatting'], provenance: '#entity-0-formatting-inherit' },
  { name: 'Baseline value', card: '#baseline-value', entity: '#entity-0-baseline-value', value: '55', cardValue: el => el._getBaselineResolvableValue({ type: 'card' }).fixed, cardGroups: ['#card-group-baseline'], groups: ['#entity-0-group-bar', '#entity-0-group-baseline'], provenance: '#entity-0-baseline-inherit' },
  { name: 'Target value', card: '#target-value', entity: '#entity-0-target-value', value: '75', cardValue: el => el._draftConfig.target.at.fixed, cardGroups: ['#card-group-marker-target', '#card-group-target-shared'], groups: ['#entity-0-group-target', '#card-group-entity-0-target-shared'], provenance: '#entity-0-target-inherit', source: '[data-target-source="source"]' },
];

for (const source of ['src', 'dist']) for (const scenario of scenarios) {
  test(`${source}: Card ${scenario.name} update reaches an inheriting Entity before save and after reopen`, async ({ page }) => {
    let editor = await mountEditor(page, source);
    for (const group of scenario.cardGroups) await openGroup(editor, group);
    const cardControl = editor.locator(scenario.card);
    await cardControl.fill(scenario.value);
    await expect(cardControl).toBeFocused();
    await cardControl.press('Tab');
    await expect(cardControl).toHaveValue(scenario.value);
    await expect.poll(() => editor.evaluate(scenario.cardValue)).toBe(scenario.expectedCardValue ?? Number(scenario.value));

    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    for (const group of scenario.groups) await openGroup(editor, group);
    const entityControl = editor.locator(scenario.entity);
    await expectInherited(entityControl, scenario.value);
    await expect(editor.locator(scenario.provenance)).toBeChecked();
    if (scenario.source) await expect(entityControl.locator('xpath=..').locator(scenario.source)).toHaveText('Inherited');
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });

    if (scenario.name === 'Scale minimum') {
      const parent = editor.locator('[data-kind="scale-min-entity-source"]');
      const attribute = editor.locator('[data-kind="entity-override-min-attribute"]');
      await expect(attribute).toHaveCount(0);
      await parent.fill('sensor.added');
      expect(await attribute.count()).toBe(1);
      await expect(attribute).toHaveValue('');
      await expect(parent).toBeFocused();
      await parent.fill('');
      await expect(attribute).toHaveCount(0);
    }

    if (scenario.name === 'Baseline value') {
      const parent = editor.locator('[data-kind="baseline-entity-source"]');
      const parentAttr = editor.locator('[data-kind="baseline-attribute"]');
      const childAttr = editor.locator('[data-kind="entity-baseline-attribute"]');
      await parent.fill('sensor.baseline');
      await parentAttr.fill('origin');
      expect(await childAttr.count()).toBe(1);
      await expectInherited(childAttr, 'origin');
      await parent.fill('');
      await expect(childAttr).toHaveCount(0);
    }

    if (scenario.name === 'Label width') {
      await entityControl.fill(scenario.value);
      await expect(editor.locator(scenario.provenance)).not.toBeChecked();
      expect(await editor.evaluate(el => el._draftConfig.entities[0].layout.label.width)).toBe(Number(scenario.value));
      await cardControl.fill('150');
      await expect(entityControl).toHaveValue(scenario.value);
      await entityControl.fill('');
      await expect(editor.locator(scenario.provenance)).toBeChecked();
      expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
      await expectInherited(entityControl, '150');
      await cardControl.fill(scenario.value);
    }

    editor = await reopenEditor(page, editor);
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    for (const group of scenario.groups) await openGroup(editor, group);
    await expectInherited(editor.locator(scenario.entity), scenario.value);
    await expect(editor.locator(scenario.provenance)).toBeChecked();
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
  });
}

for (const source of ['src', 'dist']) {
  test(`${source}: reproduce inherited percentage Baseline blanking after Entity Target edit`, async ({ page }) => {
    const saved = config();
    saved.baseline.at = { percent: 20 };
    const editor = await mountEditor(page, source, saved);
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-bar');
    await openGroup(editor, '#entity-0-group-baseline');
    const baselineValue = editor.locator('#entity-0-baseline-value');
    await expectInherited(baselineValue, '20%');

    await openGroup(editor, '#entity-0-group-target');
    await openGroup(editor, '#card-group-entity-0-target-shared');
    const targetValue = editor.locator('#entity-0-target-value');
    await targetValue.fill('65');
    await targetValue.press('Tab');
    await expect.poll(() => editor.evaluate(el => el._draftConfig.entities[0].target.at.fixed)).toBe(65);

    // Regression: mounted sync must keep the complete effective source value.
    await expectInherited(baselineValue, '20%');
    expect(await editor.evaluate(el => el._baselineSection._getEffectiveBaselineResolvableValue({ type: 'entity', index: 0 }).percent)).toBe(20);

    await openGroup(editor, '#card-group-baseline');
    const cardBaseline = editor.locator('#baseline-value');
    await cardBaseline.fill('25%');
    await cardBaseline.press('Tab');
    await expectInherited(baselineValue, '25%');
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a', target: { at: { fixed: 65 } } });
  });

  test(`${source}: Baseline inheritance keeps local overrides and focused drafts through Target and Card edits`, async ({ page }) => {
    const saved = config();
    saved.baseline = { at: { percent: 20 }, above: { paint: { color: 'red' } }, below: { paint: { color: 'blue' } } };
    saved.entities = [
      { entity: 'sensor.inherited' },
      { entity: 'sensor.percent', baseline: { at: { percent: 35 } } },
      { entity: 'sensor.fixed', baseline: { at: { fixed: 12 } } },
    ];
    const editor = await mountEditor(page, source, saved);
    await editor.evaluate(el => {
      window.__baselineSyncEvents = [];
      el.addEventListener('config-changed', event => window.__baselineSyncEvents.push(structuredClone(event.detail.config)));
    });
    for (const index of [1, 2, 0]) {
      await openGroup(editor, `[data-entity-shell-index="${index}"] [data-action="toggle-bar"]`);
      await openGroup(editor, `[data-action="toggle-entity-overrides"][data-index="${index}"]`);
      await openGroup(editor, `#entity-${index}-group-bar`);
      await openGroup(editor, `#entity-${index}-group-baseline`);
    }
    await openGroup(editor, '#entity-0-group-target');
    await openGroup(editor, '#card-group-entity-0-target-shared');

    const inherited = editor.locator('#entity-0-baseline-value');
    const localPercent = editor.locator('#entity-1-baseline-value');
    const localFixed = editor.locator('#entity-2-baseline-value');
    await expectInherited(inherited, '20%');
    await expect(localPercent).toHaveValue('35%');
    await expect(localFixed).toHaveValue('12');
    await expect(editor.locator('#entity-0-baseline-inherit')).toBeChecked();
    await expect(editor.locator('#entity-1-baseline-inherit')).not.toBeChecked();

    const beforeDraft = await editor.evaluate(el => structuredClone(el._draftConfig));
    const countBeforeDraft = await page.evaluate(() => window.__baselineSyncEvents?.length ?? 0);
    await inherited.fill('.');
    await expect(inherited).toBeFocused();
    expect(await editor.evaluate(el => structuredClone(el._draftConfig))).toEqual(beforeDraft);
    expect(await page.evaluate(() => window.__baselineSyncEvents?.length ?? 0)).toBe(countBeforeDraft);

    const entityTarget = editor.locator('#entity-0-target-value');
    await entityTarget.evaluate(input => {
      input.value = '65';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(entityTarget).toHaveValue('65');
    await expect(inherited).toHaveValue('.');
    await expect(inherited).toBeFocused();
    await expect(localPercent).toHaveValue('35%');
    await expect(localFixed).toHaveValue('12');
    await expect.poll(() => editor.evaluate(el => [...el._numericDrafts.values].find(([key]) => key.endsWith('::baseline-value'))?.[1])).toBe('.');
    expect(await editor.evaluate(el => el._draftConfig.entities)).toEqual([
      { entity: 'sensor.inherited', target: { at: { fixed: 65 } } },
      { entity: 'sensor.percent', baseline: { at: { percent: 35 } } },
      { entity: 'sensor.fixed', baseline: { at: { fixed: 12 } } },
    ]);
    await expect.poll(() => page.evaluate(() => window.__baselineSyncEvents.length)).toBe(1);

    await openGroup(editor, '#card-group-baseline');
    const cardValue = editor.locator('#baseline-value');
    await cardValue.fill('25%');
    await cardValue.press('Tab');
    await expectInherited(inherited, '25%');
    await expect(localPercent).toHaveValue('35%');
    await expect(localFixed).toHaveValue('12');
    await expect.poll(() => editor.evaluate(el => el._baselineSection._getEffectiveBaselineResolvableValue({ type: 'entity', index: 0 }).percent)).toBe(25);
    expect(await editor.evaluate(el => el._draftConfig.entities)).toEqual([
      { entity: 'sensor.inherited', target: { at: { fixed: 65 } } },
      { entity: 'sensor.percent', baseline: { at: { percent: 35 } } },
      { entity: 'sensor.fixed', baseline: { at: { fixed: 12 } } },
    ]);
    await expect.poll(() => page.evaluate(() => window.__baselineSyncEvents.length)).toBe(2);

    await openGroup(editor, '[data-entity-shell-index="1"] [data-action="toggle-bar"]');
    await editor.locator('#entity-1-baseline-inherit').check();
    await expectInherited(localPercent, '25%');
    expect(await editor.evaluate(el => el._draftConfig.entities[1])).toEqual({ entity: 'sensor.percent' });
    await expect(editor.locator('#entity-1-baseline-inherit')).toBeChecked();
    await expect.poll(() => page.evaluate(() => window.__baselineSyncEvents.length)).toBe(3);

    await expectInherited(editor.locator('#entity-0-baseline-above-paint-color-text-fallback'), 'red');
    await expectInherited(editor.locator('#entity-0-baseline-below-paint-color-text-fallback'), 'blue');
    expect(await editor.evaluate(el => el._draftConfig.baseline)).toEqual({
      at: { percent: 25 }, above: { paint: { color: 'red' } }, below: { paint: { color: 'blue' } },
    });
  });

  test(`${source}: Card Formatting updates preserve local Entity overrides and clearing restores inheritance`, async ({ page }) => {
    const saved = config();
    saved.entities[0].formatting = { unit: 'Wh', decimal: 0 };
    saved.stacks = [{ mode: 'actual', components: [{ value: 30 }] }];
    const editor = await mountEditor(page, source, saved);
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-formatting');

    const cardUnit = editor.locator('#formatting-unit');
    await cardUnit.fill('kW');
    await cardUnit.press('Tab');
    const cardDecimal = editor.locator('#formatting-decimal');
    await cardDecimal.fill('3');
    await cardDecimal.press('Tab');
    await expect(editor.locator('#entity-0-formatting-unit')).toHaveValue('Wh');
    await expect(editor.locator('#entity-0-formatting-decimal')).toHaveValue('0');
    await expect(editor.locator('#entity-0-formatting-inherit')).not.toBeChecked();
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({
      entity: 'sensor.a', formatting: { unit: 'Wh', decimal: 0 },
    });

    await editor.locator('#entity-0-formatting-inherit').check();
    await expectInherited(editor.locator('#entity-0-formatting-unit'), 'kW');
    await expectInherited(editor.locator('#entity-0-formatting-decimal'), '3');
    await expect(editor.locator('#entity-0-formatting-inherit')).toBeChecked();
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });

    const reopened = await reopenEditor(page, editor);
    await reopened.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(reopened, '#entity-0-group-formatting');
    await expectInherited(reopened.locator('#entity-0-formatting-unit'), 'kW');
    await expectInherited(reopened.locator('#entity-0-formatting-decimal'), '3');
    await expect(reopened.locator('#entity-0-formatting-inherit')).toBeChecked();
    expect(await reopened.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });

    await reopened.locator('#formatting-unit-entity').fill('sensor.meter');
    await reopened.locator('#formatting-unit-attribute').fill('symbol');
    await reopened.locator('#formatting-unit-attribute').press('Tab');
    const local = reopened.locator('#entity-0-formatting-unit-entity');
    await expectInherited(local, 'sensor.meter (symbol)');
    await expectInherited(reopened.locator('#entity-0-formatting-unit'), 'kW');
    expect(await reopened.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
    await local.fill('sensor.local');
    await expect(reopened.locator('#entity-0-formatting-inherit')).not.toBeChecked();
    expect(await reopened.evaluate(el => el._draftConfig.entities[0].formatting.unit)).toEqual({ entity: 'sensor.local' });
    await local.fill('');
    await expect(reopened.locator('#entity-0-formatting-inherit')).toBeChecked();
    const stack = reopened.locator('.stack-shell');
    await openGroup(stack, '[data-action="toggle-bar"]');
    await openGroup(stack, 'button[data-group="formatting"]');
    const picker = stack.locator('[id$="-formatting-unit-entity"]');
    await expectInherited(picker, 'sensor.meter (symbol)');
    await picker.fill('sensor.stack');
    await stack.locator('[id$="-formatting-unit-attribute"]').fill('energy_unit');
    await stack.locator('[id$="-formatting-unit"]').fill('Wh');
    await expect(stack.locator('[id$="-formatting-inherit"]')).not.toBeChecked();
    await expect(stack.locator('[id$="-group-formatting-summary"]')).toHaveText('Unit sensor.stack (energy_unit)');
    const after = await reopened.evaluate(el => el._draftConfig);
    expect(after.formatting).toEqual({ decimal: 3, unit: { entity: { id: 'sensor.meter', attribute: 'symbol' }, fixed: 'kW' } });
    expect(after.entities).toEqual([{ entity: 'sensor.a' }]);
    expect(after.stacks).toEqual([{ ...saved.stacks[0], formatting: { unit: {
      entity: { id: 'sensor.stack', attribute: 'energy_unit' }, fixed: 'Wh',
    } } }]);
    const fresh = await reopenEditor(page, reopened);
    await expect(fresh.locator('#formatting-unit-attribute')).toHaveValue('symbol');
    await expect(fresh.locator('.stack-shell [id$="-formatting-unit-attribute"]')).toHaveValue('energy_unit');
    await fresh.locator('#formatting-unit').fill('');
    expect(await fresh.evaluate(el => el._draftConfig.formatting.unit)).toEqual({ entity: { id: 'sensor.meter', attribute: 'symbol' } });
    await fresh.locator('#formatting-unit-entity').fill('');
    expect(await fresh.evaluate(el => el._draftConfig.formatting)).toEqual({ decimal: 3 });
  });

  test(`${source}: Card Formatting synchronization preserves a focused Entity decimal draft`, async ({ page }) => {
    const editor = await mountEditor(page, source);
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-formatting');

    const entityDecimal = editor.locator('#entity-0-formatting-decimal');
    await entityDecimal.press('-');
    await expect(entityDecimal).toBeFocused();
    await expect.poll(() => editor.evaluate(el => [...el._numericDrafts.values].find(([key]) => key.endsWith('::formatting-decimal'))?.[1])).toBe('');

    await editor.locator('#formatting-decimal').evaluate(input => {
      input.value = '3';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect.poll(() => editor.evaluate(el => el._draftConfig.formatting.decimal)).toBe(3);
    await expect(entityDecimal).toBeFocused();
    await expect(entityDecimal).toHaveValue('');
    await expect.poll(() => editor.evaluate(el => [...el._numericDrafts.values].find(([key]) => key.endsWith('::formatting-decimal'))?.[1])).toBe('');
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
  });

  test(`${source}: Card synchronization preserves an unfinished Entity Baseline draft`, async ({ page }) => {
    const editor = await mountEditor(page, source);
    await openGroup(editor, '#card-group-baseline');
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-bar');
    await openGroup(editor, '#entity-0-group-baseline');

    const entityValue = editor.locator('#entity-0-baseline-value');
    await entityValue.fill('pending');
    await expect(entityValue).toBeFocused();
    await expect.poll(() => editor.evaluate(el => [...el._numericDrafts.values].find(([key]) => key.endsWith('::baseline-value'))?.[1])).toBe('pending');

    const cardValue = editor.locator('#baseline-value');
    await cardValue.evaluate(control => {
      control.value = '55';
      control.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await expect(entityValue).toHaveValue('pending');
    await expect.poll(() => editor.evaluate(el => [...el._numericDrafts.values].find(([key]) => key.endsWith('::baseline-value'))?.[1])).toBe('pending');
    await expect(entityValue).toBeFocused();
    await entityValue.press('Tab');
    await expectInherited(entityValue, '55');
    expect(await editor.evaluate(el => el._draftConfig.baseline.at.fixed)).toBe(55);
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
  });

  test(`${source}: Card Scale updates retain an Entity's local override`, async ({ page }) => {
    const saved = config();
    saved.entities[0].scale = { min: 22 };
    saved.entities[0].entity = 'sensor.power';
    saved.scale.min = { fixed: 10, entity: { id: 'sensor.goal', attribute: 'limit' } };
    const { editor, runtime } = await mountWithRuntime(page, source, 'Entity', saved, 45, 600);
    const cardMin = editor.locator('#scale-min');
    await cardMin.fill('14');
    await cardMin.press('Tab');
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-scale');
    await expect(editor.locator('#entity-0-min')).toHaveValue('22');
    await expect(editor.locator('#entity-0-scale-inherit')).not.toBeChecked();
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.power', scale: { min: 22 } });
    const childValue = editor.locator('#entity-0-min');
    await childValue.fill('');
    const picker = kind => editor.locator(`[data-kind="${kind}"]`);
    const parent = picker('scale-min-entity-source'), parentAttr = picker('scale-min-attribute');
    const child = picker('entity-override-min-entity-source'), childAttr = picker('entity-override-min-attribute');
    const captures = () => page.evaluate(() => window.__targetEvents);
    const eventCount = (await captures()).length;
    await child.evaluate(node => { window.__mountedScaleEntity = node; });
    await parent.fill('sensor.power');
    expect.soft(await child.getAttribute('placeholder')).toBe('sensor.power');
    await parentAttr.fill('unused');
    expect.soft(await childAttr.getAttribute('placeholder')).toBe('unused');
    expect((await captures()).at(-1).scale.min).toEqual({ fixed: 14, entity: { id: 'sensor.power', attribute: 'unused' } });
    // The unavailable attribute uses 14, giving the primary value a visible fill.
    await expect(runtime.locator('.row .bar-fill-reveal')).toBeVisible();
    await parent.fill('');
    expect.soft(await childAttr.count()).toBe(0);
    await parent.fill('sensor.goal');
    await parentAttr.fill('limit');
    expect.soft(await childAttr.count()).toBe(1);
    expect.soft(await childAttr.evaluateAll(nodes => nodes.map(n => [n.value, n.placeholder, ...Array.from(n.list.options, o => o.value)]))).toEqual([['', 'limit', 'limit']]);
    // The same mounted runtime now resolves 60, above the primary value of 45.
    await expect(runtime.locator('.row .bar-fill-reveal')).toBeHidden();
    expect(await child.evaluate(node => node === window.__mountedScaleEntity)).toBe(true);
    expect((await captures()).length).toBe(eventCount + 5);
    expect((await captures()).at(-1).entities[0]).toEqual({ entity: 'sensor.power' });
    await childAttr.fill('limit');
    const localSource = { entity: { id: 'sensor.goal', attribute: 'limit' } };
    expect((await captures()).at(-1).entities[0].scale.min).toEqual(localSource);
    await parent.fill('sensor.power');
    await parentAttr.fill('missing');
    await expect(childAttr).toHaveValue('limit');
    await expect(child).toHaveValue('sensor.goal');
    await expect(runtime.locator('.row .bar-fill-reveal')).toBeHidden();
    await childAttr.fill('');
    expect((await captures()).at(-1).entities[0].scale.min).toEqual({ entity: 'sensor.goal' });
    await expect(childAttr).toHaveAttribute('placeholder', 'attribute key');
    await child.fill('');
    expect((await captures()).at(-1).entities[0]).toEqual({ entity: 'sensor.power' });
    await expectInherited(childAttr, 'missing');
    await expect(runtime.locator('.row .bar-fill-reveal')).toBeVisible();
    await childAttr.evaluate(node => { window.__detachingAttribute = node; });
    await parent.fill('');
    const afterRemoval = await captures();
    const connected = await page.evaluate(() => {
      const field = window.__detachingAttribute;
      field.value = 'obsolete';
      field.dispatchEvent(new Event('input', { bubbles: true }));
      return field.isConnected;
    });
    expect(connected).toBe(false);
    expect(await captures()).toEqual(afterRemoval);
    await childValue.fill('22');
    const reopened = await reopenEditor(page, editor);
    await reopened.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(reopened, '#entity-0-group-scale');
    await expect(reopened.locator('#entity-0-min')).toHaveValue('22');
    await expect(reopened.locator('#entity-0-scale-inherit')).not.toBeChecked();
  });

  test(`${source}: Animated and Fill style keep immediate Entity synchronization and provenance`, async ({ page }) => {
    const editor = await mountEditor(page, source);
    await editor.locator('#bar-animated').check();
    await editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]').click();
    await openGroup(editor, '#entity-0-group-bar');
    await expect(editor.locator('#entity-0-bar-animated')).toBeChecked();
    await expect(editor.locator('#entity-0-bar-inherit')).toBeChecked();
    const card = editor.locator('#bar-fill-style');
    const local = editor.locator('#entity-0-bar-fill-style');
    const selected = control => control.locator('option:checked').textContent();
    expect(await selected(card)).toBe('Default (Bands)');
    expect(await selected(local)).toBe('Default (Bands)');
    await editor.locator('#card-paint-editor > summary').click();
    await card.selectOption('gradient');
    expect(await selected(card)).toBe('Gradient');
    expect(await selected(local)).toBe('Inherit (Gradient)');
    await editor.locator('#entity-0-paint-editor > summary').click();
    await local.selectOption('bands');
    expect(await selected(local)).toBe('Bands');
    await card.selectOption('inherit');
    expect(await local.locator('option').first().textContent()).toBe('Default (Bands)');
    await local.selectOption('inherit');
    expect(await selected(local)).toBe('Default (Bands)');
    expect(await editor.evaluate(el => el._draftConfig.entities[0])).toEqual({ entity: 'sensor.a' });
  });

  test(`${source}: Entity Target disclosures survive rapid Card edits and save/reopen/cancel`, async ({ page }) => {
    let editor = await mountEditor(page, source);
    let cardMaxValue = 120;
    const visitTargetDisclosures = async () => {
      for (const part of ['shared', 'above', 'below']) {
        await openGroup(editor, '#card-group-marker-target');
        const cardButton = editor.locator(`#card-group-target-${part}`);
        if (await cardButton.getAttribute('aria-expanded') !== 'true') await cardButton.click();
        await expect(cardButton).toHaveAttribute('aria-expanded', 'true');
        await expect(cardButton.locator('xpath=following-sibling::div[1]')).toBeVisible();
        await cardButton.click();
        await expect(cardButton).toHaveAttribute('aria-expanded', 'false');

        const entityOverrides = editor.locator('[data-action="toggle-entity-overrides"][data-index="0"]');
        if (await entityOverrides.getAttribute('aria-expanded') !== 'true') await entityOverrides.click();
        await openGroup(editor, '#entity-0-group-target');
        const button = editor.locator(`#card-group-entity-0-target-${part}`);
        if (await button.getAttribute('aria-expanded') !== 'true') await button.click();
        await expect(button).toHaveAttribute('aria-expanded', 'true');
        await expect(button.locator('xpath=following-sibling::div[1]')).toBeVisible();

        const cardMax = editor.locator('#scale-max');
        await cardMax.fill(String(++cardMaxValue));
        await cardMax.press('Tab');
        await expect(button).toHaveAttribute('aria-expanded', 'true');

        await button.click();
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await expect(button.locator('xpath=following-sibling::div[1]')).toBeHidden();
        const entityTarget = editor.locator('#entity-0-group-target');
        if (await entityTarget.getAttribute('aria-expanded') === 'true') await entityTarget.click();
        if (await entityOverrides.getAttribute('aria-expanded') === 'true') await entityOverrides.click();
      }
    };

    await visitTargetDisclosures();
    editor = await reopenEditor(page, editor);
    await visitTargetDisclosures();
    const saved = await editor.evaluate(el => structuredClone(el._config));
    const unsavedMax = editor.locator('#scale-max');
    await unsavedMax.fill('999');
    await unsavedMax.press('Tab');
    editor = await reopenEditor(page, editor, saved);
    await expect(editor.locator('#scale-max')).toHaveValue(String(cardMaxValue));
    await visitTargetDisclosures();
  });
}

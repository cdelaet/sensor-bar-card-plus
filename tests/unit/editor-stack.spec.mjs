import { describe, expect, it, vi } from 'vitest';
import { createDomEditorFixture, dispatchDomEvent } from '../support/dom-editor-fixture.mjs';
import { STACK_DISPLAY_QUANTITY_OPTIONS } from '../../src/editor/sections/stack.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

async function setup(config, { presets = null, hass = null } = {}) {
  const { editor, window } = await createDomEditorFixture({ source: 'src' });
  window.confirm = vi.fn(() => true);
  if (presets) {
    editor._paintPresetRegistry = { status: 'ready', presets, conflicts: {} };
  }
  if (hass) editor.hass = hass;
  editor.setConfig(config);
  await editor.updateComplete;
  return { editor, window };
}

function collectEvents(editor) {
  const events = [];
  editor.addEventListener('config-changed', event => events.push(event.detail.config));
  return events;
}

describe('S5b Stack editor and unified Bars section', () => {
  it('renders Bars section, single Add bar menu, distinguishable headers, one-expanded-bar-at-a-time and auto-expand on add/duplicate', async () => {
    const { editor } = await setup({
      entities: [{ entity: 'sensor.a', name: 'Alpha' }],
      stacks: [{ name: 'Power', mode: 'actual', components: [{ value: { fixed: 20 } }] }],
    });
    const events = collectEvents(editor);

    expect(editor.shadowRoot.innerHTML).toContain('<h3>Bars</h3>');
    const shells = editor.shadowRoot.querySelectorAll('.bar-shell');
    expect(shells).toHaveLength(2);
    expect(shells[0].querySelector('.bar-kind-badge')?.textContent).toBe('Entity');
    expect(shells[1].querySelector('.bar-kind-badge')?.textContent).toBe('Stack');
    // First bar expanded, second collapsed.
    expect(shells[0].dataset.expanded).toBe('true');
    expect(shells[1].dataset.expanded).toBe('false');
    expect(shells[0].querySelector(':scope > .bar-body').style.display).toBe('grid');
    expect(shells[1].querySelector(':scope > .bar-body').style.display).toBe('none');

    // Expanding Stack collapses Entity (one expanded bar at a time).
    shells[1].querySelector('[data-action="toggle-bar"]').click();
    expect(shells[0].dataset.expanded).toBe('false');
    expect(shells[1].dataset.expanded).toBe('true');

    // Single Add bar menu opens and adds a new Stacked bar, auto-expanding it.
    const menuToggle = editor.shadowRoot.querySelector('[data-action="toggle-add-bar-menu"]');
    const menu = editor.shadowRoot.querySelector('.add-bar-menu');
    expect(menu.hidden).toBe(true);
    menuToggle.click();
    expect(menu.hidden).toBe(false);
    editor.shadowRoot.querySelector('[data-action="add-stack"]').click();
    await flush();

    expect(menu.hidden).toBe(true);
    expect(events).toHaveLength(1);
    expect(events[0].stacks).toHaveLength(2);
    expect(events[0].stacks[1]).toMatchObject({ mode: 'actual', components: [] });
    const afterAdd = editor.shadowRoot.querySelectorAll('.bar-shell');
    expect(afterAdd).toHaveLength(3);
    expect(afterAdd[2].dataset.expanded).toBe('true');
    expect(afterAdd[1].dataset.expanded).toBe('false');

    // Duplicating a Stack copies authored config (not transient state) and auto-expands the duplicate.
    editor._stackCapacitySourceModes.set(`${afterAdd[1].dataset.itemKey}:positive`, 'fixed');
    afterAdd[1].querySelector('[data-action="duplicate-stack"]').click();
    await flush();

    expect(events).toHaveLength(2);
    expect(events[1].stacks).toHaveLength(3);
    const afterDup = editor.shadowRoot.querySelectorAll('.bar-shell');
    const dupKey = afterDup[2].dataset.itemKey;
    expect(afterDup[2].dataset.expanded).toBe('true');
    expect(afterDup[1].dataset.expanded).toBe('false');
    expect(editor._stackCapacitySourceModes.has(`${dupKey}:positive`)).toBe(false);
  });

  it('requires confirmation before deleting bars and components', async () => {
    const { editor, window } = await setup({
      entities: [{ entity: 'sensor.a' }],
      stacks: [{ name: 'Load', mode: 'actual', components: [{ name: 'HVAC', value: { fixed: 10 } }] }],
    });
    const events = collectEvents(editor);

    window.confirm = vi.fn(() => false);
    editor.shadowRoot.querySelector('[data-action="remove-stack"]').click();
    await flush();
    expect(window.confirm).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(0);
    expect(editor.shadowRoot.querySelectorAll('.bar-shell')).toHaveLength(2);

    // Component deletion cancellation vs confirmation.
    editor.shadowRoot.querySelector('[data-action="remove-stack-component"]').click();
    await flush();
    expect(events).toHaveLength(0);

    window.confirm = vi.fn(() => true);
    editor.shadowRoot.querySelector('[data-action="remove-stack-component"]').click();
    await flush();
    expect(events).toHaveLength(1);
    expect(events[0].stacks[0].components).toEqual([]);

    editor.shadowRoot.querySelector('[data-action="remove-stack"]').click();
    await flush();
    expect(events).toHaveLength(2);
    expect(events[1].stacks ?? []).toEqual([]);
  });

  it('preserves authored settings when switching between actual and proportional modes', async () => {
    const { editor } = await setup({
      stacks: [{
        name: 'Power',
        mode: 'actual',
        capacity: { positive: { fixed: 100 }, negative: { fixed: 50 } },
        target: { enabled: true, at: { fixed: 80 } },
        markers: [{ at: { fixed: 40 } }],
        components: [{ name: 'Solar', value: { fixed: 30 } }],
      }],
    });
    const events = collectEvents(editor);

    // Actual mode shows negative capacity, Target (without Target Paint), and Reference markers.
    expect(editor.shadowRoot.querySelector('[data-capacity-side="negative"]')).not.toBeNull();
    expect(editor.shadowRoot.querySelector('[data-group="target"]')).not.toBeNull();
    expect(editor.shadowRoot.querySelector('[id$="-target-above-paint-editor"]')).toBeNull();
    expect(editor.shadowRoot.querySelector('[id$="-target-below-paint-editor"]')).toBeNull();
    expect(editor.shadowRoot.querySelector('[data-group="markers"]')).not.toBeNull();

    // Switch to proportional: hides negative capacity, Target and Reference markers, but preserves them in config!
    const modeSelect = editor.shadowRoot.querySelector('[data-kind="stack-mode"]');
    modeSelect.value = 'proportional';
    dispatchDomEvent(modeSelect, 'change');
    await flush();

    expect(events).toHaveLength(1);
    expect(events[0].stacks[0].mode).toBe('proportional');
    expect(events[0].stacks[0].capacity.negative).toEqual({ fixed: 50 });
    expect(events[0].stacks[0].target).toEqual({ enabled: true, at: { fixed: 80 } });
    expect(events[0].stacks[0].markers).toEqual([{ at: { fixed: 40 } }]);
    expect(editor.shadowRoot.querySelector('[data-capacity-side="negative"]').closest('[hidden][inert]')).not.toBeNull();
    expect(editor.shadowRoot.querySelector('[data-group="target"]').closest('[hidden][inert]')).not.toBeNull();
    expect(editor.shadowRoot.querySelector('[data-group="markers"]').closest('[hidden][inert]')).not.toBeNull();
    expect(editor.shadowRoot.innerHTML).toContain('Negative capacity is preserved for Actual mode');
  });

  it('round-trips D25 display.quantity options and clears display.quantity for Automatic', async () => {
    const { editor } = await setup({
      stacks: [{ name: 'Memory', mode: 'proportional', components: [{ value: { fixed: 40 } }] }],
    });
    const events = collectEvents(editor);
    const select = editor.shadowRoot.querySelector('[data-kind="stack-display-quantity"]');
    const options = Array.from(select.options, opt => [opt.value, opt.textContent]);
    expect(options).toEqual(STACK_DISPLAY_QUANTITY_OPTIONS);

    select.value = 'value_capacity';
    dispatchDomEvent(select, 'change');
    await flush();
    expect(events.at(-1).stacks[0].display).toEqual({ quantity: 'value_capacity' });

    select.value = 'utilization.positive';
    dispatchDomEvent(select, 'change');
    await flush();
    expect(events.at(-1).stacks[0].display).toEqual({ quantity: 'utilization.positive' });

    select.value = '';
    dispatchDomEvent(select, 'change');
    await flush();
    expect(events.at(-1).stacks[0].display).toBeUndefined();
  });

  it('authors, edits, duplicates, reorders components and enforces Available side restrictions', async () => {
    const { editor } = await setup({
      stacks: [{ name: 'Storage', mode: 'actual', components: [] }],
    });
    const events = collectEvents(editor);

    // Add first component and set fixed value.
    editor.shadowRoot.querySelector('[data-action="add-stack-component"]').click();
    await flush();
    expect(events.at(-1).stacks[0].components).toHaveLength(1);
    const compMode = editor.shadowRoot.querySelector('[data-kind="stack-component-source-mode"]');
    compMode.value = 'fixed';
    dispatchDomEvent(compMode, 'change');
    await flush();
    const fixedInput = editor.shadowRoot.querySelector('[data-kind="stack-component-fixed"]');
    fixedInput.value = '35';
    dispatchDomEvent(fixedInput, 'change');
    await flush();
    expect(events.at(-1).stacks[0].components[0]).toMatchObject({ value: { fixed: 35 } });

    // Add positive Available component, then negative Available component; button disables once both sides are used.
    editor.shadowRoot.querySelector('[data-action="add-stack-available-component"]').click();
    await flush();
    expect(events.at(-1).stacks[0].components[1]).toEqual({ available: true, side: 'positive' });
    editor.shadowRoot.querySelector('[data-action="add-stack-available-component"]').click();
    await flush();
    expect(events.at(-1).stacks[0].components[2]).toEqual({ available: true, side: 'negative' });
    expect(editor.shadowRoot.querySelector('[data-action="add-stack-available-component"]').disabled).toBe(true);

    // Move third component up.
    const upButtons = editor.shadowRoot.querySelectorAll('[data-action="move-stack-component-up"]');
    upButtons[2].click();
    await flush();
    expect(events.at(-1).stacks[0].components.map(c => c.side ?? 'value')).toEqual(['value', 'negative', 'positive']);

    // Duplicate first component.
    editor.shadowRoot.querySelectorAll('[data-action="duplicate-stack-component"]')[0].click();
    await flush();
    expect(events.at(-1).stacks[0].components).toHaveLength(4);
    expect(events.at(-1).stacks[0].components[1]).toMatchObject({ value: { fixed: 35 } });
  });

  it('filters incompatible absolute-anchor Paint presets for proportional Stack and Component destinations', async () => {
    const presets = {
      pct_ok: {
        fill_style: 'bands',
        segments: [{ from: '0%', to: '60%', color: '#22c55e' }, { from: '60%', to: '100%', color: '#ef4444' }],
      },
      abs_only: {
        fill_style: 'bands',
        segments: [{ from: 0, to: 60, color: '#22c55e' }, { from: 60, to: 100, color: '#ef4444' }],
      },
    };
    const { editor } = await setup({
      stacks: [{
        name: 'Share',
        mode: 'proportional',
        components: [{ name: 'A', value: { fixed: 40 } }],
      }],
    }, { presets });

    const stackPreset = editor.shadowRoot.querySelector('[data-kind="stack-paint-preset"]');
    const stackOptionValues = Array.from(stackPreset.options, o => o.value);
    expect(stackOptionValues).toContain('pct_ok');
    expect(stackOptionValues).not.toContain('abs_only');

    const compPreset = editor.shadowRoot.querySelector('[data-kind="component-paint-preset"]');
    const compOptionValues = Array.from(compPreset.options, o => o.value);
    expect(compOptionValues).toContain('pct_ok');
    expect(compOptionValues).not.toContain('abs_only');

    // Switching to Actual makes abs_only selectable again.
    const modeSelect = editor.shadowRoot.querySelector('[data-kind="stack-mode"]');
    modeSelect.value = 'actual';
    dispatchDomEvent(modeSelect, 'change');
    await flush();

    const actualStackPreset = editor.shadowRoot.querySelector('[data-kind="stack-paint-preset"]');
    expect(Array.from(actualStackPreset.options, o => o.value)).toContain('abs_only');
  });

  it('supports Stack and Component Paint editing including gradient stops and segments without overwriting Card paint', async () => {
    const { editor } = await setup({
      bar: { paint: { color: '#abcdef' } },
      stacks: [{
        name: 'Mix',
        mode: 'actual',
        components: [{ name: 'Part 1', value: { fixed: 25 } }],
      }],
    });
    const events = collectEvents(editor);

    // Edit Component Paint color and fill style.
    const compColor = editor.shadowRoot.querySelector('[data-kind="component-paint-color"]');
    compColor.value = '#ff5500';
    dispatchDomEvent(compColor, 'change');
    await flush();

    expect(events.at(-1).stacks[0].components[0].paint).toMatchObject({ color: '#ff5500' });
    expect(events.at(-1).bar.paint).toEqual({ color: '#abcdef' });

    // Edit Stack Paint fill style to gradient and add a gradient stop.
    const stackFill = editor.shadowRoot.querySelector('[data-kind="stack-paint-fill_style"]');
    stackFill.value = 'gradient';
    dispatchDomEvent(stackFill, 'change');
    await flush();
    expect(events.at(-1).stacks[0].paint).toMatchObject({ fill_style: 'gradient' });

    const stackKey = editor._barSession.keyAt('stack', 0);
    const stackPaintRoot = editor.shadowRoot.querySelector(`#stack-${stackKey}-paint-editor`);
    const draftPos = stackPaintRoot.querySelector('[data-kind="gradient-draft-pos"]');
    draftPos.value = '33';
    dispatchDomEvent(draftPos, 'input');
    stackPaintRoot.querySelector('[data-action="add-gradient-stop"]').click();
    await flush();
    expect(Array.isArray(events.at(-1).stacks[0].paint.gradient_stops)).toBe(true);
    expect(events.at(-1).stacks[0].paint.gradient_stops.some(stop => stop.pos === 33)).toBe(true);
  });

  it('surfaces contextual validation and inapplicable Card setting notes', async () => {
    const { editor } = await setup({
      baseline: { enabled: true, at: 50 },
      bar: { needle: { enabled: true } },
      stacks: [{
        name: 'Bad',
        mode: 'actual',
        capacity: { positive: { fixed: -10 } },
        components: [{ name: 'Empty' }],
      }],
    });

    const html = editor.shadowRoot.innerHTML;
    expect(html).toContain('Card Baseline does not apply to Stacked bars.');
    expect(html).toContain('Card Needle does not apply to Stacked bars.');
    expect(editor.shadowRoot.querySelectorAll('.stack-diagnostic').length).toBeGreaterThan(0);
  });

  it('rejects Available conversion when an ordinary component has an already-occupied authored side and updates capacity diagnostics immediately', async () => {
    const { editor } = await setup({
      stacks: [{
        name: 'Battery',
        mode: 'actual',
        capacity: { positive: { fixed: 100 } },
        components: [
          { name: 'Free', available: true, side: 'positive' },
          { name: 'Load', side: 'positive', value: { fixed: 35 } },
        ],
      }],
    });
    const events = collectEvents(editor);

    // Second component has authored side: 'positive' while positive Available is already occupied.
    const checkboxes = editor.shadowRoot.querySelectorAll('[data-kind="stack-component-available"]');
    expect(checkboxes[1].disabled).toBe(true);
    // Even a forced programmatic change must reject without emitting or discarding value.
    checkboxes[1].disabled = false;
    checkboxes[1].checked = true;
    dispatchDomEvent(checkboxes[1], 'change');
    await flush();
    expect(events).toHaveLength(0);
    expect(checkboxes[1].checked).toBe(false);
    expect(editor._draftConfig.stacks[0].components[1]).toEqual({ name: 'Load', side: 'positive', value: { fixed: 35 } });

    // Entering -5 into positive capacity leaves the invalid buffer local and preserves the configured capacity.
    const posCap = editor.shadowRoot.querySelector('[data-kind="stack-capacity-fixed"][data-capacity-side="positive"]');
    const posDiagSlot = editor.shadowRoot.querySelector('.stack-capacity-side-diagnostics[data-capacity-side="positive"]');
    expect(posDiagSlot.querySelectorAll('.stack-diagnostic')).toHaveLength(0);
    posCap.value = '-5';
    dispatchDomEvent(posCap, 'input');
    await flush();
    expect(events).toHaveLength(0);
    expect(editor._draftConfig.stacks[0].capacity.positive.fixed).not.toBe(-5);
    expect(posCap.validity.rangeUnderflow).toBe(true);

    // Correcting to 100 immediately clears the warning.
    posCap.value = '100';
    dispatchDomEvent(posCap, 'input');
    await flush();
    expect(posDiagSlot.querySelectorAll('.stack-diagnostic')).toHaveLength(0);
  });

  it('adds an ordinary Component despite an existing duplicate Available and compacts a deletion', async () => {
    const load = { value: { fixed: 35 } };
    const available = { name: 'Available', available: true, side: 'positive' };
    const duplicate = { ...available, name: 'Duplicate' };
    const { editor } = await setup({
      stacks: [{ mode: 'actual', components: [load, null, available, duplicate, 'rejected'] }],
    });
    const events = collectEvents(editor);
    editor.shadowRoot.querySelector('[data-action="add-stack-component"]').click();
    await flush();
    expect(events).toHaveLength(1);
    const added = events[0].stacks[0].components.at(-1);
    expect(added).toEqual({ value: { entity: '' } });
    expect(events[0].stacks[0].components).toEqual([load, null, available, duplicate, 'rejected', added]);

    const stackKey = editor._barSession.keyAt('stack', 0);
    const loadKey = editor._barSession.componentKeyAt(stackKey, 0);
    editor._moveStackComponentToIndex(loadKey, 3, stackKey);
    await flush();
    expect(events).toHaveLength(2);
    expect(events.at(-1).stacks[0].components).toEqual([available, null, added, duplicate, 'rejected', load]);

    editor.shadowRoot.querySelector('[data-action="remove-stack-component"]').click();
    await flush();
    expect(events).toHaveLength(3);
    expect(events.at(-1).stacks[0].components).toEqual([null, added, duplicate, 'rejected', load]);
    const promoted = editor.shadowRoot.querySelector('.stack-component-shell[data-component-index="2"]');
    expect(promoted.querySelector('.paint-editor')).not.toBeNull();
  });

  it('keeps authored incompatible D22 presets visible but non-selectable and dismisses Add bar menu on outside clicks', async () => {
    const presets = {
      pct_ok: { fill_style: 'bands', segments: [{ from: '0%', to: '100%', color: '#00ff00' }] },
      abs_only: { fill_style: 'bands', segments: [{ from: 0, to: 50, color: '#ff0000' }] },
    };
    const { editor, window } = await setup({
      stacks: [{
        name: 'Share',
        mode: 'proportional',
        paint: { preset: 'abs_only' },
        components: [{ name: 'A', value: { fixed: 40 }, paint: { preset: 'abs_only' } }],
      }],
    }, { presets });

    for (const selector of ['[data-kind="stack-paint-preset"]', '[data-kind="component-paint-preset"]']) {
      const select = editor.shadowRoot.querySelector(selector);
      const opt = Array.from(select.options).find(o => o.value === 'abs_only');
      expect(opt).toBeDefined();
      expect(opt.textContent).toContain('(incompatible)');
      expect(opt.disabled).toBe(true);
    }

    // Outside click dismisses Add bar menu.
    editor.shadowRoot.querySelector('[data-action="toggle-add-bar-menu"]').click();
    const menu = editor.shadowRoot.querySelector('.add-bar-menu');
    expect(menu.hidden).toBe(false);
    const outside = window.document.createElement('button');
    window.document.body.append(outside);
    outside.click();
    await flush();
    expect(menu.hidden).toBe(true);
  });

  it('skips palette templates for collapsed unvisited Stacks/Components, reuses Paint state and updates Component swatches on dynamic Scale changes', async () => {
    const stacks = Array.from({ length: 4 }, (_, s) => ({
      name: `Stack ${s + 1}`,
      mode: 'actual',
      scale: { min: 0, max: { entity: 'sensor.dyn_max' } },
      components: Array.from({ length: 3 }, (__, c) => ({
        name: `Comp ${s + 1}-${c + 1}`,
        value: { fixed: 10 },
        paint: {
          fill_style: 'bands',
          solid_fill: true,
          segments: [
            { from: 0, to: 75, color: '#123456' },
            { from: 75, to: 200, color: '#abcdef' },
          ],
        },
      })),
    }));
    const { editor } = await setup(
      { entities: [{ entity: 'sensor.first' }], stacks },
      { hass: { states: { 'sensor.first': { state: '10' }, 'sensor.dyn_max': { state: '100' } } } },
    );

    // All 4 Stacks are collapsed (Entity 1 is expanded): 0 Stack/Component palette fields mounted.
    expect(editor.shadowRoot.querySelectorAll('.stack-shell .paint-palette-field')).toHaveLength(0);
    expect(editor.shadowRoot.querySelectorAll('.stack-shell .paint-palette-lazy')).toHaveLength(16);

    const beforeRegistry = editor._preparedEditorPaint();
    const beforeDiagnostics = editor._getValidationDiagnostics();
    editor._paintPresetRegistry = { status: 'ready', presets: {} };
    const afterRegistry = editor._preparedEditorPaint();
    expect(afterRegistry.normalized).toBe(beforeRegistry.normalized);
    expect(afterRegistry.prepared).not.toBe(beforeRegistry.prepared);
    expect(editor._getValidationDiagnostics()).toBe(beforeDiagnostics);

    // Expanding Stack 1 hydrates only Stack 1's palette using 1 Paint-state resolution (not 3).
    const stackKey = editor._barSession.keyAt('stack', 0);
    const compKey = editor._barSession.componentKeyAt(stackKey, 0);
    const stateSpy = vi.spyOn(editor, '_getRepeatedPaintEditorState');
    const stackToggle = editor.shadowRoot.querySelector(`.stack-shell[data-item-key="${stackKey}"] [data-action="toggle-bar"]`);
    stackToggle.click();
    await flush();
    expect(stateSpy).toHaveBeenCalledTimes(1);
    expect(editor.shadowRoot.querySelectorAll(`#stack-${stackKey}-paint-editor .paint-palette-field`)).toHaveLength(2);
    // Its 3 collapsed unvisited Components still have lazy palettes.
    expect(editor.shadowRoot.querySelectorAll(`.stack-shell[data-item-key="${stackKey}"] .stack-component-paint .paint-palette-lazy`)).toHaveLength(3);

    // Dynamic Scale update syncs BOTH Stack and mounted Component swatches.
    const stackSwatch = editor.shadowRoot.querySelector(`#stack-${stackKey}-paint-editor .paint-editor-swatch`);
    const compSwatch = editor.shadowRoot.querySelector(`#stack-${stackKey}-component-${compKey}-paint-editor .paint-editor-swatch`);
    const beforeCompBg = compSwatch.style.cssText;
    editor.hass = { states: { 'sensor.first': { state: '10' }, 'sensor.dyn_max': { state: '200' } } };
    await flush();
    expect(stackSwatch).not.toBeNull();
    expect(compSwatch.style.cssText).not.toBe(beforeCompBg);
  });
});

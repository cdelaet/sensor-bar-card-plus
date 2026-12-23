import { describe, expect, it, vi } from 'vitest';
import { createDomEditorFixture, dispatchDomEvent } from '../support/dom-editor-fixture.mjs';
import { createEditorBarSession } from '../../src/editor/shared/editor-session.js';
import { writeBarOrder } from '../../src/editor/shared/editor-bar-order.js';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { buildBarDescriptors } from '../../src/view-model/bar-descriptor.js';

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

function emit(editor) {
  const events = [];
  editor.addEventListener('config-changed', event => events.push(event.detail.config));
  return events;
}

function row(editor, key) {
  return editor.shadowRoot.querySelector(`[data-item-key="${key}"]`);
}

function entityKey(editor, index) {
  return editor._barSession.keyAt('entity', index);
}

async function setup(config) {
  const { editor } = await createDomEditorFixture({ source: 'src' });
  editor.setConfig(config);
  await editor.updateComplete;
  return editor;
}

describe('editor bar session', () => {
  it('keeps identities attached to items through reorder and in-place edits that make values identical', () => {
    const session = createEditorBarSession();
    session.sync(['sensor.a', 'sensor.b'], []);
    const first = session.entities.map(entry => entry.key);
    expect(first).toEqual(['entity-1', 'entity-2']);

    // Editing Entity 0 in place to equal Entity 1 must preserve both existing keys.
    session.sync(['sensor.b', 'sensor.b'], []);
    expect(session.entities.map(entry => entry.key)).toEqual(['entity-1', 'entity-2']);

    session.sync([{ entity: 'sensor.a' }, { entity: 'sensor.b' }], []);
    session.move('entity', 0, 1);
    session.sync([{ entity: 'sensor.b' }, { entity: 'sensor.a' }], []);
    expect(session.entities.map(entry => entry.key)).toEqual([first[1], first[0]]);
    const copy = session.createKey('entity', { entity: 'sensor.b' });
    expect(copy.key).not.toContain(first[0]);
  });
});

describe('editor order writer', () => {
  const write = (entities, stacks, sequence) => writeBarOrder(stacks, sequence.map(([kind, index]) => ({
    kind, index, item: (kind === 'entity' ? entities : stacks)[index],
  })), { manual: true });

  it('preserves a naturally ordered sequence and deterministically renumbers conflicting writable bars', () => {
    const entities = [{ entity: 'sensor.a' }, { entity: 'sensor.b' }];
    const stacks = [{ name: 'Stack', mode: 'actual' }];
    const unchanged = write(entities, stacks, [['entity', 0], ['entity', 1], ['stack', 0]]);
    expect(unchanged.entities).toEqual(entities);
    expect(unchanged.stacks).toEqual(stacks);

    const moved = write(entities, stacks, [['stack', 0], ['entity', 0], ['entity', 1]]);
    const config = { entities: moved.entities, stacks: moved.stacks };
    expect(buildBarDescriptors(normalizeCardConfig(config), config).map(bar => [bar.key, bar.effectiveOrder]))
      .toEqual([['stack:0', 1], ['entity:0', 2], ['entity:1', 3]]);

    const tight = write([
      { entity: 'sensor.a', order: 10 },
      { entity: 'sensor.b', order: 11 },
      { entity: 'sensor.c', order: 12 },
      { entity: 'sensor.tail', order: 1000 },
    ], [], [['entity', 0], ['entity', 2], ['entity', 1], ['entity', 3]]);
    const tightConfig = { entities: tight.entities };
    expect(buildBarDescriptors(normalizeCardConfig(tightConfig), tightConfig).map(bar => [bar.config.entity, bar.effectiveOrder]))
      .toEqual([['sensor.a', 1], ['sensor.c', 2], ['sensor.b', 3], ['sensor.tail', 4]]);

    const fixedSlotEntities = [{ entity: 'sensor.neighbour', order: 199 }, null, { entity: 'sensor.tail', order: 1000 }];
    const anchored = write(fixedSlotEntities, [{ mode: 'actual', order: 200 }], [
      ['entity', 0], ['stack', 0], ['entity', 1], ['entity', 2],
    ]);
    expect(anchored.entities).toEqual([{ entity: 'sensor.neighbour', order: 1 }, null, fixedSlotEntities[2]]);
    expect(anchored.stacks[0].order).toBe(2);
    const anchoredConfig = { entities: anchored.entities, stacks: anchored.stacks };
    expect(buildBarDescriptors(normalizeCardConfig(anchoredConfig), anchoredConfig).map(bar => bar.key))
      .toEqual(['entity:0', 'stack:0', 'entity:1', 'entity:2']);
  });

  it('uses the runtime tie rules when fixed Entity orders leave too few integers', () => {
    const stacks = Array.from({ length: 101 }, () => ({ mode: 'actual' }));
    const entries = [['entity', 0], ...stacks.map((_, index) => ['stack', index]), ['entity', 1]];
    const { entities, stacks: orderedStacks } = write([null, false], stacks, entries);
    const payload = { entities, stacks: orderedStacks };
    const descriptors = buildBarDescriptors(normalizeCardConfig(payload), payload);
    expect(descriptors.map(bar => bar.key)).toEqual(entries.map(([kind, index]) => `${kind}:${index}`));
    expect(entities).toEqual([null, false]);
    expect(descriptors[1].effectiveOrder).toBe(100);
  });
});

describe('shared bar infrastructure', () => {
  it('reconciles DOM before dispatching config-changed and preserves draft, focus and disclosure', async () => {
    const editor = await setup({
      entities: [{ entity: 'sensor.one', name: 'One' }, { entity: 'sensor.two', name: 'Two' }],
    });
    const observedDomAtDispatch = [];
    const events = [];
    editor.addEventListener('config-changed', event => {
      events.push(event.detail.config);
      observedDomAtDispatch.push(
        Array.from(editor.shadowRoot.querySelectorAll('.bar-shell .entity-subtitle'), node => node.textContent.trim()),
      );
    });
    const render = vi.spyOn(editor, '_render');
    const paintSync = vi.spyOn(editor, '_syncPaintEditors');
    const key = entityKey(editor, 0);
    const secondKey = entityKey(editor, 1);
    const shell = row(editor, key);
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    editor.shadowRoot.querySelector('#entity-0-group-target').click();
    const draft = editor.shadowRoot.querySelector('#entity-0-target-value');
    draft.value = '-';
    dispatchDomEvent(draft, 'input');
    draft.focus();

    expect(editor._moveBarToIndex(key, 1)).toBe(true);
    await flush();

    expect(render).not.toHaveBeenCalled();
    expect(paintSync).not.toHaveBeenCalled();
    expect(events).toHaveLength(1);
    expect(observedDomAtDispatch[0]).toEqual(['sensor.two', 'sensor.one']);
    expect(row(editor, key)).toBe(shell);
    expect(editor.shadowRoot.querySelector('#entity-1-target-value')).toBe(draft);
    expect(draft.value).toBe('-');
    expect(editor.shadowRoot.activeElement).toBe(draft);
    expect(editor.shadowRoot.querySelector('#entity-1-group-target').getAttribute('aria-expanded')).toBe('true');
    expect(editor.shadowRoot.querySelectorAll('.bar-shell')).toHaveLength(2);
    expect(editor.shadowRoot.querySelectorAll('.bar-shell')[0].dataset.itemKey).toBe(secondKey);
  });

  it('reorders repeated primitive entities and keeps existing identities when entity values become identical', async () => {
    const editor = await setup({
      entities: ['sensor.same', 'sensor.same', 'sensor.other'],
    });
    const events = emit(editor);
    const initialKeys = editor._barSession.entities.map(entry => entry.key);
    expect(initialKeys).toEqual(['entity-1', 'entity-2', 'entity-3']);

    editor.shadowRoot.querySelector('[data-action="move-entity-up"][data-index="2"]').click();
    await flush();

    expect(events).toHaveLength(1);
    expect(events[0].entities).toEqual(['sensor.same', 'sensor.other', 'sensor.same']);
    expect(editor._barSession.entities.map(entry => entry.key)).toEqual(['entity-1', 'entity-3', 'entity-2']);

    // Editing Entity 1 ('sensor.other') to 'sensor.same' must preserve session keys in place.
    const middleRow = row(editor, 'entity-3');
    const entityControl = middleRow.querySelector('[data-kind="entity-picker"], [data-kind="entity-input"]');
    if (entityControl.tagName === 'HA-ENTITY-PICKER') {
      dispatchDomEvent(entityControl, 'value-changed', { detail: { value: 'sensor.same' } });
    } else {
      entityControl.value = 'sensor.same';
      dispatchDomEvent(entityControl, 'input');
    }
    expect(editor._barSession.entities.map(entry => entry.key)).toEqual(['entity-1', 'entity-3', 'entity-2']);
  });

  it('keeps every surviving draft, wires the duplicated HA icon picker and avoids full renders on Custom icon mode', async () => {
    const { editor } = await createDomEditorFixture({ source: 'src', withIconPicker: true });
    editor.setConfig({
      entities: [{ entity: 'sensor.one', name: 'One', icon: 'mdi:battery' }, { entity: 'sensor.two', name: 'Two' }],
    });
    await editor.updateComplete;
    const events = emit(editor);
    const render = vi.spyOn(editor, '_render');
    const originalKey = entityKey(editor, 0);
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    const draft = editor.shadowRoot.querySelector('#entity-0-target-value');
    draft.value = '-';
    dispatchDomEvent(draft, 'input');

    editor.shadowRoot.querySelector('[data-action="duplicate-entity"][data-index="0"]').click();
    await flush();

    const keys = editor._barSession.entities.map(entry => entry.key);
    expect(keys[0]).toBe(originalKey);
    expect(new Set(keys).size).toBe(3);
    expect(editor.shadowRoot.querySelector('#entity-0-target-value')).toBe(draft);
    expect(draft.value).toBe('-');
    expect(editor.shadowRoot.querySelector('#entity-1-target-value').value).toBe('');

    const duplicateRow = row(editor, keys[1]);
    const duplicatePicker = duplicateRow.querySelector('ha-icon-picker[data-kind="entity-icon-picker"]');
    expect(duplicatePicker.disabled).toBe(false);
    dispatchDomEvent(duplicatePicker, 'value-changed', { detail: { value: 'mdi:flash' } });
    expect(events.at(-1).entities[1]).toMatchObject({ entity: 'sensor.one', name: 'One copy', icon: 'mdi:flash' });

    const thirdRow = row(editor, keys[2]);
    const customRadio = thirdRow.querySelector('input[data-kind="entity-icon-mode"][value="custom"]');
    customRadio.checked = true;
    dispatchDomEvent(customRadio, 'change');
    expect(render).not.toHaveBeenCalled();
    expect(thirdRow.querySelector('ha-icon-picker[data-kind="entity-icon-picker"]').disabled).toBe(false);
  });

  it('restores visible drafts after a row-local replacement', async () => {
    const editor = await setup({
      entities: [{ entity: 'sensor.one', name: 'One' }, { entity: 'sensor.two', name: 'Two' }],
    });
    const render = vi.spyOn(editor, '_render');
    const key = entityKey(editor, 0);
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    editor.shadowRoot.querySelector('#entity-0-group-layout').click();
    editor.shadowRoot.querySelector('#entity-0-group-target').click();
    const targetDraft = editor.shadowRoot.querySelector('#entity-0-target-value');
    targetDraft.value = '-';
    dispatchDomEvent(targetDraft, 'input');

    const labelPosition = editor.shadowRoot.querySelector('#entity-0-label-position');
    labelPosition.value = 'hero';
    dispatchDomEvent(labelPosition, 'change');
    await flush();

    expect(render).not.toHaveBeenCalled();
    expect(row(editor, key).querySelector('#entity-0-label-hero-size')).not.toBeNull();
    expect(row(editor, key).querySelector('#entity-0-target-value').value).toBe('-');
  });

  it('rejects a failed deletion without discarding live drafts, disclosures, DOM or identities', async () => {
    const editor = await setup({
      entities: ['sensor.same', 'sensor.same', 'sensor.last', null, false],
    });
    const events = emit(editor);
    const lastKey = entityKey(editor, 2);
    const lastRow = row(editor, lastKey);
    lastRow.querySelector('[data-action="toggle-entity-overrides"]').click();
    lastRow.querySelector('#entity-2-group-target').click();
    const draft = lastRow.querySelector('#entity-2-target-value');
    draft.value = '-';
    dispatchDomEvent(draft, 'input');

    const beforeDraft = structuredClone(editor._draftConfig);
    const beforeKeys = editor._barSession.entities.map(entry => entry.key);
    const candidate = editor._structuralCandidate.bind(editor);
    const invalidCandidate = vi.spyOn(editor, '_structuralCandidate').mockImplementationOnce((entities, stacks) => {
      const payload = candidate(entities, stacks);
      // The exact proposed payload now sorts differently after normalization.
      payload.entities[1] = { entity: payload.entities[1], order: '1' };
      return payload;
    });
    const preflight = vi.spyOn(editor, '_validateBarPayload');
    lastRow.querySelector('[data-action="move-entity-up"]').click();
    await flush();
    expect(preflight).toHaveBeenCalledTimes(1);
    expect(preflight.mock.results[0].value).toBe(false);
    expect(editor.shadowRoot.getElementById('bar-reorder-status').textContent)
      .toBe('The bar change could not be applied. Check the configuration and try again.');
    expect(events).toHaveLength(0);
    expect(editor._draftConfig).toEqual(beforeDraft);
    expect(editor._barSession.entities.map(entry => entry.key)).toEqual(beforeKeys);
    expect(row(editor, lastKey)).toBe(lastRow);
    expect(lastRow.querySelector('#entity-2-target-value')).toBe(draft);
    invalidCandidate.mockRestore();

    row(editor, entityKey(editor, 4)).querySelector('[data-action="move-entity-up"]').click();
    expect(preflight.mock.results.at(-1).value).toBe(false);
    expect(editor.shadowRoot.getElementById('bar-reorder-status').textContent).toContain('Correct these entries in YAML');
    expect(events).toHaveLength(0);

    editor.ownerDocument.defaultView.confirm = () => true;
    preflight.mockReturnValueOnce(false);

    lastRow.querySelector('[data-action="remove-entity"]').click();
    await flush();

    expect(events).toHaveLength(0);
    expect(editor._draftConfig).toEqual(beforeDraft);
    expect(editor._barSession.entities.map(entry => entry.key)).toEqual(beforeKeys);
    expect(editor._expandedEntityOverrides.has(lastKey)).toBe(true);
    expect(editor._expandedOverrideGroups.has(`${lastKey}:target`)).toBe(true);
    expect(row(editor, lastKey).querySelector('#entity-2-target-value').value).toBe('-');
    expect([...editor._numericDrafts.values.values()]).toContain('-');
  });

  it('renders mixed Entity and Stack bars, preserves rejected Stack slots and skips Stack Paint sync on Entity-only moves', async () => {
    const editor = await setup({
      entities: [{ entity: 'sensor.one' }, { entity: 'sensor.two' }],
      stacks: [null, {
        name: 'Power stack',
        mode: 'actual',
        scale: { min: { fixed: -20 }, max: { entity: 'sensor.max', fixed: 80 } },
        paint: { color: '#123456' },
        components: [],
      }],
    });
    editor.hass = { states: { 'sensor.max': { state: '120', attributes: {} } } };
    const events = emit(editor);
    const stackKey = editor._barSession.keyAt('stack', 1);
    expect(editor.shadowRoot.querySelectorAll('.bar-shell')).toHaveLength(3);
    expect(row(editor, stackKey)).not.toBeNull();

    const stackPaintState = editor._getRepeatedPaintEditorState({ type: 'stack', index: 1, key: stackKey });
    expect(stackPaintState.scale).toEqual({ minValue: -20, maxValue: 120, scaleDirection: 'normal' });

    const stackPaintSync = vi.spyOn(editor, '_syncStackPaintEditors');
    expect(editor._moveBarToIndex(entityKey(editor, 0), 1)).toBe(true);
    await flush();
    expect(stackPaintSync).not.toHaveBeenCalled();

    expect(editor._moveBarToIndex(stackKey, 0)).toBe(true);
    await flush();

    expect(events).toHaveLength(2);
    expect(events[1].stacks[0]).toBeNull();
    const normalized = normalizeCardConfig(events[1]);
    expect(buildBarDescriptors(normalized, events[1]).map(bar => bar.key))
      .toEqual(['stack:1', 'entity:0', 'entity:1']);

    editor.setConfig({
      entities: ['sensor.first', null],
      stacks: [null, { name: 'Power stack', mode: 'actual', order: 150, components: [] }],
    });
    expect(editor._moveBarToIndex(entityKey(editor, 1), 1)).toBe(true);
    expect(events).toHaveLength(3);
    const reordered = events.at(-1);
    expect(reordered.entities).toEqual(['sensor.first', null]);
    expect(reordered.stacks[0]).toBeNull();
    expect(buildBarDescriptors(normalizeCardConfig(reordered), reordered).map(bar => bar.key))
      .toEqual(['entity:0', 'entity:1', 'stack:1']);
  });

  it('moves a nonwritable Entity across a Stack while retaining its raw slot and session', async () => {
    const config = {
      stacks: [null, { name: 'Power', mode: 'actual', order: 250 }, false,
        { name: 'Heat', mode: 'actual', order: 450 }],
      entities: [{ entity: 'sensor.first', order: 300 }, null, { entity: 'sensor.last', order: 400 }],
      extension: { preserve: ['authored', null] },
    };
    const editor = await setup(config);
    const events = emit(editor);
    const preflight = vi.spyOn(editor, '_validateBarPayload');
    const rejectedKey = entityKey(editor, 1);
    const rejectedRow = row(editor, rejectedKey);

    for (const [action, expected] of [
      ['move-entity-down', ['Power', null, 'sensor.first', 'sensor.last', 'Heat']],
      ['move-entity-up', [null, 'Power', 'sensor.first', 'sensor.last', 'Heat']],
    ]) {
      rejectedRow.querySelector(`[data-action="${action}"]`).click();
      await flush();
      const payload = events.at(-1);
      expect(preflight.mock.lastCall[0]).toBe(payload);
      expect(payload.entities[1]).toBeNull();
      expect(payload.stacks[0]).toBeNull();
      expect(payload.stacks[2]).toBe(false);
      expect(payload.extension).toEqual(config.extension);
      expect(buildBarDescriptors(normalizeCardConfig(payload), payload).map(bar =>
        bar.kind === 'entity' ? bar.config.entity : bar.config.name)).toEqual(expected);
      expect(entityKey(editor, 1)).toBe(rejectedKey);
      expect(row(editor, rejectedKey)).toBe(rejectedRow);
    }
    expect(events).toHaveLength(2);
  });

  it('reorders Stack-only YAML and promotes a singular Entity for an interleaved move', async () => {
    const editor = await setup({ stacks: [{ name: 'First', mode: 'actual', order: 7 }, false, { name: 'Second', mode: 'actual', order: 7 }] });
    const events = emit(editor);
    const bars = payload => buildBarDescriptors(normalizeCardConfig(payload), payload);
    const lastStack = editor._barSession.keyAt('stack', 2);
    row(editor, lastStack).querySelector('[data-action="move-bar-up"]').click();
    await flush();
    expect(events[0]).not.toHaveProperty('entities');
    expect(events[0].stacks[1]).toBe(false);
    expect(bars(events[0]).map(bar => bar.config.name)).toEqual(['Second', 'First']);

    editor.setConfig({
      title: 'Original', entity: 'sensor.one', name: 'One', icon: 'mdi:gauge', attribute: 'power',
      stacks: [{ mode: 'actual', order: 'invalid' }], extension: { enabled: false },
    });
    await editor.updateComplete;
    const title = editor.shadowRoot.querySelector('#title');
    dispatchDomEvent(title, 'input');
    expect(events).toHaveLength(1);
    title.value = 'Edited';
    dispatchDomEvent(title, 'input');
    expect(events[1]).toMatchObject({ entity: 'sensor.one', stacks: [{ order: 'invalid' }] });
    expect(events[1]).not.toHaveProperty('entities');
    editor.shadowRoot.querySelector('[data-action="move-bar-up"]').click();
    await flush();
    expect(events).toHaveLength(3);
    expect(events[2]).toEqual({
      title: 'Edited', entities: [{ entity: 'sensor.one', name: 'One', icon: 'mdi:gauge', attribute: 'power', order: 2 }],
      stacks: [{ mode: 'actual', order: 1 }], extension: { enabled: false },
    });
    expect(bars(events[2]).map(bar => bar.key)).toEqual(['stack:0', 'entity:0']);
  });

  it.each(['card', 'feature'])('commits an in-progress %s palette edit against its pinned editing source after a registry refresh', async host => {
    const { editor, window } = await createDomEditorFixture({ source: 'src', host });
    const realmClone = value => window.JSON.parse(JSON.stringify(value));
    const sync = () => {
      if (host === 'feature') editor._syncControls({ deferActivePointerSync: true });
      else editor._syncPaintEditors({ deferActivePointerSync: true });
    };
    editor.setConfig({
      entities: [{ entity: 'sensor.one' }],
      bar: { paint: { preset: 'warm' } },
    });
    editor._paintPresetRegistry = realmClone({
      status: 'ready',
      presets: {
        warm: {
          fill_style: 'gradient',
          gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 40, color: '#222222' }],
        },
      },
    });
    await editor.updateComplete;
    sync();
    const events = emit(editor);

    const stopInput = editor.shadowRoot.querySelector('#card-paint-editor input[data-kind="gradient-pos"][data-index="1"]');
    expect(stopInput.value).toBe('');
    expect(stopInput.placeholder).toBe('40');
    stopInput.value = '42';
    dispatchDomEvent(stopInput, 'input');

    // Registry refresh replaces the preset stop behind the editor.
    editor._paintPresetRegistry = realmClone({
      status: 'ready',
      presets: {
        warm: {
          fill_style: 'gradient',
          gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 70, color: '#777777' }],
        },
      },
    });
    sync();
    expect(stopInput.value).toBe('42');

    dispatchDomEvent(stopInput, 'keydown', { key: 'Enter' });
    expect(events).toHaveLength(1);
    expect(events[0].bar.paint.gradient_stops).toEqual([
      { pos: 0, color: '#000000' },
      { pos: 42, color: '#222222' },
    ]);
  });

  it('authors one repeated Stack Paint destination without overwriting the Card paint', async () => {
    const editor = await setup({
      bar: { paint: { color: '#abcdef' } },
      entities: [{ entity: 'sensor.one' }],
      stacks: [
        { name: 'Power stack', mode: 'actual', components: [] },
        { name: 'Other stack', mode: 'actual', components: [] },
      ],
    });
    const events = emit(editor);
    const stackKey = editor._barSession.keyAt('stack', 0);
    const stackPaintState = vi.spyOn(editor, '_getRepeatedPaintEditorState');
    const input = editor.shadowRoot.querySelector(`#stack-${stackKey}-paint-color`);
    expect(input).not.toBeNull();
    input.value = '#123456';
    dispatchDomEvent(input, 'input');
    await flush();

    expect(events).toHaveLength(1);
    expect(events[0].stacks[0].paint).toMatchObject({ color: '#123456' });
    expect(events[0].stacks[1]).toEqual({ name: 'Other stack', mode: 'actual', components: [] });
    expect(events[0].bar.paint).toEqual({ color: '#abcdef' });
    expect(stackPaintState.mock.calls.map(([scope]) => scope.key)).toEqual([stackKey]);

    stackPaintState.mockClear();
    const title = editor.shadowRoot.querySelector('#title');
    title.value = 'Updated title';
    dispatchDomEvent(title, 'input');
    expect(stackPaintState).not.toHaveBeenCalled();

    const parentColor = editor.shadowRoot.querySelector('#bar-color');
    parentColor.value = '#234567';
    dispatchDomEvent(parentColor, 'input');
    const otherStackKey = editor._barSession.keyAt('stack', 1);
    expect(editor.shadowRoot.querySelector(`#stack-${stackKey}-paint-color`).value).toBe('#123456');
    expect(editor.shadowRoot.querySelector(`#stack-${otherStackKey}-paint-color`).value).toBe('#234567');
  });
});

describe('shared failures, echoes and lifecycle', () => {
  it('resolves a retained picker through its item key after a move', async () => {
    const { editor } = await createDomEditorFixture({ source: 'src', withIconPicker: true, withEntityPicker: true });
    editor.setConfig({ entities: [{ entity: 'sensor.one', icon: 'mdi:home' }, { entity: 'sensor.two' }] });
    await editor.updateComplete;
    const events = emit(editor);
    const key = entityKey(editor, 0);
    const picker = row(editor, key).querySelector('ha-icon-picker[data-kind="entity-icon-picker"]');
    const entityPicker = row(editor, key).querySelector('ha-entity-picker[data-kind="entity-picker"]');
    expect(picker).not.toBeNull();
    expect(editor._moveBarToIndex(key, 1)).toBe(true);
    await flush();
    dispatchDomEvent(picker, 'value-changed', { detail: { value: 'mdi:flash' } });
    expect(events).toHaveLength(2);
    expect(events.at(-1).entities[1]).toMatchObject({ entity: 'sensor.one', icon: 'mdi:flash' });
    expect(events.at(-1).entities[0]).toEqual({ entity: 'sensor.two' });
    expect(row(editor, key).querySelector('ha-entity-picker[data-kind="entity-picker"]')).toBe(entityPicker);
    expect(entityPicker.label).toBe('Entity 2');
    dispatchDomEvent(entityPicker, 'value-changed', { bubbles: false, detail: { value: 'sensor.moved' } });
    expect(events).toHaveLength(3);
    expect(events.at(-1).entities[1].entity).toBe('sensor.moved');
    editor._duplicateEntityRow(1);
    const copy = row(editor, entityKey(editor, 2)).querySelector('ha-entity-picker[data-kind="entity-picker"]');
    expect(copy.value).toBe('sensor.moved');
    dispatchDomEvent(copy, 'value-changed', { detail: { value: 'sensor.copy' } });
    expect(events).toHaveLength(5);
    expect(events.at(-1).entities.map(entry => entry.entity)).toEqual(['sensor.two', 'sensor.moved', 'sensor.copy']);
    editor._removeEntityRow(2);
    dispatchDomEvent(copy, 'value-changed', { detail: { value: 'sensor.deleted' } });
    expect(events).toHaveLength(6);
    expect(events.at(-1).entities.map(entry => entry.entity)).toEqual(['sensor.two', 'sensor.moved']);
  });

  it('ignores an older local acknowledgement but still accepts a genuine external replacement', async () => {
    const editor = await setup({ title: 'Original', entities: [{ entity: 'sensor.one' }] });
    const events = emit(editor);
    const title = editor.shadowRoot.querySelector('#title');
    dispatchDomEvent(title, 'input');
    title.value = 'First';
    dispatchDomEvent(title, 'input');
    const first = structuredClone(events[0]);
    title.value = 'Second';
    dispatchDomEvent(title, 'input');
    const second = structuredClone(events[1]);
    expect(second.title).toBe('Second');

    editor.setConfig(first);
    expect(editor._draftConfig.title).toBe('Second');
    editor.setConfig(first);
    expect(editor._draftConfig.title).toBe('Second');
    editor.setConfig(second);
    expect(editor._draftConfig.title).toBe('Second');
    // Once the latest local edit is acknowledged, restoring an earlier payload externally must succeed.
    editor.setConfig(first);
    expect(editor._draftConfig.title).toBe('First');
    editor.setConfig({ ...first, title: 'External' });
    expect(editor._draftConfig.title).toBe('External');
  });

  it('retains an incomplete draft across disconnect and reconnect of the same editor', async () => {
    const editor = await setup({ entities: [{ entity: 'sensor.one' }] });
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    const input = editor.shadowRoot.querySelector('#entity-0-target-value');
    input.value = '-';
    dispatchDomEvent(input, 'input');
    const key = entityKey(editor, 0);
    editor.remove();
    editor.ownerDocument.body.append(editor);
    await flush();
    const restored = row(editor, key)?.querySelector('[data-kind="entity-target-value"]');
    expect(restored?.value).toBe('-');
  });

  it('adds, duplicates and deletes without a full editor reconstruction', async () => {
    const stack = { name: 'Power', mode: 'actual', order: 150 };
    const editor = await setup({ entities: [{ entity: 'sensor.one' }, { entity: 'sensor.two' }], stacks: [null, stack] });
    const events = emit(editor);
    const render = vi.spyOn(editor, '_render');
    const originalKey = entityKey(editor, 0);
    const secondKey = entityKey(editor, 1);
    const stackKey = editor._barSession.keyAt('stack', 1);
    const mountedKeys = () => [...editor.shadowRoot.querySelectorAll('.bar-shell')].map(shell => shell.dataset.itemKey);
    const emittedKeys = payload => buildBarDescriptors(normalizeCardConfig(payload), payload).map(bar => bar.key);
    const add = editor.shadowRoot.querySelector('[data-action="add-entity"]');
    add.click();
    await flush();
    expect(render).not.toHaveBeenCalled();
    expect(events).toHaveLength(1);
    const addedKey = entityKey(editor, 2);
    expect(mountedKeys()).toEqual([originalKey, stackKey, secondKey, addedKey]);
    expect(emittedKeys(events[0])).toEqual(['entity:0', 'stack:1', 'entity:1', 'entity:2']);
    expect(events[0]).toEqual({ entities: [{ entity: 'sensor.one' }, { entity: 'sensor.two' }, { entity: '' }], stacks: [null, stack] });

    editor.shadowRoot.querySelector('[data-action="duplicate-entity"][data-index="0"]').click();
    await flush();
    expect(render).not.toHaveBeenCalled();
    expect(events).toHaveLength(2);
    const duplicateKey = entityKey(editor, 1);
    expect(mountedKeys()).toEqual([originalKey, duplicateKey, stackKey, secondKey, addedKey]);
    expect(emittedKeys(events[1])).toEqual(['entity:0', 'entity:1', 'stack:1', 'entity:2', 'entity:3']);
    expect(events[1].entities[1].entity).toBe('sensor.one');

    editor.ownerDocument.defaultView.confirm = () => true;
    editor.shadowRoot.querySelector('[data-action="remove-entity"][data-index="1"]').click();
    await flush();
    expect(render).not.toHaveBeenCalled();
    expect(events).toHaveLength(3);
    expect(mountedKeys()).toEqual([originalKey, stackKey, secondKey, addedKey]);
    expect(emittedKeys(events[2])).toEqual(['entity:0', 'stack:1', 'entity:1', 'entity:2']);
    expect(events[2].entities).toEqual(events[1].entities.filter((_, index) => index !== 1));
    expect(events[2].stacks).toEqual(events[1].stacks);

    editor.shadowRoot.querySelector('[data-action="remove-entity"][data-index="0"]').click();
    await flush();
    expect(render).not.toHaveBeenCalled();
    expect(events).toHaveLength(4);
    expect(mountedKeys()).toEqual([stackKey, secondKey, addedKey]);
    expect(emittedKeys(events[3])).toEqual(['stack:1', 'entity:0', 'entity:1']);
    expect(events[3].stacks[0]).toBeNull();
  });
});

describe('draft visibility lifecycle', () => {
  it('keeps an incomplete draft while its row is collapsed and after another edit synchronizes the editor', async () => {
    const editor = await setup({ entities: [{ entity: 'sensor.one' }], formatting: { decimal: 2 } });
    const key = entityKey(editor, 0);
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    const input = editor.shadowRoot.querySelector(`.bar-shell[data-item-key="${key}"] #entity-0-target-value`);
    input.value = '-';
    dispatchDomEvent(input, 'input');
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    const cardDecimal = editor.shadowRoot.querySelector('#formatting-decimal');
    cardDecimal.value = '3';
    dispatchDomEvent(cardDecimal, 'input');
    editor.shadowRoot.querySelector('[data-action="toggle-entity-overrides"]').click();
    expect(editor.shadowRoot.querySelector(`[data-item-key="${key}"] #entity-0-target-value`)).toBe(input);
    expect(input.value).toBe('-');
  });

  it('rejects failed Stack duplication and Component structural preflight without mutating disclosure, sessions or DOM', async () => {
    const editor = await setup({
      stacks: [{
        name: 'Power',
        mode: 'actual',
        components: [{ name: 'Alpha', value: { fixed: 10 } }],
      }],
    });
    const events = emit(editor);
    const stackKey = editor._barSession.keyAt('stack', 0);
    const compKey = editor._barSession.componentKeyAt(stackKey, 0);
    expect(editor._expandedBarKey).toBe(stackKey);
    const stackRowBefore = row(editor, stackKey);
    const compRowBefore = editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${compKey}"]`);

    // 1. Rejected Stack duplicate must keep _expandedBarKey on the original Stack.
    const preflightSpy = vi.spyOn(editor, '_validateBarPayload').mockReturnValueOnce(false);
    editor.shadowRoot.querySelector('[data-action="duplicate-stack"]').click();
    await flush();
    expect(preflightSpy).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(0);
    expect(editor._expandedBarKey).toBe(stackKey);
    expect(row(editor, stackKey)?.dataset.expanded).toBe('true');
    expect(editor.shadowRoot.querySelectorAll('.bar-shell')).toHaveLength(1);
    expect(editor._barSession.stacks).toHaveLength(1);

    // 2. Rejected Component add must leave sessions, disclosures, and DOM unchanged.
    preflightSpy.mockClear();
    preflightSpy.mockReturnValueOnce(false);
    editor.shadowRoot.querySelector('[data-action="add-stack-component"]').click();
    await flush();
    expect(preflightSpy).toHaveBeenCalledTimes(1);
    expect(events).toHaveLength(0);
    expect(editor._barSession.components.get(stackKey)).toHaveLength(1);
    expect(editor._expandedStackComponents.size).toBe(0);
    expect(editor.shadowRoot.querySelectorAll('.stack-component-shell')).toHaveLength(1);
    expect(row(editor, stackKey)).toBe(stackRowBefore);
    expect(editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${compKey}"]`)).toBe(compRowBefore);

    // 3. Rejected Component removal must preserve expanded/source-mode state and DOM.
    editor.shadowRoot.querySelector('[data-action="toggle-stack-component"]').click();
    expect(editor._expandedStackComponents.has(`${stackKey}:${compKey}`)).toBe(true);
    editor.ownerDocument.defaultView.confirm = () => true;
    vi.spyOn(editor, '_validateBarPayload').mockReturnValueOnce(false);
    editor.shadowRoot.querySelector('[data-action="remove-stack-component"]').click();
    await flush();
    expect(events).toHaveLength(0);
    expect(editor._barSession.components.get(stackKey)).toHaveLength(1);
    expect(editor._expandedStackComponents.has(`${stackKey}:${compKey}`)).toBe(true);
    expect(editor.shadowRoot.querySelectorAll('.stack-component-shell')).toHaveLength(1);
  });

  it('reconciles Component rows by key, preserves rejected raw slots and restores focus to the grabbed Component', async () => {
    const editor = await setup({
      stacks: [{
        name: 'Power',
        mode: 'actual',
        components: [
          { name: 'Alpha', value: { fixed: 10 } },
          null,
          { name: 'Bravo', value: { fixed: 20 } },
        ],
      }],
    });
    const events = emit(editor);
    const stackKey = editor._barSession.keyAt('stack', 0);
    const alphaKey = editor._barSession.componentKeyAt(stackKey, 0);
    const bravoKey = editor._barSession.componentKeyAt(stackKey, 2);
    const stackRowBefore = row(editor, stackKey);
    const alphaRowBefore = editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${alphaKey}"]`);
    const bravoRowBefore = editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${bravoKey}"]`);
    const bravoHandle = bravoRowBefore.querySelector('[data-action="drag-component"]');
    bravoHandle.focus();

    // Move Bravo (visible index 1) above Alpha (visible index 0).
    editor._moveStackComponentToIndex(bravoKey, 0, stackKey);
    await flush();

    expect(events).toHaveLength(1);
    expect(events[0].stacks[0].components).toEqual([
      { name: 'Bravo', value: { fixed: 20 } },
      null,
      { name: 'Alpha', value: { fixed: 10 } },
    ]);
    // Outer Stack row and both Component rows were reconciled in place, not replaced.
    expect(row(editor, stackKey)).toBe(stackRowBefore);
    expect(editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${bravoKey}"]`)).toBe(bravoRowBefore);
    expect(editor.shadowRoot.querySelector(`.stack-component-shell[data-component-key="${alphaKey}"]`)).toBe(alphaRowBefore);
    const orderedKeys = Array.from(
      editor.shadowRoot.querySelectorAll('.stack-component-shell'),
      el => el.dataset.componentKey,
    );
    expect(orderedKeys).toEqual([bravoKey, alphaKey]);
    expect(editor.shadowRoot.activeElement).toBe(bravoHandle);

    // Equal authored rows still have distinct editor identities when moved.
    const next = structuredClone(editor._draftConfig);
    next.stacks[0].components[2] = structuredClone(next.stacks[0].components[0]);
    editor.setConfig(next);
    const before = editor._barSession.components.get(stackKey).map(entry => entry?.key ?? null);
    editor._moveStackComponentToIndex(before[2], 0, stackKey);
    await flush();
    expect(editor._barSession.components.get(stackKey).map(entry => entry?.key ?? null))
      .toEqual([before[2], null, before[0]]);
    expect(events).toHaveLength(1);

  });

  it('retires stale Component palette drafts on authoritative replacement while preserving pinned drafts across registry refreshes', async () => {
    const initialConfig = {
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
        name: 'Power',
        mode: 'actual',
        components: [{ name: 'Load', value: { fixed: 40 } }],
      }],
    };
    const editor = await setup(initialConfig);
    const events = emit(editor);
    const stackKey = editor._barSession.keyAt('stack', 0);
    const compKey = editor._barSession.componentKeyAt(stackKey, 0);

    // Expand Component so its palette mounts, then type an incomplete boundary draft.
    editor.shadowRoot.querySelector('[data-action="toggle-stack-component"]').click();
    const compPaint = editor.shadowRoot.querySelector(`#stack-${stackKey}-component-${compKey}-paint-editor`);
    const segTo = compPaint.querySelector('[data-kind="segment-to"][data-index="0"]');
    expect(segTo).not.toBeNull();
    // Type an incomplete boundary so the session pins the inherited rows.
    segTo.value = 'abc';
    dispatchDomEvent(segTo, 'input');
    await flush();
    expect(events).toHaveLength(0);
    const session = editor._paintSections.component.segments._getPaletteSession({
      type: 'component', stackIndex: 0, index: 0, key: stackKey, componentKey: compKey,
    });
    expect(session.isPinned).toBe(true);

    // Registry refresh (non-authoritative) must preserve the pinned draft.
    editor._paintPresetRegistry = { status: 'ready', presets: { extra: { fill_style: 'solid', color: '#112233' } } };
    editor._syncPaintEditors();
    await flush();
    expect(session.isPinned).toBe(true);
    expect(compPaint.querySelector('[data-kind="segment-to"][data-index="0"]').value).toBe('abc');

    // Authoritative external setConfig changing Card segment 2 from green@50% to magenta@65% must retire the draft.
    editor.setConfig({
      ...initialConfig,
      bar: {
        paint: {
          fill_style: 'bands',
          segments: [
            { from: '0%', to: '65%', color: '#ff0000' },
            { from: '65%', to: '100%', color: '#ff00ff' },
          ],
        },
      },
    });
    await flush();
    expect(session.isPinned).toBe(false);
    const updatedTo = compPaint.querySelector('[data-kind="segment-to"][data-index="0"]');
    expect(updatedTo.value).toBe('');
    expect(updatedTo.placeholder).toBe('65%');

    // Completing a new edit now localizes against the authoritative magenta rows, never the old green rows.
    updatedTo.value = '55%';
    dispatchDomEvent(updatedTo, 'change');
    await flush();
    expect(events).toHaveLength(1);
    const emittedSegments = events[0].stacks[0].components[0].paint.segments;
    expect(emittedSegments[1].color).toBe('#ff00ff');
    expect(emittedSegments[1].color).not.toBe('#00ff00');
  });
});

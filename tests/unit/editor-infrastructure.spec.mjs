import { describe, it, expect } from 'vitest';
import { deletePathValue, getPathValue, getScopedPath, setPathValue, hasPath } from '../../src/editor/shared/editor-config.js';
import { createDomEditorFixture, dispatchDomEvent } from '../support/dom-editor-fixture.mjs';

async function setup(source, config, options = {}) {
  const { editor } = await createDomEditorFixture({ source, ...options });
  const events = [];
  editor.addEventListener('config-changed', event => events.push(event));
  editor.setConfig(config);
  return { editor, events };
}

function dispatch(element, type, value, extra = {}) {
  if (value !== undefined) element.value = value;
  dispatchDomEvent(element, type, extra);
}

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

it('sets nested paths immutably, prunes deleted objects, and leaves missing paths unchanged', () => {
  const original = { entities: [{ entity: 'sensor.power', label: { text: 'Old' } }], extra: { keep: true } };
  const changed = setPathValue(original, ['entities', 0, 'label', 'text'], 'New');
  expect(changed.entities[0].label.text).toBe('New');
  expect(original.entities[0].label.text).toBe('Old');
  expect(changed.extra).toBe(original.extra);
  const removed = deletePathValue({ label: { text: 'Only' }, extra: original.extra }, ['label', 'text']);
  expect(removed).toEqual({ extra: { keep: true } });
  expect(deletePathValue(original, ['absent', 'text'])).toBe(original);
  expect(hasPath(changed, ['entities', 0, 'label', 'text'])).toBe(true);
  expect(getPathValue(changed, ['entities', 0, 'label', 'text'])).toBe('New');
});

// Exercise both shipped and source editors through the existing private/DOM
// entry points. These characterize the standalone policy, not a future host.
for (const source of ['src', 'dist']) {
  describe(`editor infrastructure (${source})`, () => {
    it('loads without emitting or mutating input, and accepts reordered equivalent config without rerendering', async () => {
      const config = { entity: 'sensor.power', title: 'Power', scale: { min: 0, max: 100 } };
      const { editor, events } = await setup(source, config);
      const title = editor.shadowRoot.querySelector('#title');
      editor.setConfig({ scale: { max: 100, min: 0 }, title: 'Power', entity: 'sensor.power' });
      expect(editor.shadowRoot.querySelector('#title')).toBe(title);
      expect(events).toHaveLength(0);
      dispatch(title, 'input', 'Edited');
      expect(config.title).toBe('Power');
      expect(events[0]).toMatchObject({ type: 'config-changed', bubbles: true, composed: true });
      expect(events[0].detail).toEqual({ config: { entity: 'sensor.power', title: 'Edited', scale: { min: 0, max: 100 } } });
    });

    it('retains pending array drafts and disclosure state through config echoes and structural renders', async () => {
      const config = { entity: 'sensor.power', bar: { fill_style: 'gradient' } };
      const { editor, events } = await setup(source, config);
      dispatch(editor.shadowRoot.querySelector('#card-group-gradient-stops'), 'click');
      dispatch(editor.shadowRoot.querySelector('#gradient-draft-pos'), 'input', '45');
      dispatch(editor.shadowRoot.querySelector('#segment-draft-from'), 'input', '101');
      dispatch(editor.shadowRoot.querySelector('#segment-draft-to'), 'input', '120');
      expect(events).toHaveLength(0);
      const title = editor.shadowRoot.querySelector('#title');
      dispatch(title, 'input', 'Edited');
      editor.setConfig(config);
      editor.setConfig(events.at(-1).detail.config);
      expect(editor.shadowRoot.querySelector('#title')).toBe(title);
      expect(editor.shadowRoot.querySelector('#gradient-draft-pos').value).toBe('45');
      dispatch(editor.shadowRoot.querySelector('#card-group-marker-target'), 'click');
      await flush();
      expect(editor.shadowRoot.querySelector('#gradient-draft-pos').value).toBe('45');
      expect(editor.shadowRoot.querySelector('#segment-draft-from').value).toBe('101');
      expect(editor.shadowRoot.querySelector('#segment-draft-to').value).toBe('120');
      expect(editor.shadowRoot.querySelector('#card-group-gradient-stops').getAttribute('aria-expanded')).toBe('true');
      expect(events).toHaveLength(1);
    });

    it('routes root and entity scoped edits through standalone emission without altering sibling configuration', async () => {
      const config = { entity: 'sensor.power', name: 'Power', extra: { keep: [1, 2] } };
      const { editor, events } = await setup(source, config);
      const action = editor.shadowRoot.querySelector('[data-kind="entity-action"][data-slot="tap_action"]');
      dispatchDomEvent(action, 'value-changed', { detail: { value: undefined } });
      expect(events).toHaveLength(0);

      editor._applyScopedMutation({ type: 'card' }, target => setPathValue(target, ['formatting', 'unit'], 'W'));
      editor._applyScopedMutation({ type: 'entity', index: 0 }, target => setPathValue(target, ['formatting', 'decimal'], 2));
      expect(events.at(-1).detail.config).toEqual({
        entities: [{ entity: 'sensor.power', name: 'Power', formatting: { decimal: 2 } }],
        formatting: { unit: 'W' }, extra: { keep: [1, 2] },
      });
      expect(config).toEqual({ entity: 'sensor.power', name: 'Power', extra: { keep: [1, 2] } });
      expect(getScopedPath({ type: 'entity', index: 0 }, ['formatting', 'decimal'])).toEqual(['entities', 0, 'formatting', 'decimal']);
    });

    it('does not emit when the mounted Entity picker repeats a shorthand selection', async () => {
      const { editor, events } = await setup(source, { entities: ['sensor.first', 'sensor.second'] }, { withEntityPicker: true });
      const picker = editor.shadowRoot.querySelector('ha-entity-picker[data-kind="entity-picker"][data-index="0"]');
      expect(picker.value).toBe('sensor.first');

      dispatchDomEvent(picker, 'value-changed', { detail: { value: 'sensor.first' } });

      expect(events.map(event => event.detail.config)).toEqual([]);
    });

    it.each([
      ['Name', 'entity-name', 'First updated', entries => [{ ...entries[0], name: 'First updated' }, ...entries.slice(1)]],
      ['Entity input', 'entity-input', 'sensor.updated', entries => [{ entity: 'sensor.updated' }, ...entries.slice(1)]],
      ['Entity picker', 'entity-picker', 'sensor.updated', entries => [{ entity: 'sensor.updated' }, ...entries.slice(1)]],
    ])('preserves untouched raw Entity entries during %s edits', async (_label, kind, value, expected) => {
      const withEntityPicker = kind === 'entity-picker';
      const first = withEntityPicker ? 'sensor.first' : { entity: 'sensor.first' };
      const entries = [first, null, false, 42, 'sensor.second', { entity: 'sensor.third' }];
      const { editor, events } = await setup(source, { entities: structuredClone(entries) }, { withEntityPicker });
      const control = editor.shadowRoot.querySelector(`[data-kind="${kind}"][data-index="0"]`);

      if (withEntityPicker) dispatchDomEvent(control, 'value-changed', { detail: { value } });
      else dispatch(control, 'input', value);

      expect(events.map(event => event.detail.config.entities)).toEqual([expected(entries)]);
    });

    it('preserves shorthand on empty Entity field events and saves an explicit inherited action', async () => {
      const entities = ['sensor.first', 'sensor.second'];
      const tapAction = { action: 'more-info' };
      const { editor, events } = await setup(source, { entities, tap_action: tapAction }, { withIconPicker: true });
      const control = kind => editor.shadowRoot.querySelector(`[data-kind="${kind}"][data-index="0"]`);
      const action = editor.shadowRoot.querySelector('[data-kind="entity-action"][data-index="0"][data-slot="tap_action"]');

      dispatch(control('entity-input'), 'input', 'sensor.first');
      dispatch(control('entity-name'), 'input', '');
      dispatch(control('entity-attribute'), 'input', '');
      dispatchDomEvent(control('entity-icon-picker'), 'value-changed', { detail: { value: '' } });
      dispatchDomEvent(action, 'value-changed', { detail: { value: undefined } });
      expect(events.map(event => event.detail.config)).toEqual([]);

      dispatchDomEvent(action, 'value-changed', { detail: { value: tapAction } });
      expect(events.map(event => event.detail.config.entities)).toEqual([
        [{ entity: 'sensor.first', tap_action: tapAction }, 'sensor.second'],
      ]);
    });

    it('preserves effective inherited source parts while changing only a local fixed/entity part', async () => {
      const first = Object.freeze({ entity: 'sensor.power',
        scale: Object.freeze({ min: Object.freeze({ entity: 'sensor.local_minimum' }) }),
        future: Object.freeze({ keep: true }),
      });
      const { editor, events } = await setup(source, {
        scale: { min: { fixed: 10, entity: 'sensor.minimum' } },
        entities: [first, { entity: 'sensor.other' }],
      });
      const scope = { type: 'entity', index: 0 };
      const draft = editor._draftConfig.entities[0];
      expect(draft.scale.min).not.toBe(first.scale.min);
      Object.freeze(draft.scale.min);
      Object.freeze(draft.scale);
      Object.freeze(draft);
      expect(editor._getEffectiveResolvableScopedValue({ type: 'entity', index: 1 }, 'min')).toEqual({ fixed: 10, entity: 'sensor.minimum' });
      expect(editor._getEffectiveResolvableScopedValue(scope, 'min')).toEqual({ fixed: '', entity: 'sensor.local_minimum' });
      editor._setCanonicalResolvablePart(scope, 'min', 'fixed', '20');
      expect(events.at(-1).detail.config.entities[0].scale.min).toEqual({ fixed: 20, entity: 'sensor.local_minimum' });
      events.at(-1).detail.config.entities[0].scale.min.fixed = 99;
      events.at(-1).detail.config.entities[0].future.keep = false;
      expect(draft).toEqual(first);
      editor._setCanonicalResolvablePart(scope, 'min', 'entity', '');
      expect(events.at(-1).detail.config.entities[0].scale.min).toEqual({ fixed: 20 });
      expect(events.at(-1).detail.config.entities[0].future).toEqual({ keep: true });
      expect(events.at(-1).detail.config.scale.min).toEqual({ fixed: 10, entity: 'sensor.minimum' });
    });

    it('renders fallback inputs and synchronizes picker values/hass without emitting', async () => {
      const config = { entity: 'sensor.power', scale: { min: { fixed: 0, entity: 'sensor.minimum' } } };
      const fallback = await setup(source, config);
      expect(fallback.editor.shadowRoot.querySelectorAll('input[data-kind="entity-input"]')[0].value).toBe('sensor.power');
      expect(fallback.editor.shadowRoot.querySelectorAll('input[data-kind="scale-min-entity-source"]')[0].value).toBe('sensor.minimum');
      const { editor, events } = await setup(source, config, { withEntityPicker: true });
      const hass = { states: {} };
      editor.hass = hass;
      const picker = editor.shadowRoot.querySelectorAll('ha-entity-picker[data-kind="scale-min-entity-source"]')[0];
      expect(picker.value).toBe('sensor.minimum');
      expect(picker.hass).toBe(hass);
      expect(picker.allowCustomEntity).toBe(true);
      expect(picker.label).toBe('Min entity');
      expect(events).toHaveLength(0);
      dispatch(picker, 'value-changed', 'sensor.next_minimum', { detail: { value: 'sensor.next_minimum' } });
      expect(events.at(-1).detail.config.scale.min).toEqual({ fixed: 0, entity: 'sensor.next_minimum' });
    });

    it('keeps marker identities and expansion attached to a marker through reorder and config echo', async () => {
      const { editor, events } = await setup(source, { entity: 'sensor.power', markers: [{ at: { fixed: 25 } }, { at: { fixed: 75 } }] });
      dispatch(editor.shadowRoot.querySelector('#card-group-generic-markers'), 'click');
      const toggles = editor.shadowRoot.querySelectorAll('button[data-action="toggle-generic-marker"]');
      const id = toggles[1].dataset.markerUiId;
      dispatch(toggles[1], 'click');
      dispatch(editor.shadowRoot.querySelectorAll('button[data-action="move-generic-marker-up"]')[1], 'click');
      editor.setConfig(events.at(-1).detail.config);
      await flush();
      const moved = editor.shadowRoot.querySelectorAll('button[data-action="toggle-generic-marker"]')[0];
      expect(moved.dataset.markerUiId).toBe(id);
      expect(moved.getAttribute('aria-expanded')).toBe('true');
      expect(events.at(-1).detail.config.markers.map(marker => marker.at.fixed)).toEqual([75, 25]);
    });
  });
}

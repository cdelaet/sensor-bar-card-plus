import { describe, it, expect, vi } from 'vitest';
import { createEditor } from '../support/load-card-class.cjs';
import { BAR_PAINT } from '../../src/view-model/paint-destinations.js';
import { getPathValue } from '../../src/editor/shared/editor-config.js';
import { normalizeCardConfig, PAINT_PROPERTY_SOURCES } from '../../src/config/normalize.js';
import {
  getBarAppearanceSummary, hasBarAppearanceOverride,
  handleBarAppearanceField, renderBarAppearanceSection, clearBarAppearanceOverride,
  getBarPaintEditorState,
  hasLocalBarPaintConfiguration, resetBarPaintConfiguration,
} from '../../src/editor/sections/bar-appearance.js';

const root = { type: 'card' };
const row = { type: 'entity', index: 0 };
const styles = ['solid', 'gradient', 'bands', 'soft_bands', 'band_gradient'];
async function setup(source, config) {
  const editor = await createEditor({ source });
  const events = [];
  editor.dispatchEvent = event => { events.push(event); return true; };
  editor.setConfig(config);
  editor._render();
  return { editor, events };
}
function edit(editor, id, value, type = 'input') {
  const control = id.startsWith('[data-kind')
    ? editor.shadowRoot.querySelectorAll(`input${id}`)[0]
    : editor.shadowRoot.querySelector(id.startsWith('[') ? id : `#${id}`);
  if (control.type === 'checkbox') control.checked = value;
  else control.value = value;
  control.dispatchEvent({ type });
}

for (const source of ['src', 'dist']) describe(`Bar Appearance characterization (${source})`, () => {
  it('preserves default/raw/effective distinctions and existing paint explicitness', async () => {
    for (const [config, effective] of [
      [{}, 'bands'],
      [{ bar: { color: 'red' } }, 'solid'],
      [{ bar: { color: 'red', segments: [{ from: '0%', to: '100%', color: '#123456' }] } }, 'bands'],
      [{ bar: { fill_style: 'gradient', color: 'red' } }, 'gradient'],
    ]) {
      const { editor, events } = await setup(source, config);
      expect(getBarPaintEditorState(editor._createSectionContext(), root).paint.fill_style).toBe(effective);
      expect(Boolean(BAR_PAINT.normalize(config).paint[PAINT_PROPERTY_SOURCES].fill_style)).toBe(Boolean(config.bar?.fill_style));
      expect(editor.shadowRoot.querySelector('#bar-fill-style').value).toBe(config.bar?.fill_style ?? 'inherit');
      expect(events).toHaveLength(0);
    }
  });

  it('keeps legacy color-only entity style inference when no preset applies', async () => {
    const { editor, events } = await setup(source, { entities: [{ entity: 'sensor.power', color: '#123456' }] });
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.fill_style).toBe('solid');
    expect(editor.shadowRoot.querySelector('#entity-0-bar-fill-style').value).toBe('inherit');
    expect(events).toHaveLength(0);

    const { editor: invalid } = await setup(source, { bar: { paint: { opacity: 120 } } });
    expect(getBarPaintEditorState(invalid._createSectionContext(), root).diagnostics).toContainEqual({
      code: 'paint_opacity_invalid', severity: 'warning', path: 'paint.opacity', reference: null, fallback: 'default_opacity',
    });
  });

  it('only emits the edited legacy Paint property, including after an echo and reopen', async () => {
    const config = {
      entities: [{ entity: 'sensor.power', color_mode: 'single', color: '#334455' }],
      color_mode: 'severity_gradient', color: '#123456',
      severity: [{ from: 20, color: '#22aa66', future: true }, { from: 55, color: '#ffaa55' }],
      bar: { animated: true, future: true },
      target: 60, target_entity: 'sensor.target', target_color: '#abcdef',
      above_target_color: '#bb6600', baseline: { at: 30, above: '#998877' },
      markers: [{ at: 50, color: '#998811', future: true }],
    };
    const { editor, events } = await setup(source, config);
    edit(editor, 'bar-fill-style', 'band_gradient', 'change');
    expect.soft(events).toHaveLength(0);
    edit(editor, 'bar-animated', false, 'change');
    const unrelated = { ...config, bar: { ...config.bar, animated: false } };
    expect.soft(events.at(-1)?.detail.config).toEqual(unrelated);
    expect(normalizeCardConfig(events.at(-1).detail.config).bar.paint).toEqual(normalizeCardConfig(config).bar.paint);
    editor.setConfig(events.at(-1).detail.config);
    edit(editor, 'bar-fill-style', 'gradient', 'change');
    const expected = { ...unrelated, bar: { ...unrelated.bar, paint: { fill_style: 'gradient' } } };
    delete expected.color_mode;
    expect.soft(events.at(-1).detail.config).toEqual(expected);
    const before = normalizeCardConfig(config);
    const after = normalizeCardConfig(events.at(-1).detail.config);
    expect(after.bar.paint).toEqual({ ...before.bar.paint, fill_style: 'gradient' });
    expect(after.entities[0].bar.paint).toEqual(before.entities[0].bar.paint);
    expect(after.entities[0].target_directions).toEqual(before.entities[0].target_directions);
    expect(after.entities[0].baseline).toEqual(before.entities[0].baseline);
    expect(after.entities[0].generic_markers).toEqual(before.entities[0].generic_markers);
    const reopened = await setup(source, events.at(-1).detail.config);
    edit(reopened.editor, 'entity-0-bar-fill-style', 'solid', 'change');
    expect(reopened.events).toHaveLength(0);
  });

  it('retains all legacy color modes, including nested read-only override behavior', async () => {
    for (const [color_mode, expected] of [['single', 'solid'], ['gradient', 'gradient'], ['severity', 'bands'], ['severity_gradient', 'band_gradient']]) {
      const { editor } = await setup(source, { color_mode, color: 'red', entities: [{ entity: 'sensor.power', color_mode, color: 'blue' }] });
      expect(BAR_PAINT.normalize(editor._createSectionContext().read(root, [])).paint.fill_style).toBe(expected);
      expect(BAR_PAINT.normalize(editor._createSectionContext().read(row, [])).paint.fill_style).toBe(expected);
      expect(editor._hasEntityBarAppearanceOverride(row)).toBe(true);
      edit(editor, 'entity-0-bar-fill-style', 'soft_bands', 'change');
      expect(editor._draftConfig.entities[0].color_mode).toBeUndefined();
      expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.fill_style).toBe('soft_bands');
    }
    const { editor } = await setup(source, { entities: [{ entity: 'sensor.power', bar: { color_mode: 'single' } }] });
    expect(BAR_PAINT.normalize(editor._createSectionContext().read(row, [])).paint.fill_style).toBe('solid');
    expect(editor._hasEntityBarAppearanceOverride(row)).toBe(true);
    edit(editor, 'entity-0-bar-inherit', true, 'change');
    expect(editor._draftConfig.entities[0].bar).toBeUndefined();
  });

  it('switches every fill style while retaining config echo, palettes and unrelated config', async () => {
    const segments = [{ from: '0%', to: '100%', color: '#123456' }];
    const gradient_stops = [{ pos: 0, color: '#123456' }, { pos: 100, color: '#abcdef' }];
    const { editor, events } = await setup(source, {
      entity: 'sensor.power', extra: { keep: true },
      bar: { color: 'red', solid_fill: true, segments, gradient_stops, future: true },
    });
    for (const style of styles) {
      edit(editor, 'bar-fill-style', style, 'change');
      editor.setConfig(events.at(-1).detail.config);
      editor._render();
      expect(getBarPaintEditorState(editor._createSectionContext(), root).paint.fill_style).toBe(style);
      expect(editor._draftConfig.bar).toMatchObject({ paint: { fill_style: style }, color: 'red', solid_fill: true, segments, gradient_stops, future: true });
      expect(editor._draftConfig.extra).toEqual({ keep: true });
      const paint = editor.shadowRoot.querySelector('#card-paint-editor');
      expect(paint.querySelector('div[data-palette-inactive="gradient-stops"]').getAttribute('hidden') !== null).toBe(style === 'gradient');
      expect(paint.querySelector('div[data-palette-inactive="segments"]').getAttribute('hidden') !== null).toBe(['bands', 'soft_bands', 'band_gradient'].includes(style));
      expect(editor.shadowRoot.querySelector('#gradient-draft-pos')).toBeTruthy();
      expect(editor.shadowRoot.querySelector('#segment-draft-from')).toBeTruthy();
    }
  });

  it('preserves effective inherited controls, override summaries and scoped clearing', async () => {
    const { editor, events } = await setup(source, {
      bar: { fill_style: 'gradient', color: 'red', solid_fill: true },
      entities: [{ entity: 'sensor.power', bar: { fill_style: 'soft_bands', color: 'blue', solid_fill: false, needle: { show: true }, future: true }, extra: true }],
    });
    expect(editor._getBarAppearanceSummary(row)).toBe('soft bands • Custom color');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.solid_fill).toBe(false);
    edit(editor, 'entity-0-bar-inherit', true, 'change');
    expect(events.at(-1).detail.config.entities[0]).toEqual({ entity: 'sensor.power', extra: true });
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.fill_style).toBe('gradient');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.color).toBe('red');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.solid_fill).toBe(true);
    expect(editor._hasEntityBarAppearanceOverride(row)).toBe(false);
    expect(editor._getBarAppearanceSummary(row)).toBe('Inherited');
    editor._render();
    expect(editor.shadowRoot.querySelector('#entity-0-bar-fill-style').value).toBe('inherit');
  });

  it('summarizes local default Bar settings as custom and refreshes the mounted summary', async () => {
    const { editor, events } = await setup(source, { entities: [{ entity: 'sensor.power' }] });
    const inherit = editor.shadowRoot.querySelector('#entity-0-bar-inherit');
    expect(inherit.checked).toBe(true);
    expect(editor._getBarAppearanceSummary(row)).toBe('Inherited');

    edit(editor, 'entity-0-bar-opacity', '65');

    expect(inherit.checked).toBe(false);
    expect(editor._getBarAppearanceSummary(row)).toBe('Custom row settings');
    expect(events.at(-1).detail.config.entities[0].bar.paint.opacity).toBe(65);
  });

  it('retains CSS color fallback, aliases, mounted input echoes and picker edits', async () => {
    const { editor, events } = await setup(source, { color: 'red', entities: [{ entity: 'sensor.power' }] });
    expect(BAR_PAINT.normalize(editor._createSectionContext().read(row, [])).paint.color).toBe('#4a9eff');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.color).toBe('red');
    const control = editor.shadowRoot.querySelector('[data-field="bar-color-text-fallback"]');
    edit(editor, '[data-field="bar-color-text-fallback"]', ' var(--accent-color) ');
    editor.setConfig(events.at(-1).detail.config);
    expect(editor.shadowRoot.querySelector('[data-field="bar-color-text-fallback"]')).toBe(control);
    expect(editor._draftConfig.color).toBeUndefined();
    expect(editor._draftConfig.bar.paint.color).toBe(' var(--accent-color) ');
    expect(getBarPaintEditorState(editor._createSectionContext(), root).paint.fill_style).toBe('solid');
    edit(editor, '[data-kind="entity-bar-color-text-fallback"]', 'blue');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.color).toBe('blue');
    edit(editor, 'entity-0-bar-color', '#abcdef');
    expect(editor._draftConfig.entities[0].bar.paint.color).toBe('#abcdef');
  });

  it('preserves explicit default color and false-solid-fill overrides', async () => {
    const { editor, events } = await setup(source, {
      bar: { fill_style: 'gradient', color: 'red', solid_fill: true },
      entities: [{ entity: 'sensor.power', color: 'blue', bar: { solid_fill: false } }],
    });
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.solid_fill).toBe(false);
    edit(editor, 'entity-0-bar-solid-fill', false, 'change');
    expect(BAR_PAINT.normalize(editor._createSectionContext().read(row, [])).paint.solid_fill).toBe(false);
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.solid_fill).toBe(false);
    edit(editor, '[data-kind="entity-bar-color-text-fallback"]', '#4A9EFF');
    expect(getBarPaintEditorState(editor._createSectionContext(), row).paint.color).toBe('#4A9EFF');
    expect(events.at(-1).detail.config.entities[0]).toEqual({ entity: 'sensor.power', bar: { paint: { color: '#4A9EFF' }, solid_fill: false } });
    edit(editor, 'bar-solid-fill', false, 'change');
    expect(getBarPaintEditorState(editor._createSectionContext(), root).paint.solid_fill).toBe(false);
    edit(editor, 'bar-solid-fill', true, 'change');
    expect(editor._draftConfig.bar.paint.solid_fill).toBe(true);
  });

  it('edits canonical opacity including zero while preserving legacy paint and config echo', async () => {
    const { editor, events } = await setup(source, {
      extra: { keep: true },
      bar: { fill_style: 'gradient', color: 'red', solid_fill: true, future: { keep: true }, paint: { opacity: 35, future: true } },
    });
    const input = editor.shadowRoot.querySelector('#bar-opacity');
    expect(input.value).toBe('35');
    expect(input.getAttribute('min')).toBe('0');
    expect(input.getAttribute('max')).toBe('100');
    expect(input.getAttribute('step')).toBe('any');
    edit(editor, 'bar-opacity', '0');
    expect(events.at(-1).detail.config).toEqual({
      extra: { keep: true },
      bar: { fill_style: 'gradient', color: 'red', solid_fill: true, future: { keep: true }, paint: { opacity: 0, future: true } },
    });
    editor.setConfig(events.at(-1).detail.config);
    editor._render();
    expect(editor.shadowRoot.querySelector('#bar-opacity').value).toBe('0');
    expect(editor._draftConfig).toEqual(events.at(-1).detail.config);
  });

  it('replaces local paint when applying a preset and preserves overrides when clearing its reference', async () => {
    const { editor, events } = await setup(source, { bar: { paint: { opacity: 35, color: '#abcdef', future: true } } });
    const context = editor._createSectionContext();
    const registry = { status: 'ready', presets: {
      night: { fill_style: 'solid', color: '#112233', opacity: 42 },
      soft: { fill_style: 'soft_bands', color: '#445566' },
    } };
    const before = getBarPaintEditorState(context, root, null, registry);
    expect(before.presetOptions).toEqual([{ value: 'night', label: 'night' }, { value: 'soft', label: 'soft' }]);
    const confirm = vi.fn(() => true);
    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: 'night' }, { confirm })).toBe(true);
    expect(confirm).toHaveBeenCalledWith('night');
    expect(editor._draftConfig.bar.paint).toEqual({ preset: 'night' });
    expect(getBarPaintEditorState(context, root, null, registry).paint).toMatchObject({
      fill_style: 'solid', color: '#112233', opacity: 42,
    });
    handleBarAppearanceField(context, { field: 'bar-fill-style', value: 'gradient' });
    const configBeforeSamePreset = structuredClone(editor._draftConfig);
    const eventCountBeforeSamePreset = events.length;
    confirm.mockClear();
    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: 'night' }, { confirm })).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(events).toHaveLength(eventCountBeforeSamePreset);
    expect(editor._draftConfig).toEqual(configBeforeSamePreset);
    confirm.mockReturnValue(false);
    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: 'soft' }, { confirm })).toBe(false);
    expect(editor._draftConfig.bar.paint).toEqual({ preset: 'night', fill_style: 'gradient' });
    confirm.mockReturnValue(true);
    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: 'soft' }, { confirm })).toBe(true);
    expect(editor._draftConfig.bar.paint).toEqual({ preset: 'soft' });

    handleBarAppearanceField(context, { field: 'bar-opacity', value: 0 });
    expect(editor._draftConfig.bar.paint.opacity).toBe(0);
    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: '' })).toBe(true);
    expect(editor._draftConfig.bar.paint).toEqual({ preset: null, opacity: 0 });
  });

  it('selecting None retains local palette state', async () => {
    const { editor, events } = await setup(source, { bar: { paint: {
      preset: 'night', fill_style: 'bands', segments: [{ from: '15%', to: '100%', color: '#123456' }],
    } } });
    const context = editor._createSectionContext();
    let cleared = false;
    context.clearPaintPaletteState = () => { cleared = true; };
    editor._segmentsSection._getPaletteSession(root).setDraft(0, 'from', '16%');

    expect(handleBarAppearanceField(context, { field: 'bar-paint-preset', value: '' })).toBe(true);
    expect(cleared).toBe(false);
    expect(editor._segmentsSection._getSegmentBoundaryText(root, 0, 'from')).toBe('16%');
    expect(editor._draftConfig.bar.paint).toEqual({ preset: null, fill_style: 'bands', segments: [{ from: '15%', to: '100%', color: '#123456' }] });
    expect(events).toHaveLength(1);
  });

  it('reports missing presets and retains the reference while using inherited paint', async () => {
    const { editor } = await setup(source, { bar: { paint: { preset: 'missing', opacity: 0 }, color: 'red' } });
    const state = getBarPaintEditorState(editor._createSectionContext(), root, null, { status: 'ready', presets: {} });
    expect(state.presetReference).toBe('missing');
    expect(state.presetOptions).toContainEqual({ value: 'missing', label: 'missing (unavailable)' });
    expect(state.diagnostics).toContainEqual(expect.objectContaining({ code: 'paint_preset_missing', reference: 'missing' }));
    expect(state.paint).toMatchObject({ color: 'red', opacity: 0 });
  });

  it('reports malformed preset definitions without discarding local overrides', async () => {
    const { editor } = await setup(source, { bar: { paint: { preset: 'bad', opacity: 0 } } });
    const state = getBarPaintEditorState(editor._createSectionContext(), root, null, {
      status: 'ready', presets: { bad: { fill_style: 'invalid-style', color: '#123456' } },
    });
    expect(state.diagnostics).toContainEqual(expect.objectContaining({ code: 'paint_preset_invalid', reference: 'bad' }));
    expect(state.paint.opacity).toBe(0);
  });

  it.each([
    { bar: { paint: { preset: 'night', opacity: 0, fill_style: 'solid', future: true }, direction: 'reverse', needle: { show: true } } },
    { bar: { paint: {}, direction: 'reverse', needle: { show: true } } },
    { color_mode: 'single', color: '#123456', segments: [{ from: '0%', to: '100%', color: '#abcdef' }], extra: { keep: true } },
  ])('resets grouped or legacy paint without touching unrelated config: %j', async config => {
    let current = structuredClone(config);
    let clearedScope;
    const context = {
      read: (_scope, path) => getPathValue(current, path),
      mutate: (_scope, mutation) => { current = mutation(current); return true; },
      clearPaintPaletteState: scope => { clearedScope = scope; },
    };

    expect(hasLocalBarPaintConfiguration(context, root)).toBe(true);
    expect(resetBarPaintConfiguration(context, root)).toBe(true);
    expect(clearedScope).toBe(root);
    expect(current).toEqual(config.bar
      ? { bar: { direction: 'reverse', needle: { show: true } } }
      : { extra: { keep: true } });
    expect(hasLocalBarPaintConfiguration(context, root)).toBe(false);
    expect(resetBarPaintConfiguration(context, root)).toBe(false);
  });

  it('renders destination reset labels and disables reset without local paint', async () => {
    const { editor } = await setup(source, { entities: ['sensor.power'], bar: { direction: 'reverse' } });
    const context = editor._createSectionContext();
    const cardHtml = renderBarAppearanceSection(context, root);
    const entityHtml = renderBarAppearanceSection(context, row);
    expect(cardHtml).toContain('data-action="reset-paint" disabled>Reset to default paint settings</button>');
    expect(entityHtml).toContain('data-action="reset-paint" data-index="0" disabled>Reset to Card paint settings</button>');
  });

  it('renders Animated beneath Bar Direction for Card and Entity and preserves independent overrides', async () => {
    const defaults = await setup(source, { entities: [{ entity: 'sensor.power' }] });
    expect(defaults.editor.shadowRoot.querySelector('#bar-animated').checked).toBe(true);
    expect(defaults.editor.shadowRoot.querySelector('#entity-0-bar-animated').checked).toBe(true);
    expect(defaults.events).toHaveLength(0);

    const { editor, events } = await setup(source, { bar: { animated: false }, entities: [{ entity: 'sensor.power' }] });
    const cardControl = editor.shadowRoot.querySelector('#bar-animated');
    const entityControl = editor.shadowRoot.querySelector('#entity-0-bar-animated');
    expect(cardControl).toBeTruthy();
    expect(entityControl).toBeTruthy();
    expect(cardControl.checked).toBe(false);
    expect(entityControl.checked).toBe(false);
    const cardHtml = renderBarAppearanceSection(editor._createSectionContext(), root, () => '', { animation: true });
    const entityHtml = renderBarAppearanceSection(editor._createSectionContext(), row, () => '', { animation: true });
    expect(cardHtml.indexOf('Bar Direction')).toBeLessThan(cardHtml.indexOf('for="bar-animated"'));
    expect(cardHtml.indexOf('for="bar-animated"')).toBeLessThan(cardHtml.indexOf('paint-editor'));
    expect(entityHtml.indexOf('Bar Direction')).toBeLessThan(entityHtml.indexOf('for="entity-0-bar-animated"'));
    expect(entityHtml.indexOf('for="entity-0-bar-animated"')).toBeLessThan(entityHtml.indexOf('paint-editor'));

    cardControl.checked = true;
    editor._handleFieldEvent({ target: cardControl });
    expect(editor._draftConfig.bar).toBeUndefined();
    expect(editor.shadowRoot.querySelector('#bar-animated')).toBe(cardControl);
    expect(cardControl.checked).toBe(true);
    expect(editor.shadowRoot.querySelector('#entity-0-bar-animated').checked).toBe(true);

    const entity = editor.shadowRoot.querySelector('#entity-0-bar-animated');
    entity.checked = false;
    editor._handleFieldEvent({ target: entity });
    expect(editor._draftConfig.entities[0].bar.animated).toBe(false);
    expect(editor.shadowRoot.querySelector('#entity-0-bar-animated')).toBe(entity);
    expect(entity.checked).toBe(false);
    expect(events).toHaveLength(2);
  });

  it('counts legacy and canonical animation values as Entity Bar overrides and clears both on inheritance reset', async () => {
    for (const animatedConfig of [{ animated: false }, { bar: { animated: false } }]) {
      const { editor } = await setup(source, { entities: [{ entity: 'sensor.power', ...animatedConfig }] });
      expect(hasBarAppearanceOverride(editor._createSectionContext(), row)).toBe(true);
      clearBarAppearanceOverride(editor._createSectionContext(), row);
      expect(editor._draftConfig.entities[0].animated).toBeUndefined();
      expect(editor._draftConfig.entities[0].bar?.animated).toBeUndefined();
      expect(hasBarAppearanceOverride(editor._createSectionContext(), row)).toBe(false);
    }
  });
});

describe('Bar Appearance with a root-only host context', () => {
  function hostFor(initial) {
    let config = initial;
    const edits = [];
    return {
      config: () => config,
      edits,
      context: {
        read: (scope, path) => {
          expect(scope).toEqual(root);
          return getPathValue(config, path);
        },
        mutate: (scope, mutation, options) => {
          expect(scope).toEqual(root);
          config = mutation(config);
          edits.push(options);
          return true;
        },
      },
    };
  }

  it('renders/edits canonical appearance with only reads, mutations and optional host child content', async () => {
    const host = hostFor({ color_mode: 'single', color: 'red', extra: { keep: true }, bar: { future: true } });
    expect(getBarPaintEditorState(host.context, root).paint).toMatchObject({ fill_style: 'solid', color: 'red' });
    let childCalls = 0;
    const html = renderBarAppearanceSection(host.context, root, () => {
      childCalls += 1;
      return '<div id="host-child">Existing host content</div>';
    });
    expect(childCalls).toBe(1);
    expect(html).toContain('data-field="bar-fill-style" value="solid"');
    expect(html).toContain('data-field="bar-color-text-fallback" data-paint-property="color" value="red"');
    expect(html.indexOf('id="host-child"')).toBeGreaterThan(html.indexOf('id="bar-color"'));
    expect(renderBarAppearanceSection(host.context, root)).not.toContain('host-child');
    expect(handleBarAppearanceField(host.context, { field: 'bar-fill-style', value: ' gradient ' })).toBe(true);
    expect(handleBarAppearanceField(host.context, { field: 'bar-color', value: ' var(--accent-color) ' })).toBe(true);
    expect(handleBarAppearanceField(host.context, { field: 'bar-solid-fill', value: true })).toBe(true);
    expect(host.config()).toEqual({ extra: { keep: true }, bar: { future: true, paint: { fill_style: 'gradient', color: ' var(--accent-color) ', solid_fill: true } } });
    expect(getBarPaintEditorState(host.context, root).paint.solid_fill).toBe(true);
    expect(getBarAppearanceSummary(host.context, root)).toBe('gradient • Custom color');
    expect(hasBarAppearanceOverride(host.context, root)).toBe(true);
    expect(handleBarAppearanceField(host.context, { field: 'unrelated', value: 'ignored' })).toBe(false);
    expect(host.edits).toHaveLength(3);
    expect(host.config().entities).toBeUndefined();
  });

  it('retains explicit defaults and clears only appearance fields without whole-config cleanup', async () => {
    const host = hostFor({
      color: 'blue', color_mode: 'gradient', solid_fill: true,
      bar: { fill_style: 'gradient', color: 'red', solid_fill: true, color_mode: 'single', needle: { show: true }, segments: [], future: true },
      extra: { keep: true },
    });
    handleBarAppearanceField(host.context, { field: 'bar-color', value: '#4A9EFF' });
    expect(host.config().color).toBeUndefined();
    expect(host.config().bar.paint.color).toBe('#4A9EFF');
    handleBarAppearanceField(host.context, { field: 'bar-solid-fill', value: false });
    expect(getBarPaintEditorState(host.context, root).paint.solid_fill).toBe(false);
    // There is no top-level solid_fill alias in the existing appearance reader.
    expect(host.config().solid_fill).toBe(true);
    handleBarAppearanceField(host.context, { field: 'bar-fill-style', value: '' });
    expect(host.config().color_mode).toBeUndefined();
    expect(host.config().bar.color_mode).toBeUndefined();
    clearBarAppearanceOverride(host.context, root);
    expect(host.edits.at(-1)).toEqual({ rerender: true });
    expect(host.config()).toEqual({
      solid_fill: true, extra: { keep: true },
      bar: { needle: { show: true }, segments: [], future: true },
    });
    expect(hasBarAppearanceOverride(host.context, root)).toBe(true);
    expect(getBarPaintEditorState(host.context, root).paint.fill_style).toBe('bands');
  });
});

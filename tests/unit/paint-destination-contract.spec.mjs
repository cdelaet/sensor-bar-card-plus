import { describe, expect, it, vi } from 'vitest';
import { normalizeCardConfig } from '../../src/config/normalize.js';
import { buildRowViewModel } from '../../src/view-model/row-view-model.js';
import { buildBarRenderModel } from '../../src/view-model/bar-render-model.js';
import { BAR_PAINT, BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT, createPaintInventory, preparePaintState } from '../../src/view-model/paint-destinations.js';
import { validateNormalizedConfig } from '../../src/config/validate.js';
import { getDestinationEditorState, handlePaintPresetControl, setDestinationEnabled, resetDestinationPaint, selectDestinationPreset,
  reapplyDestinationPreset, handlePaintAction, setDestinationProperty, clearDestinationProperty,
  createDestinationBindings } from '../../src/editor/shared/paint-destination.js';
import { getPathValue, setPathValue } from '../../src/editor/shared/editor-config.js';
import { INHERITED_PAINT_PRESET_VALUE } from '../../src/editor/shared/paint-editor.js';
import { compilePaint } from '../../src/view-model/paint-compiler.js';
import { loadCardClass } from '../support/load-card-class.cjs';

const entity = 'sensor.power';
const sides = ['above', 'below'];
const themeColor = 'var(--accent-color, #4a9eff)';

function modelFor(config, value = 80) {
  const appearance = normalizeCardConfig({ ...config, entities: [{ entity }] }).entities[0];
  return buildBarRenderModel(buildRowViewModel({ entityConfig: appearance,
    entityState: { state: String(value), attributes: {} }, hass: { states: {} },
  }), appearance, { height: 30 });
}

describe('shared Paint destination contract regressions', () => {
  it('requests the shared preset registry for references at every destination and scope', () => {
    const destinations = [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT];
    const set = (scope, path, value) => {
      let current = scope;
      for (const key of path.slice(0, -1)) current = current[key] ??= {};
      current[path.at(-1)] = value;
    };
    for (const destination of destinations) {
      const card = {};
      set(card, destination.path, { preset: 'warm' });
      expect(createPaintInventory(normalizeCardConfig(card)).usesPreset, destination.id).toBe(true);
      set(card, destination.path, { preset: null });
      expect(createPaintInventory(normalizeCardConfig(card)).usesPreset, `${destination.id} explicit None`).toBe(false);
      expect(createPaintInventory(normalizeCardConfig({})).usesPreset, `${destination.id} absent`).toBe(false);
    }
  });

  for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) {
    it(`identifies conflicted preset references for the ${destination.id} editor`, () => {
      const f = fixture('Card', destination, { preset: 'Thermal' });
      f.context.paintPresetRegistry = { status: 'ready', presets: {}, conflicts: { Thermal: 3 } };
      const state = f.state();
      expect(state.diagnostics).toContainEqual(expect.objectContaining({
        code: 'paint_preset_conflict', reference: 'Thermal', ownerCount: 3,
      }));
      expect(state.diagnostics.some(item => item.code === 'paint_preset_missing')).toBe(false);
      expect(state.presetOptions).toContainEqual({ value: 'Thermal', label: 'Thermal (conflict)' });
    });
  }

  it('uses own-property conflict lookup for a reserved preset name in the editor', () => {
    const f = fixture('Card', BAR_PAINT, { preset: '__proto__' });
    f.context.paintPresetRegistry = { status: 'ready', presets: {}, conflicts: JSON.parse('{"__proto__":2}') };
    const state = f.state();
    expect(state.diagnostics).toContainEqual(expect.objectContaining({ code: 'paint_preset_conflict', reference: '__proto__' }));
    expect(state.presetOptions).toContainEqual({ value: '__proto__', label: '__proto__ (conflict)' });
  });

  it('keeps Entity Paint inheritance and overrides correct when its Card preset conflicts', () => {
    const conflictRegistry = {
      status: 'ready',
      presets: { Energy: { fill_style: 'solid', color: '#abcdef' } },
      conflicts: { Thermal: 2 },
    };
    const card = fixture('Card', BAR_PAINT, { preset: 'Thermal', opacity: 55 });
    card.context.paintPresetRegistry = conflictRegistry;
    const cardState = card.state();
    expect(cardState.diagnostics).toContainEqual(expect.objectContaining({
      code: 'paint_preset_conflict', reference: 'Thermal', fallback: 'default',
    }));

    const inherited = fixture('Entity', BAR_PAINT, { color: '#334455', opacity: 35 }, { preset: 'Thermal' });
    inherited.context.paintPresetRegistry = conflictRegistry;
    const inheritedState = inherited.state();
    expect(inheritedState).toMatchObject({ presetInherited: true, presetReference: 'Thermal',
      paint: { color: '#334455', opacity: 35 } });
    expect(inheritedState.diagnostics).toContainEqual(expect.objectContaining({
      code: 'paint_preset_conflict', reference: 'Thermal',
    }));
    expect(inheritedState.diagnostics.some(item => item.code === 'paint_preset_missing')).toBe(false);

    const overridden = fixture('Entity', BAR_PAINT, { preset: 'Energy', opacity: 25 }, { preset: 'Thermal' });
    overridden.context.paintPresetRegistry = conflictRegistry;
    const overriddenState = overridden.state();
    expect(overriddenState).toMatchObject({ presetInherited: false, presetReference: 'Energy',
      paint: { fill_style: 'solid', color: '#abcdef', opacity: 25 } });
    expect(overriddenState.diagnostics.some(item => item.reference === 'Energy'
      && item.code.startsWith('paint_preset'))).toBe(false);
    expect(overriddenState.paint).not.toHaveProperty('preset');
  });

  for (const side of sides) {
    it(`explicitly enables ${side} with Solid theme defaults and visible paint`, () => {
      const config = { baseline: { at: 50, [side]: { paint: {} } } };
      const normalized = normalizeCardConfig({ ...config, entities: [{ entity }] });
      expect(normalized.entities[0].baseline[side].paint).toMatchObject({
        fill_style: 'solid', color: themeColor, opacity: 100,
        segments: expect.any(Array), gradient_stops: expect.any(Array),
      });
      expect(modelFor(config).fill.paintLayers.find(layer => layer.id === `baseline-${side}`))
        .toMatchObject({ visible: true, paintStyle: expect.stringContaining(themeColor) });
    });

    it(`samples ${side} Solid Fill at the current value`, () => {
      const config = { baseline: { at: 50, [side]: { paint: {
        fill_style: 'gradient', solid_fill: true,
        gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }],
      } } } };
      const layer = value => modelFor(config, value).fill.paintLayers.find(item => item.id === `baseline-${side}`);
      expect(layer(80).paintStyle).toContain('rgb(204,204,204)');
      expect(layer(20).paintStyle).toContain('rgb(51,51,51)');
    });

    it(`enables ${side} with inherited legacy color and retains other inherited Paint properties`, () => {
      const card = normalizeCardConfig({ baseline: { [side]: { color: '#ff0000' } },
        entities: [{ entity, baseline: { [side]: { paint: {} } } }] });
      expect(card.entities[0].baseline[side].paint.color).toBe('#ff0000');
      const shorthand = normalizeCardConfig({ baseline: { [side]: { paint: {
        fill_style: 'gradient', opacity: 40,
      } } }, entities: [{ entity, baseline: { [side]: '#00ff00' } }] });
      expect(shorthand.entities[0].baseline[side].paint).toMatchObject({
        fill_style: 'gradient', color: '#00ff00', opacity: 40,
      });
    });
  }

  for (const source of ['src', 'dist']) for (const host of ['editor', 'featureEditor']) {
    it(`${host}/${source} preserves scalar Baseline sources when enabling Paint`, async () => {
      const classes = loadCardClass({ source });
      await classes.editorReady;
      const C = classes[host];
      const editor = new C();
      editor.setConfig({ type: 'custom:sensor-bar-card-plus-feature', entity, baseline: 50 });
      setDestinationEnabled(editor._createSectionContext(), { type: 'card' }, BASELINE_PAINTS[0], true);
      expect((editor._draftConfig ?? editor._config).baseline).toEqual({ at: 50, above: { paint: {} } });
    });

    it(`${host}/${source} binds Baseline palettes directly without reading legacy Bar aliases`, async () => {
      const classes = loadCardClass({ source });
      await classes.editorReady;
      const C = classes[host];
      const editor = new C();
      editor.setConfig({ type: 'custom:sensor-bar-card-plus-feature', entity,
        bar: { color: 'pink', segments: [{ from: 0, to: 100, color: 'orange' }],
          gradient_stops: [{ pos: 0, color: 'purple' }, { pos: 100, color: 'purple' }] },
        baseline: { at: 50, above: { paint: {} }, below: { paint: {} } },
      });
      for (const side of sides) {
        const sections = editor._paintSections[`baseline-${side}`];
        expect(sections.segments.readRows({ type: 'card' }).map(row => row.color))
          .toEqual(['#4CAF50', '#FF9800', '#F44336']);
        expect(sections.gradientStops.readRows({ type: 'card' }).map(row => row.color))
          .toEqual(['#4CAF50', '#FF9800', '#F44336']);
      }
    });

    for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) it(`${host}/${source}/${destination.id} clears one palette without invalidating the other`, async () => {
      const classes = loadCardClass({ source });
      await classes.editorReady;
      const C = classes[host];
      const editor = new C();
      const paint = { fill_style: 'gradient', segments: [{ from: '0%', to: '100%', color: '#123456' }],
        gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }] };
      editor.setConfig(setPathValue({ type: 'custom:sensor-bar-card-plus-feature', entity, baseline: { at: 50 } }, destination.path, paint));
      const sections = editor._paintSections[destination.id];
      const scope = { type: 'card' };
      const segmentSession = sections.segments._getPaletteSession(scope);
      const gradientSession = sections.gradientStops._getPaletteSession(scope);
      sections.gradientStops.clearPaintProperty(scope, 'gradient_stops');
      expect(sections.segments._getPaletteSession(scope)).toBe(segmentSession);
      expect(sections.gradientStops._getPaletteSession(scope)).not.toBe(gradientSession);
    });
  }
});

const registry = { status: 'ready', presets: {
  warm: { fill_style: 'gradient', color: '#112233', opacity: 35,
    gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }] },
  cool: { fill_style: 'solid', color: '#123456' },
} };

function fixture(host, destination, paint, parentPaint) {
  const scope = host === 'Entity' ? { type: 'entity', index: 0 } : { type: 'card' };
  let config = { future: true, scale: { min: 0, max: 100 }, baseline: { at: 50 },
    entities: [{ entity, future: true }] };
  if (parentPaint !== undefined && host === 'Entity') config = setPathValue(config, destination.path, parentPaint);
  const path = scope.type === 'entity' ? ['entities', 0, ...destination.path] : destination.path;
  if (paint !== undefined) config = setPathValue(config, path, paint);
  const events = [], cleared = [], mutations = [];
  const context = {
    hass: { states: {} }, paintPresetRegistry: registry,
    read(at, path = []) { return getPathValue(at.type === 'entity' ? config.entities[at.index] : config, path); },
    mutate(at, mutation, options = {}) {
      mutations.push(options);
      const before = at.type === 'entity' ? config.entities[at.index] : config;
      const after = mutation(before);
      if (JSON.stringify(before) === JSON.stringify(after)) return false;
      config = at.type === 'entity' ? setPathValue(config, ['entities', at.index], after) : after;
      events.push(structuredClone(config));
      return true;
    },
    clearPaintPaletteState(at, target) { cleared.push([at, target]); },
  };
  return { scope, context, events, cleared, mutations, config: () => config, paint: () => getPathValue(config, path),
    state: () => getDestinationEditorState(context, scope, destination) };
}

it('guards the raw legacy palette at the shared writer and permits a valid local preset over malformed inheritance', () => {
  const f = fixture('Entity', BAR_PAINT);
  const card = { type: 'card' };
  const stops = registry.presets.warm.gradient_stops;
  const malformed = [stops[0], { pos: 'bad', color: '#ffffff', metadata: { keep: true } }];
  f.context.mutate(card, config => ({ ...config, gradient_stops: malformed }));
  const writer = createDestinationBindings(f.context, f.scope, BAR_PAINT);
  const count = f.events.length;
  expect(f.state().blockedPalettes.gradient_stops).toBe('inherited');
  expect(writer.set('gradient_stops', stops)).toBe(false);
  expect(createDestinationBindings(f.context, card, BAR_PAINT).set('gradient_stops', stops)).toBe(false);
  expect(clearDestinationProperty(f.context, card, BAR_PAINT, 'gradient_stops')).toBe(false);
  expect(selectDestinationPreset(f.context, card, BAR_PAINT, 'warm', { confirm: () => true })).toBe(false);
  expect(f.events).toHaveLength(count);
  expect(f.cleared).toHaveLength(0);

  selectDestinationPreset(f.context, f.scope, BAR_PAINT, 'warm');
  expect(f.state().blockedPalettes.gradient_stops).toBeNull();
  expect(writer.set('gradient_stops', [{ ...stops[0], color: '#123456' }, stops[1]])).toBe(true);
  expect(f.config().gradient_stops).toEqual(malformed);
  expect(f.paint()).toEqual({ preset: 'warm', gradient_stops: [{ ...stops[0], color: '#123456' }, stops[1]] });
  expect(resetDestinationPaint(f.context, f.scope)).toBe(true);
  expect(f.state().blockedPalettes.gradient_stops).toBe('inherited');
});

for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) for (const host of ['Card', 'Entity', 'Feature']) {
  it(`consumes the canceled input/change selection for ${host}/${destination.id}`, () => {
    const local = { color: '#123456', opacity: 65, future_paint_metadata: { keep: true } };
    const f = fixture(host, destination, local, host === 'Entity' ? { preset: 'warm' } : undefined);
    const control = { value: 'cool', dataset: { kind: host === 'Entity' ? 'entity-paint-preset' : 'bar-paint-preset', ...(host === 'Entity' ? { index: '0' } : {}) },
      closest: () => ({ dataset: { paintDestination: destination.id } }),
      ownerDocument: { defaultView: { confirm: () => false } } };
    const before = structuredClone(f.config());
    expect(handlePaintPresetControl(f.context, control, 'cool', { eventType: 'input' })).toBe(true);
    expect(control.value).toBe(host === 'Entity' ? INHERITED_PAINT_PRESET_VALUE : '');
    expect(f.config()).toEqual(before);
    expect(f.events).toHaveLength(0);

    control.value = host === 'Entity' ? INHERITED_PAINT_PRESET_VALUE : '';
    expect(handlePaintPresetControl(f.context, control, control.value, { eventType: 'change' })).toBe(true);
    expect(f.config()).toEqual(before);
    expect(f.events).toHaveLength(0);
  });
}

for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) for (const host of ['Card', 'Entity', 'Feature']) {
  describe(`${host} / ${destination.id} shared destination contract`, () => {
    it('opens without emitting, resolves presets before local properties, and agrees with runtime', () => {
      const f = fixture(host, destination, { preset: 'warm', opacity: 0 });
      const before = structuredClone(f.config());
      const state = f.state();
      expect(state.paint).toMatchObject({ fill_style: 'gradient', opacity: 0 });
      expect(state.sources.opacity).toBe('Override');
      expect(state.sources.gradient_stops).toBe('Preset');
      const normalized = normalizeCardConfig(f.config());
      const appearance = normalized.entities[0];
      const prepared = preparePaintState(createPaintInventory(normalized, { feature: host === 'Feature' }), registry);
      const scope = host === 'Entity' ? prepared.scopes.get(appearance) : prepared.root;
      const runtime = scope.records.get(destination.id).paint;
      expect(compilePaint(state.paint, { samplePercent: 50 }).gradient).toBe(compilePaint(runtime, { samplePercent: 50 }).gradient);
      if (destination === BAR_PAINT) expect(appearance.bar.paint.opacity).toBe(0);
      expect(f.config()).toEqual(before);
      expect(f.events).toHaveLength(0);
    });

    it('uses a selected preset as the complete destination definition in Card and Entity scope', () => {
      const f = fixture(host, destination, { preset: 'cool' },
        host === 'Entity' ? { preset: 'warm', color: '#abcdef', opacity: 25 } : undefined);
      const state = f.state();
      const config = normalizeCardConfig(f.config());
      const prepared = preparePaintState(createPaintInventory(config, { feature: host === 'Feature' }), registry);
      const scope = host === 'Entity' ? prepared.scopes.get(config.entities[0]) : prepared.root;
      const runtime = scope.records.get(destination.id).paint;
      expect(state.paint.opacity).toBe(100);
      expect(state.paint.fill_style).toBe('solid');
      expect(state.paint.color).toBe('#123456');
      expect(compilePaint(state.paint, { samplePercent: 50 }).gradient)
        .toBe(compilePaint(runtime, { samplePercent: 50 }).gradient);
    });

    it('keeps the locally active preset a no-op, preserves properties on None, and confirms replacement', () => {
      const f = fixture(host, destination, { preset: 'warm', color: '#abcdef' });
      expect(selectDestinationPreset(f.context, f.scope, destination, 'warm', { confirm: () => { throw Error('must not confirm'); } })).toBe(true);
      expect(f.events).toHaveLength(0);
      expect(selectDestinationPreset(f.context, f.scope, destination, 'cool', { confirm: () => false })).toBe(false);
      expect(f.events).toHaveLength(0);
      selectDestinationPreset(f.context, f.scope, destination, '');
      expect(f.paint()).toEqual({ preset: null, color: '#abcdef' });
      selectDestinationPreset(f.context, f.scope, destination, 'cool', { confirm: () => true });
      expect(f.paint()).toEqual({ preset: 'cool' });
      expect(f.mutations.at(-1)).toMatchObject({ preservePaintViewport: true });
      expect(f.mutations.at(-1)).not.toHaveProperty('rerender');
      expect(f.cleared.at(-1)).toEqual([f.scope, destination]);
    });

    it('switches presets by clearing all six local properties and destination aliases only', () => {
      const authored = { preset: 'warm', fill_style: 'bands', color: '#abcdef', solid_fill: true,
        segments: [{ from: '0%', to: '100%', color: '#abcdef' }],
        gradient_stops: [{ pos: 0, color: '#abcdef' }, { pos: 100, color: '#123456' }], opacity: 45 };
      const f = fixture(host, destination, authored);
      if (destination.aliases?.color?.[0]) f.context.mutate(f.scope, target => setPathValue(target,
        destination.aliases.color[0], '#ff0000'));
      f.events.length = 0;
      expect(selectDestinationPreset(f.context, f.scope, destination, 'cool', { confirm: () => true })).toBe(true);
      expect(f.paint()).toEqual({ preset: 'cool' });
      expect(f.config().baseline.at).toBe(50);
      expect(f.config().future).toBe(true);
      expect(f.config().entities[0].future).toBe(true);
      if (destination.aliases?.color?.[0]) expect(getPathValue(f.context.read(f.scope, []), destination.aliases.color[0])).toBeUndefined();
    });

    it('reapplies only an explicit preset with local overrides, confirms, and preserves sibling settings', () => {
      const f = fixture(host, destination, { preset: 'warm', color: '#abcdef', opacity: 60 },
        host === 'Entity' ? { preset: 'cool', opacity: 25 } : undefined);
      if (destination.aliases?.color?.[0]) f.context.mutate(f.scope, target => setPathValue(target,
        destination.aliases.color[0], '#ff0000'));
      f.events.length = 0;
      const before = structuredClone(f.config());
      const confirm = vi.fn(() => false);
      expect(reapplyDestinationPreset(f.context, f.scope, destination, { confirm })).toBe(false);
      expect(confirm).toHaveBeenCalledWith('warm');
      expect(f.config()).toEqual(before);
      expect(f.events).toHaveLength(0);

      expect(reapplyDestinationPreset(f.context, f.scope, destination, { confirm: () => true })).toBe(true);
      expect(f.paint()).toEqual({ preset: 'warm' });
      expect(f.mutations.at(-1)).toMatchObject({ preservePaintViewport: true });
      expect(f.mutations.at(-1)).not.toHaveProperty('rerender');
      expect(f.config().baseline.at).toBe(50);
      expect(f.config().future).toBe(true);
      expect(f.config().entities[0].future).toBe(true);
      expect(f.cleared.at(-1)).toEqual([f.scope, destination]);
    });

    it('does not prompt or mutate when the selected preset has no local overrides', () => {
      const f = fixture(host, destination, { preset: 'warm' });
      const confirm = vi.fn(() => { throw new Error('no confirmation expected'); });
      expect(reapplyDestinationPreset(f.context, f.scope, destination, { confirm })).toBe(false);
      expect(confirm).not.toHaveBeenCalled();
      expect(f.events).toHaveLength(0);
      expect(f.state().canReapplyPreset).toBe(false);
    });

    it('routes the Reapply preset action through confirmation and leaves canceled edits untouched', () => {
      const f = fixture(host, destination, { preset: 'warm', opacity: 45 });
      const confirm = vi.fn(() => false);
      const button = { dataset: { action: 'reapply-paint-preset', ...(host === 'Entity' ? { index: '0' } : {}) },
        closest: () => ({ dataset: { paintDestination: destination.id } }),
        ownerDocument: { defaultView: { confirm } } };
      expect(handlePaintAction(f.context, button)).toBe(true);
      expect(confirm).toHaveBeenCalledWith('Reapply “warm”? This will discard your local Paint changes.');
      expect(f.paint()).toEqual({ preset: 'warm', opacity: 45 });
      expect(f.events).toHaveLength(0);
    });

    it('clears individual authored properties and resets only its own configuration', () => {
      const f = fixture(host, destination, { color: '#abcdef', opacity: 63 });
      const before = structuredClone(f.config());
      expect(f.state().sources.color).toBe('Local');
      clearDestinationProperty(f.context, f.scope, destination, 'color');
      expect(f.paint()).toEqual({ opacity: 63 });
      resetDestinationPaint(f.context, f.scope, destination);
      expect(f.paint()).toBeUndefined();
      expect(f.state().resetDisabled).toBe(true);
      expect(f.config().future).toBe(before.future);
      expect(f.config().baseline.at).toBe(50);
      expect(f.config().entities[0].future).toBe(true);
    });

    it('rejects invalid opacity edits without corrupting saved paint', () => {
      const f = fixture(host, destination, { preset: 'warm', color: '#abcdef' });
      for (const value of ['bad', -1, 101, Infinity]) {
        expect(setDestinationProperty(f.context, f.scope, destination, 'opacity', value)).toBe(false);
      }
      expect(f.events).toHaveLength(0);
      setDestinationProperty(f.context, f.scope, destination, 'opacity', 0);
      expect(f.paint()).toEqual({ preset: 'warm', color: '#abcdef', opacity: 0 });
    });

    if (host === 'Entity') it('distinguishes Inherited, None and named presets while retaining local properties', () => {
      const f = fixture(host, destination, { color: '#aabbcc', opacity: 65 }, { preset: 'warm', color: '#778899' });
      const before = structuredClone(f.config());
      const control = { value: INHERITED_PAINT_PRESET_VALUE, dataset: { kind: 'entity-paint-preset', index: '0' },
        closest: () => ({ dataset: { paintDestination: destination.id } }) };
      expect(f.state()).toMatchObject({ presetInherited: true, presetReference: 'warm' });
      expect(f.state().paint).toMatchObject({ fill_style: 'gradient', color: '#aabbcc', opacity: 65 });
      handlePaintPresetControl(f.context, control, INHERITED_PAINT_PRESET_VALUE);
      expect(control.value).toBe(INHERITED_PAINT_PRESET_VALUE);
      expect(f.config()).toEqual(before);
      expect(f.events).toHaveLength(0);
      handlePaintPresetControl(f.context, control, '');
      expect(control.value).toBe('');
      expect(f.paint()).toEqual({ color: '#aabbcc', opacity: 65, preset: null });
      expect(f.state().paint).toMatchObject({ fill_style: 'solid', color: '#aabbcc', opacity: 65 });
      expect(f.state().sources.color).toBe('Override');
      expect(f.state().sources.gradient_stops).toBe('Default');
      const withoutInheritedPreset = f.state().paint;
      f.context.mutate({ type: 'card' }, target => setPathValue(target, destination.path, {
        preset: 'cool', color: '#445566', opacity: 75,
      }));
      expect(f.state().paint).toMatchObject({ fill_style: 'solid', color: '#aabbcc', opacity: 65 });
      expect(f.state().paint).toEqual(withoutInheritedPreset);
      selectDestinationPreset(f.context, f.scope, destination, 'cool', { confirm: () => true });
      expect(f.paint()).toEqual({ preset: 'cool' });
      expect(control.value).toBe('');
      expect(f.state()).toMatchObject({ presetInherited: false, presetReference: 'cool', paint: { fill_style: 'solid', color: '#123456', opacity: 100 } });
    });

    if (host === 'Entity') it('treats null as None and preserves the default resolution across scopes', () => {
      const f = fixture(host, destination, { preset: null, opacity: 65 }, { preset: 'warm' });
      const state = f.state();
      expect(state).toMatchObject({ presetReference: null, presetInherited: false, paint: { opacity: 65 } });
      expect(state.presetOptions).not.toContainEqual({ value: '', label: '(empty name) (unavailable)' });
      expect(state.sources.opacity).toBe('Local');
      const normalized = normalizeCardConfig(f.config());
      const prepared = preparePaintState(createPaintInventory(normalized), registry);
      const runtime = prepared.scopes.get(normalized.entities[0]).records.get(destination.id).paint;
      expect(compilePaint(state.paint, { samplePercent: 50 }).gradient)
        .toBe(compilePaint(runtime, { samplePercent: 50 }).gradient);
      if (destination === BAR_PAINT) {
        expect(state.paint.fill_style).toBe('bands');
        expect(state.paint.segments.map(segment => segment.color)).toEqual(['#4CAF50', '#FF9800', '#F44336']);
      } else {
        expect(state.paint).toMatchObject({ fill_style: 'solid', color: themeColor, opacity: 65 });
      }
    });

    if (host === 'Entity') it('resolves the parent preset before local overrides and identifies genuine inheritance', () => {
      const f = fixture(host, destination, { opacity: 60 }, { preset: 'warm' });
      expect(f.state().paint).toMatchObject({ fill_style: 'gradient', opacity: 60, color: '#112233' });
      expect(f.state().sources.color).toBe('Inherited');
      expect(f.state().sources.opacity).toBe('Override');
      selectDestinationPreset(f.context, f.scope, destination, 'warm', { confirm: () => true });
      expect(f.paint()).toEqual({ preset: 'warm' });
      expect(f.events).toHaveLength(1);
      resetDestinationPaint(f.context, f.scope, destination);
      expect(f.state()).toMatchObject({ inherited: true, paint: { opacity: 35 } });
    });

    if (host === 'Entity') it('tracks Card preset changes through Inherited, None and explicit named selection', () => {
      const f = fixture(host, destination, { preset: 'cool', color: '#aabbcc', opacity: 65 }, { preset: 'warm' });
      selectDestinationPreset(f.context, f.scope, destination, INHERITED_PAINT_PRESET_VALUE);
      expect(f.paint()).toEqual({ color: '#aabbcc', opacity: 65 });
      expect(f.state()).toMatchObject({ presetInherited: true, presetReference: 'warm',
        paint: { fill_style: 'gradient', color: '#aabbcc', opacity: 65 } });

      f.context.mutate({ type: 'card' }, target => setPathValue(target, destination.path, { preset: 'cool' }));
      expect(f.state()).toMatchObject({ presetInherited: true, presetReference: 'cool',
        paint: { fill_style: 'solid', color: '#aabbcc', opacity: 65 } });

      selectDestinationPreset(f.context, f.scope, destination, '');
      expect(f.paint()).toEqual({ color: '#aabbcc', opacity: 65, preset: null });
      f.context.mutate({ type: 'card' }, target => setPathValue(target, destination.path, { preset: 'warm' }));
      expect(f.state()).toMatchObject({ presetInherited: false, presetReference: null,
        paint: { fill_style: destination === BAR_PAINT ? 'bands' : 'solid', color: '#aabbcc', opacity: 65 } });

      selectDestinationPreset(f.context, f.scope, destination, 'warm', { confirm: () => true });
      expect(f.paint()).toEqual({ preset: 'warm' });
      f.context.mutate({ type: 'card' }, target => setPathValue(target, destination.path, { preset: 'cool' }));
      expect(f.state()).toMatchObject({ presetInherited: false, presetReference: 'warm',
        paint: { fill_style: 'gradient', color: '#112233', opacity: 35 } });
    });

    if (destination !== BAR_PAINT) {
      it('distinguishes omission, null, empty, property clear, disable and reset', () => {
        const f = fixture(host, destination);
        expect(f.state()).toMatchObject({ enabled: false, resetDisabled: true });
        setDestinationEnabled(f.context, f.scope, destination, true);
        expect(f.paint()).toEqual({});
        expect(f.state()).toMatchObject({ enabled: true, paint: { fill_style: 'solid', color: themeColor } });
        setDestinationProperty(f.context, f.scope, destination, 'color', '#123456');
        clearDestinationProperty(f.context, f.scope, destination, 'color');
        expect(f.paint()).toEqual({});
        setDestinationEnabled(f.context, f.scope, destination, false);
        expect(f.state()).toMatchObject({ enabled: false, resetDisabled: false });
        resetDestinationPaint(f.context, f.scope, destination);
        expect(f.paint()).toBeUndefined();
        expect(f.state()).toMatchObject({ enabled: false, resetDisabled: true });
      });

      it('does not read ordinary Bar aliases or another Baseline side', () => {
        const f = fixture(host, destination, {});
        f.context.mutate({ type: 'card' }, target => ({ ...target,
          color: 'red', severity: [{ from: 0, to: 100, color: 'pink' }],
          bar: { color: 'green', segments: [{ from: 0, to: 100, color: 'orange' }],
            paint: { fill_style: 'gradient', opacity: 5 } },
        }));
        expect(f.state().paint).toMatchObject({ fill_style: 'solid', color: themeColor, opacity: 100 });
        expect(f.state().paint.segments.map(row => row.color)).toEqual(['#4CAF50', '#FF9800', '#F44336']);
      });

      it('recovers malformed properties independently and paints default recovery for missing presets', () => {
        const f = fixture(host, destination, { preset: 'missing', fill_style: 'gradient', opacity: -1,
          color: 123, gradient_stops: [{ pos: 0, color: '#000000' }, { pos: 100, color: '#ffffff' }] });
        expect(f.state().paint).toMatchObject({ fill_style: 'gradient', opacity: 100, color: themeColor });
        expect(f.state().sources).toMatchObject({ color: 'Default', opacity: 'Default' });
        expect(f.state().overrides.color).toBe(true);
        expect(compilePaint(f.state().paint).gradient).toContain('rgb(255,255,255) 100%');
        const missing = fixture(host, destination, { preset: 'missing' });
        expect(missing.state().paint).toMatchObject({ fill_style: 'solid', color: themeColor, opacity: 100 });
        expect(compilePaint(missing.state().paint).gradient).toContain(themeColor);
      });

      if (host === 'Entity') it('restores matching inherited Paint after disabling, including an inherited disable', () => {
        const f = fixture(host, destination, null, { color: '#abcdef', opacity: 35 });
        expect(f.state()).toMatchObject({ enabled: false, resetDisabled: false });
        resetDestinationPaint(f.context, f.scope, destination);
        expect(f.state()).toMatchObject({ enabled: true, inherited: true, paint: { color: '#abcdef', opacity: 35 } });
        const disabledParent = fixture(host, destination, {}, null);
        expect(disabledParent.state().enabled).toBe(true);
        resetDestinationPaint(disabledParent.context, disabledParent.scope, destination);
        expect(disabledParent.state().enabled).toBe(false);
      });

      if (host === 'Entity' && destination.aliases?.color?.length) it('does not label disabled inherited legacy properties as effective inheritance', () => {
        const f = fixture(host, destination, {}, null);
        f.context.mutate({ type: 'card' }, target => setPathValue(target, destination.aliases.color[0], '#ff0000'));
        expect(f.state().paint.color).toBe(themeColor);
        expect(f.state().sources.color).toBe('Default');
      });
    }
  });
}

for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) for (const host of ['Card', 'Entity', 'Feature']) {
  it(`classifies every ${host}/${destination.id} property by provenance, not default equality`, () => {
    const complete = { fill_style: 'gradient', color: '#123456', solid_fill: false, opacity: 100,
      segments: [{ from: '0%', to: '100%', color: '#123456' }],
      gradient_stops: [{ pos: 0, color: '#4CAF50' }, { pos: 50, color: '#FF9800' }, { pos: 100, color: '#F44336' }] };
    const f = fixture(host, destination, {});
    f.context.paintPresetRegistry = { status: 'ready', presets: { complete } };
    const state = () => getDestinationEditorState(f.context, f.scope, destination);
    const properties = Object.keys(complete);
    expect(properties.map(key => state().sources[key])).toEqual(properties.map(() => 'Default'));
    for (const property of properties) setDestinationProperty(f.context, f.scope, destination, property, complete[property]);
    expect(properties.map(key => state().sources[key])).toEqual(properties.map(() => 'Local'));
    selectDestinationPreset(f.context, f.scope, destination, 'complete', { confirm: () => true });
    expect(properties.map(key => state().sources[key])).toEqual(properties.map(() => 'Preset'));
    for (const property of properties) setDestinationProperty(f.context, f.scope, destination, property, complete[property]);
    expect(properties.map(key => state().sources[key])).toEqual(properties.map(() => 'Override'));
    for (const property of properties) clearDestinationProperty(f.context, f.scope, destination, property);
    expect(properties.map(key => state().sources[key])).toEqual(properties.map(() => 'Preset'));
    if (host === 'Entity') {
      const inherited = fixture(host, destination, {}, complete);
      expect(properties.map(key => inherited.state().sources[key])).toEqual(properties.map(() => 'Inherited'));
      for (const property of properties) setDestinationProperty(inherited.context, inherited.scope, destination, property, complete[property]);
      expect(properties.map(key => inherited.state().sources[key])).toEqual(properties.map(() => 'Override'));
    }
  });
}

for (const host of ['editor', 'featureEditor']) for (const destination of [BAR_PAINT, ...BASELINE_PAINTS, TARGET_ABOVE_PAINT, TARGET_BELOW_PAINT]) {
  it(`${host}/${destination.id} palette descriptions use resolved sources, including authored default stops`, async () => {
    const classes = loadCardClass({ source: 'src' });
    await classes.editorReady;
    const C = classes[host];
    const editor = new C();
    const scope = { type: 'card' };
    const apply = (paint, presets) => editor.setConfig(setPathValue({ type: 'custom:sensor-bar-card-plus-feature', entity,
      baseline: { at: 50 }, ...(presets ? { preset_library: { paint: presets } } : {}) }, destination.path, paint));
    const sections = editor._paintSections[destination.id];
    apply({ fill_style: 'gradient' });
    expect(sections.segments._getSegmentsSummary(scope)).toBe('Default bands');
    expect(sections.gradientStops._getGradientStopsSummary(scope)).toBe('Default gradient');
    const stops = sections.gradientStops.readRows(scope);
    apply({ fill_style: 'gradient', gradient_stops: stops });
    expect(sections.gradientStops._getGradientStopsSummary(scope)).toBe(`${stops.length} stops`);
    apply({ preset: 'defaults' }, { defaults: { fill_style: 'gradient', gradient_stops: stops } });
    editor._paintPresetRegistry = { status: 'ready', presets: sections.gradientStops.context.read(scope, ['preset_library', 'paint']) };
    expect(sections.gradientStops._getGradientStopsSummary(scope)).toBe(`Preset · ${stops.length} stops`);
  });
}


describe('configuration-time Paint inventory and prepared state', () => {
  const raw = () => ({
    bar: { paint: { preset: 'warm', opacity: 55 } },
    baseline: { above: { paint: { color: '#ff5500', opacity: 35 } } },
    target: { at: 60, when_above: { paint: { color: '#123456' } }, when_below: { paint: { preset: 'cool' } } },
    entities: [{ entity, bar: { paint: { preset: null, color: '#334455' } } }],
  });
  const normalized = () => normalizeCardConfig(raw());

  it('keeps dist editor Paint records and diagnostics consistent with Core across the handoff', async () => {
    // Direct source imports share Symbols and destination objects, masking a split owner in dist.
    const classes = loadCardClass({ source: 'dist' });
    await classes.editorReady;
    const editor = new classes.editor();
    const config = {
      entities: [entity], baseline: { at: 25, above: '#123456' },
      bar: { paint: { preset: 'absent', segments: [
        { from: 0, to: 50, color: 'red' }, { from: 40, to: 90, color: 'blue' },
      ] } },
      target: { at: 35, when_below: { paint: { fill_style: 'invalid' } } },
      stacks: [{ mode: 'actual', components: [{ value: 17 }, { value: 23 }] }],
    };
    editor.setConfig(config);
    editor._paintPresetRegistry = { status: 'ready', presets: {} };
    const { normalized, prepared } = editor._preparedEditorPaint();
    expect(prepared.root.records.get('baseline-above').paint.color).toBe('#123456');
    expect(prepared.diagnostics).toContainEqual(expect.objectContaining({
      code: 'paint_preset_missing', path: 'bar.paint.preset', fallback: 'inherited',
    }));
    const stack = normalized.stacks[0];
    expect(prepared.scopes.get(stack).records.has('stack')).toBe(true);
    expect(prepared.scopes.get(stack.components[0]).records.has('component')).toBe(true);
    const { errors, warnings } = validateNormalizedConfig(normalizeCardConfig(config));
    expect(editor._getValidationDiagnostics()).toEqual([...errors, ...warnings]);
  });

  it('enumerates one entry per destination at Card and Entity scope with authoring paths', () => {
    const { scopes } = createPaintInventory(normalized());
    expect(scopes.map(scope => scope.type)).toEqual(['card', 'entity']);
    expect(scopes.flatMap(scope => scope.destinations.map(entry =>
      `${scope.entity ?? scope.type}:${entry.destination.id}:${entry.runtimePath}`))).toEqual([
      'card:bar:bar',
      'card:baseline-above:baseline.above',
      'card:baseline-below:baseline.below',
      'card:target-above:target.when_above',
      'card:target-below:target.when_below',
      `${entity}:bar:entities.${entity}.bar`,
      `${entity}:baseline-above:entities.${entity}.baseline.above`,
      `${entity}:baseline-below:entities.${entity}.baseline.below`,
      `${entity}:target-above:entities.${entity}.target.when_above`,
      `${entity}:target-below:entities.${entity}.target.when_below`,
    ]);
  });

  it('uses the supplied inventory for demand, static validation and every snapshot', () => {
    const config = normalizeCardConfig({
      ...raw(), target: { when_below: { paint: { preset: 'missing', opacity: -1 } } },
    });
    const inventory = createPaintInventory(config);
    expect(inventory.usesPreset).toBe(true);
    expect(createPaintInventory(normalizeCardConfig({ entities: [{ entity }] })).usesPreset).toBe(false);
    const readTarget = vi.fn(() => { throw Error('re-enumerated normalized destinations'); });
    Object.defineProperty(config, 'target_below', { get: readTarget });
    expect(validateNormalizedConfig(config, inventory).warnings).toContainEqual(expect.objectContaining({
      code: 'paint.invalid_value', path: 'card.target.when_below.paint.opacity',
    }));
    const first = preparePaintState(inventory, registry);
    expect(first.root.records.get('bar').paint).toMatchObject({ fill_style: 'gradient', opacity: 55 });
    expect(first.root.records.get('baseline-above').paint).toMatchObject({ color: '#ff5500', opacity: 35 });
    expect(first.scopes.get(config.entities[0]).records.get('bar').paint).toMatchObject({ color: '#334455', opacity: 55 });
    expect(first.diagnostics).toContainEqual(expect.objectContaining({
      code: 'paint_preset_missing', path: 'target.when_below.paint.preset',
    }));
    const next = preparePaintState(inventory, { status: 'ready', presets: { ...registry.presets, missing: { color: 'green' } } });
    expect(next.root.records.get('target-below').paint.color).toBe('green');
    expect(next.diagnostics).toEqual([]);
    expect(readTarget).not.toHaveBeenCalled();
  });

  it('keeps the Card overlay manual defaults used by the released Entity opt-out', () => {
    for (const destination of [BASELINE_PAINTS[0], TARGET_ABOVE_PAINT]) {
      const f = fixture('Entity', destination, { preset: null }, { preset: 'warm' });
      const config = normalizeCardConfig(f.config());
      const prepared = preparePaintState(createPaintInventory(config), registry);
      const root = prepared.root.records.get(destination.id);
      const child = prepared.scopes.get(config.entities[0]).records.get(destination.id);
      const standard = { fill_style: 'solid', color: themeColor, opacity: 100 };
      expect.soft(root.paint.fill_style, destination.id).toBe('gradient');
      expect.soft(child.paint, destination.id).toMatchObject(standard);
      expect.soft(root.manualPaint, destination.id).toMatchObject(standard);
      expect.soft(root.manualPaint, destination.id).toBe(child.paint);
    }
  });

  it('retains the Card Paint when an Entity Paint has no entity ID', () => {
    const config = normalizeCardConfig({
      bar: { paint: { color: 'red' } }, entities: [{ bar: { paint: { color: 'blue' } } }],
    });
    const prepared = preparePaintState(createPaintInventory(config), registry);
    expect.soft(prepared.root.records.get('bar').paint.color).toBe('red');
    expect.soft(prepared.scopes.get(config.entities[0])?.records.get('bar').paint.color).toBe('blue');
  });

  it('attributes missing local presets to the actual inherited properties without reading the registry again', () => {
    for (const destination of [BAR_PAINT, BASELINE_PAINTS[0], TARGET_ABOVE_PAINT]) {
      const f = fixture('Entity', destination, { preset: 'missing' }, { preset: 'green' });
      const readPreset = vi.fn(() => ({ fill_style: 'solid', color: 'green', opacity: 30 }));
      const snapshot = { status: 'ready', presets: { get green() { return readPreset(); } } };
      f.context.paintPresetRegistry = snapshot;
      const draft = f.state();
      const config = normalizeCardConfig(f.config());
      readPreset.mockClear();
      const prepared = preparePaintState(createPaintInventory(config), snapshot);
      const record = prepared.scopes.get(config.entities[0]).records.get(destination.id);
      const expectedPaint = { color: 'green', opacity: 30 };
      const expectedSources = { color: 'Inherited', opacity: 'Inherited', segments: 'Default' };
      expect.soft(record.paint, destination.id).toMatchObject(expectedPaint);
      expect.soft(draft.paint, destination.id).toMatchObject(expectedPaint);
      expect.soft(readPreset, destination.id).toHaveBeenCalledTimes(1);
      readPreset.mockClear();
      expect.soft(record.provenance, destination.id).toMatchObject(expectedSources);
      expect.soft(record.provenance, destination.id).toMatchObject(expectedSources);
      expect.soft(draft.sources, destination.id).toMatchObject(expectedSources);
      expect.soft(readPreset, destination.id).not.toHaveBeenCalled();
    }

    const f = fixture('Entity', BASELINE_PAINTS[0], { preset: 'missing' });
    f.context.mutate({ type: 'card' }, target => setPathValue(target, ['baseline', 'above'], 'red'));
    const config = normalizeCardConfig(f.config());
    const prepared = preparePaintState(createPaintInventory(config), registry);
    const record = prepared.scopes.get(config.entities[0]).records.get('baseline-above');
    expect.soft(record.paint.color).toBe('red');
    expect.soft(record.provenance.color).toBe('Inherited');
    expect(f.state().sources.color).toBe('Inherited');
  });

  it('does no Paint preparation, preset reads or raw demand scans on readings', async () => {
    const { card: Card, feature: Feature } = loadCardClass();
    const preset = { bar: { paint: { preset: 'warm' } } };
    const card = new Card();
    card._render = () => {}; card._logDiagnostics = () => {};
    card.setConfig({ entities: [{ entity, ...preset }] });
    card.hass = { states: { [entity]: { state: '42', attributes: {} } } };
    card._paintPresetRegistry = registry;
    card._refreshPaintPresetResolutions();
    const cardState = card._paintState;
    const cardResolve = vi.spyOn(card, '_refreshPaintPresetResolutions');
    card.hass = { states: { [entity]: { state: '43', attributes: {} } } };
    expect(cardResolve).not.toHaveBeenCalled();
    expect(card._paintState).toBe(cardState);

    const feature = new Feature();
    feature._render = () => {};
    feature.setConfig({ entity, ...preset });
    const readPreset = vi.fn(() => registry.presets.warm);
    feature._paintPresetRegistry = { status: 'ready', presets: { get warm() { return readPreset(); } } };
    feature.hass = { states: { [entity]: { state: '42', attributes: {} } } };
    await feature.updateComplete;
    const featureState = feature._paintState;
    const watchBarRead = config => {
      const bar = config.bar;
      const read = vi.fn(() => bar);
      Object.defineProperty(config, 'bar', { get: read });
      return read;
    };
    const cardRawPaint = watchBarRead(card._actionConfig.entities[0]);
    const featureRawPaint = watchBarRead(feature._config);
    readPreset.mockClear();
    for (const value of ['44', '45']) {
      const hass = { states: { [entity]: { state: value, attributes: {} } } };
      card.hass = hass;
      feature.hass = hass;
      await feature.updateComplete;
    }
    expect.soft(feature._paintState).toBe(featureState);
    expect.soft(cardResolve).not.toHaveBeenCalled();
    expect.soft(readPreset).not.toHaveBeenCalled();
    expect.soft(cardRawPaint).not.toHaveBeenCalled();
    expect.soft(featureRawPaint).not.toHaveBeenCalled();
    expect(feature._row.numericValue).toBe(45);
  });
});

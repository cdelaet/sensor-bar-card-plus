import { describe, it, expect } from 'vitest';
import { createEditor } from '../support/load-card-class.cjs';

for (const source of ['src', 'dist']) describe(`standalone palette characterization (${source})`, () => {
  it('keeps omitted ends on open, sorts stored rows, and retains incomplete boundary text locally', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ bar: { fill_style: 'bands', segments: [
      { from: 60, color: '#123456', extra: [1, 2] }, { from: 0, to: 60, color: '#abcdef' },
    ] } });
    expect(editor._segmentsSection._getSegmentsValue().map(row => row.from)).toEqual([0, 60]);
    expect(editor._draftConfig.bar.segments[0]).not.toHaveProperty('to');
    editor._segmentsSection._getPaletteSession({ type: 'card' }).setDraft(0, 'from', '-');
    expect(editor._draftConfig.bar.segments.some(row => row.from === '-')).toBe(false);
    expect(editor._segmentsSection._getSegmentBoundaryText({ type: 'card' }, 0, 'from', 0)).toBe('-');
  });
  it('normalizes/sorts gradient commits and keeps drafts on echoed config', async () => {
    const editor = await createEditor({ source });
    editor.setConfig({ entities: [{ entity: 'sensor.a' }], bar: { fill_style: 'gradient', gradient_stops: [
      { pos: '80%', color: ' red ', extra: { keep: true } }, { pos: 0, color: '#abcdef' },
    ] } });
    const root = { type: 'card' }, row = { type: 'entity', index: 0 };
    expect(editor._gradientStopsSection._getGradientStopsValue().map(stop => stop.pos)).toEqual([0, 80]);
    editor._gradientStopsSection._setGradientStopsDraftField(root, 'pos', '90');
    editor._segmentsSection._setSegmentDraftField(row, 'from', '20%');
    editor._render();
    editor.setConfig(editor._draftConfig);
    expect(editor._gradientStopsSection._getPendingAdd(root).pos).toBe('90');
    expect(editor._segmentsSection._getPendingAdd(row).from).toBe('20%');
    editor._gradientStopsSection._commitGradientStopPosEdit(root, 0, '10%');
    expect(editor._draftConfig.bar.paint.gradient_stops).toEqual([
      { pos: 10, color: '#abcdef' }, { pos: 80, color: ' red ', extra: { keep: true } },
    ]);

    // The Card writer sorts the payload, while the mounted stop stays at its editing index.
    const gradient = editor._gradientStopsSection;
    gradient._commitGradientStopPosEdit(root, 0, '95');
    gradient._setGradientStopsDraftField(root, 'pos', '72');
    expect(gradient.readRows(root).map(stop => stop.pos)).toEqual([95, 80]);
    const unrelated = { ...structuredClone(editor._draftConfig), title: 'Updated elsewhere' };
    editor.setConfig(unrelated);
    expect(gradient.readRows(root).map(stop => stop.pos)).toEqual([95, 80]);
    expect(gradient._getPendingAdd(root).pos).toBe('72');
    expect(editor._draftConfig).toEqual(unrelated);
  });

  it('reconciles only changed palettes on external config replacement', async () => {
    const editor = await createEditor({ source });
    const config = { name: 'before', bar: { fill_style: 'bands', segments: [
      { from: 0, to: 50, color: '#123456' }, { from: 50, to: 100, color: '#abcdef' },
    ], gradient_stops: [{ pos: 0, color: '#111111' }, { pos: 100, color: '#eeeeee' }] } };
    editor.setConfig(config);
    const root = { type: 'card' };
    const segments = editor._segmentsSection;
    const gradient = editor._gradientStopsSection;
    const oldSegmentGeneration = segments._getPaletteSession(root).generation;
    const oldGradientGeneration = gradient._getPaletteSession(root).generation;
    segments._getPaletteSession(root).setDraft(0, 'from', 'draft');
    gradient._getPaletteSession(root).setDraft(1, 'pos', 'draft');

    editor.setConfig({ ...structuredClone(config), name: 'after', bar: {
      ...structuredClone(config.bar), segments: [
        { from: 0, to: 30, color: '#123456' }, { from: 30, to: 100, color: '#abcdef' },
      ],
    } });

    expect(segments._getPaletteSession(root).generation).not.toBe(oldSegmentGeneration);
    expect(gradient._getPaletteSession(root).generation).toBe(oldGradientGeneration);
    expect(segments._getSegmentBoundaryText(root, 0, 'from', 0)).toBe('0');
    expect(gradient._getPaletteSession(root).getDraft(1, 'pos')).toBe('draft');
  });

  it('reconciles only the replaced entity palette without emitting config', async () => {
    const editor = await createEditor({ source });
    const config = { bar: { fill_style: 'bands' }, entities: [
      { entity: 'sensor.a', bar: { segments: [{ from: 0, to: 50, color: '#123456' }] } },
      { entity: 'sensor.b', bar: { segments: [{ from: 0, to: 100, color: '#abcdef' }] } },
    ] };
    editor.setConfig(config);
    const segments = editor._segmentsSection;
    const scopes = [{ type: 'card' }, { type: 'entity', index: 0 }, { type: 'entity', index: 1 }];
    const generations = scopes.map(scope => segments._getPaletteSession(scope).generation);
    scopes.forEach((scope, index) => segments._getPaletteSession(scope).setDraft(0, 'from', `draft-${index}`));
    let emissions = 0;
    const emit = editor._emitConfigChanged.bind(editor);
    editor._emitConfigChanged = (...args) => { emissions += 1; return emit(...args); };

    editor.setConfig({ ...structuredClone(config), entities: [
      { entity: 'sensor.a', bar: { segments: [{ from: 0, to: 30, color: '#123456' }, { from: 30, to: 100, color: '#abcdef' }] } },
      structuredClone(config.entities[1]),
    ] });

    const nextGenerations = scopes.map(scope => segments._getPaletteSession(scope).generation);
    expect(nextGenerations[0]).toBe(generations[0]);
    expect(nextGenerations[1]).not.toBe(generations[1]);
    expect(nextGenerations[2]).toBe(generations[2]);
    expect(segments._getSegmentBoundaryText(scopes[0], 0, 'from', 0)).toBe('draft-0');
    expect(segments._getSegmentBoundaryText(scopes[1], 0, 'from', 0)).toBe('0');
    expect(segments._getSegmentBoundaryText(scopes[2], 0, 'from', 0)).toBe('draft-2');
    // A source change for the first Entity also leaves sibling edits alone.
    const changedSource = structuredClone(editor._draftConfig);
    changedSource.entities[0].bar.paint = { preset: 'other' };
    editor.setConfig(changedSource);
    expect(segments._getSegmentBoundaryText(scopes[2], 0, 'from', 0)).toBe('draft-2');
    expect(emissions).toBe(0);
  });
});

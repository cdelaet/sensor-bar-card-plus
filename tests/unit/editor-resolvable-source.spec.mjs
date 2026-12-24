import { BASELINE_PAINTS } from '../../src/view-model/paint-destinations.js';
import { setDestinationProperty } from '../../src/editor/shared/paint-destination.js';
import { describe, expect, it } from 'vitest';
import { readResolvableSourceParts, updateResolvableSourceParts, writeResolvableSourceParts } from '../../src/editor/shared/resolvable-source.js';
import { renderResolvableSourceControls } from '../../src/editor/shared/resolvable-source-controls.js';
import { normalizeStructuredResolvableValue } from '../../src/config/normalize.js';
import { createEditor, loadCardClass } from '../support/load-card-class.cjs';
import { patchFeatureTargetSource, patchFeatureBaselineSource } from '../../src/feature/feature-editor-config.js';
import { patchFeatureTargetField } from '../../src/feature/feature-editor-target.js';
import { patchFeatureBaselineField } from '../../src/feature/feature-editor-needle-baseline.js';

const cardRoot = { type: 'card' };
const cardEntity = { type: 'entity', index: 0 };

const classes = loadCardClass({ source: 'src' });
await classes.editorReady;

function editFeatureReference(config, field, value) {
  const editor = new classes.featureEditor();
  editor.setConfig(config);
  editor._referenceMarkersSection._setGenericMarkerField(cardRoot, 0, `generic-marker-${field}`, value);
  return editor._config;
}

describe('shared resolvable source operations', () => {
  it('authors all Range endpoint pairs without deleting the other source or editing the other endpoint', () => {
    const forms = [
      ['value', '0', { fixed: 0 }], ['value', '75%', { percent: 75 }],
      ['entity', 'sensor.high', { entity: 'sensor.high' }],
      ['attribute', 'high', { entity: { id: 'sensor.high', attribute: 'high' } }],
    ];
    for (const start of forms) for (const end of forms) {
      const editor = new classes.editor();
      editor.disconnectedCallback();
      const row = { start: 'sensor.low', end: { value: 19 }, future: true };
      editor.setConfig({ entities: ['sensor.room'], ranges: [row] });
      const [scope] = editor._rangeScopes(cardRoot);
      for (const [field, [part, value, expected]] of [['start', start], ['end', end]]) {
        if (part === 'attribute') editor._editRangeField(scope, field, 'entity', 'sensor.high');
        editor._editRangeField(scope, field, part, value);
        const preserved = field === 'start'
          ? { entity: 'sensor.low', ...expected } : expected.entity ? { fixed: 19, ...expected } : expected;
        expect(editor._draftConfig.ranges[0]).toEqual({ ...row, [field]: preserved });
        row[field] = preserved;
      }
      editor._editRangeField(scope, 'start', 'value', '101%');
      expect(editor._draftConfig.ranges[0]).toEqual(row);
      editor._editRangeField(scope, 'end', 'value', '12');
      editor._editRangeField(scope, 'end', 'value', '');
      expect(editor._draftConfig.ranges[0]).toEqual({ start: row.start, future: true,
        ...(end[2].entity ? { end: end[2] } : {}) });
      editor._editRangeField(scope, 'start', 'entity', '');
      expect(editor._draftConfig.ranges[0].start).toEqual(start[2].entity ? undefined : start[2]);
    }
  });

  it('keeps Range editing identities through successive renames and an equal-row move', () => {
    const editor = new classes.editor();
    editor.disconnectedCallback();
    const range = name => ({ name, start: 5, end: 15 });
    editor.setConfig({ entities: ['sensor.room'], ranges: [range('Day'), range('Night')] });
    const [day, night] = editor._rangeScopes(cardRoot);
    editor._editRangeField(day, 'name', null, 'Night');
    editor._editRangeField(night, 'name', null, 'Day');
    expect(editor._rangeScopes(cardRoot)).toEqual([day, night]);
    editor._editRangeField(night, 'name', null, 'Night');
    editor._editRangeList(cardRoot, 'down', day.key);
    expect(editor._rangeScopes(cardRoot)).toEqual([night, day]);
    editor._editRangeField(day, 'name', null, 'Morning');
    expect(editor._draftConfig.ranges).toEqual([range('Night'), range('Morning')]);
  });

  it('adds an outline and seeds only a missing Needle without changing Bar Paint or inherited Ranges', () => {
    const added = { start: '25%', end: '75%', paint: { opacity: 0 } };
    const needle = { show: true, fill_extent: 'value' };
    const add = (config, scope) => {
      const editor = new classes.editor();
      editor.disconnectedCallback();
      editor.setConfig(config);
      editor._editRangeList(scope, 'add');
      return editor._draftConfig;
    };
    for (const settings of [{ bar: { needle: false } }, { bar: { needle: true } }, { bar: { needle: { color: 'red' } } },
      { bar: { paint: { fill_style: 'band_gradient', color: 'green', opacity: 70 }, future: 1 } },
      { bar: { paint: { opacity: 0 } } }, { animated: false }, { color: 'green' }, { severity: [] }]) {
      for (const inherited of [true, false]) {
        const entity = { entity: 'sensor.room', ...(inherited ? {} : settings) };
        const config = { ...(inherited ? settings : {}), entities: [entity] };
        const seeded = scope => settings.bar?.needle !== undefined ? {} : { bar: { ...scope.bar, needle } };
        expect(add(config, cardEntity)).toEqual({ ...config, entities: [{ ...entity, ...seeded(entity), ranges: [added] }] });
        expect(add(config, cardRoot)).toEqual({ ...config, ...seeded(config), ranges: [added] });
      }
    }
    const original = { start: 5, end: 9 };
    for (const inherited of [true, false]) {
      const config = { ...(inherited ? { ranges: [original] } : {}),
        entities: [{ entity: 'sensor.room', ...(inherited ? {} : { ranges: [original] }) }, 'sensor.other'] };
      expect(add(config, cardEntity)).toEqual({ ...config, entities: [
        { entity: 'sensor.room', bar: { needle }, ranges: [original, added] }, 'sensor.other'] });
      expect(add(config, cardRoot)).toEqual({ ...config, ranges: [...(config.ranges ?? []), added] });
    }
    const suppressed = { entities: [{ entity: 'sensor.a', ranges: [] }] };
    expect(add(suppressed, cardRoot)).toEqual({ ...suppressed, ranges: [added] });
    expect(add({ entity: 'sensor.a' }, cardRoot)).toEqual({ entity: 'sensor.a', bar: { needle }, ranges: [added] });
  });

  it('reads scalar, alias, percentage, entity/attribute and unknown source properties', () => {
    expect(readResolvableSourceParts('25%')).toMatchObject({ percent: 25 });
    expect(readResolvableSourceParts(0)).toMatchObject({ fixed: 0 });
    expect(readResolvableSourceParts({ value: 30, entity: { id: 'sensor.room', attribute: 'reading' }, future: { keep: true } }))
      .toEqual({ fixed: 30, entity: 'sensor.room', attribute: 'reading', unknown: { future: { keep: true } } });
  });

  it('switches fixed and percentage Value atomically while preserving Entity and unknown properties', () => {
    const original = { fixed: 25, percent: 40, entity: { id: 'sensor.room', attribute: 'reading' }, future: true };
    const parts = readResolvableSourceParts(original);
    const percent = updateResolvableSourceParts(parts, 'value', '25%');
    expect(percent.valid).toBe(true);
    expect(writeResolvableSourceParts(percent.parts)).toEqual({ entity: { id: 'sensor.room', attribute: 'reading' }, percent: 25, future: true });
    const fixed = updateResolvableSourceParts(percent.parts, 'value', '0');
    expect(writeResolvableSourceParts(fixed.parts)).toEqual({ entity: { id: 'sensor.room', attribute: 'reading' }, fixed: 0, future: true });
    expect(original).toEqual({ fixed: 25, percent: 40, entity: { id: 'sensor.room', attribute: 'reading' }, future: true });
  });

  it('updates and clears Entity/Attribute without dropping fallback or unknown properties', () => {
    const parts = readResolvableSourceParts({ percent: 20, entity: { id: 'sensor.room', attribute: 'reading' }, future: true });
    const changedEntity = updateResolvableSourceParts(parts, 'entity', 'sensor.next');
    expect(writeResolvableSourceParts(changedEntity.parts)).toEqual({ percent: 20, entity: { id: 'sensor.next', attribute: 'reading' }, future: true });
    const changedAttribute = updateResolvableSourceParts(changedEntity.parts, 'attribute', 'temperature');
    expect(writeResolvableSourceParts(changedAttribute.parts)).toEqual({ percent: 20, entity: { id: 'sensor.next', attribute: 'temperature' }, future: true });
    const clearedEntity = updateResolvableSourceParts(changedAttribute.parts, 'entity', '');
    expect(writeResolvableSourceParts(clearedEntity.parts)).toEqual({ percent: 20, future: true });
  });

  it('rejects invalid drafts without altering the saved source parts', () => {
    const parts = readResolvableSourceParts({ fixed: 50, entity: 'sensor.room', future: true });
    const update = updateResolvableSourceParts(parts, 'value', '-');
    expect(update.valid).toBe(false);
    expect(update.parts).toBe(parts);
    expect(writeResolvableSourceParts(parts)).toEqual({ fixed: 50, entity: 'sensor.room', future: true });
  });

  it.each([
    ['unexpected nested Entity property', { entity: { id: 'sensor.invalid', extra: 'keep' }, fixed: 5, future: true }],
    ['top-level sibling Attribute', { entity: 'sensor.invalid', attribute: 'temperature', fixed: 5, future: true }],
  ])('preserves %s as invalid through Value edits and permits explicit Entity replacement', (_name, raw) => {
    expect(normalizeStructuredResolvableValue(raw).entity_invalid).toBe(true);
    const parts = readResolvableSourceParts(raw);
    expect(writeResolvableSourceParts(parts)).toEqual(raw);
    const editedValue = updateResolvableSourceParts(parts, 'value', '25%');
    const preserved = writeResolvableSourceParts(editedValue.parts);
    expect(preserved).toMatchObject({ entity: raw.entity, ...(raw.attribute ? { attribute: raw.attribute } : {}), percent: 25, future: true });
    expect(normalizeStructuredResolvableValue(preserved).entity_invalid).toBe(true);

    const repaired = updateResolvableSourceParts(editedValue.parts, 'entity', 'sensor.replacement');
    const valid = writeResolvableSourceParts(repaired.parts);
    expect(valid).toMatchObject({ entity: 'sensor.replacement', percent: 25, future: true });
    expect(valid).not.toHaveProperty('attribute');
    expect(normalizeStructuredResolvableValue(valid).entity_invalid).toBeUndefined();
  });

  it('reads and retains out-of-range stored percentages while keeping new input validation', () => {
    for (const raw of [{ percent: 101 }, { percent: -1 }, '101%']) {
      const parts = readResolvableSourceParts(raw);
      const expected = raw === '101%' ? 101 : raw.percent;
      expect(parts.percent).toBe(expected);
      const rendered = renderResolvableSourceControls({ source: parts, value: { id: 'value', field: 'value' }, entity: { kind: 'entity', index: 'card' }, attribute: { kind: 'attribute', index: 'card' } });
      expect(rendered).toContain(`value="${expected}%"`);
      const withEntity = updateResolvableSourceParts(parts, 'entity', 'sensor.room');
      expect(writeResolvableSourceParts(withEntity.parts)).toMatchObject({ percent: expected, entity: 'sensor.room' });
      const withAttribute = updateResolvableSourceParts(withEntity.parts, 'attribute', 'temperature');
      expect(writeResolvableSourceParts(withAttribute.parts)).toMatchObject({ percent: expected, entity: { id: 'sensor.room', attribute: 'temperature' } });
    }
    const invalid = updateResolvableSourceParts(readResolvableSourceParts({ percent: 10 }), 'value', '101%');
    expect(invalid.valid).toBe(false);
    expect(writeResolvableSourceParts(invalid.parts)).toEqual({ percent: 10 });
  });
});

describe('shared source preservation through editor adapters', () => {

  it.each([['target', patchFeatureTargetSource], ['baseline', patchFeatureBaselineSource]])(
    '%s Tile source edits preserve the other authored members', (key, edit) => {
      const config = at => ({ [key]: { at, color: 'red' }, future: true });
      const entity = 'sensor.goal';
      const source = { entity: { id: entity }, future: { keep: true } };
      const bothAliases = config({ ...source, fixed: 0, value: 7, percent: 25 });
      expect.soft(edit(bothAliases, 'value', '')).toEqual(config(source));
      expect.soft(edit(bothAliases, 'value', '0%')).toEqual(config({ ...source, percent: 0 }));
      expect.soft(edit(config({ value: 2, entity }), 'value', '0')).toEqual(config({ value: 0, entity }));
      expect.soft(edit(config(entity), 'value', '')).toEqual(config(entity));
      expect.soft(edit(config(entity), 'value', '0')).toEqual(config({ entity, fixed: 0 }));
      expect.soft(edit(config('12.5'), 'entity', '')).toEqual(config('12.5'));
      expect.soft(edit(config('12.5'), 'entity', entity)).toEqual(config({ fixed: 12.5, entity }));
      expect.soft(edit(config({ percent: '0%', entity }), 'entity', '')).toEqual(config({ percent: '0%' }));
      expect.soft(edit(bothAliases, 'fixed', '')).toEqual(config({ ...source, percent: 25 }));
      for (const empty of [null, {}]) expect.soft(edit(config(empty), 'value', '')).toEqual(config(empty));
    });

  it('clears a legacy Target fallback independently of its alias and preserves a legacy Baseline Entity', () => {
    const alias = { target_entity: 'sensor.unknown', future: true };
    for (const target of [0, 12.5, '0', '12.5']) {
      const original = { ...alias, target };
      expect.soft(patchFeatureTargetSource(original, 'value', '')).toEqual(alias);
      expect.soft(patchFeatureTargetSource(original, 'entity', '')).toEqual({ target, future: true });
    }
    const original = { baseline: 'sensor.origin', future: true };
    expect.soft(patchFeatureBaselineSource(original, 'value', '')).toEqual(original);
    expect.soft(patchFeatureBaselineSource({ baseline: '12.5' }, 'entity', 'sensor.origin'))
      .toEqual({ baseline: { at: { fixed: 12.5, entity: 'sensor.origin' } } });
  });

  const cases = [
    { name: 'Target', rawConfig: raw => ({ target: { at: raw } }), get: config => config.target.at,
      cardValue: (editor, scope) => editor._targetSection._setTargetResolvablePart(scope, 'value', '25%'),
      cardInvalidValue: (editor, scope) => editor._targetSection._setTargetResolvablePart(scope, 'value', '101%'),
      cardEntity: (editor, scope) => editor._targetSection._setTargetResolvablePart(scope, 'entity', 'sensor.replacement'),
      cardPresentation: (editor, scope) => editor._targetSection._setTargetShape(scope, 'diamond'),
      featureValue: (config, rawValue) => patchFeatureTargetSource(config, 'value', rawValue),
      featureInvalidValue: config => patchFeatureTargetSource(config, 'value', '101%'),
      featureEntity: config => patchFeatureTargetSource(config, 'entity', 'sensor.replacement'),
      featurePresentation: config => patchFeatureTargetField(config, { path: ['shape'], value: 'diamond' }),
      cardAttribute: (editor, scope) => editor._targetSection._setTargetResolvablePart(scope, 'attribute', 'temperature'),
      featureAttribute: config => patchFeatureTargetSource(config, 'attribute', 'temperature'),
    },
    { name: 'Baseline', rawConfig: raw => ({ baseline: { at: raw } }), get: config => config.baseline.at,
      cardValue: (editor, scope) => editor._baselineSection._setBaselineResolvablePart(scope, 'value', '25%'),
      cardInvalidValue: (editor, scope) => editor._baselineSection._setBaselineResolvablePart(scope, 'value', '101%'),
      cardEntity: (editor, scope) => editor._baselineSection._setBaselineResolvablePart(scope, 'entity', 'sensor.replacement'),
      cardPresentation: (editor, scope) => setDestinationProperty(editor._createSectionContext(), scope, BASELINE_PAINTS[0], 'color', 'red'),
      featureValue: (config, rawValue) => patchFeatureBaselineSource(config, 'value', rawValue),
      featureInvalidValue: config => patchFeatureBaselineSource(config, 'value', '101%'),
      featureEntity: config => patchFeatureBaselineSource(config, 'entity', 'sensor.replacement'),
      featurePresentation: config => patchFeatureBaselineField(config, { path: ['above', 'color'], value: 'red' }),
      cardAttribute: (editor, scope) => editor._baselineSection._setBaselineResolvablePart(scope, 'attribute', 'temperature'),
      featureAttribute: config => patchFeatureBaselineSource(config, 'attribute', 'temperature'),
    },
    { name: 'Reference Marker', rawConfig: raw => ({ markers: [{ at: raw }] }), get: config => config.markers[0].at,
      cardValue: (editor, scope) => editor._referenceMarkersSection._setGenericMarkerField(scope, 0, 'generic-marker-fixed', '25%'),
      cardInvalidValue: (editor, scope) => editor._referenceMarkersSection._setGenericMarkerField(scope, 0, 'generic-marker-fixed', '101%'),
      cardEntity: (editor, scope) => editor._referenceMarkersSection._setGenericMarkerField(scope, 0, 'generic-marker-entity', 'sensor.replacement'),
      cardPresentation: (editor, scope) => editor._referenceMarkersSection._setGenericMarkerField(scope, 0, 'generic-marker-shape', 'diamond'),
      featureValue: (config, rawValue) => editFeatureReference(config, 'fixed', rawValue),
      featureInvalidValue: config => editFeatureReference(config, 'fixed', '101%'),
      featureEntity: config => editFeatureReference(config, 'entity', 'sensor.replacement'),
      featurePresentation: config => editFeatureReference(config, 'shape', 'diamond'),
      cardAttribute: (editor, scope) => editor._referenceMarkersSection._setGenericMarkerField(scope, 0, 'generic-marker-attribute', 'temperature'),
      featureAttribute: config => editFeatureReference(config, 'attribute', 'temperature'),
    },
  ];

  for (const item of cases) {
    for (const [invalidName, raw] of [
      ['nested extra', { entity: { id: 'sensor.invalid', extra: 'keep' }, fixed: 5, future: { retain: true } }],
      ['sibling attribute', { entity: 'sensor.invalid', attribute: 'temperature', fixed: 5, future: { retain: true } }],
    ]) {
      it(`${item.name} Card root and entity preserve ${invalidName} through Value/presentation edits and allow explicit replacement`, async () => {
        for (const source of ['src', 'dist']) for (const scope of [cardRoot, cardEntity]) {
          const config = item.rawConfig(raw);
          if (scope.type === 'entity') config.entities = [{ entity: 'sensor.row', ...item.rawConfig(raw) }];
          const editor = await createEditor({ source });
          editor.setConfig(config);
          item.cardValue(editor, scope);
          let at = scope.type === 'card' ? item.get(editor._draftConfig) : item.get(editor._draftConfig.entities[0]);
          expect(at).toMatchObject({ entity: raw.entity, ...(raw.attribute ? { attribute: raw.attribute } : {}), percent: 25, future: raw.future });
          expect(at).not.toHaveProperty('fixed');
          expect(normalizeStructuredResolvableValue(at).entity_invalid).toBe(true);
          item.cardPresentation(editor, scope);
          at = scope.type === 'card' ? item.get(editor._draftConfig) : item.get(editor._draftConfig.entities[0]);
          expect(normalizeStructuredResolvableValue(at).entity_invalid).toBe(true);
          expect(at.future).toEqual(raw.future);
          item.cardEntity(editor, scope);
          at = scope.type === 'card' ? item.get(editor._draftConfig) : item.get(editor._draftConfig.entities[0]);
          expect(normalizeStructuredResolvableValue(at).entity_invalid).toBeUndefined();
          expect(at.entity).toEqual('sensor.replacement');
          expect(at.future).toEqual(raw.future);
        }
      });

      it(`${item.name} Feature preserves ${invalidName} through Value/presentation edits and permits explicit repair`, () => {
        const config = item.rawConfig(raw);
        const valueEdited = item.featureValue(config, '25%');
        const sourceAfterValue = item.get(valueEdited);
        expect(normalizeStructuredResolvableValue(sourceAfterValue).entity_invalid).toBe(true);
        const presentationEdited = item.featurePresentation(valueEdited);
        const sourceAfterPresentation = item.get(presentationEdited);
        expect(normalizeStructuredResolvableValue(sourceAfterPresentation).entity_invalid).toBe(true);
        expect(sourceAfterPresentation.future).toEqual(raw.future);
        const repaired = item.featureEntity(presentationEdited);
        expect(normalizeStructuredResolvableValue(item.get(repaired)).entity_invalid).toBeUndefined();
        expect(item.get(repaired).entity).toBe('sensor.replacement');
        expect(item.get(repaired).future).toEqual(raw.future);
      });
    }

    it(`${item.name} rejects a new out-of-range percentage without replacing the saved fallback`, async () => {
      const raw = { entity: { id: 'sensor.room', attribute: 'temperature' }, fixed: 5, future: true };
      for (const scope of [cardRoot, cardEntity]) {
        const config = item.rawConfig(raw);
        if (scope.type === 'entity') config.entities = [{ entity: 'sensor.row', ...item.rawConfig(raw) }];
        for (const source of ['src', 'dist']) {
          const editor = await createEditor({ source }); editor.setConfig(config);
          const before = scope.type === 'card' ? item.get(editor._draftConfig) : item.get(editor._draftConfig.entities[0]);
          item.cardInvalidValue(editor, scope);
          const after = scope.type === 'card' ? item.get(editor._draftConfig) : item.get(editor._draftConfig.entities[0]);
          expect(after).toEqual(before);
        }
      }
      const featureConfig = item.rawConfig(raw);
      expect(item.featureInvalidValue(featureConfig)).toEqual(featureConfig);
    });

    it(`${item.name} retains 101 and -1 percentage fallbacks through Entity/Attribute edits in Card and Feature`, async () => {
      for (const percent of [101, -1]) {
        for (const scope of [cardRoot, cardEntity]) {
          const raw = { entity: 'sensor.room', percent, future: true };
          const config = item.rawConfig(raw);
          if (scope.type === 'entity') config.entities = [{ entity: 'sensor.row', ...item.rawConfig(raw) }];
          const editor = await createEditor({ source: 'dist' }); editor.setConfig(config);
          item.cardEntity(editor, scope);
          const hostConfig = scope.type === 'card' ? editor._draftConfig : editor._draftConfig.entities[0];
          expect(item.get(hostConfig).percent).toBe(percent);
          const attributeEdited = item.rawConfig(raw);
          const featureEdited = item.featureEntity(attributeEdited);
          expect(item.get(featureEdited).percent).toBe(percent);
          const featureAttributeEdited = item.featureAttribute(featureEdited);
          expect(item.get(featureAttributeEdited).percent).toBe(percent);
          item.cardAttribute(editor, scope);
          expect(item.get(scope.type === 'card' ? editor._draftConfig : editor._draftConfig.entities[0]).percent).toBe(percent);
        }
      }
      for (const scope of [cardRoot, cardEntity]) {
        const config = item.rawConfig('101%');
        if (scope.type === 'entity') config.entities = [{ entity: 'sensor.row', ...item.rawConfig('101%') }];
        const editor = await createEditor({ source: 'dist' }); editor.setConfig(config);
        item.cardEntity(editor, scope);
        const hostConfig = scope.type === 'card' ? editor._draftConfig : editor._draftConfig.entities[0];
        expect(item.get(hostConfig).percent).toBe(101);
        const featureEdited = item.featureEntity(item.rawConfig('101%'));
        expect(item.get(featureEdited).percent).toBe(101);
        const featureAttributeEdited = item.featureAttribute(featureEdited);
        expect(item.get(featureAttributeEdited).percent).toBe(101);
        item.cardAttribute(editor, scope);
        expect(item.get(scope.type === 'card' ? editor._draftConfig : editor._draftConfig.entities[0]).percent).toBe(101);
      }
    });
  }
});

describe('shared resolvable source controls', () => {
  it.each([
    ['Target Card', { field: 'target-value' }, { kind: 'target-entity-source', index: 'card' }, { kind: 'target-attribute', index: 'card' }],
    ['Target entity', { kind: 'entity-target-value', index: 0 }, { kind: 'entity-target-entity-source', index: 0 }, { kind: 'entity-target-attribute', index: 0 }],
    ['Baseline Card Feature', { field: 'baseline-value' }, { kind: 'baseline-entity-source', index: 'card' }, { kind: 'baseline-attribute', index: 'card' }],
    ['Reference Marker', { kind: 'generic-marker-fixed', index: 'card', extraDataset: { 'scope-type': 'card', 'marker-index': 0 } }, { kind: 'generic-marker-entity', index: 'card', extraDataset: { 'scope-type': 'card', 'marker-index': 0 } }, { kind: 'generic-marker-attribute', index: 'card', extraDataset: { 'scope-type': 'card', 'marker-index': 0 } }],
  ])('renders the same three source controls for %s', (_name, value, entity, attribute) => {
    const markup = renderResolvableSourceControls({
      source: { entity: 'sensor.room', attribute: 'reading', percent: 25 }, value, entity, attribute,
    });
    expect(markup).toContain('class="field-row resolvable-source-value"');
    expect(markup).toContain('data-resolvable-source-value="true"');
    expect(markup).toContain('placeholder="25 or 25%"');
    expect(markup).toContain('value="25%"');
    expect(markup).toContain('class="field-row resolvable-source-entity"');
    expect(markup).toContain('class="field-row resolvable-source-attribute"');
    expect(markup).toContain('sensor.room');
    expect(markup).toContain('reading');
  });
});

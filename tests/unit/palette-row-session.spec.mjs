import { describe, expect, it } from 'vitest';
import { PaletteRowSession } from '../../src/editor/shared/palette-section.js';

describe('PaletteRowSession', () => {
  it('keeps drafts and generation for an unchanged ordered snapshot', () => {
    const rows = [{ pos: 0 }, { pos: 40 }, { pos: 100 }];
    const session = new PaletteRowSession();
    session.reconcile(rows);
    session.setDraft(1, 'pos', '42');
    const generation = session.generation;

    expect(session.reconcile(structuredClone(rows))).toBe(false);
    expect(session.generation).toBe(generation);
    expect(session.getDraft(1, 'pos')).toBe('42');
  });

  it.each([
    ['insertion', [{ pos: 0 }, { pos: 20 }, { pos: 40 }]],
    ['removal', [{ pos: 0 }]],
    ['reordering', [{ pos: 40 }, { pos: 0 }]],
    ['same-count modification', [{ pos: 0 }, { pos: 45 }]],
  ])('ends the session on external %s', (_name, nextRows) => {
    const session = new PaletteRowSession();
    session.reconcile([{ pos: 0 }, { pos: 40 }]);
    session.setDraft(1, 'pos', '42');
    const oldGeneration = session.generation;

    expect(session.reconcile(nextRows)).toBe(true);
    expect(session.generation).not.toBe(oldGeneration);
    expect(session.getDraft(1, 'pos')).toBeUndefined();
  });

  it('records user edits without ending the session', () => {
    const session = new PaletteRowSession();
    session.reconcile([{ pos: 0 }, { pos: 40 }]);
    session.setDraft(1, 'pos', '42');
    const generation = session.generation;
    const edited = [{ pos: 0 }, { pos: 42 }];

    session.record(edited);
    expect(session.reconcile(edited)).toBe(false);
    expect(session.generation).toBe(generation);
    expect(session.getDraft(1, 'pos')).toBe('42');
  });

  it('owns drafts by position and cancels every draft on replacement', () => {
    const session = new PaletteRowSession();
    session.reconcile([{ from: 0 }, { from: 50 }]);
    session.setDraft(0, 'to', '25');
    session.setDraft(1, 'to', '75');
    expect(session.getDraft(0, 'to')).toBe('25');
    expect(session.getDraft(1, 'to')).toBe('75');

    session.reconcile([{ from: 0 }, { from: 25 }, { from: 50 }]);
    expect(session.drafts.size).toBe(0);
  });

  it('allocates a distinct generation when a new scope session starts', () => {
    const first = new PaletteRowSession();
    first.reconcile([{ pos: 0 }]);
    const second = new PaletteRowSession();
    second.reconcile([{ pos: 0 }]);
    expect(second.generation).not.toBe(first.generation);
  });

  it('pins editing rows across a presentation refresh until drafts clear or external sync forces replacement', () => {
    const originalRows = [{ pos: 0, color: '#000000' }, { pos: 40, color: '#222222' }];
    const refreshedRows = [{ pos: 0, color: '#000000' }, { pos: 70, color: '#777777' }];
    const session = new PaletteRowSession();
    session.reconcile(originalRows);
    session.setDraft(1, 'pos', '42');
    const generation = session.generation;

    expect(session.reconcile(refreshedRows, () => true)).toBe(true);
    expect(session.generation).toBe(generation);
    expect(session.getDraft(1, 'pos')).toBe('42');
    expect(session.editingRows()).toEqual(originalRows);

    session.clearDraft(1, 'pos');
    expect(session.editingRows()).toBeNull();
    session.reconcile(refreshedRows);
    session.setDraft(1, 'pos', '71');
    expect(session.editingRows()).toEqual(refreshedRows);
    expect(session.reconcile(originalRows)).toBe(true);
    expect(session.generation).not.toBe(generation);
    expect(session.editingRows()).toBeNull();
  });
});

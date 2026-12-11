import { it, expect } from 'vitest';
import { NumericInputDrafts } from '../../src/editor/shared/editor-numeric-drafts.js';

it('keeps incomplete native entry local and reconciles the next complete value', () => {
  const drafts = new NumericInputDrafts();
  const input = { id: 'scale-min', type: 'number', dataset: { field: 'scale-min', liveClear: 'true' } };
  for (const value of ['-', '.', '-.', '1e', 'NaN', 'Infinity']) {
    input.value = value;
    expect(drafts.handle({ type: 'input', target: input })).toBe(true);
    expect(drafts.values.get(input.id)).toBe(value);
  }
  input.value = '-7.5'; expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  expect(drafts.values.size).toBe(0);
});

it('distinguishes deliberate native blank resets from incomplete drafts and bad input', () => {
  const drafts = new NumericInputDrafts();
  const input = { id: 'scale-min', type: 'number', value: '', dataset: { field: 'scale-min', liveClear: 'true' } };
  expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  expect(drafts.handle({ type: 'change', target: input }, true)).toBe(true);
  expect(drafts.values.has(input.id)).toBe(false);
  expect(drafts.handle({ type: 'change', target: input })).toBe(false);
  input.validity = { badInput: true };
  expect(drafts.handle({ type: 'change', target: input })).toBe(true);
});

it('keeps incomplete Value text local while accepting numeric and percent-suffixed entries', () => {
  const drafts = new NumericInputDrafts();
  const input = { id: 'marker-value', type: 'text', dataset: { liveClear: 'true', resolvableSourceValue: 'true' } };
  for (const value of ['-', '.', '25x', '-1%', '101%']) {
    input.value = value;
    expect(drafts.handle({ type: 'input', target: input })).toBe(true);
    expect(drafts.values.get(input.id)).toBe(value);
  }
  for (const value of ['25', '25%', '0%', '100%']) {
    input.value = value;
    expect(drafts.handle({ type: 'input', target: input })).toBe(false);
    expect(drafts.values.has(input.id)).toBe(false);
  }
  input.value = '';
  expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  expect(drafts.handle({ type: 'change', target: input })).toBe(false);
});

it.each(['entity-target-value', 'entity-baseline-value'])('keeps incomplete %s drafts through config echoes', (kind) => {
  const drafts = new NumericInputDrafts();
  const input = { id: `${kind}-0`, type: 'text', dataset: { kind, liveClear: 'true', resolvableSourceValue: 'true' }, value: '-' };
  expect(drafts.handle({ type: 'input', target: input })).toBe(true);
  const root = { activeElement: input, getElementById: () => input };
  const focusId = drafts.captureFocus(root);
  input.value = 'native incomplete buffer';
  drafts.apply(root);
  expect(input.value).toBe('native incomplete buffer');
  const echoed = { id: input.id, value: '25%', focus: () => {} };
  root.activeElement = null;
  root.getElementById = () => echoed;
  drafts.apply(root, focusId);
  expect(echoed.value).toBe('-');
  input.value = '25%';
  expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  expect(drafts.values.has(input.id)).toBe(false);
});

it('ignores Reference Value change events caused by rendering a focused incomplete draft', () => {
  const drafts = new NumericInputDrafts();
  const input = { id: 'marker-value', type: 'text', value: '', dataset: { liveClear: 'true', resolvableSourceValue: 'true' } };
  drafts.values.set(input.id, '');
  expect(drafts.handle({ type: 'change', target: input }, true)).toBe(true);
  expect(drafts.values.get(input.id)).toBe('');
});

it('uses existing precision/height validation and leaves section-owned drafts alone', () => {
  const drafts = new NumericInputDrafts();
  const input = { id: 'precision', type: 'number', min: '0', step: '1', dataset: { liveClear: 'true' } };
  for (const value of ['-1', '1.5']) { input.value = value; expect(drafts.handle({ type: 'input', target: input })).toBe(true); }
  input.value = '0'; expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  input.min = '24'; input.step = 'any'; input.value = '20'; expect(drafts.handle({ type: 'input', target: input })).toBe(true);
  input.value = '24'; expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  for (const field of ['target-percent', 'baseline-percent', 'gradient-pos', 'entity-gradient-draft-pos']) {
    input.dataset = { field }; input.value = ''; expect(drafts.handle({ type: 'input', target: input })).toBe(false);
  }
});

it('restores owned drafts through DOM replacement, preserves native buffers and resets foreign state', () => {
  const drafts = new NumericInputDrafts();
  let focused;
  const old = { validity: { badInput: true }, id: 'scale-min', type: 'number', dataset: { field: 'scale-min', liveClear: 'true' }, value: '' };
  const root = { activeElement: old, getElementById: () => old };
  drafts.handle({ type: 'input', target: old }); const focusId = drafts.captureFocus(root);
  old.value = 'native bad-input buffer'; drafts.apply(root); expect(old.value).toBe('native bad-input buffer');
  const next = { value: '50', focus: options => { focused = options; } };
  root.activeElement = null; root.getElementById = () => next; drafts.apply(root, focusId);
  expect(next.value).toBe(''); expect(focused).toEqual({ preventScroll: true });
  drafts.reset(); next.value = '90'; drafts.apply(root); expect(next.value).toBe('90');
  old.isConnected = false; expect(drafts.handle({ type: 'change', target: old })).toBe(true);
});

it('retains drafts for temporarily unmounted controls until they are pruned explicitly', () => {
  const drafts = new NumericInputDrafts();
  drafts.values.set('entity-1::entity-0-height', '-');
  drafts.apply({ getElementById: () => null, querySelector: () => null });
  expect(drafts.values.size).toBe(1);
  drafts.pruneMatching(key => key.startsWith('entity-1::'));
  expect(drafts.values.size).toBe(0);
});

it('keys drafts by their owning item so a moved row keeps its incomplete entry', () => {
  const drafts = new NumericInputDrafts();
  const row = { dataset: { itemKey: 'entity-7' } };
  const input = { id: 'entity-2-height', type: 'number', value: '-', dataset: { kind: 'entity-override-height', liveClear: 'true' },
    closest: selector => selector === '[data-item-key]' ? row : null };
  expect(drafts.handle({ type: 'input', target: input })).toBe(true);
  expect([...drafts.values.keys()]).toEqual(['entity-7::height']);
  const moved = { ...input, id: 'entity-0-height', value: '44', closest: input.closest };
  drafts.apply({ activeElement: null, querySelectorAll: () => [moved] });
  expect(moved.value).toBe('-');
});

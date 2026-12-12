import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { type RowSelectionChangeDetails, type UseRowSelectionOptions, useRowSelection } from './use-row-selection';

type Row = { id: string; disabled?: boolean; isBlurred?: boolean };
const a = { id: 'a' };
const b = { id: 'b' };
const c = { id: 'c' };
const blocked = { id: 'blocked', disabled: true };
const blurred = { id: '', isBlurred: true };
const rows = [a, b, c, blocked, blurred];

const options: UseRowSelectionOptions<Row> = {
  rows,
  getRowId: (row) => row.id,
  canSelectRow: (row) => !row.disabled && !row.isBlurred,
};

const setup = (overrides: Partial<UseRowSelectionOptions<Row>> = {}) =>
  renderHook((props: UseRowSelectionOptions<Row>) => useRowSelection(props), {
    initialProps: { ...options, ...overrides },
  });

describe('useRowSelection', () => {
  it('initializes by stable key and keeps selection when rows reorder or are replaced', () => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({ defaultSelectedIds: ['b', 'b'], onSelectedIdsChange });

    expect(result.current.selectedIds).toEqual(['b']);
    expect(result.current.isSelected('b')).toBe(true);
    rerender({ ...options, rows: [{ ...c }, { ...b }, { ...a }], defaultSelectedIds: ['a'], onSelectedIdsChange });
    expect(result.current.selectedIds).toEqual(['b']);
    expect(result.current.isSelected('a')).toBe(false);
    expect(onSelectedIdsChange).not.toHaveBeenCalled();
  });

  it('composes multiple uncontrolled requests in one React batch', () => {
    const onSelectedIdsChange = vi.fn();
    const { result } = setup({ onSelectedIdsChange });

    act(() => {
      expect(result.current.toggleRow('a')).toBe(true);
      expect(result.current.toggleRow('b', true)).toBe(true);
      expect(result.current.toggleRow('a', true)).toBe(false);
      expect(result.current.toggleRow('a', false)).toBe(true);
    });

    expect(result.current.selectedIds).toEqual(['b']);
    expect(onSelectedIdsChange.mock.calls.map(([ids]) => ids)).toEqual([['a'], ['a', 'b'], ['b']]);
    expect(onSelectedIdsChange).toHaveBeenLastCalledWith(
      ['b'],
      expect.objectContaining({ reason: 'imperative', scope: 'row', rowId: 'a', source: 'programmatic' }),
    );
  });

  it('derives header state from the page and keeps off-page selections during a page change', () => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({
      pageRows: [a, blocked, blurred, { id: 'unknown' }],
      onSelectedIdsChange,
    });

    act(() => {
      result.current.toggleAllOnPage();
    });
    expect(result.current.selectedIds).toEqual(['a']);
    expect(result.current.headerState).toEqual({ checked: true, indeterminate: false, disabled: false });

    rerender({ ...options, pageRows: [{ ...a }, { ...b }], onSelectedIdsChange });
    expect(result.current.headerState.indeterminate).toBe(true);
    const click = new MouseEvent('click');
    act(() => {
      result.current.toggleAll(true, { event: click, source: 'mouse' });
    });
    expect(result.current.selectedIds).toEqual(['a', 'b', 'c']);
    expect(result.current.headerState.checked).toBe(true);
    expect(onSelectedIdsChange).toHaveBeenLastCalledWith(
      ['a', 'b', 'c'],
      expect.objectContaining({ scope: 'all', reason: 'press', source: 'mouse', event: click }),
    );

    act(() => {
      result.current.toggleAllOnPage();
    });
    expect(result.current.selectedIds).toEqual(['c']);
  });

  it('disables empty scopes and retains selections from unloaded rows without counting them', () => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({
      rows: [a, blocked],
      pageRows: [blocked],
      defaultSelectedIds: ['c'],
      onSelectedIdsChange,
    });

    expect(result.current.headerState).toEqual({ checked: false, indeterminate: false, disabled: true });
    expect(result.current.isSelectable('blocked')).toBe(false);
    expect(result.current.isSelectable('c')).toBe(false);
    act(() => {
      expect(result.current.toggleRow('blocked', true)).toBe(false);
      expect(result.current.toggleRow('c', false)).toBe(false);
      expect(result.current.toggleAllOnPage(true)).toBe(false);
    });
    expect(onSelectedIdsChange).not.toHaveBeenCalled();

    act(() => {
      result.current.toggleAll(true);
    });
    expect(result.current.selectedIds).toEqual(['c', 'a']);
    act(() => {
      result.current.toggleAll(false);
    });
    expect(result.current.selectedIds).toEqual(['c']);
    rerender({ ...options, rows: [c], onSelectedIdsChange });
    expect(result.current.headerState.checked).toBe(true);
  });

  it.each([
    ['disabled', 'toggleAllOnPage', 'page'],
    ['isBlurred', 'toggleAll', 'all'],
  ] as const)('drops a selected %s row from a %s request', (flag, toggle, scope) => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({ rows: [a, b], onSelectedIdsChange });
    act(() => { result.current.toggleRow('a', true); });
    expect(result.current.selectedIds).toEqual(['a']);

    rerender({ ...options, rows: [{ ...a, [flag]: true }, b], onSelectedIdsChange });
    expect(result.current.headerState.checked).toBe(false);
    expect(onSelectedIdsChange).toHaveBeenCalledTimes(1);

    act(() => { expect(result.current[toggle](true)).toBe(true); });
    expect(onSelectedIdsChange).toHaveBeenLastCalledWith(['b'], expect.objectContaining({ scope }));
    expect(result.current.selectedIds).toEqual(['b']);
  });

  it('keeps absent server-page IDs and leaves controlled state alone until a request', () => {
    const selectedIds = Object.freeze(['a', 'other-page']);
    const onSelectedIdsChange = vi.fn();
    const { result } = setup({ rows: [{ ...a, disabled: true }, b], selectedIds, onSelectedIdsChange });

    expect(result.current.isSelectable('a')).toBe(false);
    expect(result.current.isSelected('a')).toBe(false);
    expect(result.current.selectedIds).toEqual(['other-page']);
    expect(result.current.headerState.checked).toBe(false);
    expect(onSelectedIdsChange).not.toHaveBeenCalled();

    act(() => { result.current.toggleRow('b', true); });
    expect(onSelectedIdsChange).toHaveBeenCalledExactlyOnceWith(
      ['other-page', 'b'],
      expect.objectContaining({ scope: 'row', rowId: 'b' }),
    );
    expect(result.current.isSelected('b')).toBe(false);
    expect(selectedIds).toEqual(['a', 'other-page']);
  });

  it('retains a selection from the previous server page in a new page request', () => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({ rows: [a], defaultSelectedIds: ['a'], onSelectedIdsChange });
    rerender({ ...options, rows: [b], onSelectedIdsChange });

    expect(result.current.headerState.checked).toBe(false);
    act(() => { result.current.toggleAllOnPage(true); });
    expect(onSelectedIdsChange).toHaveBeenCalledExactlyOnceWith(['a', 'b'], expect.objectContaining({ scope: 'page' }));
  });

  it('uses the controlled value even when empty and waits for the caller to publish a change', () => {
    const selectedIds: readonly string[] = Object.freeze([]);
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({ selectedIds, defaultSelectedIds: ['c'], onSelectedIdsChange });

    act(() => {
      result.current.toggleRow('a', true);
    });
    expect(result.current.selectedIds).toEqual([]);
    expect(onSelectedIdsChange).toHaveBeenCalledExactlyOnceWith(
      ['a'],
      expect.objectContaining({ scope: 'row', rowId: 'a', canceled: false }),
    );

    rerender({ ...options, selectedIds: ['a'], onSelectedIdsChange });
    expect(result.current.selectedIds).toEqual(['a']);
    expect(onSelectedIdsChange).toHaveBeenCalledTimes(1);
    act(() => {
      result.current.clear();
    });
    expect(result.current.selectedIds).toEqual(['a']);
    expect(onSelectedIdsChange).toHaveBeenLastCalledWith([], expect.objectContaining({ scope: 'clear' }));
    expect(selectedIds).toEqual([]);
  });

  it('clears the whole selection, including ids outside a filter or the loaded data', () => {
    const onSelectedIdsChange = vi.fn();
    const { result, rerender } = setup({ defaultSelectedIds: ['a', 'c', 'unloaded'], onSelectedIdsChange });

    rerender({ ...options, rows: [b], onSelectedIdsChange });
    expect(result.current.selectedIds).toEqual(['a', 'c', 'unloaded']);
    expect(result.current.headerState.checked).toBe(false);
    expect(onSelectedIdsChange).not.toHaveBeenCalled();

    act(() => {
      expect(result.current.clear()).toBe(true);
    });
    expect(result.current.selectedIds).toEqual([]);
    expect(onSelectedIdsChange).toHaveBeenCalledExactlyOnceWith(
      [],
      expect.objectContaining({ reason: 'imperative', scope: 'clear' }),
    );
  });

  it('throws in development for duplicate or invalid keys on selectable rows', () => {
    expect(() => setup({ rows: [a, { ...a }] })).toThrow(/duplicate row id/i);
    expect(() => setup({ rows: [{ id: ' ' }] })).toThrow(/non-empty string/i);
    const invalidId = ((row: Row) => Number(row.id)) as unknown as (row: Row) => string;
    expect(() => setup({ getRowId: invalidId })).toThrow(/non-empty string/i);
  });

  it('keeps invalid and ambiguous keys out of selection in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    try {
      const bad = { id: '' };
      const { result } = setup({ rows: [a, { ...a }, b, bad] });
      expect(result.current.isSelectable('a')).toBe(false);
      expect(result.current.isSelectable('')).toBe(false);
      act(() => {
        result.current.toggleAllOnPage(true);
      });
      expect(result.current.selectedIds).toEqual(['b']);
      expect(result.current.headerState.checked).toBe(true);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('honors canceled row and page requests and preserves the invoking checkbox source', () => {
    const onSelectedIdsChange = vi.fn((_ids: readonly string[], details: RowSelectionChangeDetails) =>
      details.cancel(),
    );
    const { result } = setup({ pageRows: [a, b], defaultSelectedIds: ['a'], onSelectedIdsChange });
    const event = new MouseEvent('click', { detail: 0 });
    const interaction = { event, source: 'keyboard' as const };

    act(() => {
      expect(result.current.toggleRow('a', false, interaction)).toBe(false);
      expect(result.current.toggleAllOnPage(true, interaction)).toBe(false);
      expect(result.current.clear()).toBe(false);
    });

    expect(result.current.selectedIds).toEqual(['a']);
    expect(result.current.headerState.indeterminate).toBe(true);
    expect(onSelectedIdsChange).toHaveBeenNthCalledWith(
      1,
      [],
      expect.objectContaining({ reason: 'press', source: 'keyboard', event, scope: 'row', canceled: true }),
    );
    expect(onSelectedIdsChange).toHaveBeenNthCalledWith(
      2,
      ['a', 'b'],
      expect.objectContaining({ reason: 'press', source: 'keyboard', event, scope: 'page', canceled: true }),
    );
    expect(onSelectedIdsChange).toHaveBeenNthCalledWith(
      3,
      [],
      expect.objectContaining({ reason: 'imperative', scope: 'clear', canceled: true }),
    );
  });
});

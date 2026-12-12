import { useMemo, useRef, useState } from 'react';
import {
  type ChangeDetails,
  createChangeDetails,
  type ValueChangeHandler,
} from '../../../primitives/core/change-details';
import { isDevBuild } from '../dev-build';

type RowSelectionTarget = { scope: 'row'; rowId: string } | { scope: 'page' | 'all' | 'clear' };

export type RowSelectionChangeDetails = ChangeDetails<'press' | 'imperative'> & RowSelectionTarget;

export interface RowSelectionOptions<Row> {
  /** A key unique in the dataset that stays the same through sorting, filtering and paging. */
  getRowId: (row: Row) => string;
  canSelectRow?: (row: Row) => boolean;
  /** An empty array is controlled. Leave it undefined for local selection state. */
  selectedIds?: readonly string[];
  defaultSelectedIds?: readonly string[];
  onSelectedIdsChange?: ValueChangeHandler<readonly string[], RowSelectionChangeDetails>;
}

export interface UseRowSelectionOptions<Row> extends RowSelectionOptions<Row> {
  /** The available dataset targeted by the all-rows control. */
  rows: readonly Row[];
  /** The visible page after filtering and paging. Omit for an unfiltered, unpaginated dataset. */
  pageRows?: readonly Row[];
}

type RowSelectionInteraction = Pick<ChangeDetails<'press'>, 'event' | 'source'>;

const getHeaderState = (pageIds: ReadonlySet<string>, selected: ReadonlySet<string>) => {
  let count = 0;
  for (const id of pageIds) {
    if (selected.has(id)) count += 1;
  }
  return {
    checked: pageIds.size > 0 && count === pageIds.size,
    indeterminate: count > 0 && count < pageIds.size,
    disabled: pageIds.size === 0,
  };
};

export function useRowSelection<Row>({
  rows,
  pageRows,
  getRowId,
  canSelectRow,
  selectedIds: controlledIds,
  defaultSelectedIds,
  onSelectedIdsChange,
}: UseRowSelectionOptions<Row>) {
  const [uncontrolled, setUncontrolled] = useState(() => new Set(defaultSelectedIds));
  // Several requests can run before React flushes the render. Start each from the last accepted local selection.
  const pendingUncontrolled = useRef(uncontrolled);
  const selected = useMemo(
    () => (controlledIds === undefined ? uncontrolled : new Set(controlledIds)),
    [controlledIds, uncontrolled],
  );
  const selectedIds = useMemo(() => [...selected] as readonly string[], [selected]);

  const { availableIds, pageIds } = useMemo(() => {
    const collect = (view: readonly Row[], within?: ReadonlySet<string>) => {
      const ids = new Set<string>();
      const ambiguous = new Set<string>();
      for (const row of view) {
        if (canSelectRow?.(row) === false) continue;
        const id = getRowId(row);
        if (typeof id !== 'string' || id.trim().length === 0) {
          if (isDevBuild())
            throw new Error('useRowSelection: getRowId must return a non-empty string for each selectable row.');
          continue;
        }
        if ((within && !within.has(id)) || ambiguous.has(id)) continue;
        if (ids.has(id)) {
          if (isDevBuild())
            throw new Error('useRowSelection: getRowId returned a duplicate row id for selectable rows.');
          ids.delete(id);
          ambiguous.add(id);
          continue;
        }
        ids.add(id);
      }
      return ids;
    };
    const availableIds = collect(rows);
    return { availableIds, pageIds: pageRows ? collect(pageRows, availableIds) : availableIds };
  }, [rows, pageRows, getRowId, canSelectRow]);

  const readSelection = () => (controlledIds === undefined ? pendingUncontrolled.current : selected);

  const change = (
    ids: Iterable<string>,
    checked: boolean | undefined,
    target: RowSelectionTarget,
    interaction?: RowSelectionInteraction,
  ) => {
    const current = readSelection();
    const shouldSelect = checked ?? Array.from(ids).some((id) => !current.has(id));
    const next = new Set(current);
    for (const id of ids) {
      if (shouldSelect) next.add(id);
      else next.delete(id);
    }
    if (next.size === current.size) return false;

    const details = Object.assign(
      interaction ? createChangeDetails('press', interaction) : createChangeDetails('imperative'),
      target,
    );
    onSelectedIdsChange?.([...next], details);
    if (details.canceled) return false;

    if (controlledIds === undefined) {
      pendingUncontrolled.current = next;
      setUncontrolled(next);
    }
    return true;
  };

  return {
    selectedIds,
    headerState: getHeaderState(pageIds, selected),
    isSelectable: (id: string) => availableIds.has(id),
    isSelected: (id: string) => selected.has(id),
    toggleRow: (id: string, checked?: boolean, interaction?: RowSelectionInteraction) =>
      availableIds.has(id) && change([id], checked, { scope: 'row', rowId: id }, interaction),
    toggleAllOnPage: (checked?: boolean, interaction?: RowSelectionInteraction) =>
      change(pageIds, checked, { scope: 'page' }, interaction),
    toggleAll: (checked?: boolean, interaction?: RowSelectionInteraction) =>
      change(availableIds, checked, { scope: 'all' }, interaction),
    clear: (interaction?: RowSelectionInteraction) => change(readSelection(), false, { scope: 'clear' }, interaction),
  };
}

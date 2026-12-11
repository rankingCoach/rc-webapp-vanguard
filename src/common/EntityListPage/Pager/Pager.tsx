import styles from './Pager.module.scss';
import { IconNames } from '@vanguard/Icon/IconNames';
import { IconButton } from '@vanguard/IconButton/IconButton';
import { Render } from '@vanguard/Render/Render';
import { Select, type SelectOptionProp } from '@vanguard/Select/Select';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import React from 'react';

export type PagerProps = {
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  /** Disable all controls (e.g. during a refetch). */
  disabled?: boolean;
  /**
   * When true, this is the very first page load — page state isn't known yet.
   * The page-size selector is replaced with a skeleton; the prev/next buttons
   * are hidden. Use `disabled` (not `isLoading`) for subsequent refetches when
   * the controls should remain visible.
   */
  isLoading?: boolean;
  /**
   * When provided and non-empty, renders a "<n> per page" dropdown on the
   * left. `onPageSizeChange` is required for the dropdown to function.
   */
  pageSize?: number;
  pageSizeOptions?: number[];
  onPageSizeChange?: (size: number) => void;
};

/**
 * Simple back/next pager. Deliberately no page numbers, no "Page X of Y", no
 * total — see `usePaginatedList` for the rationale (avoids requiring a server
 * total count). The page-size selector on the left is optional.
 *
 * Layout (three-column grid):
 *   ┌─────────────────┬───┬──────────────────┐
 *   │  N per page ▼   │   │   [ ‹ ] [ › ]    │
 *   └─────────────────┴───┴──────────────────┘
 */
export const Pager = ({
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  disabled,
  isLoading,
  pageSize,
  pageSizeOptions,
  onPageSizeChange,
}: PagerProps) => {
  const hasPageSizeConfig = !!pageSizeOptions && pageSizeOptions.length > 0 && !!onPageSizeChange && !!pageSize;
  const showPageSizeSelect = hasPageSizeConfig && !isLoading;
  const showPageSizeSkeleton = hasPageSizeConfig && !!isLoading;
  const showNavButtons = !isLoading;

  if (!showPageSizeSelect && !showPageSizeSkeleton && !showNavButtons) return null;

  // NOTE on icon naming: Vanguard ships caretLeft and caretRight SVGs with
  // their tips pointing the opposite way of their names. caretRight renders
  // as ◀ (left tip) — so it's the correct icon for "Previous". Verified
  // against dist/icons/Icon-caret-{left,right}.svg path data.
  const prevIcon = IconNames.caretRight;
  const nextIcon = IconNames.caretLeft;

  const pageSizeSelectOptions: SelectOptionProp[] = (pageSizeOptions ?? []).map((n) => ({
    key: String(n),
    value: String(n),
    title: `${n} per page`,
  }));

  return (
    <div className={styles.pager} role="navigation" aria-label="Pagination">
      <div className={styles.left}>
        <Render if={showPageSizeSelect}>
          <div className={styles.pageSizeSelect}>
            <Select
              label={false}
              value={String(pageSize ?? '')}
              options={pageSizeSelectOptions}
              translateOptions={false}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next) && next > 0) onPageSizeChange?.(next);
              }}
            />
          </div>
        </Render>
        <Render if={showPageSizeSkeleton}>
          <div className={styles.pageSizeSelect}>
            <Skeleton type={SkeletonTypes.rectangle} width={140} height={40} borderRadius={6} />
          </div>
        </Render>
      </div>

      <div className={styles.right}>
        <Render if={showNavButtons}>
          <IconButton
            icon={prevIcon}
            isActive={false}
            message="Previous page"
            onClick={onPrev}
            isDisabled={disabled || !hasPrev}
          />
          <IconButton
            icon={nextIcon}
            isActive={false}
            message="Next page"
            onClick={onNext}
            isDisabled={disabled || !hasNext}
          />
        </Render>
      </div>
    </div>
  );
};

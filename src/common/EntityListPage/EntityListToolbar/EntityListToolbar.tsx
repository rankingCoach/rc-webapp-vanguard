import styles from './EntityListToolbar.module.scss';
import { classNames } from '@helpers/classNames';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Input } from '@vanguard/Input/Input';
import { Render } from '@vanguard/Render/Render';
import { Select, type SelectOptionProp } from '@vanguard/Select/Select';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';
import React, { useState } from 'react';
import type { DisplayMode, SortOption, SortState } from '../types';

type EntityListToolbarProps = {
  globalSearch: string;
  onGlobalSearchChange: (value: string) => void;
  sort: SortState;
  onSortChange: (sort: SortState) => void;
  sortOptions: SortOption[];
  displayMode: DisplayMode;
  onDisplayModeChange: (mode: DisplayMode) => void;
  showGridToggle: boolean;
  tableBreakpoint?: 'md' | 'lg';
  searchPlaceholder?: string;
  filters?: React.ReactNode;
  /** Render the global search input. False when the page wires up no global search. Defaults to true. */
  showGlobalSearch?: boolean;
  /** Pin the bar to the top of the surrounding scroll container. See `.toolbarSticky`. */
  sticky?: boolean;
  /** No divider below the bar: the cards layout, where the list below brings its own surfaces. */
  withoutDivider?: boolean;
};

export const EntityListToolbar = (props: EntityListToolbarProps) => {
  const {
    globalSearch,
    onGlobalSearchChange,
    sort,
    onSortChange,
    sortOptions,
    displayMode,
    onDisplayModeChange,
    showGridToggle,
    tableBreakpoint = 'md',
    searchPlaceholder = 'Search',
    filters,
    showGlobalSearch = true,
    sticky,
    withoutDivider,
  } = props;

  const [filtersOpen, setFiltersOpen] = useState(false);

  const showSort = sortOptions.length > 0 && displayMode !== 'table';
  // Don't render an empty toolbar bar (it carries padding + a bottom border) when the page wires up
  // none of: global search, custom filters, sort (grid mode), or the grid/table view toggle.
  if (!showGlobalSearch && !filters && !showSort && !showGridToggle) {
    return null;
  }

  const sortSelectOptions: SelectOptionProp[] = sortOptions.map((opt) => ({
    key: opt.key,
    value: opt.key,
    title: opt.label,
  }));

  return (
    <div
      className={classNames(
        styles.toolbar,
        sticky && styles.toolbarSticky,
        withoutDivider && styles.toolbarWithoutDivider,
      )}
    >
      <div className={styles.row}>
        <Render if={showGlobalSearch || !!filters}>
          <div className={styles.searchWrap}>
            <Render if={showGlobalSearch}>
              <Input
                className={styles.searchInput}
                inputClassName={styles.searchInputField}
                size="small"
                label={false}
                placeholder={searchPlaceholder}
                value={globalSearch}
                onValueChange={(value) => onGlobalSearchChange(value)}
                adornment={
                  <span className={styles.searchAdornment}>
                    <Icon type={IconSize.small} color={'var(--fn-fg-light)'}>
                      {IconNames.search}
                    </Icon>
                  </span>
                }
              />
            </Render>
            <Render if={!!filters}>
              {/* default size, like the sort controls next to it — ButtonSizes.small made it visibly
                  shorter than the search field, the sort select and the direction button */}
              <Button
                size={ButtonSizes.extraLarge}
                type={ButtonTypes.primary}
                icon={IconNames.filter}
                iconPosition="left"
                onClick={() => setFiltersOpen((o) => !o)}
              >
                Filters
              </Button>
            </Render>
          </div>
        </Render>

        <Render if={showSort}>
          <div className={styles.sortControls}>
            <Select
              className={styles.sortSelect}
              label="Sort"
              value={sort.key}
              options={sortSelectOptions}
              // Suppresses the "Optional" label suffix; the sort selector always carries a value.
              required
              onChange={(event) => {
                const newKey = String(event.target.value);
                if (newKey) onSortChange({ ...sort, key: newKey });
              }}
            />
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.extraLarge}
              icon={sort.direction === 'asc' ? IconNames.arrowUp : IconNames.arrowDown}
              onClick={() =>
                onSortChange({
                  ...sort,
                  direction: sort.direction === 'asc' ? 'desc' : 'asc',
                })
              }
            />
          </div>
        </Render>

        <Render if={showGridToggle}>
          <div className={tableBreakpoint === 'lg' ? styles.viewToggleWrapLg : styles.viewToggleWrap}>
            <ToggleButtonGroup
              value={displayMode}
              exclusive
              onValueChange={(mode) => mode && onDisplayModeChange(mode)}
            >
              <ToggleButton value="grid" aria-label={translationService.get('Grid view').value}>
                <Icon type={IconSize.small} color={displayMode === 'grid' ? 'var(--fn-fg)' : 'var(--fn-fg-light)'}>
                  {IconNames.image}
                </Icon>
              </ToggleButton>
              <ToggleButton value="table" aria-label={translationService.get('Table view').value}>
                <Icon type={IconSize.small} color={displayMode === 'table' ? 'var(--fn-fg)' : 'var(--fn-fg-light)'}>
                  {IconNames.bulletList}
                </Icon>
              </ToggleButton>
            </ToggleButtonGroup>
          </div>
        </Render>
      </div>

      <Render if={!!filters}>
        <div className={classNames(styles.filtersPanel, filtersOpen && styles.filtersPanelOpen)}>
          <div className={styles.filtersInner}>
            <div className={styles.filtersInnerPadding}>{filters}</div>
          </div>
        </div>
      </Render>
    </div>
  );
};

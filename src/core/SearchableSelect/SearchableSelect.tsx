import './SearchableSelect.scss';

import { classNames } from '@helpers/classNames';
import { parseColor } from '@helpers/color-helpers';
import { uuidv4 } from '@helpers/generate-uid';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import createFuzzer from '@nozbe/microfuzz';
import { InputBase } from '@vanguard/_internal/InputBase/InputBase';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@vanguard/OverlayStacking/OverlayStackingService';
import { SelectOptionProp } from '@vanguard/Select/Select';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useRef, useState } from 'react';
import { InputAdornment } from '../../primitives/react/TextField/InputAdornment';
import { SelectTextField } from '../../primitives/react/TextField/SelectTextField';

export interface SearchableSelectProps<T extends string, O extends SelectOptionProp<T> = SelectOptionProp<T>> {
  options: O[];
  searchableProps?: (keyof O)[];
  defaultSelected?: T;
  onSelection?: (value: T) => void;
  value?: T;
  elementName?: string;
  displayTotalCountThreshold?: number;
  displaySearchBarMinimumElements?: number;
  startAdornment?: {
    icon: IconNames;
    color?: string;
  };
}

/**
 * Component
 */

const DEFAULT_SEARCHABLE_PROPS: any[] = ['title'];
// Preserve the existing 16 × 16 caret paths while updating one mounted glyph in the open commit.
const CARET_UP = 'M3 9.29163L4.41667 10.7083L8 7.12496L11.5833 10.7083L13 9.29163L8 4.29163L3 9.29163Z';
const CARET_DOWN = 'M3 6.70829L8 11.7083L13 6.70829L11.5833 5.29163L8 8.87496L4.41667 5.29163L3 6.70829Z';

export const SearchableSelect = <T extends string, O extends SelectOptionProp<T> = SelectOptionProp<T>>(
  props: SearchableSelectProps<T, O>,
) => {
  const {
    options,
    searchableProps = DEFAULT_SEARCHABLE_PROPS,
    onSelection,
    value,
    elementName,
    displayTotalCountThreshold = 5,
    displaySearchBarMinimumElements = 10,
    startAdornment,
  } = props;

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const defaultLook = useIsDefaultVanguardLook();
  const openBackground = defaultLook ? 'var(--n000, var(--vgk-role-surface))' : 'var(--n000)';
  const [displayedOptions, setDisplayedOptions] = useState<O[]>([]);
  const [searchText, setSearchText] = useState<string>('');
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);

  /**
   * Menu popper stacking
   * -------
   * MUI's Select menu portals to <body> pinned to the static `theme.zIndex.modal`
   * (1300), so inside a stacked modal/drawer it paints *behind* the surface
   * that opened it. Register a 'popover' slot on open and release it on close
   * — same pattern as the Select dropdown in InputBase.
   */
  const menuIdRef = useRef<string>(`searchable-select-menu-${uuidv4()}`);
  const [menuZIndex, setMenuZIndex] = useState(OVERLAY_BASE_Z_INDEX);
  // Release the slot if the select unmounts while the menu is still open.
  useEffect(() => () => OverlayStackingService.unregister(menuIdRef.current), []);

  const search = React.useMemo(() => {
    return createFuzzer(options, {
      getText: (item) =>
        searchableProps.map((p) => {
          const val = item[p];
          if (val === undefined || val === null) return '';
          if (typeof val === 'string') return val;
          if (typeof val === 'number') return val.toString();
          if (typeof val === 'object') {
            try {
              return JSON.stringify(val);
            } catch {
              return '';
            }
          }
          return String(val);
        }),
    });
  }, [options, searchableProps]);

  useEffect(() => {
    let filteredOptions = options.filter((o) => !o.hidden);
    if (searchText) {
      filteredOptions = search(searchText).map((result) => result.item);
    }
    setDisplayedOptions(filteredOptions);
  }, [searchText, options, search]);

  const caretColor = defaultLook ? 'var(--n400, var(--vgk-role-fg-muted))' : parseColor('--n400');
  const endAdornment = (
    <InputAdornment position="end">
      <span
        data-slot="icon"
        data-icon={isOpen ? IconNames.caretUp : IconNames.caretDown}
        data-size={IconSize.small}
        style={{ display: 'flex', flexShrink: 0 }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          role="figure"
          width="16"
          height="16"
          viewBox="0 0 16 16"
          fill="none"
          color={caretColor}
          className="vg-styled-svg vg-styled-svg--size vg-styled-svg--fill vg-styled-svg--hover-fill"
          {...{ hovercolor: caretColor }}
          style={
            {
              '--vg-svg-size': '16px',
              '--vg-svg-fill': caretColor,
              '--vg-svg-hover-fill': caretColor,
            } as React.CSSProperties
          }
        >
          <path fill="#2A3546" d={isOpen ? CARET_UP : CARET_DOWN} />
        </svg>
      </span>
    </InputAdornment>
  );
  const start = startAdornment && (
    <InputAdornment position="start">
      <Icon color={startAdornment.color} type={IconSize.small}>
        {startAdornment.icon}
      </Icon>
    </InputAdornment>
  );

  // MUI `<Box><FormControl fullWidth><Select>` on the own core (queue 2.5): the bare FormControl + Select shape of
  // SelectTextField; Select's own props land on the input root (`slotProps.input`).
  return (
    <div
      className={classNames('vanguard-input', 'vanguard-searchable-select-input', 'MuiBox-root')}
      data-slot="searchable-select"
      data-open={isOpen ? '' : undefined}
    >
      <SelectTextField
        bare
        select
        fullWidth
        id="search-select"
        value={value}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
          const selectedId = e.target.value as T;
          onSelection && onSelection(selectedId);
        }}
        slotProps={{
          input: {
            'data-testid': 'vanguard-searchable-select-input',
            style: isOpen ? { background: openBackground } : { background: 'transparent' },
            ref: inputRef,
            startAdornment: start || undefined,
            endAdornment,
          },
          htmlInput: { 'aria-label': 'Without label' },
          select: {
            MenuProps: {
              anchorEl: inputRef.current,
              // Disables auto focus on MenuItems and allows TextField to be in focus
              autoFocus: false,
              marginThreshold: 0,
              // Override the static z-index so the menu stacks above any
              // modal/drawer it was opened from (see OverlayStackingService).
              slotProps: {
                list: { style: { width: inputRef.current ? inputRef.current.offsetWidth - 8 : '' } },
                root: { style: { zIndex: menuZIndex } },
              },
              // The menu portals to <body>, outside `.vanguard-searchable-select-input`,
              // so this class is what scopes the menu rules in SearchableSelect.scss.
              className: 'vanguard-searchable-select-menu',
            },
            onClose: () => {
              setSearchText('');
              setIsOpen(false);
              OverlayStackingService.unregister(menuIdRef.current);
              setMenuZIndex(OVERLAY_BASE_Z_INDEX);
            },
            onOpen: () => {
              setIsOpen(true);
              setMenuZIndex(OverlayStackingService.register(menuIdRef.current, 'popover'));
            },
            // This prevents rendering empty string in Select's value
            // if search text would exclude currently selected option.
            renderValue: (selected: unknown) => {
              const title = (options.find((o) => o.value === selected)?.title as string) ?? '';
              return <Text translate={false}>{title}</Text>;
            },
          },
        }}
      >
        {/* TextField is put into ListSubheader so that it doesn't
              act as a selectable item in the menu
              i.e. we can click the TextField without triggering any selection.*/}
        {options.length >= displaySearchBarMinimumElements && (
          <div className={classNames('search-bar-container')}>
            <InputBase
              testId={'search-select-input-search'}
              placeholder={elementName ? `Search ${elementName}` : 'Search'}
              textFieldProps={{
                size: 'small',
                // Autofocus on textfield
                autoFocus: true,
                fullWidth: true,
                InputProps: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Icon color={'--n400'} type={IconSize.small}>
                        {IconNames.search}
                      </Icon>
                    </InputAdornment>
                  ),
                },
              }}
              onChange={(e) => {
                setSearchText(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Escape') {
                  // Prevents autoselecting item while typing (default Select behaviour)
                  e.stopPropagation();
                }
              }}
            />
          </div>
        )}

        {displayedOptions.map((option: O, index: number) => (
          <MenuItem key={index} value={option.value as string}>
            <div>
              <Text>{option.title}</Text>
              {option.description && <Text type={TextTypes.textCaption}>{option.description}</Text>}
            </div>
          </MenuItem>
        ))}

        {options.length >= displayTotalCountThreshold && (
          <div className={'vanguard-searchable-select-input-menu-list-footer'}>
            <Text
              testId={'search-selector-footer-menu'}
              type={TextTypes.textCaption}
              replacements={{ count: options.length }}
            >
              {elementName ? `%count% ${elementName}s` : '%count% elements'}
            </Text>
          </div>
        )}
      </SelectTextField>
    </div>
  );
};

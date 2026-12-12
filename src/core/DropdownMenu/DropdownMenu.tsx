import styles from './DropdownMenu.module.scss';
import '../MenuItem/MenuItem.scss';
import { classNames } from '@helpers/classNames';
import { uuidv4 } from '@helpers/generate-uid';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon, IconProps } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@vanguard/OverlayStacking/OverlayStackingService';
import { Text } from '@vanguard/Text/Text';
import React, { RefObject, useEffect, useRef, useState } from 'react';
import { type ChangeDetails, detailsFromEvent, type OpenChangeHandler } from '../../primitives/core/change-details';
import { ClickAway } from '../../primitives/react/ClickAway/ClickAway';
import { MenuList } from '../../primitives/react/Menu/MenuList';
import { MenuOption } from '../../primitives/react/Menu/MenuOption';
import { OwnPopper } from '../../primitives/react/Popper/Popper';
import { Fade } from '../../primitives/react/Transitions/Fade';

export interface DropdownMenuItemProps {
  selected?: boolean;
  title: string;
  iconName?: IconNames;
  iconProps?: IconProps;
  onClick?: () => void;
}

type DropdownMenuCloseReason = 'escape-key' | 'focus-out' | 'item-press' | 'outside-press';

export type DropdownMenuOpenChangeDetails =
  | ChangeDetails<Exclude<DropdownMenuCloseReason, 'outside-press'>>
  | (Omit<ChangeDetails<'outside-press'>, 'event'> & { event?: MouseEvent | TouchEvent | KeyboardEvent });

export interface DropdownMenuProps {
  anchorEl?: RefObject<any>; // Used to set Menu's position
  open: boolean;
  /** Reports a request to close. The caller owns `open`; canceling preserves the native Tab or outside-press action. */
  onOpenChange?: OpenChangeHandler<DropdownMenuOpenChangeDetails>;
  items: DropdownMenuItemProps[];
  hideOnItemClick?: boolean;
  placement?:
    | 'auto'
    | 'auto-end'
    | 'auto-start'
    | 'bottom'
    | 'bottom-end'
    | 'bottom-start'
    | 'top'
    | 'top-end'
    | 'top-start'
    | 'left'
    | 'left-end'
    | 'left-start'
    | 'right'
    | 'right-end'
    | 'right-start';
}

export const DropdownMenu = (props: DropdownMenuProps) => {
  const { anchorEl, open, onOpenChange, items, hideOnItemClick = true, placement = 'bottom' } = props;
  const showArrow = useVanguardBehaviour('dropdownMenu.showArrow');
  const [arrowRef, setArrowRef] = useState<null | HTMLDivElement>(null);

  // Register with the shared stacking ledger on open so we sit above all modals
  // currently mounted. A modal that opens AFTER us will land above our slot
  // (correct UX: the new modal should cover the stale popover).
  const popoverIdRef = useRef<string>(`dropdown-${uuidv4()}`);
  const [zIndex, setZIndex] = useState(OVERLAY_BASE_Z_INDEX);

  useEffect(() => {
    if (!open) {
      setZIndex(OVERLAY_BASE_Z_INDEX);
      return;
    }
    const id = popoverIdRef.current;
    setZIndex(OverlayStackingService.register(id, 'popover'));
    return () => OverlayStackingService.unregister(id);
  }, [open]);

  const rootRef = useRef<HTMLDivElement>(null);
  const activationKey = useRef<KeyboardEvent | null>(null);
  const canRequestClose = open && Boolean(onOpenChange);

  useEffect(() => {
    const owner = rootRef.current?.ownerDocument;
    if (!canRequestClose || !owner) return;

    let clearKey: ReturnType<typeof setTimeout> | undefined;
    const captureActivation = (event: KeyboardEvent) => {
      if (!(event.type === 'keydown' && event.key === 'Enter') && !(event.type === 'keyup' && event.key === ' '))
        return;
      activationKey.current = event;
      clearTimeout(clearKey);
      // The button's click can run in the default action after event propagation.
      clearKey = setTimeout(() => {
        activationKey.current = null;
      }, 0);
    };
    owner.addEventListener('keydown', captureActivation, true);
    owner.addEventListener('keyup', captureActivation, true);
    return () => {
      owner.removeEventListener('keydown', captureActivation, true);
      owner.removeEventListener('keyup', captureActivation, true);
      clearTimeout(clearKey);
      activationKey.current = null;
    };
  }, [canRequestClose]);

  const requestClose = (reason: DropdownMenuCloseReason, event: Event | { nativeEvent: Event }) => {
    if (!open || !onOpenChange) return false;
    const details = detailsFromEvent(reason, event) as DropdownMenuOpenChangeDetails;
    onOpenChange(false, details);
    return !details.canceled;
  };

  const handleListKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Tab' && requestClose('focus-out', event)) {
      event.preventDefault();
    } else if (event.key === 'Escape') {
      requestClose('escape-key', event);
    }
  };

  const pressEvent = (event: MouseEvent | TouchEvent): Event => {
    const key = activationKey.current;
    if (
      key &&
      key.target === event.target &&
      event instanceof MouseEvent &&
      event.detail === 0 &&
      !(event as PointerEvent).pointerType
    ) {
      activationKey.current = null;
      return key;
    }
    return event;
  };

  const onItemClick = (event: React.MouseEvent<HTMLElement>, onClick?: () => void) => {
    const cause = pressEvent(event.nativeEvent);
    onClick?.();
    if (hideOnItemClick) requestClose('item-press', cause);
  };

  const onClickAway = (event: MouseEvent | TouchEvent) => {
    if (anchorEl?.current?.contains(event.target as HTMLElement)) return;
    if (requestClose('outside-press', pressEvent(event))) event.preventDefault();
  };

  /**
   * Return View
   */
  return (
    <ComponentContainer innerRef={rootRef} data-slot="dropdown-menu" data-open={open ? '' : undefined}>
      <OwnPopper
        style={{
          zIndex,
        }}
        role={undefined}
        open={open}
        anchorEl={anchorEl && anchorEl.current}
        placement={placement}
        modifiers={[
          {
            name: 'arrow',
            enabled: showArrow,
            options: {
              element: arrowRef,
            },
          },
          {
            name: 'offset',
            options: {
              offset: [0, showArrow ? 20 : 4],
            },
          },
        ]}
        transition={true}
      >
        {({ TransitionProps, placement }) => (
          <Fade {...TransitionProps} timeout={250}>
            <div>
              {showArrow && <div className={classNames(styles.arrow)} ref={setArrowRef} data-slot="dropdown-menu-arrow" />}
              <ClickAway onClickAway={onClickAway}>
                <MenuList autoFocusItem={open} className={styles.menu} onKeyDown={handleListKeyDown}>
                  {items.map((item, index) => {
                    return (
                      <MenuOption
                        role="menuitem"
                        key={index}
                        className={styles.item}
                        onClick={(event) => onItemClick(event, item.onClick)}
                        selected={item.selected}
                      >
                        {item.iconName && <Icon {...item.iconProps}>{item.iconName}</Icon>}
                        <Text>{item.title}</Text>
                      </MenuOption>
                    );
                  })}
                </MenuList>
              </ClickAway>
            </div>
          </Fade>
        )}
      </OwnPopper>
    </ComponentContainer>
  );
};

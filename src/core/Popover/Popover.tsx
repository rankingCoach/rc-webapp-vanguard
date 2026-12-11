import './PopoverPopper/PopoverPopper.scss';

import { useWindowResize } from '@custom-hooks/use-window.resize';
import { uuidv4 } from '@helpers/generate-uid';
import type { TooltipClasses } from '@mui/material/Tooltip';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '@vanguard/OverlayStacking/OverlayStackingService';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import React, { useEffect, useRef, useState } from 'react';
import { Tooltip } from '../../primitives/react/Tooltip/Tooltip';

export type PopoverTheme = 'default' | 'dark';
export type PopoverPosition = 'bottom' | 'top' | 'left' | 'right';

export interface PopoverProps {
  children: React.ReactElement;
  message?: string | React.ReactNode;
  title?: string | React.ReactNode;
  position?: PopoverPosition;
  maxWidth?: string; // Recommended to not specify, since Popover has a fancy width automation
  arrow?: boolean; // Setting to false will hide the arrow
  wrapChildren?: boolean; // Adds a span wrapper to children (solves ForwardRef issue with custom components)
  interactive?: boolean; // Adds a onLeave delay, so user may hover the Popover (tg. to click on links on it)
  theme?: PopoverTheme;
  replacements?: TextReplacements;
  className?: Partial<TooltipClasses>;
  /**
   * The popover does not appear when the window width is below this given parameter
   */
  hideUnderBreakpoint?: number;
  /**
   * Position the popper with `position: fixed` from viewport coordinates only (Popper `strategy: 'fixed'` +
   * `computeStyles.adaptive: false`). Use it on pages rendered in quirks mode (no doctype), where the default
   * placement math reads the document height as the viewport and throws the popover off-screen.
   */
  fixedPosition?: boolean;
  /** Also open while the child has keyboard focus (and close on blur). */
  openOnFocus?: boolean;
  /** Use the message as the child's accessible description instead of its label (MUI `describeChild`). */
  describeChild?: boolean;
}

const FIXED_POPPER_OPTIONS = {
  strategy: 'fixed' as const,
  modifiers: [{ name: 'computeStyles', options: { adaptive: false } }],
};

/**
 * ---------------------------------------------------------------------------------------------------------------------
 */
export const Popover = (props: PopoverProps) => {
  const {
    children,
    message,
    title,
    position = 'top',
    arrow = true,
    wrapChildren = true,
    maxWidth,
    interactive = false,
    replacements,
    theme = 'dark',
    hideUnderBreakpoint,
    className,
    fixedPosition = false,
    openOnFocus = false,
    describeChild = false,
  } = props;

  const width = useWindowResize();
  const [popoverOpen, setIsPopoverOpen] = useState<boolean>(false);

  /**
   * Tooltip popper stacking
   * -------
   * MUI's Tooltip portals to <body> with no z-index, so inside a stacked
   * modal/drawer it paints *behind* the surface that opened it. Register a
   * 'popover' slot on open and release it on close — same pattern as the
   * Select dropdown in InputBase.
   */
  const popperIdRef = useRef<string>(`popover-popper-${uuidv4()}`);
  const [popperZIndex, setPopperZIndex] = useState(OVERLAY_BASE_Z_INDEX);

  const isHiddenByBreakpoint = () => !!hideUnderBreakpoint && width < hideUnderBreakpoint;

  const openPopover = () => {
    setPopperZIndex(OverlayStackingService.register(popperIdRef.current, 'popover'));
    setIsPopoverOpen(true);
  };
  const closePopover = () => {
    OverlayStackingService.unregister(popperIdRef.current);
    setPopperZIndex(OVERLAY_BASE_Z_INDEX);
    setIsPopoverOpen(false);
  };
  // Release the slot if the popover unmounts while still open.
  useEffect(() => () => OverlayStackingService.unregister(popperIdRef.current), []);

  useEffect(() => {
    if (hideUnderBreakpoint && width < hideUnderBreakpoint) {
      closePopover();
    }
  }, []);
  /**
   * Do not apply popover, if no message
   */
  if (!message) {
    return children;
  }

  /**
   * Function: Get Title
   */
  function getTitle() {
    if (typeof message === 'string') {
      return (
        <>
          <Render if={!!title && typeof title === 'string'}>
            <Text replacements={replacements} fontWeight={FontWeights.bold}>
              {title}
            </Text>
          </Render>
          <Text type={TextTypes.textHelp} replacements={replacements}>
            {message}
          </Text>
        </>
      );
    }
    return message ?? '';
  }

  /**
   * Function: Render Children
   */
  function renderChildren() {
    if (wrapChildren) {
      return (
        <span key={1} data-slot="popover-trigger" data-open={popoverOpen ? '' : undefined}>
          {children}
        </span>
      );
    }
    return children;
  }

  /**
   * Return View
   * ---
   */
  return (
    <Tooltip
      title={getTitle()}
      arrow={arrow}
      placement={position}
      open={popoverOpen}
      classes={className}
      disableInteractive={!interactive}
      describeChild={describeChild}
      onMouseEnter={() => {
        if (isHiddenByBreakpoint()) {
          closePopover();
          return;
        }
        openPopover();
      }}
      onMouseLeave={() => {
        closePopover();
      }}
      {...(openOnFocus
        ? {
            onFocus: () => {
              if (!isHiddenByBreakpoint()) openPopover();
            },
            onBlur: () => closePopover(),
          }
        : {})}
      slotProps={{
        tooltip: {
          style: { maxWidth: maxWidth },
        },

        popper: {
          // Override MUI's static tooltip z-index so the popper stacks above
          // any modal/drawer it was opened from (see OverlayStackingService).
          style: { maxWidth: maxWidth, zIndex: popperZIndex },
          className: `vanguard-popover${theme === 'dark' ? ' MuiTooltip-popper-dark' : ''}`,
          placement: position,
          ...(fixedPosition ? { popperOptions: FIXED_POPPER_OPTIONS } : {}),
        },
      }}
    >
      {renderChildren() as React.ReactElement<Record<string, unknown>>}
    </Tooltip>
  );
};

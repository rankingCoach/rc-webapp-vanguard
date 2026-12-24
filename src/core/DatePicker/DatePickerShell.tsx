import { formatLegacy, isValidDate, parseLegacy } from '@helpers/_internal/legacy-date';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { classNames } from '@helpers/classNames';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMediaQuery } from '../../custom-hooks/use-media-query/use-media-query';
import { getDatePatternFromLocale } from '../../helpers/locale';
import { detailsFromEvent, withoutCancel } from '../../primitives/core/change-details';
import { ButtonBase } from '../../primitives/react/ButtonBase/ButtonBase';
import { ClickAway } from '../../primitives/react/ClickAway/ClickAway';
import { ModalHost } from '../../primitives/react/Modal/ModalHost';
import { OwnPopper } from '../../primitives/react/Popper/Popper';
import { Fade } from '../../primitives/react/Transitions/Fade';
import { Grow } from '../../primitives/react/Transitions/Grow';
import { translationService } from '../../services/translation.service';
import { useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';
import '../_internal/InputBase/InputBase.scss';
import styles from './DatePicker.module.scss';
import shellStyles from './DatePickerShell.module.scss';
import { useThemeDefaultProps } from '../_internal/theme-default-props';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { Icon } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { OVERLAY_BASE_Z_INDEX, OverlayStackingService } from '../OverlayStacking/OverlayStackingService';
import { Text } from '../Text/Text';
import { DateCalendar } from './DateCalendar';
import { DateField } from './DateField';
import type { DatePickerProps, DatePickerValueChangeDetails } from './DatePicker';

const mobileZIndex = 1300;
const calendarTargets =
  '.MuiDateCalendar-root, .MuiPickersCalendarHeader-root, .MuiPickersDay-root, .MuiPickersArrowSwitcher-root, .MuiDayCalendar-weekContainer';

// MUI X PickerPopper (isElementInteractive): a click-away whose path holds an interactive element leaves focus there;
// any other click-away returns focus to the opener section.
const isInteractive = (node: EventTarget) =>
  node instanceof HTMLElement &&
  (/^(BUTTON|DETAILS|EMBED|IFRAME|KEYGEN|LABEL|SELECT|TEXTAREA)$/.test(node.nodeName) ||
    (node.nodeName === 'A' && node.hasAttribute('href')) ||
    (node instanceof HTMLInputElement && node.type !== 'hidden') ||
    (node.hasAttribute('tabindex') && node.tabIndex > -1));
const clickAwayRestore = (event: Event) => (event.composedPath().some(isInteractive) ? null : undefined);

const boundaryDate = (stamp?: number) => {
  if (!stamp) return undefined;
  const seconds = stamp.toString().length === 13 ? Math.floor(stamp / 1000) : stamp;
  const date = new Date(seconds * 1000); // moment.unix(seconds)
  return isValidDate(date) ? date : undefined;
};

export const DatePickerShell = ({
  value: publicValue,
  locale,
  onValueChange,
  label,
  required,
  formconfig,
  field,
  index,
  disablePast,
  minDate,
  maxDate,
  closeOnCLickAway,
}: DatePickerProps) => {
  const value = publicValue ?? undefined;
  const desktop = useMediaQuery('(pointer: fine)', { defaultMatches: true });
  const isDefaultLook = useIsDefaultVanguardLook();
  const legacyCaptionFont = useVanguardBehaviour('datePicker.legacyCaptionFont');
  const calendarSlideLayout = useVanguardBehaviour('datePicker.calendarSlideLayout');
  const { disabled, readOnly } = useThemeDefaultProps<{ disabled?: boolean; readOnly?: boolean }>({}, 'MuiDatePicker');
  const { onKeyDown: onFieldKeyDown } = useThemeDefaultProps<{
    onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  }>({}, 'MuiDateField');
  const resolved = useResolvedFormConfig(formconfig, field, index);
  const requiredField = resolved?.validation?.required ?? required;
  const format = getDatePatternFromLocale(locale);
  // No adapter locale (moment's default `en`, as Vanguard's bundled moment always ran). The consumer locale selects
  // the field format only.
  const min = useMemo(() => boundaryDate(minDate), [minDate]);
  const max = useMemo(() => boundaryDate(maxDate), [maxDate]);
  const accepted = useRef({ stamp: value, date: value === undefined ? null : parseLegacy(value) });
  const pendingField = useRef<{ date: Date | null } | undefined>(undefined);
  const pendingSectionEdit = useRef(false);
  // The shell's own last publication while it is an invalid date (a pending section edit, e.g. month "00"). Lifetime: set
  // by `publish`, consumed by the FIRST null/undefined/NaN value that arrives (the consumer's echo, whether synchronous,
  // after a timeout or after unrelated re-renders, which do not run the accept block), or replaced by the next
  // publication, or cleared by a valid incoming value. Written only in the accept block below (it already runs during
  // render and is idempotent under a double render: its condition is false the second time) and in `publish` (event).
  const ownInvalidDraft = useRef<Date | null>(null);
  const [, refreshField] = useState(0);
  if (pendingField.current || !Object.is(accepted.current.stamp, value)) {
    const pending = pendingField.current;
    let date = value === undefined ? null : parseLegacy(value);
    if (Number.isNaN(value)) {
      if (pending?.date && !isValidDate(pending.date)) date = pending.date;
      else if (!pending && pendingSectionEdit.current) date = accepted.current.date;
    }
    // null/undefined/NaN while our own invalid draft is outstanding is the consumer's answer to it, not a parent clear:
    // keep the draft (BoostDuration stores null for NaN). With no invalid draft outstanding, null still clears.
    if ((value == null || Number.isNaN(value)) && ownInvalidDraft.current) {
      date = ownInvalidDraft.current;
      // One publication, one echo: the first null/undefined/NaN after it is consumed; a later one is a parent clear.
      ownInvalidDraft.current = null;
    }
    if (typeof value === 'number' && !Number.isNaN(value)) ownInvalidDraft.current = null;
    accepted.current = {
      stamp: value,
      date,
    };
    pendingField.current = undefined;
    pendingSectionEdit.current = false;
  }
  const date = accepted.current.date;
  const [open, setOpen] = useState(false);
  const [mobileExiting, setMobileExiting] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [zIndex, setZIndex] = useState(OVERLAY_BASE_Z_INDEX);
  const claim = useId();
  const title = useId();
  const live = useRef(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const fieldHost = useRef<HTMLDivElement>(null);
  const mobilePaperRef = useRef<HTMLDivElement>(null);
  const desktopPopperRef = useRef<{ update: () => void; forceUpdate: () => void }>(null);
  const observeDesktopPaper = useCallback((paper: HTMLDivElement | null) => {
    const Observer = paper?.ownerDocument.defaultView?.ResizeObserver;
    if (!paper || !Observer) return;

    // The calendar may change height without a render reaching OwnPopper.
    let height = paper.offsetHeight;
    const observer = new Observer(() => {
      const nextHeight = paper.offsetHeight;
      if (nextHeight === height) return;
      height = nextHeight;
      desktopPopperRef.current?.update();
    });
    observer.observe(paper, { box: 'border-box' });
    return () => observer.disconnect();
  }, []);

  const opener = useRef<HTMLElement | null>(null);
  const originalStamp = useRef<number | undefined>(undefined);
  const cancelSpaceTarget = useRef<HTMLElement | null>(null);
  const focusRestore = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // MUI X returns focus to the section that opened the picker (pick, Escape, OK/Cancel/backdrop on mobile). A click on
  // the field's padding can open it before a date section receives focus: then the active section stands in.
  const openerSection = useCallback(() => {
    const host = fieldHost.current;
    if (!host) return null;
    if (opener.current && host.contains(opener.current)) return opener.current;
    return (
      host.querySelector<HTMLElement>('[role="spinbutton"][tabindex="0"]') ??
      host.querySelector<HTMLElement>('[role="spinbutton"]')
    );
  }, []);
  const restoreAfterMobileExit = useRef(false);
  // Remount the calendar on every open so its autoFocus moves focus to the selected day again (MUI X re-open).
  const [openCount, setOpenCount] = useState(0);

  useEffect(
    () => () => {
      clearTimeout(focusRestore.current);
      OverlayStackingService.unregister(claim);
    },
    [claim],
  );

  useEffect(() => {
    if (desktop) {
      // Leaving the mobile route unmounts its Fade, so it cannot finish an old exit on our behalf.
      setMobileExiting(false);
      setKeyboard(false);
    }
  }, [desktop]);

  const show = () => {
    if (disabled || readOnly || live.current) return;
    live.current = true;
    clearTimeout(focusRestore.current);
    const active = fieldHost.current?.ownerDocument.activeElement;
    opener.current = active instanceof HTMLElement ? active : null;
    originalStamp.current = value;
    setZIndex(OverlayStackingService.register(claim, 'popover'));
    setMobileExiting(false);
    setOpenCount((count) => count + 1);
    setOpen(true);
  };

  // `restoreTo`: the element to focus after closing (default: the opener section); `null` keeps focus where it is (a
  // click on the field or on an outside control already moved it).
  const dismiss = useCallback(
    (restoreTo?: HTMLElement | null) => {
      if (!live.current) return;
      live.current = false;
      cancelSpaceTarget.current = null;
      OverlayStackingService.unregister(claim);
      setZIndex(OVERLAY_BASE_Z_INDEX);
      if (desktop) {
        const target = restoreTo === undefined ? openerSection() : restoreTo;
        focusRestore.current = setTimeout(() => {
          if (target?.isConnected) target.focus();
        });
      } else {
        restoreAfterMobileExit.current = true;
        setMobileExiting(true);
      }
      setOpen(false);
    },
    [claim, desktop, openerSection],
  );

  useEffect(() => {
    if (!open || !closeOnCLickAway) return;
    const owner = wrapper.current?.ownerDocument;
    const outsideDown = (event: MouseEvent) => {
      const target = event.target;
      // The mobile paper is portaled. Its buttons must finish their click before dismissing.
      if (
        target instanceof Element &&
        !wrapper.current?.contains(target) &&
        !mobilePaperRef.current?.contains(target) &&
        !target.closest(calendarTargets)
      )
        dismiss(clickAwayRestore(event));
    };
    owner?.addEventListener('mousedown', outsideDown);
    return () => owner?.removeEventListener('mousedown', outsideDown);
  }, [closeOnCLickAway, dismiss, open]);

  const publish = (next: Date | null, event: Event, reason: 'input-change' | 'item-press' = 'input-change') => {
    pendingField.current = { date: next };
    ownInvalidDraft.current = next && !isValidDate(next) ? next : null;
    refreshField((version) => version + 1);
    onValueChange?.(next?.valueOf(), withoutCancel(detailsFromEvent(reason, event)) as DatePickerValueChangeDetails);
  };
  const publishSectionEdit = useCallback(
    (event: Event) => {
      pendingSectionEdit.current = true;
      onValueChange?.(NaN, withoutCancel(detailsFromEvent('input-change', event)) as DatePickerValueChangeDetails);
    },
    [onValueChange],
  );
  const choose: NonNullable<React.ComponentProps<typeof DateCalendar>['onSelectionChange']> = (
    next,
    selection,
    event,
  ) => {
    if (!Object.is(next.valueOf(), value)) publish(next, event, 'item-press');
    if (desktop && selection === 'finish') dismiss();
  };
  const cancel = (event: Event) => {
    if (!Object.is(value, originalStamp.current)) {
      onValueChange?.(
        originalStamp.current,
        withoutCancel(detailsFromEvent('close-press', event)) as DatePickerValueChangeDetails,
      );
    }
    dismiss();
  };
  const cancelOnKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === ' ') {
      event.preventDefault();
      if (!event.repeat) cancelSpaceTarget.current = event.currentTarget;
    } else if (event.key === 'Enter') {
      event.preventDefault();
      cancel(event.nativeEvent);
    }
  };
  const cancelOnKeyUp = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key !== ' ') return;
    const target = cancelSpaceTarget.current;
    cancelSpaceTarget.current = null;
    if (target !== event.currentTarget) return;
    event.preventDefault();
    cancel(event.nativeEvent);
  };

  const calendar = (
    <DateCalendar
      key={openCount}
      value={date}
      minDate={min}
      maxDate={max}
      disablePast={disablePast}
      autoFocus
      yearButtonRole="button"
      onSelectionChange={choose}
    />
  );
  const pickerLabel = label ? (
    <>
      {translationService.get(label, undefined).value}
      {!requiredField && (
        <span className="vanguard-input-label-optional">{translationService.get('Optional', undefined).value}</span>
      )}
    </>
  ) : undefined;
  const mobileLabel =
    date && isValidDate(date) ? `Choose date, selected date is ${formatLegacy(date, 'MMM D, YYYY')}` : 'Choose date';

  return (
    <ClickAway
      onClickAway={(event) => {
        if (desktop) dismiss(clickAwayRestore(event));
      }}
    >
      <div ref={wrapper} className={styles.container}>
        <Icon className={styles.icon} color="--n500">
          {IconNames.calendar}
        </Icon>
        <div
          className={desktop ? `vanguard-input ${shellStyles.desktopField}` : 'vanguard-input'}
          ref={fieldHost}
          onClick={() => {
            // MUI X: a click on the field while the desktop popup is open closes it; focus stays on the clicked section.
            if (desktop && live.current) dismiss(null);
            else show();
          }}
          onKeyDownCapture={(event) => {
            if (!desktop && event.key === 'Enter') show();
            // MUI X: Escape in a date section closes the desktop popup and focuses the opener section.
            if (desktop && live.current && event.key === 'Escape') dismiss();
          }}
        >
          <DateField
            format={format}
            value={date}
            disabled={disabled}
            readOnly={!desktop}
            required={requiredField}
            label={pickerLabel}
            minDate={min}
            maxDate={max}
            disablePast={disablePast}
            focused={open}
            groupLabel={desktop ? undefined : mobileLabel}
            reportInputValidation
            onUnpublishedSectionEdit={desktop ? publishSectionEdit : undefined}
            onSectionKeyDown={onFieldKeyDown}
            onNativeChange={publish}
          />
          {resolved?.hasError && (
            <Text
              testId="vanguard-input-error-text"
              color="var(--e500, var(--vgk-role-err-fg))"
              aria-live="polite"
              aria-atomic="true"
            >
              {resolved.errors?.[0]}
            </Text>
          )}
        </div>
        {desktop ? (
          <OwnPopper
            open={open}
            anchorEl={() => fieldHost.current?.querySelector('.MuiPickersInputBase-root')}
            placement="bottom-end"
            transition
            role="dialog"
            className="MuiPickersPopper-root"
            popperRef={isDefaultLook ? desktopPopperRef : undefined}
            style={{ zIndex }}
            onKeyDown={(event: React.KeyboardEvent) => {
              if (event.key === 'Tab') {
                // MUI X FocusTrap: Tab and Shift+Tab cycle inside the open desktop popup.
                const stops = [
                  ...event.currentTarget.querySelectorAll<HTMLElement>(
                    'button, [href], input, select, textarea, [tabindex]',
                  ),
                ].filter(
                  (node) => node.tabIndex >= 0 && !node.hasAttribute('disabled') && node.getClientRects().length > 0,
                );
                if (stops.length === 0) return;
                const first = stops[0];
                const last = stops[stops.length - 1];
                const active = document.activeElement;
                const inside = event.currentTarget.contains(active);
                if (event.shiftKey && (active === first || !inside)) {
                  event.preventDefault();
                  last.focus();
                } else if (!event.shiftKey && (active === last || !inside)) {
                  event.preventDefault();
                  first.focus();
                }
                return;
              }
              if (event.key !== 'Escape') return;
              event.stopPropagation();
              dismiss();
            }}
          >
            {({ TransitionProps }) => (
              <Grow {...TransitionProps}>
                <div
                  ref={isDefaultLook && open ? observeDesktopPaper : undefined}
                  className={classNames(
                    'MuiPickersPopper-paper',
                    styles.paper,
                    shellStyles.desktopPaper,
                    isDefaultLook && calendarSlideLayout === 'flow' ? shellStyles.flowingCalendar : undefined,
                    isDefaultLook && legacyCaptionFont ? shellStyles.legacyCaptionFont : undefined,
                  )}
                >
                  {calendar}
                </div>
              </Grow>
            )}
          </OwnPopper>
        ) : (
          <ModalHost
            open={open}
            exiting={mobileExiting}
            closeAfterTransition
            className={`MuiDialog-root ${shellStyles.dialog}`}
            style={{ zIndex: mobileZIndex }}
            backdropInvisible={false}
            backdropTransition={{ enter: 225, exit: 195 }}
            onClose={() => dismiss()}
          >
            <Fade
              in={open}
              onExited={() => {
                setMobileExiting(false);
                setKeyboard(false);
                if (restoreAfterMobileExit.current) {
                  restoreAfterMobileExit.current = false;
                  openerSection()?.focus();
                }
              }}
            >
              <div
                ref={mobilePaperRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={title}
                tabIndex={-1}
                className={`MuiDialog-paper ${shellStyles.mobilePaper}`}
              >
                <div className={`MuiDatePickerToolbar-root ${shellStyles.toolbar}`}>
                  <div id={title} className={shellStyles.toolbarLabel}>
                    Select date
                  </div>
                  <div className={shellStyles.toolbarDate}>
                    {date && isValidDate(date) ? formatLegacy(date, 'ddd, MMM D') : '—'}
                  </div>
                  <ButtonBase
                    focusRipple
                    aria-label={keyboard ? 'go to calendar view' : 'go to text input view'}
                    onClick={() => setKeyboard((current) => !current)}
                  >
                    ✎
                  </ButtonBase>
                </div>
                {keyboard ? (
                  <DateField
                    format={format}
                    value={date}
                    onNativeChange={(next, event) => {
                      if (next && isValidDate(next) && next.valueOf() !== value) publish(next, event);
                    }}
                  />
                ) : (
                  calendar
                )}
                <div className={`MuiDialogActions-root ${shellStyles.actions}`}>
                  <ButtonBase
                    focusRipple
                    onClick={(event) => cancel(event.nativeEvent)}
                    onKeyDown={cancelOnKeyDown}
                    onKeyUp={cancelOnKeyUp}
                    onBlur={() => {
                      cancelSpaceTarget.current = null;
                    }}
                  >
                    Cancel
                  </ButtonBase>
                  <ButtonBase focusRipple onClick={() => dismiss()}>
                    OK
                  </ButtonBase>
                </div>
              </div>
            </Fade>
          </ModalHost>
        )}
      </div>
    </ClickAway>
  );
};

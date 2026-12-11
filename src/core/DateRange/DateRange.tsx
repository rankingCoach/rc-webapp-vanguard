import 'react-date-range/src/theme/default.scss'; // main css file // theme css file
import './DateRange.scss';
import 'react-date-range/src/styles.scss';

import { MomentLike, parseLegacy } from '@helpers/_internal/legacy-date';
import { classNames } from '@helpers/classNames';
import { datesAreDifferent } from '@helpers/date-helpers';
import React, { useEffect, useRef, useState } from 'react';
import {
  CalendarProps,
  DateRangePicker,
  DateRangePickerProps,
  Range,
  RangeKeyDict as RangeKeyDictBase,
} from 'react-date-range';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';

export type DateRangeView = 'all' | 'predefined' | 'calendar';

export type DateRangeInitialProps = {
  startDate?: Date | MomentLike | null;
  endDate?: Date | MomentLike | null;
};
type Props = { initialValue?: DateRangeInitialProps } & Omit<DateRangePickerProps, 'onChange'> &
  DateRangeInitialProps & {
    onChange?: (e: DateRangePickerResp) => void;
    /** Native event for direct calendar/range selection, absent for date synchronization. */
    onNativeChange?: (e: DateRangePickerResp, event?: Event) => void;
    view?: DateRangeView;
    navigatorRenderer?:
      | ((
          currFocusedDate: Date,
          changeShownDate: (
            value: Date | number | string,
            mode?: 'set' | 'setYear' | 'setMonth' | 'monthOffset',
          ) => void,
          props: CalendarProps,
        ) => React.JSX.Element)
      | undefined;
  };

export type RcDateRangePickerProps = Props;
type Selection = Record<'selection', { startDate?: Date; endDate?: Date; key: 'selection' }>;

export interface DateRangePickerResp {
  selection: Range;
}

export const DateRange = (props: Props) => {
  const { onNativeChange, ...pickerProps } = props;
  const { initialValue, view = 'all' } = pickerProps;
  const rootRef = useRef<HTMLDivElement>(null);
  const selectionEvent = useRef<Event | undefined>(undefined);
  const observesNativeChange = Boolean(onNativeChange);

  useEffect(() => {
    const root = rootRef.current;
    if (!observesNativeChange || !root) return;
    // react-date-range publishes synchronously from its day/preset handlers without forwarding the event.
    const eventTypes = ['mousedown', 'mouseup', 'click', 'keydown', 'keyup'];
    let activationKey: KeyboardEvent | undefined;
    let clearActivation: ReturnType<typeof setTimeout> | undefined;
    let clearSelectionEvent: ReturnType<typeof setTimeout> | undefined;
    const capture = (event: Event) => {
      if (
        event instanceof KeyboardEvent &&
        ((event.type === 'keydown' && event.key === 'Enter') || (event.type === 'keyup' && event.key === ' '))
      ) {
        activationKey = event;
        clearTimeout(clearActivation);
        // Native button activation dispatches click after the key's event propagation.
        clearActivation = setTimeout(() => {
          activationKey = undefined;
        }, 0);
      }

      const keyboardClick =
        event.type === 'click' &&
        event instanceof MouseEvent &&
        event.detail === 0 &&
        !(event as PointerEvent).pointerType &&
        activationKey?.target === event.target;
      selectionEvent.current = keyboardClick ? activationKey : event;
      if (event.type === 'click') activationKey = undefined;

      clearTimeout(clearSelectionEvent);
      // A browser can run microtasks between native capture and React's delegated handler.
      clearSelectionEvent = setTimeout(() => {
        selectionEvent.current = undefined;
      }, 0);
    };
    for (const type of eventTypes) root.addEventListener(type, capture, true);
    return () => {
      for (const type of eventTypes) root.removeEventListener(type, capture, true);
      clearTimeout(clearActivation);
      clearTimeout(clearSelectionEvent);
      selectionEvent.current = undefined;
    };
  }, [observesNativeChange]);

  const [state, setState] = useState<Selection>({
    selection: {
      startDate: new Date(),
      endDate: new Date(),
      key: 'selection',
    },
  });

  const updateStateAndNotify = (newVal: Selection, event?: Event) => {
    //TODO @Delia // look into all variants
    const newSelectionUndefinedAndCurrentSelectionExists =
      !newVal.selection.startDate &&
      !newVal.selection.endDate &&
      !!state.selection.startDate &&
      !!state.selection.endDate;
    if (
      // fo a notification if the dates are different no need to notify for each update if they are the same
      datesAreDifferent(newVal.selection.startDate, state.selection.startDate) ||
      datesAreDifferent(newVal.selection.endDate, state.selection.endDate) ||
      // There is another case where we want selection to be undefined
      // In this case we still want to notify all the listeners
      newSelectionUndefinedAndCurrentSelectionExists
    ) {
      setState(newVal);
      props.onChange?.(newVal);
      onNativeChange?.(newVal, event);
    }
  };

  useEffect(() => {
    updateStateAndNotify({ ...state });
  }, []);
  useEffect(() => {
    const { startDate, endDate } = initialValue ?? {};
    const newVal: Selection = {
      selection: {
        startDate: startDate ? parseLegacy(startDate) : undefined,
        endDate: endDate ? parseLegacy(endDate) : undefined,
        key: 'selection',
      },
    };
    updateStateAndNotify(newVal);
  }, [initialValue]);

  return (
    <ComponentContainer
      className={classNames('DateRange-container', `date-range-view-${view}`)}
      testId="date-range-container"
      innerRef={rootRef}
    >
      <DateRangePicker
        ranges={[state.selection]}
        {...pickerProps}
        onChange={(item: RangeKeyDictBase) => {
          const newVal = { ...state, ...item };
          const event = selectionEvent.current;
          selectionEvent.current = undefined;
          updateStateAndNotify(newVal, event);
        }}
      />
    </ComponentContainer>
  );
};

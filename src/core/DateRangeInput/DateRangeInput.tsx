import { InputAdornment } from '../../primitives/react/TextField/InputAdornment';
import './DateRangeInput.scss';

import { formatLegacy, isValidDate, parseLegacy } from '@helpers/_internal/legacy-date';
import { InputBase, rcInputBaseProps } from '@vanguard/_internal/InputBase/InputBase';
import React, { useEffect, useRef, useState } from 'react';
import { useFieldBinding } from '../../primitives/react/form/use-field-binding';
import { Button, ButtonSizes, ButtonTypes } from '../Button/Button';
import { ComponentContainer } from '../ComponentContainer/ComponentContainer';
import { DateRangeInitialProps, DateRangePickerResp, RcDateRangePickerProps } from '../DateRange/DateRange';
import { useResolvedFormConfig } from '../Form/use-resolved-form-config';
import { IconSize } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { ModalResponseHandler } from '../Modal/ModalRoot/ModalRoot';
import { ModalService } from '../Modal/ModalService';
import { DateRangeModal } from '../StandardModals/DateRangeModal/DateRangeModal';

type Props = {
  /** F3: bind to the nearest <Form config>'s field of this name (no `formconfig` prop needed). */
  field?: string;
  /** F3: element index for array fields bound with `field`. */
  index?: number;
  datePicker?: RcDateRangePickerProps;
  inputFormatter?: {
    formatFn: (val: string) => string;
    reverseFormatFn: (val: string) => string;
  };
} & rcInputBaseProps;

export const DateRangeInput = (props: Props) => {
  const { formconfig: formconfigProp, inputFormatter, field, index: fieldIndex } = props;
  // F3: explicit formconfig (legacy) or `field` resolved from the nearest Form's context.
  const formconfig = useResolvedFormConfig(formconfigProp, field, fieldIndex);
  const { formatFn, reverseFormatFn } = inputFormatter || {};
  // F1 + item 2: form state is read and written through the binding seam (plain setStateValue, as before).
  const binding = useFieldBinding(formconfig);
  let inputRef = binding.inputRef;
  const [s, updateState] = useState({});
  if (!inputRef) {
    inputRef = useRef(null);
  }

  useEffect(() => {
    setTimeout(() => {
      if (inputRef?.current?.value) {
        inputRef.current.value = binding.value;
        updateState({});
      }
    }, 0);
  }, [binding.value]);

  const onModalClose: ModalResponseHandler<DateRangePickerResp> = (e) => {
    if (inputRef?.current) {
      const startDate = e?.data?.selection?.startDate;
      const endDate = e?.data?.selection?.endDate;
      if (startDate && endDate) {
        const startDateFormatted = formatLegacy(parseLegacy(startDate), 'YYYY-MM-DD');
        const endDateFormatted = formatLegacy(parseLegacy(endDate), 'YYYY-MM-DD');
        let formattedValue = `${startDateFormatted}_${endDateFormatted}`;
        if (formatFn && typeof formatFn === 'function') {
          formattedValue = formatFn(formattedValue);
        }
        inputRef.current.value = formattedValue;
        if (binding.canWrite) {
          binding.writeScalar(formattedValue);
          binding.validate();
        }
      }
    }
  };

  const openDateRangeModal = () => {
    // We need to parse the input value first case we have a string for ads
    // this is a special case that we will move outside but atm we need to parse it here
    // TODO have a parse object TO and FROM
    const initialValue: DateRangeInitialProps = {
      startDate: null,
      endDate: null,
    };

    if (inputRef?.current?.value) {
      let val = inputRef.current.value;
      if (reverseFormatFn) {
        val = reverseFormatFn(val);
      }
      const valSplit = val.split('_');
      const startDateParsed = parseLegacy(valSplit[0]);
      const endDateParsed = parseLegacy(valSplit[1]);

      if (isValidDate(startDateParsed) && isValidDate(endDateParsed)) {
        initialValue.startDate = startDateParsed;
        initialValue.endDate = endDateParsed;
      }
    }

    const modalId = ModalService.open(
      <DateRangeModal {...props.datePicker} initialValue={initialValue} close={onModalClose} />,
      {
        width: '640px',
      },
    );
  };

  const inputProps = { ...props };
  // we need to remove the datepicker opts from the input props
  delete inputProps.datePicker;
  delete inputProps.inputFormatter;

  return (
    <ComponentContainer
      className={'DateRangeInput-container'}
      data-slot="date-range-input"
      data-disabled={props.disabled ? '' : undefined}
    >
      <InputBase
        inputRef={inputRef}
        formconfig={formconfig}
        textFieldProps={{
          InputProps: {
            endAdornment: (
              <InputAdornment position="end">
                <Button
                  disabled={props.disabled}
                  size={ButtonSizes.medium}
                  iconSize={IconSize.large}
                  iconLeft={IconNames.calendar}
                  type={ButtonTypes.default}
                  iconColor={'--n500'}
                  onClick={() => {
                    openDateRangeModal();
                  }}
                />
              </InputAdornment>
            ),
          },
        }}
        {...inputProps}
      />
    </ComponentContainer>
  );
};

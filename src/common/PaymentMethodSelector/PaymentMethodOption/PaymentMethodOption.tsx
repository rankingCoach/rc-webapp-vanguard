import styles from './PaymentMethodOption.module.scss';
import { classNames } from '@helpers/classNames';
import { Collapse } from '@vanguard/Collapse';
import { GlobalStateComponent } from '@vanguard/GlobalStateComponent/GlobalStateComponent';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text } from '@vanguard/Text/Text';
import React, { ReactNode } from 'react';
import { PAYMENT_METHOD_LABEL } from '../data';
import { PaymentMethodLogo } from '../PaymentMethodLogo/PaymentMethodLogo';

interface PaymentMethodOptionProps {
  // `name` of the selector's radio group.
  groupName: string;
  type: string;
  selected: boolean;
  onSelect: (type: string) => void;
  children: ReactNode;
}

/**
 * One tile of the payment method selector: a header row (radio, method name, brand logos) that selects the method,
 * and below it the method's content, mounted only while the tile is selected.
 *
 * The radio is a native input: Vanguard's `RadioButton` renders its input `hidden`, which takes it out of the tab
 * order, so its options could not be reached by keyboard.
 */
export const PaymentMethodOption = (props: PaymentMethodOptionProps) => {
  const { groupName, type, selected, onSelect, children } = props;

  return (
    // Only a collapsed tile is one click target and gets the hover tint; an expanded tile holds the method's form.
    <GlobalStateComponent
      hoverable={!selected}
      className={classNames(styles.option, selected && styles.selected)}
      testId={`payment-method-option-${type}`}
    >
      <label className={styles.header}>
        <input
          type={'radio'}
          name={groupName}
          value={type}
          checked={selected}
          onChange={() => onSelect(type)}
          className={styles.radio}
          data-testid={`payment-method-radio-${type}`}
        />
        <Text fontWeight={selected ? FontWeights.medium : FontWeights.regular} className={styles.label}>
          {PAYMENT_METHOD_LABEL[type] ?? type}
        </Text>
        <PaymentMethodLogo type={type} />
      </label>
      <Collapse isOpen={selected}>
        <Render if={selected}>
          <div className={styles.content}>{children}</div>
        </Render>
      </Collapse>
    </GlobalStateComponent>
  );
};

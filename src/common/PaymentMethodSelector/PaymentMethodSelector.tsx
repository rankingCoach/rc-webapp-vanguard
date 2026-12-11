import styles from './PaymentMethodSelector.module.scss';
import { translationService } from '@services/translation.service';
import React, { ReactNode, useId } from 'react';
import { PaymentMethodOption } from './PaymentMethodOption/PaymentMethodOption';

export interface PaymentMethodSelectorOption {
  // Payment method type code ("cc", "elv", "wlt"); picks the option's name and brand logos.
  type: string;
  // Shown inside the option's tile while it is selected, e.g. the method's form; unmounted when it is deselected.
  content: ReactNode;
}

export interface PaymentMethodSelectorProps {
  // Rendered in this order.
  options: PaymentMethodSelectorOption[];
  // Type of the expanded option; null keeps every option collapsed.
  selectedType: string | null;
  onSelect: (type: string) => void;
  testId?: string;
}

/**
 * The payment method picker of the legacy registration's payment step as a radio-tile accordion: one tile per method
 * with a radio, the method name and its brand logos; the selected tile expands to show its `content`.
 *
 * It holds no payment logic. The caller owns the selected type and supplies each method's form, so the payment tab
 * can save the account's new method while the registration completes the order with the same picker.
 */
export const PaymentMethodSelector = (props: PaymentMethodSelectorProps) => {
  const { options, selectedType, onSelect, testId } = props;
  // One radio group per selector instance.
  const groupName = useId();

  return (
    <div
      data-slot="payment-method-selector"
      role={'radiogroup'}
      aria-label={translationService.get('Payment method').value}
      className={styles.selector}
      data-testid={testId}
    >
      {options.map((option) => (
        <PaymentMethodOption
          key={option.type}
          groupName={groupName}
          type={option.type}
          selected={option.type === selectedType}
          onSelect={onSelect}
        >
          {option.content}
        </PaymentMethodOption>
      ))}
    </div>
  );
};

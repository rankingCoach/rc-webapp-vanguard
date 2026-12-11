import { PaymentType } from '@common/PaymentMethod/PaymentMethod';

// Translation keys of the option names; a type missing here shows its code.
export const PAYMENT_METHOD_LABEL: Record<string, string> = {
  [PaymentType.CreditCard]: 'Credit or debit card',
  [PaymentType.Sepa]: 'SEPA direct debit',
  [PaymentType.PayPal]: 'PayPal',
};

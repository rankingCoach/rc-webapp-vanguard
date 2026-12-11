import styles from './PaymentMethodLogo.module.scss';
import LogoPaymentPayPal from '@common/PaymentMethod/images/LogoPaymentPayPal.svg';
import LogoPaymentSepa from '@common/PaymentMethod/images/LogoPaymentSepa.svg';
import { PaymentType } from '@common/PaymentMethod/PaymentMethod';
import { CreditCard, CreditCardType } from '@vanguard/CreditCard/CreditCard';
import React from 'react';
import SVG from 'react-inlinesvg';

// The card brands of the legacy registration's card logo.
const CARD_BRANDS = [CreditCardType.Visa, CreditCardType.MasterCard, CreditCardType.AmericanExpress];

interface PaymentMethodLogoProps {
  type: string;
}

/**
 * Brand marks of a payment method type at the height of Vanguard's small credit card (24px). Decorative: the option
 * label next to it already names the method.
 */
export const PaymentMethodLogo = (props: PaymentMethodLogoProps) => {
  const { type } = props;

  switch (type) {
    case PaymentType.CreditCard:
      return (
        <span className={styles.logo} aria-hidden={true}>
          {CARD_BRANDS.map((brand) => (
            <CreditCard key={brand} type={brand} disabled={false} small={true} />
          ))}
        </span>
      );
    case PaymentType.Sepa:
      return (
        <span className={styles.logo} aria-hidden={true}>
          <SVG src={LogoPaymentSepa} width={59} height={24} />
        </span>
      );
    case PaymentType.PayPal:
      return (
        <span className={styles.logo} aria-hidden={true}>
          <SVG src={LogoPaymentPayPal} width={56} height={24} />
        </span>
      );
    default:
      return null;
  }
};

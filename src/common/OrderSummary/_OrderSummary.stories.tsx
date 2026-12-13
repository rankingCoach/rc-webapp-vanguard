import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import React from 'react';
import { expect, within } from 'storybook/test';
import { OrderSummary, OrderSummaryProps } from './OrderSummary';
import styles from './OrderSummary.module.scss';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/OrderSummary',
    component: OrderSummary,
  }),
};

export const OrderSummaryStory = (props: OrderSummaryProps) => {
  var orderItems = props.orderItems ?? [
    {
      name: 'rankingCoach 360',
      type: 'subscription',
      priceWithCurrency: '60.00$',
    },
    {
      name: 'Ads Prepaid Budget',
      type: 'adsCredit',
      priceWithCurrency: '50.00$',
      discount: null,
      description: null,
    },
  ];
  var vat = props.vat ?? { percentage: 0.2, vatWithCurrency: '19.00$' };
  var totalWithCurrency = props.totalWithCurrency ?? '114.00$';

  return (
    <div>
      <OrderSummary orderItems={orderItems} vat={vat} totalWithCurrency={totalWithCurrency}></OrderSummary>
    </div>
  );
};

export const OrderSummaryStoryWithDiscount = (props: OrderSummaryProps) => {
  var orderItems = props.orderItems ?? [
    {
      name: 'rankingCoach 360',
      type: 'subscription',
      priceWithCurrency: '60.00$',
      discount: { name: '25% Discounted Price (Voucher)', priceWithDiscountWithCurrency: '20.00$' },
      description: {
        name: 'Monthly subscription',
        details: ['Get top rankings on Google', 'Master Google Ads', 'Establish local visibility'],
      },
    },
    {
      name: 'Ads Prepaid Budget',
      type: 'adsCredit',
      priceWithCurrency: '50.00$',
      discount: null,
      description: null,
    },
  ];
  var vat = props.vat ?? { percentage: 0.2, vatWithCurrency: '19.00$' };
  var totalWithCurrency = props.totalWithCurrency ?? '114.00$';

  return (
    <div>
      <OrderSummary orderItems={orderItems} vat={vat} totalWithCurrency={totalWithCurrency}></OrderSummary>
    </div>
  );
};

export const OrderSummaryWithPercentage = () => {
  return (
    <OrderSummary
      orderItems={[
        {
          name: 'rankingCoach 360',
          type: 'subscription',
          priceWithCurrency: '60.00$',
        },
        {
          name: 'Ads Prepaid Budget',
          type: 'adsCredit',
          priceWithCurrency: '50.00$',
          discount: null,
          description: null,
        },
      ]}
      vat={{ percentage: 0.2, vatWithCurrency: '19.00$' }}
      totalWithCurrency="114.00$"
    />
  );
};

export const HostlessSummaryPaint = {
  beforeEach: withoutStorybookTheme,
  render: OrderSummaryWithPercentage,
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('order-summary-component');
    const select = (className: string) => wrapper.querySelector(`.${className}`)!;
    const read = () => [
      getComputedStyle(select(styles.orderSummaryContainer)).backgroundColor,
      getComputedStyle(select(styles.orderSummaryItems)).boxShadow,
      getComputedStyle(within(wrapper).getByText('VAT')).color,
    ];
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual(['oklch(0.97 0 0)', 'oklch(0.922 0 0) 0px -1px 0px 0px inset', 'rgb(19, 122, 42)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.269 0 0)', 'oklch(1 0 0 / 0.1) 0px -1px 0px 0px inset', 'rgb(54, 195, 79)']);

    wrapper.style.setProperty('--fn-bg-var', '#123456');
    wrapper.style.setProperty('--fn-divider-gl', '#234567');
    wrapper.style.setProperty('--google-green-color', '#345678');
    expect(readPresetStyles(read).defaultLookLight).toEqual(['rgb(18, 52, 86)', 'rgb(35, 69, 103) 0px -1px 0px 0px inset', 'rgb(52, 86, 120)']);
  },
};

export const HostlessDiscountInk = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <OrderSummary orderItems={[{
      name: 'Monthly subscription', type: 'subscription', priceWithCurrency: '$60',
      discount: { name: 'Welcome discount', priceWithDiscount: '$40' },
    }]} vat={{ percentage: 20, vatWithCurrency: '$8' }} totalWithCurrency="$48" />
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const discount = within(canvasElement).getByText('Welcome discount');
    const read = () => getComputedStyle(discount).color;
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toBe('rgb(19, 122, 42)');
    expect(paint.defaultLookDark).toBe('rgb(54, 195, 79)');
    discount.style.setProperty('--s500', '#123456');
    expect(readPresetStyles(read).defaultLookLight).toBe('rgb(18, 52, 86)');
  },
};

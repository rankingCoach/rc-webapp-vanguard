import { PaymentType } from '@common/PaymentMethod/PaymentMethod';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button } from '@vanguard/Button/Button';
import { Input } from '@vanguard/Input/Input';
import { Text } from '@vanguard/Text/Text';
import React, { useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { PaymentMethodSelector, PaymentMethodSelectorProps } from './PaymentMethodSelector';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/PaymentMethodSelector',
    component: PaymentMethodSelector,
    opts: { maxWidth: '480px' },
  }),
};

type Story = StoryObj<typeof PaymentMethodSelector>;

// Stand-ins for the real forms, which load Zuora's hosted page or call the payment endpoints.
const options: PaymentMethodSelectorProps['options'] = [
  {
    type: PaymentType.CreditCard,
    content: <Text color={'var(--fn-fg-light)'}>{'The card form loads here.'}</Text>,
  },
  {
    type: PaymentType.Sepa,
    content: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Input label={'IBAN'} value={''} required={true} onValueChange={fn()} />
        <Input label={'Account holder name'} value={'Jane Doe'} required={true} onValueChange={fn()} />
        <Button onClick={fn()}>Save</Button>
      </div>
    ),
  },
  {
    type: PaymentType.PayPal,
    content: <Button onClick={fn()}>Continue to PayPal</Button>,
  },
];

// The selector is controlled; the story keeps the selected type the way a consumer does. The surface mirrors the
// drawer it sits on, so the tiles' `--fn-bg-var` layering shows.
const SelectorWithState = (props: PaymentMethodSelectorProps) => {
  const [selectedType, setSelectedType] = useState(props.selectedType);

  return (
    <div style={{ background: 'var(--fn-bg-surface)', padding: 24 }}>
      <PaymentMethodSelector {...props} selectedType={selectedType} onSelect={setSelectedType} />
    </div>
  );
};

const expectSelected = async (canvasElement: HTMLElement, type: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByTestId(`payment-method-radio-${type}`)).toBeChecked(), { timeout: 5000 });
};

export const NothingSelected: Story = {
  args: { options, selectedType: null },
  render: (args) => <SelectorWithState {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId(`payment-method-radio-${PaymentType.Sepa}`)).toBeVisible(), {
      timeout: 5000,
    });
    await expect(canvas.getByTestId(`payment-method-radio-${PaymentType.Sepa}`)).not.toBeChecked();
  },
};

export const CreditCardSelected: Story = {
  args: { options, selectedType: PaymentType.CreditCard },
  render: (args) => <SelectorWithState {...args} />,
  play: ({ canvasElement }) => expectSelected(canvasElement, PaymentType.CreditCard),
};

export const SepaSelected: Story = {
  args: { options, selectedType: PaymentType.Sepa },
  render: (args) => <SelectorWithState {...args} />,
  play: ({ canvasElement }) => expectSelected(canvasElement, PaymentType.Sepa),
};

export const PayPalSelected: Story = {
  args: { options, selectedType: PaymentType.PayPal },
  render: (args) => <SelectorWithState {...args} />,
  play: ({ canvasElement }) => expectSelected(canvasElement, PaymentType.PayPal),
};

export const HostlessPaymentPaint: Story = {
  ...CreditCardSelected,
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div data-testid="payment-paint">
      <style>{'[data-testid="payment-paint"] input { transition: none !important }'}</style>
      <SelectorWithState {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('payment-paint');
    const canvas = within(wrapper);
    const chosen = canvas.getByTestId(`payment-method-radio-${PaymentType.CreditCard}`);
    const other = canvas.getByTestId(`payment-method-radio-${PaymentType.Sepa}`);
    const tile = canvas.getByTestId(`payment-method-option-${PaymentType.CreditCard}`);
    const read = () => ({
      tile: getComputedStyle(tile).backgroundColor,
      ring: getComputedStyle(tile).boxShadow,
      dial: getComputedStyle(chosen).backgroundColor,
      borders: [chosen, other].map((node) => getComputedStyle(node).borderTopColor),
    });
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toMatchObject({
      tile: 'oklch(0.97 0 0)', dial: 'oklch(1 0 0)', borders: ['oklch(0.205 0 0)', 'oklch(0.922 0 0)'],
    });
    expect(paint.defaultLookDark).toMatchObject({
      tile: 'oklch(0.269 0 0)', dial: 'oklch(0.205 0 0)', borders: ['oklch(0.922 0 0)', 'oklch(1 0 0 / 0.1)'],
    });
    expect(paint.defaultLookLight.ring).toContain('oklch(0.205 0 0)');

    await userEvent.tab();
    expect(chosen).toHaveFocus();
    const focus = readPresetStyles(() => getComputedStyle(chosen).outlineStyle);
    expect(focus.defaultLookLight).toBe('solid');
    expect(focus.defaultLookDark).toBe('solid');

    for (const [name, value] of Object.entries({
      '--fn-bg-var': '#123456', '--fn-bg-surface': '#234567', '--fn-brd-gl': '#345678',
      '--fn-bg-cta': '#456789', '--fn-fg-cta': '#56789a',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

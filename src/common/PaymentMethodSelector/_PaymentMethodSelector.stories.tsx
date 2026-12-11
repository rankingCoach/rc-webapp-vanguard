import { PaymentType } from '@common/PaymentMethod/PaymentMethod';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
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

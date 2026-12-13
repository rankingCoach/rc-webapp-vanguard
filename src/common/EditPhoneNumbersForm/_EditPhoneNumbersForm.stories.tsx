import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { EditPhoneNumbersForm, type EditPhoneNumbersFormProps } from './index';

const meta = {
  title: 'Vanguard/EditPhoneNumbersForm',
  component: EditPhoneNumbersForm,
  args: {
    numbers: { primaryPhone: '5550100', mobilePhone: '5550101' },
    showFooterButtons: true,
    savable: true,
    onSave: fn(),
    onRemoveNumber: fn(),
    onNumberChange: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditPhoneNumbersForm>;

export default meta;
type Story = StoryObj<typeof meta>;

function ControlledNumbers(args: EditPhoneNumbersFormProps) {
  const [numbers, setNumbers] = useState(args.numbers);
  return (
    <EditPhoneNumbersForm
      {...args}
      numbers={numbers}
      onNumberChange={(key, value) => {
        setNumbers((current) => ({ ...current, [key]: value }));
        args.onNumberChange?.(key, value);
      }}
      onRemoveNumber={(key) => {
        setNumbers((current) => ({ ...current, [key]: '' }));
        args.onRemoveNumber?.(key);
      }}
    />
  );
}

export const Classic: Story = {
  render: (args) => <ControlledNumbers {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const primary = canvas.getByRole('textbox', { name: /^Phone number(?:\s*Optional)?$/ });
    await expect(primary).toBeVisible();
    await expect(primary).toHaveValue('5550100');
    await expect(canvas.getByRole('textbox', { name: /^Mobile phone(?:\s*Optional)?$/ })).toHaveValue('5550101');
    await userEvent.click(canvas.getByRole('button', { name: 'Remove mobile phone' }));
    await expect(args.onRemoveNumber).toHaveBeenCalledOnce();
    await expect(args.onRemoveNumber).toHaveBeenCalledWith('mobilePhone');
    await waitFor(
      async () =>
        await expect(canvas.queryByRole('textbox', { name: /^Mobile phone(?:\s*Optional)?$/ })).not.toBeInTheDocument(),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
  },
};

export const HostlessDrawer: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  args: { showFooterButtons: false },
  render: (args) => <ControlledNumbers {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Chat option on Google')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Add WhatsApp' }));
    const whatsapp = await canvas.findByRole('textbox', { name: /^WhatsApp(?:\s*Optional)?$/ });
    await userEvent.type(whatsapp, '5550102');
    await expect(whatsapp).toHaveValue('5550102');
    await expect(canvas.getByText('A Valid WhatsApp Business Phone Number')).toBeVisible();
    await expect(args.onNumberChange).toHaveBeenLastCalledWith('whatsappPhone', '5550102');
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditDetailsForm } from './index';

const meta = {
  title: 'Vanguard/EditDetailsForm',
  component: EditDetailsForm,
  args: {
    companyName: 'Bakery',
    email: 'hello@example.com',
    onSave: fn(),
    onCancel: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditDetailsForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ClassicDrawer: Story = {
  args: { showFooterButtons: true, savable: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const name = canvas.getByRole('textbox', { name: /^Business name(?:\s*Optional)?$/ });
    await expect(name.tagName).toBe('INPUT');
    await expect(name).toHaveValue(args.companyName);
    const save = canvas.getByRole('button', { name: 'Save' });
    await expect(save.tagName).toBe('BUTTON');
    await userEvent.click(save);
    await expect(args.onSave).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Cancel' }));
    await expect(args.onCancel).toHaveBeenCalledOnce();
  },
};

export const HostlessModalBody: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const email = canvas.getByRole('textbox', { name: /^Business email(?:\s*Optional)?$/ });
    await expect(email).toBeVisible();
    await expect(email).toHaveValue(args.email);
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  },
};

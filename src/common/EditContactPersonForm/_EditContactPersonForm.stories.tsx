import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditContactPersonForm } from './index';

const meta = {
  title: 'Vanguard/EditContactPersonForm',
  component: EditContactPersonForm,
  args: {
    gender: 'f',
    academicTitle: 'Dr.',
    firstName: 'Alex',
    lastName: 'River',
    email: 'alex@example.test',
    onGenderChange: fn(),
    onSave: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditContactPersonForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ClassicDrawer: Story = {
  args: { savable: true },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'Ms.' })).toBeChecked();
    await userEvent.click(canvas.getByText('Mr.'));
    await expect(args.onGenderChange).toHaveBeenCalledOnce();
    await expect(args.onGenderChange).toHaveBeenCalledWith('m');
    const save = canvas.getByRole('button', { name: 'Save' });
    await expect(save.tagName).toBe('BUTTON');
    await userEvent.click(save);
    await expect(args.onSave).toHaveBeenCalledOnce();
  },
};

export const HostlessModalBody: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  args: { showFooterButtons: false },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const email = canvas.getByRole('textbox', { name: /^Email/ });
    await expect(email).toBeVisible();
    await expect(email).toHaveValue(args.email);
    await expect(email).toBeRequired();
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};

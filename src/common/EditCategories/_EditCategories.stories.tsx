import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditCategories, EditCategoriesBody, EditPrimaryCategories } from './index';

const categories = [
  { id: 1, name: 'Computer repair shop' },
  { id: 2, name: 'Electronics shop' },
];

const meta = {
  title: 'Vanguard/EditCategories',
  component: EditCategories,
  args: {
    categories,
    options: [],
    maxCategories: 10,
    close: fn(),
    savable: true,
    savingInProgress: false,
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
} satisfies Meta<typeof EditCategories>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Modal: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Edit business categories')).toBeVisible();
    await expect(canvas.getByText(categories[0].name)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(args.onSave).toHaveBeenCalledOnce();
  },
};

const savePrimary = fn();

export const PrimaryChooser: Story = {
  render: ({ close }) => <EditPrimaryCategories categories={categories} close={close} onSave={savePrimary} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const save = canvas.getByRole('button', { name: 'Save' });
    await expect(save).toBeDisabled();
    await userEvent.click(canvas.getByRole('combobox', { name: /Primary category/ }));
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole('option', { name: categories[1].name }),
    );
    await userEvent.click(save);
    await expect(savePrimary).toHaveBeenCalledOnce();
    await expect(savePrimary).toHaveBeenCalledWith(categories[1].id);
  },
};

export const HostlessDrawerBody: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  render: () => <EditCategoriesBody categories={categories} options={[]} maxCategories={10} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('combobox', { name: 'Search category' })).toBeVisible();
    await expect(canvas.getByText('Primary category')).toBeVisible();
    await expect(canvas.getByText(categories[1].name)).toBeVisible();
  },
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { EditServiceAreasForm, type EditServiceAreasFormProps, type ServiceAreaMode } from './index';

const suggestion = { placeName: 'London, United Kingdom' };
const meta = {
  title: 'Vanguard/EditServiceAreasForm',
  component: EditServiceAreasForm,
  args: {
    areas: [{ id: 32, name: 'Westminster' }],
    countryName: 'United Kingdom',
    maxAreas: 20,
    mode: 'locally',
    suggestions: [suggestion],
    onSelectArea: fn(),
    onModeChange: fn(),
  },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.defaultLook ? 'default' : 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof EditServiceAreasForm>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Search for a neighborhood, city or state' });
    await expect(input).toBeVisible();
    await expect(input.tagName).toBe('INPUT');
    await expect(canvas.getByText('Westminster')).toBeVisible();
    await userEvent.type(input, 'Lon');
    await userEvent.click(
      await within(canvasElement.ownerDocument.body).findByRole('option', {
        name: (_name, option) => option?.textContent === suggestion.placeName,
      }),
    );
    await expect(args.onSelectArea).toHaveBeenCalledOnce();
    await expect(args.onSelectArea).toHaveBeenCalledWith(suggestion);
    await expect(input).toHaveValue('');
  },
};

function ControlledMode(args: EditServiceAreasFormProps) {
  const [mode, setMode] = useState<ServiceAreaMode>(args.mode);
  return (
    <EditServiceAreasForm
      {...args}
      mode={mode}
      onModeChange={(nextMode) => {
        setMode(nextMode);
        args.onModeChange?.(nextMode);
      }}
    />
  );
}

export const HostlessDrawer: Story = {
  parameters: { defaultLook: true },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  args: { showFooterButtons: false },
  render: (args) => <ControlledMode {...args} />,
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('radio', { name: 'Locally' })).toBeChecked();
    const nationwide = canvas.getByRole('radio', { name: 'Nationwide in the United Kingdom' });
    await userEvent.click(canvas.getByText('Nationwide in the United Kingdom'));
    await expect(nationwide).toBeChecked();
    await expect(args.onModeChange).toHaveBeenCalledWith('nationwide');
    await expect(canvas.queryByRole('combobox')).not.toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  },
};

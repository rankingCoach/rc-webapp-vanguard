import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';
import { AssistantSettingsPagePlaceholder } from './AssistantSettingsPagePlaceholder';

const meta = {
  title: 'Vanguard/Common/AssistantSettingsPagePlaceholder',
  component: AssistantSettingsPagePlaceholder,
  args: { title: 'AI Assistant' },
  parameters: {
    viewport: {
      options: {
        desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } },
        phone: { name: 'Phone', styles: { width: '390px', height: '844px' } },
      },
    },
  },
} satisfies Meta<typeof AssistantSettingsPagePlaceholder>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Desktop: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const grid = canvasElement.querySelector('[data-slot="assistant-settings-placeholder-grid"]')!;
    await expect(canvas.getByText(args.title)).toBeInTheDocument();
    await expect(canvas.getAllByTestId('Skeleton')).toHaveLength(21);
    await expect(getComputedStyle(grid).gridTemplateColumns.split(' ')).toHaveLength(2);
  },
};

export const CenteredPhoneDark: Story = {
  args: { centeredTitle: true },
  globals: { theme: 'dark', viewport: { value: 'phone', isRotated: false } },
  play: async ({ canvasElement, args }) => {
    const title = within(canvasElement).getByText(args.title);
    const grid = canvasElement.querySelector('[data-slot="assistant-settings-placeholder-grid"]')!;
    const card = grid.querySelector('[data-slot="surface-card"]')!;
    await expect(getComputedStyle(title).textAlign).toBe('center');
    await expect(getComputedStyle(grid).gridTemplateColumns.split(' ')).toHaveLength(1);
    await waitFor(() => expect(getComputedStyle(card).backgroundColor).toBe('rgb(24, 33, 47)'));
  },
};

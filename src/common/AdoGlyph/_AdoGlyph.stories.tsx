import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { AdoGlyph } from './AdoGlyph';

const meta = {
  title: 'Components/AdoGlyph',
  component: AdoGlyph,
  args: { size: 24 },
} satisfies Meta<typeof AdoGlyph>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Glyph: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelector('svg[aria-hidden="true"]')).toBeVisible();
  },
};

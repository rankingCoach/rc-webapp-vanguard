import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AccountInsightItem } from './AccountInsightItem';

const meta = {
  title: 'Components/AccountInsightItem',
  component: AccountInsightItem,
  args: { text: 'Clicks', value: '250', infoText: 'This a a demo info text' },
} satisfies Meta<typeof AccountInsightItem>;
export default meta;
type Story = StoryObj<typeof meta>;

const figure = (designLanguage: boolean, theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  args: { isSummaryFigure: designLanguage },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    if (designLanguage) body.setAttribute('data-design-language', '');
    else body.removeAttribute('data-design-language');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const value = canvas.getByText('250');
    await expect(value).toBeVisible();
    await expect(canvas.getByText('Clicks')).toBeVisible();
    if (designLanguage) {
      await expect(getComputedStyle(value).fontSize).toBe('24px');
      await expect(getComputedStyle(value).color).toBe('rgb(246, 249, 252)');
    }
  },
});

export const Classic = figure(false, 'light');
export const DesignLanguage = figure(true, 'dark');

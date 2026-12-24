import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { ReviewWidget } from './ReviewWidget';

const meta: Meta<typeof ReviewWidget> = {
  title: 'Vanguard/Common/ReviewWidget',
  component: ReviewWidget,
  args: {
    labels: {
      copy: 'Copy the widget code',
      save: 'Save',
      buttonBackground: 'Button background color',
      buttonBackgroundHover: 'Button background hover color',
      buttonText: 'Button text color',
      buttonTextHover: 'Button text hover color',
      widgetText: 'Widget text color',
      widgetBackground: 'Widget background color',
    },
    ready: {
      preview: <div>Write a review</div>,
      cornerRoundness: <div>Corner Roundedness</div>,
      language: <div>Widget language</div>,
      preferredSite: <div>Preferred review site</div>,
      positiveResponse: <div>Positive response</div>,
      negativeResponse: <div>Negative response</div>,
      colors: { buttonBackground: '#123456' },
      opacity: { value: 30, formatted: '30%', label: 'Widget background opacity', onValueChange: fn() },
      onColorChange: fn(),
      onCopy: fn(),
      onSave: fn(),
    },
  },
};
export default meta;
type Story = StoryObj<typeof meta>;

// Classic keeps its own Save button (48px); the opacity shows its value.
const expectSaveAndOpacity = async (container: HTMLElement) => {
  const canvas = within(container);
  await expect(canvas.getByTestId('review-widget-save_button').getBoundingClientRect().height).toBe(48);
  await expect(within(canvas.getByTestId('review-widget-transparency')).getByText('30%')).toBeVisible();
  await waitFor(() => expect(container.getAnimations({ subtree: true })).toHaveLength(0));
  await expectClassicPaint(container, 'editor');
};

export const Panel: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Write a review')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Copy the widget code' }));
    await expect(args.ready?.onCopy).toHaveBeenCalledOnce();
    await expectSaveAndOpacity(canvasElement);
  },
};

export const Cards: Story = {
  args: { layout: 'cards' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ReviewWidget_PreviewCard')).toHaveTextContent('Write a review');
    await expect(canvas.getByTestId('ReviewWidget_SiteLanguageCard')).toHaveTextContent('Widget language');
    await expect(canvas.getByTestId('ReviewWidget_AutoResponsesCard')).toHaveTextContent('Negative response');
    await expect(canvas.getByText('30%')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Copy the widget code' })).not.toBeInTheDocument();
    await expectSaveAndOpacity(canvasElement);
  },
};

export const CardsDark: Story = { ...Cards, globals: { theme: 'dark' } };

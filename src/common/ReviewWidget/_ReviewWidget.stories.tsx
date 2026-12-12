import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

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

export const Panel: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Write a review')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Copy the widget code' }));
    await expect(args.ready?.onCopy).toHaveBeenCalledOnce();
  },
};

export const DesignLanguageCards: Story = {
  args: { layout: 'cards' },
  beforeEach: () => {
    const old = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'designLanguage');
    return () => {
      if (old === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', old);
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ReviewWidget_PreviewCard')).toHaveTextContent('Write a review');
    await expect(canvas.getByTestId('ReviewWidget_SiteLanguageCard')).toHaveTextContent('Widget language');
    await expect(canvas.getByTestId('ReviewWidget_AutoResponsesCard')).toHaveTextContent('Negative response');
    await expect(canvas.getByText('30%')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Copy the widget code' })).not.toBeInTheDocument();
  },
};

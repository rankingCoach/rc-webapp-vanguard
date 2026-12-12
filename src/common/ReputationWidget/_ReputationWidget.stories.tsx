import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from 'storybook/test';

import { ReputationWidget } from './ReputationWidget';

const meta: Meta<typeof ReputationWidget> = {
  title: 'Vanguard/Common/ReputationWidget',
  component: ReputationWidget,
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
      preview: <div>Latest customer reviews</div>,
      sizeField: <div>Widget size</div>,
      cornerRoundness: <div>Corner Roundedness</div>,
      reviewSources: <div>Reviews source</div>,
      ratings: { title: 'Reviews ratings', hint: '4 and 5 star reviews by default', label: 'Show only 5 star reviews', checked: false, onChange: fn() },
      formLink: <div>Review form link</div>,
      language: <div>Widget language</div>,
      buttonText: <div>Link label</div>,
      colors: { widgetBackground: '#234567' },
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
    await expect(canvas.getByText('Latest customer reviews')).toBeVisible();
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
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ReputationWidget_PreviewCard')).toHaveTextContent('Latest customer reviews');
    const settings = within(canvas.getByTestId('ReputationWidget_SettingsCard'));
    await expect(settings.getByText('Widget language')).toBeVisible();
    await expect(settings.getByText('30%')).toBeVisible();
    await userEvent.click(settings.getByRole('checkbox', { name: 'Show only 5 star reviews' }));
    await expect(args.ready?.ratings?.onChange).toHaveBeenCalledWith(true);
  },
};

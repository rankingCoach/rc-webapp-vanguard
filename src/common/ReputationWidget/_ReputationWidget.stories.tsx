import type { Meta, StoryObj } from '@storybook/react';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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

export const HostlessPanelPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <div style={{ backgroundColor: 'rgb(135, 62, 92)' }}>
      <div data-testid="classic-preview-reference" style={{ background: 'var(--fn-bg)' }} />
      <div data-testid="default-preview-role" style={{ background: 'var(--vgk-role-surface)' }} />
      <ReputationWidget {...args} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const preview = canvas.getByText('Latest customer reviews').parentElement!;
    const fixture = canvas.getByTestId('classic-preview-reference').parentElement!;
    const classic = canvas.getByTestId('classic-preview-reference');
    const surface = canvas.getByTestId('default-preview-role');
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    body.removeAttribute('data-design-language');
    try {
      expect(getComputedStyle(preview).backgroundColor).toBe(getComputedStyle(classic).backgroundColor);
      fixture.style.setProperty('--fn-bg', 'rgb(236, 218, 180)');
      expect(getComputedStyle(preview).backgroundColor).toBe('rgb(236, 218, 180)');
    } finally {
      fixture.style.removeProperty('--fn-bg');
      if (previousLook !== null) body.setAttribute('data-design-language', previousLook);
    }
    const paints = readPresetStyles(() => getComputedStyle(preview).backgroundColor === getComputedStyle(surface).backgroundColor);
    expect.soft(paints.defaultLookLight).toBe(true);
    expect(paints.defaultLookDark).toBe(true);
  },
};

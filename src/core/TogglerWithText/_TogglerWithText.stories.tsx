import styles from './_TogglerWithText.module.scss';
import type { StoryObj } from '@storybook/react';
import { SbDecorator, disableControls } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { TogglerWithText } from './TogglerWithText';

export default {
  ...SbDecorator({
    title: 'Vanguard/TogglerWithText',
    component: TogglerWithText,
    extra: { argTypes: disableControls(['onValueChange']) },
  }),
};

type Story = StoryObj<typeof TogglerWithText>;

export const TogglerWithTextStory: Story = {
  args: { left: 'Annual', right: 'Monthly', togglerState: 'left' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByTestId('right'));
    await expect(canvas.getByTestId('right')).toHaveAttribute('data-selected');
  },
};

export const TogglerWithNode: Story = {
  args: {
    left: {
      value: 'Annual',
      component: (
        <div className={styles.comparisonRow}>
          <Text>Annual</Text>
          <Text color="--a3500" type={TextTypes.textHelp} fontWeight={FontWeights.bold}>Save 33%</Text>
        </div>
      ),
    },
    right: 'Monthly',
    togglerState: 'left',
  },
};

export const TogglerTrackDebtPaint: Story = {
  args: { left: 'Annual', right: 'Monthly', togglerState: 'left' },
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: (args) => (
    <>
      <TogglerWithText {...args} testId="rounded-track" />
      <TogglerWithText {...args} testId="square-track" theme="square" />
      <div style={{ '--n200': '#123456', '--fn-bg-var': '#345678' } as React.CSSProperties}>
        <TogglerWithText {...args} testId="branded-track" />
      </div>
      <div style={{ '--fn-bg-var': '#345678' } as React.CSSProperties}>
        <TogglerWithText {...args} testId="branded-fallback" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const tracks = ['rounded-track', 'square-track', 'branded-track', 'branded-fallback'].map((id) => canvas.getByTestId(id));
    const paint = readPresetStyles(() => tracks.map((track) => getComputedStyle(track).backgroundColor));
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual([
      ['oklch(0.97 0 0)', 'oklch(0.97 0 0)', 'rgb(18, 52, 86)', 'rgb(52, 86, 120)'],
      ['oklch(0.269 0 0)', 'oklch(0.269 0 0)', 'rgb(18, 52, 86)', 'rgb(52, 86, 120)'],
    ]);

    document.body.removeAttribute('data-design-language');
    await waitFor(() => expect(tracks.map((track) => track.style.backgroundColor)).toEqual([
      'var(--n200)', 'var(--n200)', 'var(--n200)', 'var(--n200)',
    ]));
  },
};

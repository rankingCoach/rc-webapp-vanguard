import { alignItemsCenter, dFlex, gap1 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import type { StoryObj } from '@storybook/react';
import { SbDecorator, disableControls } from '@test-utils/get-storybook-decorator';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { expect, userEvent, within } from 'storybook/test';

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
        <div className={classNames(dFlex, alignItemsCenter, gap1)}>
          <Text>Annual</Text>
          <Text color="--a3500" type={TextTypes.textHelp} fontWeight={FontWeights.bold}>Save 33%</Text>
        </div>
      ),
    },
    right: 'Monthly',
    togglerState: 'left',
  },
};

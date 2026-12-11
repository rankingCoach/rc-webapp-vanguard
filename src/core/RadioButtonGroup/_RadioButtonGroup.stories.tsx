import type { StoryObj } from '@storybook/react';
import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, userEvent, within } from 'storybook/test';

import { RadioButtonGroup } from './RadioButtonGroup';

export default {
  ...SbDecorator({
    title: 'Vanguard/RadioButtonGroup',
    component: RadioButtonGroup,
    extra: { argTypes: disableControls(['formconfig', 'testId', 'value', 'onValueChange', 'formClassName', 'name']) },
  }),
};

type Story = StoryObj<typeof RadioButtonGroup>;

export const RadioButtonGroupStory: Story = {
  args: {
    name: 'option',
    direction: 'row',
    defaultValue: 'opt-1',
    options: [
      { labelText: 'Option 1', value: 'opt-1' },
      { labelText: 'Option 2', value: 'opt-2' },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('radio-button0')).toBeChecked();
    await userEvent.click(canvas.getByText('Option 2'));
    await expect(canvas.getByTestId('radio-button0')).not.toBeChecked();
    await expect(canvas.getByTestId('radio-button1')).toBeChecked();
  },
};

export const CancelSelection: Story = {
  args: {
    ...RadioButtonGroupStory.args,
    onValueChange: (_value, details) => details.cancel(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByText('Option 2'));
    await expect(canvas.getByTestId('radio-button0')).toBeChecked();
    await expect(canvas.getByTestId('radio-button1')).not.toBeChecked();
  },
};

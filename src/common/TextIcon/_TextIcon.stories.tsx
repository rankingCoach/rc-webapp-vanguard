import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { TextIcon } from './TextIcon';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/TextIcon',
    component: TextIcon,
  }),
};

type Story = StoryObj<typeof TextIcon>;

export const Primary: Story = {
  render: () => {
    return (
      <div>
        <TextIcon icon={IconNames.add}>TEST</TextIcon>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('icon')).toBeVisible(), { timeout: 5000 });
    await expect(canvas.getByText('TEST')).toBeVisible();
  },
};

/** Without children the text slot shows a dash. */
export const NoChildren: Story = {
  render: () => {
    return (
      <div>
        <TextIcon icon={IconNames.add} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByText('—')).toBeVisible(), { timeout: 5000 });
  },
};

export const WithIconColor = () => {
  return (
    <div>
      <TextIcon iconColor={'--e500'} icon={IconNames.add} />
    </div>
  );
};

export const WithIconFillColor: Story = {
  render: () => {
    return (
      <div>
        <TextIcon
          iconHasCircle={true}
          iconCircleSize={32}
          iconFillColor={'--p100'}
          iconColor={'--p500'}
          icon={IconNames.add}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(canvas.getByTestId('icon')).toBeVisible(), { timeout: 5000 });
    await expect(canvas.getByText('—')).toBeVisible();
  },
};

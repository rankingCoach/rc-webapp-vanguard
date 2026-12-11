import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { expect, within } from 'storybook/test';
import { StarAverage } from './StarAverage';

type Story = StoryObj<typeof StarAverage>;

export default {
  ...SbDecorator({
    title: 'components/_common/StarAverage',
    component: StarAverage,
    // The value is written in the VanguardEnvironment locale (no provider here, so German: "4,8").
  }),
};

const expectValue = async (canvasElement: HTMLElement, value: string) =>
  expect(await within(canvasElement).findByText(value)).toBeInTheDocument();

/** The page size: the location summary header and the dashboard's own-rating column. */
export const Default: Story = {
  args: { value: 4.84, starSize: 24, valueSize: 28, starColor: '--a2900', valueColor: '--fn-fg' },
  play: async ({ canvasElement }) => expectValue(canvasElement, '4,8'),
};

/** The competitor rows: map sidebar and the setup handover's competitor thumbs. */
export const Small: Story = {
  args: { value: 4, starSize: 12, valueSize: 12, starColor: '--a2900', valueColor: '--fn-fg-light' },
  play: async ({ canvasElement }) => expectValue(canvasElement, '4,0'),
};

/** On the location summary's cover picture: light value, light empty stars. */
export const OnDarkCover: Story = {
  args: { value: 3.66, starSize: 20, starColor: '--a2900', starBackgroundColor: '--n200', valueColor: '--n000' },
  render: (args) => (
    <div style={{ background: 'var(--n900)', padding: 16 }}>
      <StarAverage {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => expectValue(canvasElement, '3,7'),
};

/** Without the right to see the value: zero stars, the value blurred. */
export const Blurred: Story = {
  args: { value: 4.84, starSize: 20, starColor: '--a2900', isBlurred: true },
  play: async ({ canvasElement }) => expectValue(canvasElement, '0,0'),
};

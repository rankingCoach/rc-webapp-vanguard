import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { DotsChart } from './DotsChart';
import styles from './DotsChart.module.scss';

const meta = {
  title: 'Components/DotsChart',
  component: DotsChart,
  args: { percentage: 42.5 },
} satisfies Meta<typeof DotsChart>;

export default meta;
type Story = StoryObj<typeof meta>;

export const RoundedPercentage: Story = {
  play: async ({ canvasElement }) => {
    await expect(canvasElement.getElementsByClassName(styles.dotsChartDotFilled)).toHaveLength(43);
    await expect(canvasElement.getElementsByClassName(styles.dotsChartDotEmpty)).toHaveLength(57);
  },
};

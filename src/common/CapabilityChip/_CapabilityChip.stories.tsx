import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { CapabilityChip } from './CapabilityChip';

const meta = {
  title: 'Vanguard/Common/CapabilityChip',
  component: CapabilityChip,
  args: {
    capabilityLabel: 'Files',
    levelLabel: 'Read only',
    icon: <span aria-hidden="true">F</span>,
    isAboveReading: false,
    testId: 'read',
  },
} satisfies Meta<typeof CapabilityChip>;

export default meta;
type Story = StoryObj<typeof meta>;

const tones = (theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  render: (args) => (
    <div style={{ backgroundColor: 'var(--fn-bg-surface)', display: 'flex', gap: 8, padding: 16 }}>
      <CapabilityChip {...args} />
      <CapabilityChip
        capabilityLabel="Mail"
        levelLabel="Write, asking first"
        icon={<span aria-hidden="true">M</span>}
        isAboveReading
        testId="write"
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = canvas.getByTestId('read');
    const write = canvas.getByTestId('write');
    await expect(read).toHaveTextContent('Files · Read only');
    await expect(write).toHaveTextContent('Mail · Write, asking first');
    await waitFor(() => {
      expect(getComputedStyle(read).color).toBe(theme === 'dark' ? 'rgb(185, 197, 216)' : 'rgb(80, 101, 134)');
      expect(getComputedStyle(write).color).toBe(theme === 'dark' ? 'rgb(109, 179, 255)' : 'rgb(0, 54, 158)');
    });
    await expectClassicPaint(canvasElement, 'capability chips');
  },
});

export const Light: Story = tones('light');
export const Dark: Story = tones('dark');

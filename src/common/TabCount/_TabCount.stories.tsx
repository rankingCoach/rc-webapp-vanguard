import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { Text } from '@vanguard/Text/Text';
import { expect, within } from 'storybook/test';
import { TabCount } from './TabCount';

type Story = StoryObj<typeof TabCount>;

const meta = SbDecorator({
  title: 'BuildingBlocks/TabCount',
  component: TabCount,
});
export default { ...meta };

/** A tab label with a warning count (SWP-09) and a label with a neutral count (SWP-18), as the boards draw them. */
const renderLabels = () => (
  <div style={{ display: 'flex', gap: 32, alignItems: 'center', padding: 24 }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Text>{'Connections'}</Text>
      <TabCount count={2} tone="warn" testId="tab-count-warn" accessibleText={<Text>{'Connections'}</Text>} />
    </span>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <Text>{'Review sources'}</Text>
      <TabCount count={3} testId="tab-count-neutral" />
    </span>
    <TabCount count={0} testId="tab-count-zero" />
  </div>
);

/** An 18 px pill, 11 / 700, warning tone and neutral tone; 0 renders nothing. */
export const Tones: Story = {
  render: renderLabels,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const warn = canvas.getByTestId('tab-count-warn');
    const neutral = canvas.getByTestId('tab-count-neutral');
    await expect(getComputedStyle(warn).height).toBe('18px');
    await expect(warn.textContent).toContain('2');
    await expect(getComputedStyle(neutral).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    await expect(canvas.queryByTestId('tab-count-zero')).toBeNull();
    await expectClassicPaint(warn, 'warning');
    await expectClassicPaint(neutral, 'neutral');
  },
};

export const Dark: Story = { ...Tones, globals: { theme: 'dark' } };

import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { Tag } from './Tag/Tag';

const meta = { title: 'Vanguard/Tag/Hostless filled chip', component: Tag } satisfies Meta<typeof Tag>;
export default meta;
type Story = StoryObj<typeof Tag>;

export const FilledChipInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Tag variant="chip-filled" text="Scheduled" />
      <div style={{ '--button-muted-text-color': '#123456' } as CSSProperties}>
        <Tag variant="chip-filled" text="Branded" />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const plain = canvas.getByText('Scheduled');
    const custom = canvas.getByText('Branded');
    const styles = readPresetStyles(() => [getComputedStyle(plain).color, getComputedStyle(custom).color]);
    expect.soft(styles.shadcnLight).toEqual(['oklch(0.145 0 0)', 'rgb(18, 52, 86)']);
    expect(styles.shadcnDark).toEqual(['oklch(0.985 0 0)', 'rgb(18, 52, 86)']);
  },
};

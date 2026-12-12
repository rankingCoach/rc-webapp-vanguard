import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import { Chip } from './Chip';

const meta = { title: 'Vanguard/Hostless/Chip ink and icon', component: Chip } satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InkAndDeleteIcon: Story = {
  args: { label: 'Hostless chip' },
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <Chip {...args} testId="filled" onDelete={() => undefined} />
      <Chip {...args} testId="outlined" variant="outlined" />
      <span data-testid="foreground-role" style={{ color: 'var(--dl-fg)' }} />
      <span data-testid="muted-role" style={{ color: 'var(--dl-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const ink = (selector: string) => getComputedStyle(canvasElement.querySelector(selector)!).color;
    const read = () => ({
      got: ['[data-testid="filled"]', '[data-testid="outlined"]', '[data-slot="chip-delete"]'].map(ink),
      want: ['[data-testid="foreground-role"]', '[data-testid="foreground-role"]', '[data-testid="muted-role"]'].map(
        ink,
      ),
    });
    const { shadcnLight, shadcnDark } = readPresetStyles(read);
    expect.soft(shadcnLight.got).toEqual(shadcnLight.want);
    expect.soft(shadcnDark.got).toEqual(shadcnDark.want);
  },
};

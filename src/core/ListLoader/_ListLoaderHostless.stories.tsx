import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';

import { ListLoader } from './ListLoader';

const meta = { title: 'Vanguard/ListLoader/Hostless', component: ListLoader } satisfies Meta<typeof ListLoader>;
export default meta;
type Story = StoryObj<typeof meta>;

export const LoaderPaint: Story = {
  args: { loadersCount: 1 },
  beforeEach: withoutStorybookTheme,
  render: ({ loadersCount }) => (
    <>
      <ListLoader loadersCount={loadersCount} />
      <div data-testid="roles" style={{ backgroundColor: 'var(--dl-surface)', borderColor: 'var(--dl-line)', color: 'var(--dl-skeleton-fill)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const panel = canvasElement.querySelector('[data-slot="list-loader-animation"]')!;
    const avatar = canvasElement.querySelector<HTMLElement>('[data-slot="list-loader-avatar"]')!;
    const bar = canvasElement.querySelector<HTMLElement>('[data-slot="list-loader-line"]')!;
    const colors = canvasElement.querySelector('[data-testid="roles"]')!;
    // Measure the base fill independently of the pulse animation's current frame.
    avatar.style.animation = 'none';
    bar.style.animation = 'none';
    const styles = readPresetStyles(() => {
      const roles = getComputedStyle(colors);
      return {
        panel: getComputedStyle(panel).backgroundColor === roles.backgroundColor,
        border: getComputedStyle(panel).borderColor === roles.borderColor,
        avatar: getComputedStyle(avatar).backgroundColor === roles.color,
        line: getComputedStyle(bar).backgroundColor === roles.color,
      };
    });
    const wanted = { panel: true, border: true, avatar: true, line: true };
    expect.soft(styles.shadcnLight).toEqual(wanted);
    expect(styles.shadcnDark).toEqual(wanted);
  },
};

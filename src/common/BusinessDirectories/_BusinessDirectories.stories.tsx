import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import styles from './BusinessDirectories.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { BusinessDirectories, ListingCheckerContent } from './BusinessDirectories';

const checkerStats = { total: 10, listed: 3, notListed: 5, incomplete: 2 };
const meta = {
  title: 'Components/BusinessDirectories',
  component: BusinessDirectories,
  args: {
    loaded: true,
    isConnected: false,
    isFullyOperational: true,
    dataSource: 'checker',
    canPublish: false,
    canManageOnlinePresence: true,
    checkerStats,
    directoriesStats: { total: 10, noAccess: 3, publishing: 2, published: 5 },
    onViewListings: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 400 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BusinessDirectories>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const dark = { beforeEach: look(true), globals: { theme: 'dark' } };

export const Checker: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not found in 50% of directories')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'See details' }));
    await expect(args.onViewListings).toHaveBeenCalledOnce();
  },
};
export const Service: Story = {
  ...dark,
  args: { isConnected: true, dataSource: 'listingService' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Published')).toBeVisible();
    await expect(canvas.getByText('5/50%')).toBeVisible();
  },
};
export const InlineChecker: Story = {
  ...dark,
  render: () => <ListingCheckerContent {...checkerStats} inlineCountAndLegend />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Not found in 50% of directories')).toBeVisible();
    await expect(canvas.getByText('3 (30%)')).toBeVisible();
  },
};
export const Loading: Story = {
  ...dark,
  args: { loaded: false },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getAllByTestId('Skeleton')).toHaveLength(4);
  },
};

export const HostlessStatusPaint: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: (args) => (
    <>
      <BusinessDirectories {...args} />
      <BusinessDirectories {...args} isConnected dataSource="listingService" />
      <ListingCheckerContent {...checkerStats} inlineCountAndLegend />
    </>
  ),
  play: ({ canvasElement }) => {
    const bars = canvasElement.querySelectorAll(`.${styles.bar}`);
    const dots = canvasElement.querySelectorAll(`.${styles.circle}`);
    expect(bars).toHaveLength(3);
    expect(dots).toHaveLength(9);
    const counts = within(canvasElement).getAllByText('3 (30%)');
    expect(counts).toHaveLength(2);
    for (const count of counts) expect(getComputedStyle(count).getPropertyValue('--fn-fg-light').trim()).toBe('');
    const read = () => ({
      bars: Array.from(bars, (bar) => Array.from(bar.children, (segment) => getComputedStyle(segment).backgroundColor)),
      dots: Array.from(dots, (dot) => getComputedStyle(dot).backgroundColor),
      countInk: counts.map((count) => getComputedStyle(count).color),
    });
    const looks = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      for (const colors of looks[scheme].bars) {
        expect(colors).toHaveLength(3);
        expect(new Set(colors).size).toBe(3);
        expect(colors).not.toContain('rgba(0, 0, 0, 0)');
      }
      expect(new Set(looks[scheme].dots)).toEqual(new Set(looks[scheme].bars[0]));
      expect(looks[scheme].dots).not.toContain('rgba(0, 0, 0, 0)');
    }
    expect(looks.defaultLookLight.countInk).toEqual(['oklch(0.556 0 0)', 'oklch(0.556 0 0)']);
    expect(looks.defaultLookDark.countInk).toEqual(['oklch(0.708 0 0)', 'oklch(0.708 0 0)']);
  },
};

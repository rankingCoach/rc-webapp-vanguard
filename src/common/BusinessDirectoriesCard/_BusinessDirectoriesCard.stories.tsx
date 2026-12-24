import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent as browserInput } from '@test-utils/storybook-browser-events';
import styles from './BusinessDirectoriesCard.module.scss';
import collapsibleStyles from './DirectoriesCardCollapsible.module.scss';
import { DirectoriesExtendedNetwork } from './DirectoriesExtendedNetwork';
import { DirectoriesCardCollapsible } from './DirectoriesCardCollapsible';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { IconNames } from '@vanguard/Icon/IconNames';
import { BusinessDirectoriesCard, type BusinessDirectoriesCardProps } from './BusinessDirectoriesCard';

const base: BusinessDirectoriesCardProps = {
  name: 'Local Directory',
  icon: '',
  status: 'incomplete',
  statusDetails: {
    statusText: 'Your business profile is incomplete.',
    statusBadgeStatus: 'warning',
    readableStatus: 'Incomplete',
    statusTextIcon: IconNames.exclamation,
    iconCircleColor: '--w100',
    iconColor: '--w600',
  },
  divergences: [
    { fieldReadable: 'Name', inSync: true, theirValue: 'Coffee House' },
    { fieldReadable: 'Phone', inSync: false },
    { fieldReadable: 'Website', inSync: true, theirValue: 'example.com' },
  ],
};
const meta = {
  title: 'Components/BusinessDirectoriesCard',
  component: BusinessDirectoriesCard,
  args: base,
} satisfies Meta<typeof BusinessDirectoriesCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Panel: Story = {
  args: { layout: 'panel' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const toggle = canvas.getByRole('button', { name: 'Show directory details' });
    await expect(canvas.getByText('Incomplete', { exact: true })).toBeVisible();
    await expect(within(canvas.getByRole('table')).getByText('Name', { exact: true })).toBeVisible();
    await userEvent.click(toggle);
    await waitFor(() => expect(canvas.getByText('Your business profile is incomplete.')).toBeVisible());
    await expect(canvas.getByText('Website', { exact: true })).toBeVisible();
    const card = canvasElement.querySelector<HTMLElement>(`.${styles.container}`)!;
    await waitFor(() => expect(card.getAnimations({ subtree: true })).toHaveLength(0));
    await expectClassicPaint(card, 'panel');
  },
};

export const Cards: Story = {
  args: {
    layout: 'cards',
    partners: [
      { alias: 'one', name: 'Partner One', icon: '' },
      { alias: 'two', name: 'Partner Two', icon: '' },
      { alias: 'three', name: 'Partner Three', icon: '' },
      { alias: 'four', name: 'Partner Four', icon: '' },
    ],
    link: 'https://example.com',
    onOpenListing: fn(),
    onShowPartners: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const table = canvas.getByTestId('DirectoriesCardDivergences_Table');
    await expect(within(table).queryByRole('rowheader', { name: 'Website' })).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: 'Show directory details' }));
    await expect(within(table).getByRole('rowheader', { name: 'Website' })).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'View listing' }));
    await expect(args.onOpenListing).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'View extended network' }));
    await expect(args.onShowPartners).toHaveBeenCalledOnce();
    const card = canvas.getByTestId('BusinessDirectoriesCard');
    await waitFor(() => expect(card.getAnimations({ subtree: true })).toHaveLength(0));
    await expectClassicPaint(card, 'card');
  },
};

export const CardsDark: Story = { ...Cards, globals: { theme: 'dark' } };

export const HostlessDirectoryCardPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: (args) => (
    <>
      <BusinessDirectoriesCard {...args} layout="panel" />
      <DirectoriesCardCollapsible {...args} status="publishing" pendingVerdict="overdue" hideBorder />
      <DirectoriesExtendedNetwork partners={[{ alias: 'one', name: 'Partner One', icon: '' }]} onOpen={fn()} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Show directory details' }));
    const divider = canvasElement.querySelector(`.${collapsibleStyles.cardBorder}`)!;
    const card = canvasElement.querySelector(`.${styles.container}`)!;
    const network = canvas.getByRole('button', { name: 'View extended network' });
    const warning = canvas.getByText('Longer than usual — we will check with our sync partner');
    network.style.transition = 'none';
    await browserInput.hover(network);
    const paints = readPresetStyles(() => ({
      card: getComputedStyle(card).backgroundColor,
      divider: getComputedStyle(divider).borderBottomWidth,
      hover: getComputedStyle(network).backgroundColor,
      warning: getComputedStyle(warning).color,
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(paints[scheme].card).not.toBe('rgba(0, 0, 0, 0)');
      expect(paints[scheme].divider).toBe('2px');
      expect(paints[scheme].hover).not.toBe('rgba(0, 0, 0, 0)');
    }
    expect(paints.defaultLookLight.card).not.toBe(paints.defaultLookDark.card);
    expect(paints.defaultLookLight.warning).toBe('rgb(154, 88, 6)');
    expect(paints.defaultLookDark.warning).toBe('rgb(239, 135, 0)');
  },
};

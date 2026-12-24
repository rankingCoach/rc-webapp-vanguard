import type { Meta, StoryObj } from '@storybook/react-vite';
import { page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { useState } from 'react';
import rowStyles from './BusinessDirectoriesPhoneRow/BusinessDirectoriesPhoneRow.module.scss';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import {
  BusinessDirectoriesList,
  type BusinessDirectoriesFilter,
  type BusinessDirectoriesListProps,
  type DirectoryListEntry,
} from './index';

const meta = {
  title: 'Vanguard/BusinessDirectoriesList',
  component: BusinessDirectoriesList,
  args: { groups: [] },
  decorators: [
    (Story, { parameters }) => (
      <VanguardThemeProvider config={{ preset: parameters.look ?? 'classic', ownSwitch: true }}>
        <Story />
      </VanguardThemeProvider>
    ),
  ],
} satisfies Meta<typeof BusinessDirectoriesList>;

export default meta;
type Story = StoryObj<typeof meta>;

type Status = DirectoryListEntry['status'];
const badges = {
  listed: 'success',
  published: 'success',
  notListed: 'danger',
  incomplete: 'warning',
  noAccess: 'danger',
  publishing: 'info',
} as const;
const labels = {
  listed: 'Found',
  published: 'Published',
  notListed: 'Not found',
  incomplete: 'Incomplete',
  noAccess: 'No access',
  publishing: 'Publishing',
} as const;

const entry = (
  alias: string,
  name: string,
  status: Status,
  patch: Partial<DirectoryListEntry> = {},
): DirectoryListEntry => ({
  alias,
  name,
  status,
  icon: '',
  statusDetails: {
    statusText: labels[status],
    readableStatus: labels[status],
    statusBadgeStatus: badges[status],
    statusTextIcon: IconNames.info,
    iconColor: 'currentColor',
    iconCircleColor: 'transparent',
  },
  ...patch,
});
const fieldCheck = [
  { fieldReadable: 'Name', inSync: true, theirValue: 'Sample business' },
  { fieldReadable: 'Address', inSync: false, theirValue: '85 Market Street' },
];
const noAccess = entry('blocked', 'City directory', 'noAccess');
const cases: DirectoryListEntry[] = [
  entry('matched', 'Found · every checked field matches', 'listed', {
    divergences: fieldCheck.map((field) => ({ ...field, inSync: true })),
  }),
  entry('no-check', 'Found · no field check, no link', 'listed'),
  entry('address', 'Incomplete · the address differs', 'incomplete', { divergences: fieldCheck }),
  entry('multiple', 'Incomplete · several fields differ', 'incomplete', {
    divergences: [
      ...fieldCheck,
      {
        fieldReadable: 'Opening times',
        inSync: false,
        theirValue: { openingHoursDays: [], alwaysOpen: true, noHoursAvailable: false, showAmPm: false },
      },
      { fieldReadable: 'Website', inSync: false, theirValue: 'example.test' },
    ],
  }),
  entry('not-found', 'Not found', 'notListed'),
  entry('published', 'Published · link, last check, publish delay, protected', 'published', {
    link: 'https://example.test/listing',
    lastCheck: 'Today',
    isProtected: true,
    publishDelay: 'May take one day',
  }),
  entry('published-no-link', 'Published · no link', 'published', {
    noLinkMessage: 'The directory does not provide a direct link.',
  }),
  entry('published-network', 'Published · extended network', 'published', {
    partners: [{ alias: 'partner', name: 'Directory partner', icon: '' }],
  }),
  entry('track', 'Publishing · submitted, on track', 'publishing', {
    pendingSince: 'Today',
    pendingSinceIsSubmission: true,
    pendingVerdict: 'onTrack',
  }),
  entry('slow', 'Publishing · waiting longer than usual', 'publishing', { pendingVerdict: 'slow' }),
  entry('overdue', 'Publishing · overdue', 'publishing', { pendingVerdict: 'overdue' }),
  entry('owner', 'Publishing · confirm listing', 'publishing', { pendingStage: 'ownerAction' }),
  entry('delay', 'Publishing · known delay', 'publishing', { problemsMessage: 'Publishing may take longer on Bing.' }),
  entry('no-details', 'Publishing · no pending details', 'publishing'),
  {
    ...noAccess,
    alias: 'solution',
    name: 'No access · reasons with what you can do',
    statusDetails: {
      ...noAccess.statusDetails,
      statusText: ['The directory needs confirmation.'],
      errorSolutions: [
        {
          message: 'The directory needs confirmation.',
          solution: 'Verify the directory account.',
          action: 'CLAIM_AT_DIRECTORY',
        },
      ],
    },
  },
  {
    ...noAccess,
    alias: 'no-solution',
    name: 'No access · a reason without a solution',
    statusDetails: {
      ...noAccess.statusDetails,
      statusText: ['The directory rejected this listing.'],
    },
  },
  { ...noAccess, name: 'No access · no reason given' },
  {
    ...noAccess,
    alias: 'duplicate',
    name: 'No access · another provider handles the listings',
    isDuplicateProvider: true,
  },
];

const listed = cases.filter(({ status }) => status === 'published' || status === 'publishing' || status === 'noAccess');
const checker = cases.filter(({ status }) => status === 'listed' || status === 'incomplete' || status === 'notListed');
const filterKeys = ['published', 'publishing', 'noAccess', 'listed', 'notListed', 'incomplete'] as const;

function ListFixture({
  entries,
  checked = '',
  ...props
}: Omit<BusinessDirectoriesListProps, 'groups'> & {
  entries: readonly DirectoryListEntry[];
  checked?: string;
}) {
  const [selected, setSelected] = useState(checked);
  const filters: BusinessDirectoriesFilter[] = filterKeys.map((key) => ({
    key,
    title: labels[key],
    count: entries.filter(({ status }) => status === key).length,
    checked: selected === key,
  }));
  const shown = entries.filter(({ status }) => !selected || status === selected);
  return (
    <BusinessDirectoriesList
      {...props}
      groups={[{ title: 'Directories', directories: shown, display: shown.length > 0 }]}
      directoriesCount={entries.length}
      filters={filters}
      onFilterToggle={(key, on) => setSelected(on ? key : '')}
      onSelectFilter={(key) => setSelected(key ?? '')}
    />
  );
}

function BeforeAfter({
  entries,
  checked,
  loading,
}: {
  entries: readonly DirectoryListEntry[];
  checked?: string;
  loading?: boolean;
}) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16 }}>
      <ListFixture entries={entries} checked={checked} loading={loading} />
      <ListFixture entries={entries} checked={checked} loading={loading} layout="cards" />
    </div>
  );
}

export const Loading: Story = { render: () => <BeforeAfter entries={listed} loading /> };
export const CheckerFindings: Story = { render: () => <BeforeAfter entries={checker} /> };
export const PublishedDirectories: Story = { render: () => <BeforeAfter entries={listed} /> };
/** The list as it is now paints the same with the empty attribute as without one. */
const expectSamePaint = async (canvasElement: HTMLElement, state: string) => {
  await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0));
  for (const list of within(canvasElement).getAllByTestId('BusinessDirectoriesList_Container'))
    await expectClassicPaint(list, state);
};

export const FilteredByNoAccess: Story = {
  render: () => <BeforeAfter entries={listed} checked="noAccess" />,
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByTestId('BusinessDirectoriesFilters_Chip_noAccess');
    await expect(chip).toHaveAttribute('aria-pressed', 'true');
    // The keyboard ring shows on selected and other chips, in every look.
    const other = within(canvasElement).getByTestId('BusinessDirectoriesFilters_Chip_published');
    const readShadow = (button: HTMLElement) => readPresetStyles(() => getComputedStyle(button).boxShadow);
    for (const button of [chip, other]) {
      const resting = Object.entries(readShadow(button));
      button.focus();
      const focused = readShadow(button);
      for (const [look, shadow] of resting) await expect(focused[look as keyof typeof focused], look).not.toBe(shadow);
      button.blur();
    }
    await expectSamePaint(canvasElement, 'filtered');
  },
};

export const FilteredByNoAccessDark: Story = { ...FilteredByNoAccess, globals: { theme: 'dark' } };
export const CardStates: Story = { render: () => <BeforeAfter entries={cases} /> };

const openDesktopCards = async (container: HTMLElement) => {
  const toggles = await within(container).findAllByTestId('business-directory-card-toggle');
  for (const toggle of toggles) await userEvent.click(toggle);
  await expect(toggles.length).toBeGreaterThan(0);
};

export const CardStatesOpened: Story = {
  ...CardStates,
  play: async ({ canvasElement }) => openDesktopCards(canvasElement),
};

export const AllCards: Story = {
  render: () => (
    <>
      <ListFixture entries={cases} layout="cards" hideFilters />
      <div data-testid="AllCards_Opened">
        <ListFixture entries={cases} layout="cards" hideFilters />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => openDesktopCards(within(canvasElement).getByTestId('AllCards_Opened')),
};

export const Phone: Story = {
  render: () => <ListFixture entries={listed} layout="cards" phoneLayout />,
  play: async ({ canvasElement }) => {
    await page.viewport(390, 844);
    const canvas = within(canvasElement);
    const segment = await canvas.findByTestId('directories-filter-segment');
    const all = within(segment).getByTestId('directories-filter-all');
    await expect(all).toHaveAttribute('aria-checked', 'true');
    const options = within(segment).getAllByRole('radio');
    await expect(options[1].getAttribute('data-testid')).toMatch(/noAccess|notListed|incomplete/);
    await userEvent.click(options[1]);
    await expect(options[1]).toHaveAttribute('aria-checked', 'true');
    await expect(all).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(all);
    await expect((await canvas.findAllByTestId('directories-phone-group')).length).toBeGreaterThan(0);
    const toggle = canvas.getAllByTestId('directory-row-toggle')[0];
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(canvas.getByTestId('directory-row-details')).toBeInTheDocument();
    // The open row has no ring, with a mouse or the keyboard, and the last row no line below it.
    toggle.focus();
    await expect(getComputedStyle(toggle).boxShadow).toBe('none');
    const rows = canvasElement.querySelectorAll(`.${rowStyles.row}`);
    await expect(getComputedStyle(rows[0]).borderBottomWidth).toBe('1px');
    await expect(getComputedStyle(rows[rows.length - 1]).borderBottomWidth).toBe('0px');
    await expectSamePaint(canvasElement, 'phone');
  },
};

export const PhoneChecker: Story = {
  render: () => <ListFixture entries={checker} layout="cards" phoneLayout />,
  play: async ({ canvasElement }) => {
    await page.viewport(390, 844);
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('directories-filter-segment')).toBeInTheDocument();
    await expect((await canvas.findAllByTestId('directory-row-toggle')).length).toBeGreaterThan(0);
    await expectSamePaint(canvasElement, 'phone checker');
  },
};

export const PhoneOpenStates: Story = {
  render: () => (
    <BusinessDirectoriesList
      layout="cards"
      phoneLayout
      hideFilters
      groups={cases.map((directory) => ({ title: directory.name, directories: [directory] }))}
    />
  ),
  play: async ({ canvasElement }) => {
    await page.viewport(390, 844);
    const toggles = await within(canvasElement).findAllByTestId('directory-row-toggle');
    for (const toggle of toggles) await userEvent.click(toggle);
    await expect(toggles.length).toBe(cases.length);
    await expectSamePaint(canvasElement, 'every open state');
  },
};

export const PhoneOpenStatesDark: Story = { ...PhoneOpenStates, globals: { theme: 'dark' } };

export const PhoneWithoutPhoneLayout: Story = {
  render: () => <ListFixture entries={listed} layout="cards" />,
  play: async ({ canvasElement }) => {
    await page.viewport(390, 844);
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('BusinessDirectoriesFilters_Chips')).toBeInTheDocument();
    await expect(canvas.queryByTestId('directories-filter-segment')).toBeNull();
    await expect(canvas.queryByTestId('directories-phone-group')).toBeNull();
  },
};

export const HostlessDarkPhone: Story = {
  ...Phone,
  parameters: { look: 'default' },
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    await page.viewport(390, 844);
    const canvas = within(canvasElement);
    const toggle = (await canvas.findAllByTestId('directory-row-toggle'))[0];
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    // The default look keeps its ring and the line below the last row.
    const rows = canvasElement.querySelectorAll(`.${rowStyles.row}`);
    await expect(getComputedStyle(rows[rows.length - 1]).borderBottomWidth).toBe('1px');
  },
};

export const ClassicPhoneListingAction: Story = {
  render: () => (
    <>
      <BusinessDirectoriesList
        layout="cards"
        phoneLayout
        hideFilters
        groups={[
          {
            title: 'Search',
            directories: [
              entry('host-action', 'Host listing', 'published', {
                link: 'https://example.test/host',
                onOpenListing: () => {},
              }),
              entry('standalone', 'Standalone listing', 'published', { link: 'https://example.test/standalone' }),
            ],
          },
        ]}
      />
      <Button
        testId="classic-listing-button-reference"
        type={ButtonTypes.default}
        size={ButtonSizes.large}
        icon={IconNames.newTab}
        iconPosition="right"
      >
        View listing
      </Button>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hostRow = within(canvas.getByTestId('directory-row-host-action'));
    await userEvent.click(hostRow.getByTestId('directory-row-toggle'));
    const control = hostRow.getByRole('button', { name: 'View listing' });
    const reference = within(canvas.getByTestId('classic-listing-button-reference')).getByRole('button', {
      name: 'View listing',
    });
    const readStyle = (element: HTMLElement) => {
      const { fontFamily, fontSize, fontWeight, lineHeight, padding, backgroundColor, height } =
        getComputedStyle(element);
      return { fontFamily, fontSize, fontWeight, lineHeight, padding, backgroundColor, height };
    };
    await expect(readStyle(control)).toEqual(readStyle(reference));
    // The accent of the text button, which is not Vanguard's own default button colour.
    const label = control.querySelector('.rc-text')!;
    await expect(getComputedStyle(label).color).toBe('rgb(0, 98, 255)');

    const standalone = within(canvas.getByTestId('directory-row-standalone'));
    await userEvent.click(standalone.getByTestId('directory-row-toggle'));
    const link = standalone.getByRole('link', { name: 'View listing' });
    await expect(link).toHaveAttribute('href', 'https://example.test/standalone');
    await expect(link).toHaveAttribute('target', '_blank');
  },
};

export const HostlessDirectoryFilterCount: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <ListFixture entries={listed} layout="cards" />,
  play: ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: /^Published/ });
    const caption = Array.from(button.querySelectorAll('[data-slot="text"]')).find((text) => /^\d+$/.test(text.textContent ?? ''))!;
    const previousColor = button.style.color;
    button.style.color = 'var(--vgk-role-accent)';
    let ink;
    try {
      ink = readPresetStyles(() => getComputedStyle(caption).color);
    } finally {
      button.style.color = previousColor;
    }
    expect(ink.defaultLookLight).toBe('oklch(0.145 0 0)');
    expect(ink.defaultLookDark).toBe('oklch(0.985 0 0)');
  },
};

export const ClassicPanelGroupSpacing: Story = {
  args: {
    hideFilters: true,
    layout: 'panel',
    groups: [
      { title: 'Search', directories: [entry('search-result', 'Search result', 'published')] },
      { title: 'Local', directories: [entry('local-result', 'Local result', 'published')] },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = canvas.getByTestId('BusinessDirectoriesList_Container');
    const groups = panel.firstElementChild?.children;
    await expect(groups).toHaveLength(2);
    for (const group of Array.from(groups ?? [])) {
      const row = group.lastElementChild;
      await expect(row).toBeVisible();
      // 4.0 rc app: the row's lazy sheet loads in head, the mb4 utility in body, so the row kept 32px.
      await expect(getComputedStyle(row!).marginBottom).toBe('32px');
    }
  },
};

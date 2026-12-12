import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { IconNames } from '@vanguard/Icon/IconNames';
import { BusinessDirectoriesList, type BusinessDirectoriesListProps } from './BusinessDirectoriesList';

const directory = {
  alias: 'sample',
  name: 'Sample Directory',
  icon: '',
  status: 'noAccess',
  statusDetails: {
    statusText: ['Verify your profile first.'],
    statusBadgeStatus: 'danger',
    readableStatus: 'No access',
    iconColor: 'currentColor',
    iconCircleColor: 'transparent',
    statusTextIcon: IconNames.info,
  },
} satisfies BusinessDirectoriesListProps['groups'][number]['directories'][number];

const base = {
  groups: [
    {
      title: 'Search',
      directories: [directory, { ...directory, alias: 'hidden', name: 'Hidden Directory', display: false }],
    },
    {
      title: 'Hidden group',
      display: false,
      directories: [{ ...directory, alias: 'group', name: 'Hidden Group Directory' }],
    },
  ],
  directoriesCount: 1,
  filters: [{ key: 'noAccess', title: 'No access', count: 1, checked: false }],
} satisfies BusinessDirectoriesListProps;

test('omits hidden groups and rows and reports a desktop status toggle', async () => {
  const onFilterToggle = vi.fn();
  render(<BusinessDirectoriesList {...base} layout="cards" onFilterToggle={onFilterToggle} />);
  expect(screen.getByText('Sample Directory')).toBeInTheDocument();
  expect(screen.queryByText('Hidden Directory')).not.toBeInTheDocument();
  expect(screen.queryByText('Hidden Group Directory')).not.toBeInTheDocument();

  const filter = screen.getByTestId('BusinessDirectoriesFilters_Chip_noAccess');
  await userEvent.click(filter);
  expect(onFilterToggle).toHaveBeenCalledExactlyOnceWith('noAccess', true);
  expect(filter).toHaveAttribute('aria-pressed', 'false');
});

test('renders compact rows and forwards phone filter and support actions', async () => {
  const onSelectFilter = vi.fn();
  const onReportProblem = vi.fn();
  render(
    <BusinessDirectoriesList
      {...base}
      groups={[{ title: 'Search', directories: [{ ...directory, onReportProblem }] }]}
      layout="cards"
      phoneLayout
      onSelectFilter={onSelectFilter}
    />,
  );
  const filter = screen.getByTestId('directories-filter-noAccess');
  await userEvent.click(filter);
  expect(onSelectFilter).toHaveBeenCalledExactlyOnceWith('noAccess');
  expect(screen.getByTestId('directories-filter-all')).toHaveAttribute('aria-checked', 'true');
  await userEvent.click(screen.getByTestId('directory-row-toggle'));
  const details = screen.getByTestId('directory-row-details');
  expect(within(details).getByText('Verify your profile first.')).toBeVisible();
  await userEvent.click(within(details).getByRole('button', { name: 'Report a problem' }));
  expect(onReportProblem).toHaveBeenCalledOnce();
});

test('keeps an unavailable section out of the page and uses the existing card placeholder during loading', () => {
  const { rerender } = render(<BusinessDirectoriesList {...base} visible={false} loading />);
  expect(screen.queryByTestId('BusinessDirectoriesList_Container')).not.toBeInTheDocument();
  rerender(<BusinessDirectoriesList {...base} layout="cards" loading hideFilters />);
  expect(screen.queryByText('Sample Directory')).not.toBeInTheDocument();
  expect(document.querySelector('[data-slot="skeleton"]')).toBeInTheDocument();
});

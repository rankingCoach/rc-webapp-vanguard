import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { IconNames } from '@vanguard/Icon/IconNames';
import { BusinessDirectoriesCard, type BusinessDirectoriesCardProps } from './BusinessDirectoriesCard';

const base: BusinessDirectoriesCardProps = {
  name: 'Local Directory',
  icon: 'google',
  status: 'incomplete',
  layout: 'cards',
  statusDetails: {
    statusText: 'Your profile is incomplete',
    statusBadgeStatus: 'warning',
    readableStatus: 'Incomplete',
    statusTextIcon: IconNames.exclamation,
    iconCircleColor: '--w100',
    iconColor: '--w600',
  },
  divergences: [
    { fieldReadable: 'Name', inSync: true, theirValue: 'Local Business' },
    { fieldReadable: 'Website', inSync: false, theirValue: 'example.com' },
    {
      fieldReadable: 'Opening times',
      inSync: true,
      theirValue: {
        openingHoursDays: [
          { dayOfWeek: 'MONDAY', open: true, openAllDay: false, intervals: [{ from: '09:00', to: '17:00' }] },
        ],
        alwaysOpen: false,
        noHoursAvailable: false,
        showAmPm: false,
      },
    },
  ],
};

test('shows only key fields when collapsed, then all fields and detail text when opened', () => {
  render(<BusinessDirectoriesCard {...base} />);
  const table = screen.getByTestId('DirectoriesCardDivergences_Table');
  expect(within(table).getByRole('rowheader', { name: 'Name' })).toBeVisible();
  expect(within(table).queryByRole('rowheader', { name: 'Website' })).not.toBeInTheDocument();
  expect(screen.queryByText('Your profile is incomplete')).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: 'Show directory details' }));
  expect(within(table).getByRole('rowheader', { name: 'Website' })).toBeVisible();
  expect(screen.getByText('Your profile is incomplete')).toBeVisible();
  expect(within(table).getByTestId('OpeningTimes_Container')).toHaveTextContent('09:00');
});

test('always shows not-found details without a toggle and delegates card-layout listing navigation', () => {
  const onOpenListing = vi.fn();
  const { rerender } = render(<BusinessDirectoriesCard {...base} status="notListed" />);
  expect(screen.queryByTestId('business-directory-card-toggle')).not.toBeInTheDocument();
  expect(screen.getByText('Your profile is incomplete')).toBeVisible();

  rerender(
    <BusinessDirectoriesCard {...base} status="listed" link="https://example.com" onOpenListing={onOpenListing} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'View listing' }));
  expect(onOpenListing).toHaveBeenCalledOnce();
});

test('uses the host labels for both directory toggle states', () => {
  render(<BusinessDirectoriesCard {...base} showDetailsLabel="Details anzeigen" hideDetailsLabel="Details ausblenden" />);
  fireEvent.click(screen.getByRole('button', { name: 'Details anzeigen' }));
  expect(screen.getByRole('button', { name: 'Details ausblenden' })).toBeInTheDocument();
});

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { CustomerListTable, type CustomerListRow } from './CustomerListTable';

const customers: CustomerListRow[] = [
  {
    id: 5,
    email: 'alex@example.test',
    name: 'Alex',
    date: '12 December',
    selected: true,
    status: { label: 'Sent', classic: 'sent', designLanguage: 'sent' },
  },
  {
    id: 7,
    email: 'rowan@example.test',
    name: 'Rowan',
    selected: false,
    status: { label: 'Not sent', classic: 'not_sent', designLanguage: 'not_sent', hideClassicIcon: true },
  },
];

describe('CustomerListTable', () => {
  it('uses the customer ID or the zero-based row index in the legacy QA selector', () => {
    render(
      <CustomerListTable customers={[
        { id: 0, email: 'zero@example.test', selected: false },
        { id: 'existing', email: 'named@example.test', selected: false },
        { email: 'fallback@example.test', selected: false },
      ]} />,
    );

    expect(screen.getByTestId('customer-list-row-0')).toHaveTextContent('zero@example.test');
    expect(screen.getByTestId('customer-list-row-existing')).toHaveTextContent('named@example.test');
    expect(screen.getByTestId('customer-list-row-2')).toHaveTextContent('fallback@example.test');
  });

  it('displays the total count and delegates single-row and header selection', async () => {
    const user = userEvent.setup();
    const onRowSelectionChange = vi.fn();
    const onSelectAllChange = vi.fn();
    render(
      <CustomerListTable
        customers={customers}
        customersCount={42}
        selection="some"
        onRowSelectionChange={onRowSelectionChange}
        onSelectAllChange={onSelectAllChange}
      />,
    );

    expect(screen.getByTestId('customer-list-count')).toHaveTextContent('Total contacts 42');
    const alex = within(screen.getByTestId('customer-list-row-5'));
    expect(alex.getByText('12 December')).toBeInTheDocument();
    expect(alex.getByText('Sent')).toBeInTheDocument();
    expect(alex.getByRole('checkbox')).toBeChecked();
    await user.click(alex.getByRole('checkbox'));
    expect(onRowSelectionChange).toHaveBeenCalledExactlyOnceWith(customers[0], false, 0);

    const selectAll = within(screen.getByTestId('customer-list-select-all')).getByRole('checkbox');
    expect(selectAll).toBePartiallyChecked();
    await user.click(selectAll);
    expect(onSelectAllChange).toHaveBeenCalledTimes(1);
  });

  it('selects the second contact when its fallback index equals the first contact ID', async () => {
    const rows = [
      { id: 1, name: 'Alex', email: 'alex@example.test', selected: false },
      { name: 'Rowan', email: 'rowan@example.test', selected: false },
    ];
    const onRowSelectionChange = vi.fn();
    render(<CustomerListTable customers={rows} onRowSelectionChange={onRowSelectionChange} />);

    const displayedRows = screen.getAllByTestId('customer-list-row-1');
    expect(displayedRows).toHaveLength(2);
    expect(displayedRows[0]).toHaveTextContent('alex@example.test');
    expect(displayedRows[1]).toHaveTextContent('rowan@example.test');
    await userEvent.click(within(displayedRows[1]).getByRole('checkbox'));

    expect(onRowSelectionChange).toHaveBeenCalledExactlyOnceWith(rows[1], true, 1);
  });

  it('hides the count, selection and optional columns when requested', () => {
    render(
      <CustomerListTable
        customers={customers}
        showCustomersTableTop={false}
        showSelector={false}
        displayDate={false}
        displayStatus={false}
        showEndOfListMessage={false}
      />,
    );
    expect(screen.getByText('alex@example.test')).toBeVisible();
    expect(screen.queryByTestId('customer-list-count')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText('Date')).not.toBeInTheDocument();
    expect(screen.queryByText('Status')).not.toBeInTheDocument();
    expect(screen.queryByText('You’ve reached the end of the list.')).not.toBeInTheDocument();
  });

  it('still renders the four-row loading placeholder', () => {
    render(<CustomerListTable customers={[]} hasMore />);
    const placeholder = screen.getByTestId('customer-list-placeholder');
    expect(placeholder.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
  });

  it('ends without a closing message and puts name and date into the phone line', () => {
    render(<CustomerListTable customers={customers} />);
    expect(screen.queryByText('You’ve reached the end of the list.')).not.toBeInTheDocument();
    expect(within(screen.getByTestId('customer-list-row-5')).getByTestId('customer-list-row-meta'))
      .toHaveTextContent('Alex · 12 December');
  });
});

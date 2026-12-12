import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditCategoriesBody } from './EditCategories';

const primary = { id: 1, name: 'Repair shop' };
const secondary = { id: 2, name: 'Electronics shop' };
const identified = {
  id: 3,
  name: 'Repair shop',
  externalId: 'auto_repair_shop',
};

test('prioritizes the first category and reports the delete and edit actions', async () => {
  const user = userEvent.setup();
  const onRemove = vi.fn();
  const onEditPrimary = vi.fn();
  const { rerender } = render(
    <EditCategoriesBody
      categories={[primary, secondary]}
      options={[]}
      maxCategories={10}
      onRemove={onRemove}
      onEditPrimary={onEditPrimary}
    />,
  );

  const primaryRow = screen.getByTestId('business-profile-categories-edit-tags');
  expect(within(primaryRow).getByText(primary.name)).toBeInTheDocument();
  expect(within(primaryRow).queryByText(secondary.name)).not.toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Edit primary category' }));
  expect(onEditPrimary).toHaveBeenCalledOnce();
  await user.click(primaryRow.querySelector<HTMLElement>('[data-slot="tag-delete"]')!);
  expect(onRemove).toHaveBeenCalledExactlyOnceWith(primary.id);
  rerender(<EditCategoriesBody categories={[secondary]} options={[]} maxCategories={10} />);
  expect(within(primaryRow).getByText(secondary.name)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Edit primary category' })).not.toBeInTheDocument();
});

test('labels duplicate search names and distinguishes the selected category by its ID', async () => {
  const user = userEvent.setup();
  const onSearchChange = vi.fn();
  const onAdd = vi.fn();
  const onAddRejected = vi.fn();
  render(
    <EditCategoriesBody
      categories={[primary]}
      options={[primary, identified]}
      maxCategories={10}
      onSearchChange={onSearchChange}
      onAdd={onAdd}
      onAddRejected={onAddRejected}
    />,
  );

  const search = screen.getByRole('combobox', { name: 'Search category' });
  await user.type(search, 'rep');
  expect(onSearchChange).toHaveBeenLastCalledWith('rep');
  await user.click(
    await screen.findByRole('option', { name: (_name, option) => option?.textContent === 'Repair shop' }),
  );
  expect(onAddRejected).toHaveBeenCalledExactlyOnceWith('duplicate');
  expect(onAdd).not.toHaveBeenCalled();

  await user.type(search, 'rep');
  await user.click(
    await screen.findByRole('option', {
      name: (_name, option) => option?.textContent === 'Repair shop (auto repair shop)',
    }),
  );
  expect(onAdd).toHaveBeenCalledExactlyOnceWith(identified.id);
  expect(search).toHaveValue('');
});

test('does not request additions at the category limit', async () => {
  const user = userEvent.setup();
  const onAdd = vi.fn();
  const onAddRejected = vi.fn();
  render(
    <EditCategoriesBody
      categories={[primary]}
      options={[secondary]}
      maxCategories={1}
      onAdd={onAdd}
      onAddRejected={onAddRejected}
    />,
  );

  await user.type(screen.getByRole('combobox', { name: 'Search category' }), 'ele');
  await user.click(
    await screen.findByRole('option', { name: (_name, option) => option?.textContent === secondary.name }),
  );
  expect(onAddRejected).toHaveBeenCalledExactlyOnceWith('limit');
  expect(onAdd).not.toHaveBeenCalled();
});

// Review 27 F3: restrict-to-options resets the textbox on blur; the controlled query must follow that reset as 4.0's
// uncontrolled field did, without a new search, and tell the host to cancel a queued lookup.
test('drops an uncommitted query on blur without searching, and asks the host to cancel the lookup', async () => {
  const user = userEvent.setup();
  const onSearchChange = vi.fn();
  const onSearchCancel = vi.fn();
  render(
    <EditCategoriesBody
      categories={[primary]}
      options={[]}
      maxCategories={10}
      onSearchChange={onSearchChange}
      onSearchCancel={onSearchCancel}
    />,
  );
  const input = screen.getByRole('combobox', { name: 'Search category' });

  await user.type(input, 'bak');
  expect(input).toHaveValue('bak');
  expect(onSearchChange).toHaveBeenLastCalledWith('bak');
  const searches = onSearchChange.mock.calls.length;
  await user.tab();

  expect(input).toHaveValue('');
  expect(onSearchChange).toHaveBeenCalledTimes(searches);
  expect(onSearchCancel).toHaveBeenCalledTimes(1);
});

test('a selection is not a dropped query: no cancel request', async () => {
  const user = userEvent.setup();
  const onAdd = vi.fn();
  const onSearchCancel = vi.fn();
  render(
    <EditCategoriesBody
      categories={[primary]}
      options={[secondary]}
      maxCategories={10}
      onAdd={onAdd}
      onSearchCancel={onSearchCancel}
    />,
  );
  const search = screen.getByRole('combobox', { name: 'Search category' });

  await user.type(search, 'Ele');
  await user.click(
    await screen.findByRole('option', { name: (_name, option) => option?.textContent === 'Electronics shop' }),
  );

  expect(onAdd).toHaveBeenCalledExactlyOnceWith(secondary.id);
  expect(search).toHaveValue('');
  expect(onSearchCancel).not.toHaveBeenCalled();
});

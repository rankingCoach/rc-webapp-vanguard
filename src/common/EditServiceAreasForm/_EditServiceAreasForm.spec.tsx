import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { EditServiceAreasForm } from './EditServiceAreasForm';

const london = { placeName: 'London, United Kingdom', hostId: 'london' };
const base = {
  mode: 'locally' as const,
  countryName: 'United Kingdom',
  suggestions: [london],
  areas: [{ id: 32, name: 'Westminster' }],
  maxAreas: 20,
};

test('shows local search and forwards the intact host suggestion and area ID', async () => {
  const user = userEvent.setup();
  const onSearchChange = vi.fn();
  const onSelectArea = vi.fn();
  const onRemoveArea = vi.fn();
  render(
    <EditServiceAreasForm
      {...base}
      onSearchChange={onSearchChange}
      onSelectArea={onSelectArea}
      onRemoveArea={onRemoveArea}
    />,
  );
  const search = screen.getByRole('combobox', { name: 'Search for a neighborhood, city or state' });
  await user.type(search, 'Lon');
  expect(onSearchChange).toHaveBeenLastCalledWith('Lon');
  await user.click(
    await screen.findByRole('option', { name: (_name, option) => option?.textContent === london.placeName }),
  );
  expect(onSelectArea.mock.calls[0][0]).toBe(london);
  expect(search).toHaveValue('');

  const tag = screen.getByText('Westminster').closest('[data-slot="tag"]')!;
  await user.click(tag.querySelector<HTMLElement>('[data-slot="tag-delete"]')!);
  expect(onRemoveArea).toHaveBeenCalledExactlyOnceWith(32);
});

test('accepts a controlled nationwide mode and hides local fields', async () => {
  const onModeChange = vi.fn();
  const { rerender } = render(<EditServiceAreasForm {...base} onModeChange={onModeChange} />);
  await userEvent.click(screen.getByRole('radio', { name: 'Nationwide in the United Kingdom' }));
  expect(onModeChange).toHaveBeenCalledExactlyOnceWith('nationwide');
  rerender(<EditServiceAreasForm {...base} mode="nationwide" />);
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByText('Westminster')).not.toBeInTheDocument();
});

test('leaves validation and pending save state with the host', async () => {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  const { rerender } = render(<EditServiceAreasForm {...base} onSave={onSave} onCancel={onCancel} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  rerender(<EditServiceAreasForm {...base} savable savingInProgress onSave={onSave} onCancel={onCancel} />);
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  rerender(<EditServiceAreasForm {...base} savable onSave={onSave} onCancel={onCancel} />);
  await userEvent.click(screen.getByRole('button', { name: 'Save' }));
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(onSave).toHaveBeenCalledOnce();
  expect(onCancel).toHaveBeenCalledOnce();
  rerender(<EditServiceAreasForm {...base} showFooterButtons={false} />);
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});

// Review 27 F3: restrict-to-options resets the textbox on blur; the controlled query must follow that reset as 4.0's
// uncontrolled field did, without a new search, and tell the host to cancel a queued lookup.
test('drops an uncommitted query on blur without searching, and asks the host to cancel the lookup', async () => {
  const user = userEvent.setup();
  const onSearchChange = vi.fn();
  const onSearchCancel = vi.fn();
  render(
    <EditServiceAreasForm
      {...base}
      suggestions={[]}
      areas={[]}
      showFooterButtons={false}
      onSearchChange={onSearchChange}
      onSearchCancel={onSearchCancel}
    />,
  );
  const input = screen.getByRole('combobox', { name: 'Search for a neighborhood, city or state' });

  await user.type(input, 'Ber');
  expect(input).toHaveValue('Ber');
  const searches = onSearchChange.mock.calls.length;
  await user.tab();

  expect(input).toHaveValue('');
  expect(onSearchChange).toHaveBeenCalledTimes(searches);
  expect(onSearchCancel).toHaveBeenCalledTimes(1);
});

test('a selection is not a dropped query: no cancel request', async () => {
  const user = userEvent.setup();
  const onSelectArea = vi.fn();
  const onSearchCancel = vi.fn();
  render(
    <EditServiceAreasForm
      {...base}
      showFooterButtons={false}
      onSelectArea={onSelectArea}
      onSearchCancel={onSearchCancel}
    />,
  );
  const input = screen.getByRole('combobox', { name: 'Search for a neighborhood, city or state' });

  await user.type(input, 'Lon');
  await user.click(
    await screen.findByRole('option', { name: (_name, option) => option?.textContent === london.placeName }),
  );

  expect(onSelectArea).toHaveBeenCalledExactlyOnceWith(london);
  expect(input).toHaveValue('');
  expect(onSearchCancel).not.toHaveBeenCalled();
});

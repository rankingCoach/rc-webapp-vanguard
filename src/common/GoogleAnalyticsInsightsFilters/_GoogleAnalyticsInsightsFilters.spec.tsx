import { render, screen, within } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { GoogleAnalyticsInsightsFilters } from './GoogleAnalyticsInsightsFilters';

it('keeps the date filter available without connected properties', () => {
  render(<GoogleAnalyticsInsightsFilters properties={[]} ranges={[]} onPropertyChange={vi.fn()} onDateRangeChange={vi.fn()} />);

  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.getByTestId('rangeselector-reference-input')).toBeInTheDocument();
});

it('shows the chosen property, exact descriptions and numeric option values', async () => {
  const onPropertyChange = vi.fn();
  render(
    <GoogleAnalyticsInsightsFilters
      properties={[
        { id: 21, title: 'Main Property', description: 'example.com' },
        { id: 42, title: 'Blog Property', description: 'example.com/blog' },
      ]}
      selectedPropertyId={21}
      onPropertyChange={onPropertyChange}
      ranges={[]}
      onDateRangeChange={vi.fn()}
    />,
  );
  const combobox = screen.getByRole('combobox');
  expect(combobox).toHaveTextContent('Main Property');
  await userEvent.click(combobox);
  const option = within(await screen.findByRole('listbox')).getByRole('option', { name: /Blog Property/ });
  expect(option).toHaveTextContent('example.com/blog');
  await userEvent.click(option);
  expect(onPropertyChange).toHaveBeenCalledExactlyOnceWith(42);
});

it('names the unselected property selector using the host label', () => {
  render(
    <GoogleAnalyticsInsightsFilters
      properties={[{ id: 21, title: 'Main Property' }]}
      propertyLabel="Analytics-Property"
      onPropertyChange={vi.fn()}
      ranges={[]}
      onDateRangeChange={vi.fn()}
    />,
  );
  expect(screen.getByRole('combobox', { name: 'Analytics-Property' })).toBeInTheDocument();
});

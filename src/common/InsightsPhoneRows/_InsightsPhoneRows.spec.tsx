import { describe, expect, test } from 'vitest';
import { render } from '@test-utils/test-utils';
import { fireEvent, screen } from '@testing-library/react';
import { INSIGHTS_PHONE_ROWS_INITIAL_COUNT, InsightsPhoneRowData, InsightsPhoneRows } from './InsightsPhoneRows';

const buildRows = (count: number): InsightsPhoneRowData[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `keyword-${index}`,
    name: `keyword ${index}`,
    figures: [
      { key: 'clicks', label: 'Clicks', value: index * 10 },
      { key: 'cpc', label: 'Cost Per Click', value: '€0.34' },
      { key: 'cost', label: 'Costs', value: undefined },
    ],
  }));

describe('InsightsPhoneRows', () => {
  test("shows each row's name with its figures, a missing figure as a dash", () => {
    render(<InsightsPhoneRows rows={buildRows(2)} isLoading={false} testId={'rows'} />);

    const rows = screen.getAllByTestId('rows-row');
    expect(rows).toHaveLength(2);
    expect(rows[1].textContent).toContain('keyword 1');
    expect(screen.getAllByTestId('rows-row-clicks')[1].textContent).toBe('Clicks10');
    expect(screen.getAllByTestId('rows-row-cpc')[0].textContent).toBe('Cost Per Click€0.34');
    expect(screen.getAllByTestId('rows-row-cost')[0].textContent).toBe('Costs–');
    expect(screen.queryByTestId('rows-toggle')).toBeNull();
  });

  test('lists the first six rows and all of them after Show more, six again after Show less', () => {
    render(<InsightsPhoneRows rows={buildRows(8)} isLoading={false} testId={'rows'} />);

    expect(screen.getAllByTestId('rows-row')).toHaveLength(INSIGHTS_PHONE_ROWS_INITIAL_COUNT);
    fireEvent.click(screen.getByTestId('rows-toggle_button'));
    expect(screen.getAllByTestId('rows-row')).toHaveLength(8);
    fireEvent.click(screen.getByTestId('rows-toggle_button'));
    expect(screen.getAllByTestId('rows-row')).toHaveLength(INSIGHTS_PHONE_ROWS_INITIAL_COUNT);
  });

  test('shows the skeleton and no rows or toggle while loading', () => {
    render(<InsightsPhoneRows rows={buildRows(8)} isLoading={true} testId={'rows'} />);

    expect(screen.getByTestId('rows-loading')).toBeInTheDocument();
    expect(screen.queryByTestId('rows-row')).toBeNull();
    expect(screen.queryByTestId('rows-toggle')).toBeNull();
  });
});

import {StoryObj} from '@storybook/react';
import {Table, TableProps, TableDataProps, TableRowProps} from '../Table';
import {fn, within, expect, waitFor} from 'storybook/test';
import { TableData as mockData, mockColumns, mockRows } from '../Table.mock';


// Story type
export type Story = StoryObj<typeof Table>;

// Mock data

export { mockColumns, mockRows, mockData };

export const manyRows: TableRowProps[] = [
  ...mockRows,
  {name: 'David Lee', email: 'david@example.com', role: 'Developer', status: 'Active', age: "25"},
  {name: 'Eva Garcia', email: 'eva@example.com', role: 'Designer', status: 'Active', age: "37"},
  {name: 'Frank Miller', email: 'frank@example.com', role: 'Manager', status: 'Inactive', age: "45"},
  {name: 'Grace Taylor', email: 'grace@example.com', role: 'Developer', status: 'Active', age: "23"},
  {name: 'Henry Davis', email: 'henry@example.com', role: 'Designer', status: 'Active', age: "23"},
];

export const manyRowsData: TableDataProps = {
  columns: mockColumns,
  collections: manyRows,
};

// Default props
export const defaultProps: TableProps = {
  data: mockData,
};

// Mock functions for pagination
export const mockOnNextPage = fn();
export const mockOnPrevPage = fn();
export const mockOnShowMore = fn();
export const mockOnShowLess = fn();

/**
 * Generic table test
 */
export const tableTest =
  async ({
           canvasElement,
           expectedRows,
           expectedColumns,
           exactRowCount = true,
         }: {
    canvasElement: HTMLElement;
    expectedRows: number;
    expectedColumns: number;
    exactRowCount?: boolean;
  }) => {
    const canvas = within(canvasElement);

    // Wait for table to appear
    const table = await canvas.findByRole('table');
    await expect(table).toBeInTheDocument();

    // Wait for headers
    const headers = await canvas.findAllByRole('columnheader');
    await expect(headers).toHaveLength(expectedColumns);

    // Now wait for the real body rows (not the Suspense fallback)
    await waitFor(() => {
      const bodyRows = table.querySelectorAll('tbody tr');

      if (exactRowCount) {
        expect(bodyRows.length).toBe(expectedRows);
      } else {
        expect(bodyRows.length).toBeGreaterThanOrEqual(expectedRows);
      }
    }, { timeout: 5000 });
  };
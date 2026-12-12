import type { TableColumnProps, TableDataProps, TableRowProps } from './Table';

export const mockColumns: TableColumnProps[] = [
  {alias: 'name', text: 'Name', styles: {minWidth: 160}},
  {alias: 'email', text: 'Email', styles: {minWidth: 160}},
  {alias: 'role', text: 'Role', styles: {minWidth: 160}},
  {alias: 'status', text: 'Status', styles: {minWidth: 160}},
  {alias: 'age', text: 'Age', styles: {minWidth: 160}},
];

export const mockRows: TableRowProps[] = [
  {name: 'John Doe', email: 'john@example.com', role: 'Developer', status: 'Active', age: "23"},
  {name: 'Jane Smith', email: 'jane@example.com', role: 'Designer', status: 'Active', age: "42"},
  {name: 'Bob Johnson', email: 'bob@example.com', role: 'Manager', status: 'Inactive', age: "34"},
  {name: 'Alice Brown', email: 'alice@example.com', role: 'Developer', status: 'Active', age: "26"},
  {name: 'Charlie Wilson', email: 'charlie@example.com', role: 'Designer', status: 'Active', age: "54"},
];

export const TableData: TableDataProps = {
  columns: mockColumns,
  collections: mockRows,
};

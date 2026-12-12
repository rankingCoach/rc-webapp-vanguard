import type { StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

import { CustomerListTable, CustomerListTablePlaceholder } from './CustomerListTable';

export default { title: 'Vanguard/Common/Customer List Table' };

const fixture = (look: 'classic' | 'default'): StoryObj => {
  const changeSelection = fn();
  return {
    beforeEach: () => {
      const body = document.body;
      const attribute = 'data-design-language';
      const original = body.getAttribute(attribute);
      if (look === 'classic') body.removeAttribute(attribute);
      else body.setAttribute(attribute, 'shadcn');
      return () => {
        if (original === null) body.removeAttribute(attribute);
        else body.setAttribute(attribute, original);
      };
    },
    render: () => (
      <CustomerListTable
        selection="some"
        customersCount={42}
        customers={[
          {
            id: 5,
            name: 'Alex',
            email: 'alex@example.test',
            date: '12 December',
            selected: true,
            status: { classic: 'sent', designLanguage: 'sent', label: 'Sent' },
          },
          {
            id: 7,
            name: 'Rowan',
            email: 'rowan@example.test',
            status: { classic: 'not_sent', designLanguage: 'not_sent', label: 'Not sent' },
          },
        ]}
        onRowSelectionChange={changeSelection}
      />
    ),
    play: async ({ canvasElement }) => {
      const canvas = within(canvasElement);
      await expect(canvas.getByTestId('customer-list-count')).toHaveTextContent('Total contacts 42');
      const row = within(canvas.getByTestId('customer-list-row-id-number-5'));
      await expect(row.getByText('Sent')).toBeVisible();
      const rowSelect = row.getByRole('checkbox');
      await expect(rowSelect).toBeChecked();
      await userEvent.click(row.getByText('alex@example.test'));
      await expect(changeSelection).toHaveBeenCalledOnce();
      await expect(changeSelection).toHaveBeenCalledWith(
        expect.objectContaining({ id: 5, email: 'alex@example.test' }),
        false,
        0,
      );
      const endMessage = canvas.queryByText('You’ve reached the end of the list.');
      if (look === 'classic') await expect(endMessage).toBeVisible();
      else await expect(endMessage).not.toBeInTheDocument();
    },
  };
};

export const Classic = fixture('classic');
export const Default = fixture('default');

export const Placeholder = {
  render: () => <CustomerListTablePlaceholder />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const placeholder = within(canvasElement).getByTestId('customer-list-placeholder');
    await expect(placeholder.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
  },
};

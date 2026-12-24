import type { StoryObj } from '@storybook/react-vite';
import { page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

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
      else body.setAttribute(attribute, 'default');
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
      const row = within(canvas.getByTestId('customer-list-row-5'));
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
      await expect(canvas.queryByText('You’ve reached the end of the list.')).not.toBeInTheDocument();
      if (look === 'classic') {
        await userEvent.unhover(canvasElement);
        await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0));
        await expectClassicPaint(canvasElement, 'table');
      }
    },
  };
};

export const Classic = fixture('classic');
export const ClassicDark: StoryObj = { ...Classic, globals: { theme: 'dark' } };
export const Default = fixture('default');

export const PhoneLongContacts: StoryObj = {
  render: () => (
    <CustomerListTable
      selection="none"
      customersCount={2}
      filter={{
        value: 'all',
        options: [{ key: 'all', title: 'Alle Kontakte anzeigen', value: 'all' }],
        onValueChange: fn(),
      }}
      customers={[
        {
          id: 1,
          name: 'Maximiliane Hohenstein-Schwarzenberger',
          email: 'maximiliane.hohenstein-schwarzenberger@handwerksbetrieb.example',
          date: '12. Dezember 2026',
          status: { designLanguage: 'not_sent', label: 'Noch nicht versendet' },
        },
        { id: 2, email: 'kurz@example.test', selected: true, status: { designLanguage: 'sent', label: 'Versendet' } },
      ]}
    />
  ),
  play: async ({ canvasElement }) => {
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(360, 844);
      const table = canvasElement.querySelector<HTMLElement>('[data-slot="customer-list-table"]')!;
      await expect(table.scrollWidth).toBeLessThanOrEqual(table.clientWidth);
      const row = within(within(canvasElement).getByTestId('customer-list-row-1'));
      const meta = row.getByTestId('customer-list-row-meta');
      await expect(meta).toBeVisible();
      await expect(meta.scrollWidth).toBeLessThanOrEqual(meta.clientWidth);
      await expect(row.getByText(/^maximiliane\./)).toHaveStyle({ textOverflow: 'ellipsis', overflowX: 'hidden' });
      await expect(row.getByTestId('customer-list-row-status').getBoundingClientRect().right).toBeLessThanOrEqual(
        table.getBoundingClientRect().right,
      );
      await waitFor(() => expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0));
      await expectClassicPaint(canvasElement, 'phone');
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};

export const Placeholder = {
  render: () => <CustomerListTablePlaceholder />,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const placeholder = within(canvasElement).getByTestId('customer-list-placeholder');
    await expect(placeholder.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(4);
  },
};

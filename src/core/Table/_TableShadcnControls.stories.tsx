import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { Table } from './Table';

export default { title: 'Vanguard/Table/Shadcn Controls' };

export const SortAndPager = {
  render: () => (
    <Table
      data={{
        columns: [{ alias: 'item', text: 'Invoice', sortable: true }],
        collections: [{ item: 'INV002' }, { item: 'INV001' }],
      }}
      clientPagination={{ pageSize: 1 }}
    />
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const { userEvent } = await import('vitest/browser');
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const canvas = within(canvasElement);
    try {
      for (const look of [null, '']) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await waitFor(() => expect(canvas.getByText('Next').closest('[data-slot=cta-with-icon]')?.tagName).toBe('DIV'));
        expect(canvas.queryByRole('button', { name: 'Next' })).not.toBeInTheDocument();
      }
      body.setAttribute('data-design-language', 'default');
      const sort = canvas.getByRole('button', { name: 'Invoice' });
      await waitFor(() => expect(sort.querySelector('[data-slot=table-sort-icon]')).toBeInTheDocument());
      expect(sort.querySelector('[data-slot=table-sort-icon]')).toHaveAttribute('aria-hidden', 'true');
      expect(getComputedStyle(sort).height).toBe('32px');
      const next = canvas.getByRole('button', { name: 'Next' });
      const back = canvas.getByRole('button', { name: 'Back' });
      expect(back).toBeDisabled();
      expect(next).toBeEnabled();
      expect(getComputedStyle(next).height).toBe('32px');
      expect(getComputedStyle(next).borderTopWidth).toBe('1px');
      expect(canvas.getByText('Page 1 of 2')).toBeInTheDocument();
      sort.focus();
      await userEvent.keyboard('{Enter}');
      expect(sort.closest('th')).toHaveAttribute('aria-sort', 'ascending');
      await waitFor(() => expect(canvas.getByText('INV001')).toBeInTheDocument());
      const readFocusPaint = () => {
        const { outlineColor, outlineWidth, outlineStyle } = getComputedStyle(next);
        return { outlineColor, outlineWidth, outlineStyle };
      };
      const measureFocus = async () => {
        sort.focus();
        const resting = readPresetStyles(readFocusPaint);
        await userEvent.tab();
        expect(next).toHaveFocus();
        expect(next.matches(':focus-visible')).toBe(true);
        const focused = readPresetStyles(readFocusPaint);
        return { resting, focused };
      };
      const transition = next.style.transition;
      next.style.transition = 'none';
      try {
        const hosted = await measureFocus();
        const restoreTheme = withoutStorybookTheme();
        const hostless = await measureFocus().finally(restoreTheme);
        for (const { resting, focused } of [hosted, hostless]) {
          for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
            expect(resting[scheme].outlineWidth).toBe('0px');
            expect(focused[scheme].outlineStyle).toBe('solid');
            expect(focused[scheme].outlineWidth).toBe('3px');
            expect(focused[scheme].outlineColor).not.toBe(resting[scheme].outlineColor);
          }
        }
      } finally {
        next.style.transition = transition;
      }
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(canvas.getByText('INV002')).toBeInTheDocument());
      expect(next).toBeDisabled();
      expect(back).toBeEnabled();
      expect(canvas.getByText('Page 2 of 2')).toBeInTheDocument();
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    }
  },
};

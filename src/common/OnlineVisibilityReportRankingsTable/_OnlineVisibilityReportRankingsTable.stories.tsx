import type { Meta, StoryObj } from '@storybook/react';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

import { OnlineVisibilityReportRankingsTable } from './OnlineVisibilityReportRankingsTable';

const meta = {
  title: 'Vanguard/Common/OnlineVisibilityReportRankingsTable',
  component: OnlineVisibilityReportRankingsTable,
  args: {
    title: 'Google Search',
    tableLabel: 'Google Search rankings',
    columnLabel: 'Keyword',
    providerIcon: <Avatar icon="googlesearch" size="small" />,
    locationName: 'London',
    keywords: [
      { name: 'bakery', position: 4, delta: 0 },
      { name: 'pastry', position: 2, delta: 5 },
      { name: 'cakes', position: 6, delta: -3 },
    ],
  },
} satisfies Meta<typeof OnlineVisibilityReportRankingsTable>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Rankings: Story = {
  play: async ({ canvasElement }) => {
    const table = within(within(canvasElement).getByRole('table', { name: 'Google Search rankings' }));
    await expect(table.getByRole('columnheader', { name: 'Keyword' })).toBeInTheDocument();
    await expect(table.getByRole('cell', { name: 'pastry' })).toBeInTheDocument();
    await expect(table.getByText('pastry').closest('tr')).toHaveTextContent(/\+\s*5/);
    await expect(table.getByText('-3')).toBeInTheDocument();
  },
};

export const Empty: Story = {
  args: { keywords: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Google Search')).toBeInTheDocument();
    await expect(canvas.queryByRole('table')).not.toBeInTheDocument();
    await expect(canvasElement.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(5);
  },
};

export const Loading: Story = { ...Empty, args: { isLoading: true } };


export const ClassicDeltaTransition: Story = {
  beforeEach: () => {
    const old = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (old !== null) document.body.setAttribute('data-design-language', old);
    };
  },
  render: function ChangingDelta(args) {
    const [delta, setDelta] = useState(0);
    return (
      <>
        <button type="button" onClick={() => setDelta((value) => value === 0 ? 2 : 0)}>Toggle delta</button>
        <OnlineVisibilityReportRankingsTable {...args} keywords={[{ name: 'bakery', position: 4, delta }]} />
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', { name: 'Toggle delta' });
    const badge = () => canvasElement.querySelector('.keyword-ranking-position-badge');
    await waitFor(() => expect(badge()).not.toBeInTheDocument());
    await userEvent.click(toggle);
    const opacity = () => Number(getComputedStyle(badge()!.parentElement!).opacity);
    await waitFor(() => {
      expect(badge()).toBeInTheDocument();
      expect(opacity()).toBeGreaterThan(0);
      expect(opacity()).toBeLessThan(1);
    });
    await waitFor(() => expect(opacity()).toBe(1));
    expect(badge()).toHaveTextContent(/\+\s*2/);

    await userEvent.click(toggle);
    await waitFor(() => {
      expect(badge()).toBeInTheDocument();
      expect(opacity()).toBeGreaterThan(0);
      expect(opacity()).toBeLessThan(1);
    });
    await waitFor(() => expect(badge()).not.toBeInTheDocument());
  },
};

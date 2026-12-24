import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';

import { EngagementPostsList, type EngagementPostsListProps } from './EngagementPostsList';

const renderList: EngagementPostsListProps['renderList'] = ({ filterSlot, aboveListSection, headerRefreshAction }) => (
  <section>
    {headerRefreshAction && (
      <button type="button" disabled={headerRefreshAction.disabled} onClick={headerRefreshAction.onClick}>
        {headerRefreshAction.label}
      </button>
    )}
    {filterSlot}
    {aboveListSection}
    <p>Post list</p>
  </section>
);

const meta: Meta<typeof EngagementPostsList> = {
  title: 'Vanguard/Common/EngagementPostsList',
  component: EngagementPostsList,
  args: {
    renderList,
    refresh: { label: 'Refresh posts', successMessage: 'Posts are up to date', onRefresh: fn() },
  },
};
export default meta;
type Story = StoryObj<typeof meta>;

export const Classic: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Post list')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Refresh posts' }));
    await expect(args.refresh?.onRefresh).toHaveBeenCalledOnce();
    await expectClassicPaint(canvasElement, 'refresh link');
  },
};

export const RefreshComplete: Story = {
  args: {
    refresh: { label: 'Refresh posts', successMessage: 'Posts are up to date', onRefresh: fn(), succeeded: true },
    filter: { control: <button type="button">Comments</button>, hint: 'Latest comments per post' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Posts are up to date')).toBeVisible();
    await expect(canvas.queryByRole('button', { name: 'Refresh posts' })).not.toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Comments' })).toBeVisible();
    await expectClassicPaint(canvasElement, 'refreshed');
  },
};

// The default look alone moves the refresh into the list's header.
export const DefaultRefreshComplete: Story = {
  beforeEach: () => {
    const old = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      if (old === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', old);
    };
  },
  args: RefreshComplete.args,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Posts are up to date')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Refresh posts' })).toBeDisabled();
  },
};

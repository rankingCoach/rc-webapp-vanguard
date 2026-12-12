import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import { EngagementPostsList } from './EngagementPostsList';

test('classic refresh renders above the list and is replaced by the success message', () => {
  const onRefresh = vi.fn();
  const refresh = { label: 'Refresh posts', successMessage: 'Posts are up to date', onRefresh };
  const renderList = ({ aboveListSection }: Parameters<React.ComponentProps<typeof EngagementPostsList>['renderList']>[0]) => (
    <><div>{aboveListSection}</div><p>Post list</p></>
  );
  const { rerender } = render(<EngagementPostsList refresh={refresh} renderList={renderList} />);

  fireEvent.click(screen.getByRole('button', { name: 'Refresh posts' }));
  expect(onRefresh).toHaveBeenCalledOnce();
  expect(screen.getByText('Post list')).toBeInTheDocument();

  rerender(<EngagementPostsList refresh={{ ...refresh, succeeded: true }} renderList={renderList} />);
  expect(screen.getByText('Posts are up to date')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Refresh posts' })).not.toBeInTheDocument();
});

test('passes no refresh or filter UI to the list when neither is available', () => {
  const renderList = vi.fn(() => <p>Events</p>);
  render(<EngagementPostsList renderList={renderList} />);
  expect(screen.getByText('Events')).toBeInTheDocument();
  expect(renderList).toHaveBeenCalledExactlyOnceWith({
    filterSlot: undefined,
    aboveListSection: undefined,
    headerRefreshAction: undefined,
  });
});

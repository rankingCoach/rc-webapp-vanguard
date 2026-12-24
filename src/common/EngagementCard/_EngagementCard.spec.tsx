import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, test, vi } from 'vitest';

import { EngagementCard, type EngagementCardItem } from './EngagementCard';

const published: EngagementCardItem = {
  status: 'published',
  statusLabel: 'Published',
  typeLabel: 'Post',
  kind: 'post',
  content: 'Fresh bread today',
};

const failed: EngagementCardItem = { ...published, status: 'error', statusLabel: 'Error' };
const failure = { id: 'facebook', description: 'Facebook could not be reached with the current connection.' };
const generic = { id: 'generic', description: 'Refine your text and media' };
const actions = [{ label: 'Edit', cta: vi.fn() }, { label: 'Delete', cta: vi.fn() }];

test('mounts without an item', () => {
  render(<EngagementCard loading={false} />);
  expect(screen.queryByRole('article')).not.toBeInTheDocument();
});

test('keeps ordinary actions and forwards their callback', () => {
  render(<EngagementCard item={published} actions={actions} />);
  const article = within(screen.getByRole('article'));
  expect(article.getByText('Edit')).toBeInTheDocument();
  expect(article.getByText('Delete')).toBeInTheDocument();
  fireEvent.click(article.getByText('Edit'));
  expect(actions[0].cta).toHaveBeenCalledOnce();
});

test('omits email actions while preserving content, status and insights', () => {
  const markup = renderToStaticMarkup(
    <EngagementCard item={published} actions={actions} isEmailRender insights={<span>12 views</span>} />,
  );
  expect(markup).toContain('Fresh bread today');
  expect(markup).toContain('Published');
  expect(markup).toContain('12 views');
  expect(markup).not.toContain('<button');
  expect(markup).not.toContain('Edit');
  expect(markup).not.toContain('Delete');
});

test('renders a channel-specific failure without the generic cause', () => {
  const markup = renderToStaticMarkup(<EngagementCard item={failed} failureNotices={[failure]} />);
  expect(markup).toContain('Facebook could not be reached with the current connection.');
  expect(markup).not.toContain('Refine your text and media');
});

test('includes email failure copy without interactive elements', () => {
  const markup = renderToStaticMarkup(
    <EngagementCard item={failed} failureNotices={[failure]} isEmailRender actions={actions} />,
  );
  expect(markup).toContain('Facebook could not be reached with the current connection.');
  expect(markup).not.toContain('<a ');
  expect(markup).not.toContain('href');
  expect(markup).not.toContain('<button');
});

test('renders the host fallback for an older failed post', () => {
  const markup = renderToStaticMarkup(<EngagementCard item={failed} failureNotices={[generic]} />);
  expect(markup).toContain('Refine your text and media');
});

// W3 7.8: rc's email spec now stubs this view, so the email contract (error notice + actions) is pinned here.
test('an error card shows its notice next to the actions; in email the notice stays and every action goes', () => {
  const notice = { id: 'instagram', description: 'Reconnect %channel% to publish.', replacements: { channel: 'Instagram' } };

  render(<EngagementCard item={failed} failureNotices={[notice]} actions={actions} />);
  const article = within(screen.getByRole('article'));
  expect(article.getByTestId('engagement-card-error')).toHaveTextContent('Reconnect Instagram to publish.');
  expect(article.getByText('Edit')).toBeInTheDocument();

  const email = renderToStaticMarkup(
    <EngagementCard item={failed} failureNotices={[notice]} actions={actions} isEmailRender />,
  );
  expect(email).toContain('Reconnect Instagram to publish.');
  expect(email).toContain('Error');
  expect(email).not.toContain('Edit');
  expect(email).not.toContain('<button');
  expect(email).not.toContain('href');
});

test('a scheduled post shows its date in the status label instead of the notice', () => {
  const scheduled = { ...published, status: 'scheduled', statusLabel: 'Scheduled' };
  const { rerender } = render(<EngagementCard item={scheduled} scheduleNotice="Goes live on May 3" />);
  expect(screen.getByText('Goes live on May 3')).toBeInTheDocument();

  rerender(
    <EngagementCard item={{ ...scheduled, scheduledStatusLabel: 'Scheduled · May 3' }} scheduleNotice="Goes live on May 3" />,
  );
  expect(screen.getByTestId('engagement-card-status')).toHaveTextContent('Scheduled · May 3');
  expect(screen.queryByText('Goes live on May 3')).not.toBeInTheDocument();
});

test('an event shows its title and the one date line', () => {
  const event = { title: 'Opening day', dateLine: 'From May 3', designLanguageDateLine: 'May 3, 10:00' };
  render(<EngagementCard item={{ ...published, kind: 'event', event }} />);
  expect(screen.getByTestId('engagement-card-event-title')).toHaveTextContent('Opening day');
  expect(screen.getByTestId('engagement-card-event-date')).toHaveTextContent('May 3, 10:00');
  expect(screen.queryByText('From May 3')).not.toBeInTheDocument();
});

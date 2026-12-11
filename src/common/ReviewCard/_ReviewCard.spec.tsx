import '@testing-library/jest-dom/vitest';
import { render, renderWithDesignLanguage, screen, waitFor } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { ModalService } from '@vanguard/Modal/ModalService';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { ReviewCard } from './ReviewCard';
import type { ReviewCardItem, ReviewCardReplyFormContext } from './ReviewCard.types';

vi.mock('@vanguard/StyledSVG/StyledSVG', () => ({
  StyledSVG: ({ src, className }: { src?: string; className?: string }) => (
    <img
      data-testid={className?.includes('recommendationIcon') ? 'recommendation-picture' : undefined}
      src={src}
      alt=""
    />
  ),
}));

const item: ReviewCardItem = {
  author: 'Alex Example',
  avatarIcon: 'google',
  directoryName: 'Google Business Profile',
  date: '',
  message: 'A lovely visit',
};

it.each([
  { name: 'feature available, directory eligible', canReply: true, hostState: 'Reply' },
  { name: 'feature unavailable, upgrade offered', canReply: true, hostState: 'Locked reply' },
  { name: 'Facebook requires extra scope', canReply: true, hostState: 'Update Facebook permissions' },
  { name: 'GBP requires connection', canReply: true, hostState: 'Connect Google' },
  { name: 'account lacks reputation rights', canReply: true, hostState: null },
  { name: 'directory ineligible', canReply: false, hostState: 'Reply' },
  { name: 'upselling disabled or no upgrade available', canReply: false, hostState: 'Locked reply' },
])('delegates the publish form when $name', ({ canReply, hostState }) => {
  const renderReplyForm = vi.fn((_context: ReviewCardReplyFormContext) =>
    hostState ? <button>{hostState}</button> : null,
  );
  render(<ReviewCard item={item} canReply={canReply} renderReplyForm={renderReplyForm} />);

  if (canReply) {
    expect(renderReplyForm).toHaveBeenCalledWith({
      mode: 'publish',
      autoOpen: true,
      proposedReply: undefined,
      replyExternalId: undefined,
      repliesCount: 0,
      actionFinished: expect.any(Function),
      onFormVisibilityChange: undefined,
    });
  } else {
    expect(renderReplyForm).not.toHaveBeenCalled();
  }

  if (canReply && hostState) {
    expect(screen.getByRole('button', { name: hostState })).toBeVisible();
  } else {
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  }
});

it.each([
  { recommendation: 'positive', color: '#0062FF' },
  { recommendation: 'negative', color: '#F44034' },
] as const)('ships the $recommendation recommendation picture', async ({ recommendation, color }) => {
  render(<ReviewCard item={{ ...item, recommendation }} canReply={false} />);
  await waitFor(() => {
    const source = screen.getByTestId('recommendation-picture').getAttribute('src');
    expect(source).toMatch(/^data:image\/svg\+xml,/);
    expect(decodeURIComponent(source ?? '')).toContain(color);
  });
});

it.each([
  { rights: null, feature: true, visible: false },
  { rights: {}, feature: true, visible: false },
  { rights: { manageReputation: false }, feature: true, visible: false },
  { rights: { manageReputation: true }, feature: false, visible: false },
  { rights: { manageReputation: true }, feature: true, visible: true },
])('uses provider rights $rights and feature $feature for existing reply actions', ({ rights, feature, visible }) => {
  render(
    <VanguardEnvironmentProvider value={{ rights, features: () => feature }}>
      <ReviewCard
        item={{ ...item, replies: [{ text: 'Thank you', canEdit: true }] }}
        canReply={false}
        renderReplyForm={() => <button>Update reply</button>}
      />
    </VanguardEnvironmentProvider>,
  );
  expect(Boolean(screen.queryByTestId('review-card-reply-edit-button'))).toBe(visible);
});

it.each([false, true])('preserves classic and quiet reply actions (design language %s)', (designLanguage) => {
  renderWithDesignLanguage(
    designLanguage,
    <ReviewCard
      item={{ ...item, replies: [{ text: 'Thank you', canEdit: true, canDelete: true }] }}
      canReply={false}
      renderDeleteReply={() => <div />}
      renderReplyForm={() => <button>Update reply</button>}
    />,
  );
  expect(screen.getByRole('button', { name: 'Edit reply' })).toBeVisible();
  expect(screen.getByRole('button', { name: 'Delete' })).toBeVisible();
  if (designLanguage) {
    expect(screen.getByTestId('review-card-reply-delete-button')).toBeInTheDocument();
    expect(screen.queryByText('Edit reply')).not.toBeInTheDocument();
  } else {
    expect(screen.getByText('Edit reply')).toBeVisible();
    expect(screen.getByText('Delete')).toBeVisible();
  }
});

it.each([{ hideReplies: true }, { isEmailRender: true }])('skips the form slot with %j', (props) => {
  const renderReplyForm = vi.fn(() => <button>Reply</button>);
  render(<ReviewCard item={item} canReply renderReplyForm={renderReplyForm} {...props} />);
  expect(renderReplyForm).not.toHaveBeenCalled();
  expect(screen.queryByRole('button', { name: 'Reply' })).not.toBeInTheDocument();
});

it('passes the existing reply and editing callbacks to the form', async () => {
  const renderReplyForm = vi.fn((_context: ReviewCardReplyFormContext) => null);
  const onEditReply = vi.fn();
  render(
    <ReviewCard
      item={{ ...item, replies: [{ text: 'Thank you', externalId: 'reply-1', canEdit: true }] }}
      canReply={false}
      autoOpenProposedText={false}
      onEditReply={onEditReply}
      renderReplyForm={renderReplyForm}
    />,
  );

  expect(renderReplyForm).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Edit reply' }));
  expect(onEditReply).toHaveBeenCalledExactlyOnceWith(0);
  expect(renderReplyForm).toHaveBeenLastCalledWith({
    mode: 'edit',
    autoOpen: false,
    proposedReply: 'Thank you',
    replyExternalId: 'reply-1',
    repliesCount: 1,
    actionFinished: expect.any(Function),
    onFormVisibilityChange: expect.any(Function),
  });
});

it('keeps an AI draft hidden only while its form is visible', () => {
  const renderReplyForm = vi.fn((_context: ReviewCardReplyFormContext) => null);
  render(
    <ReviewCard
      item={{
        ...item,
        replies: [{ text: 'Draft text', externalId: 'draft-1', isAIGenerated: true, publishingStatus: 'DRAFT' }],
      }}
      canReply={false}
      renderReplyForm={renderReplyForm}
    />,
  );
  expect(screen.getByText('Draft text')).toBeVisible();
  const context = renderReplyForm.mock.lastCall?.[0];
  expect(context).toMatchObject({
    mode: 'confirmSuggestion',
    proposedReply: 'Draft text',
    replyExternalId: 'draft-1',
  });
  act(() => context?.onFormVisibilityChange?.({ isVisible: true }));
  expect(screen.queryByText('Draft text')).not.toBeInTheDocument();
  act(() => context?.actionFinished());
  expect(screen.getByText('Draft text')).toBeVisible();
});

it.each([false, true])('only removes a reply after accepting the host confirmation (%s)', async (isOk) => {
  const reply = { text: 'Thank you', canDelete: true };
  const renderDeleteReply = vi.fn(() => <div />);
  const onDeleteReply = vi.fn();
  const open = vi.spyOn(ModalService, 'open');
  try {
    render(
      <ReviewCard item={{ ...item, replies: [reply] }} canReply={false} {...{ renderDeleteReply, onDeleteReply }} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(renderDeleteReply).toHaveBeenCalledExactlyOnceWith(reply);
    expect(onDeleteReply).not.toHaveBeenCalled();
    const modalId = open.mock.results[0].value;
    await act(() => ModalService.closeEv(modalId, { isOk }));
    if (isOk) {
      expect(onDeleteReply).toHaveBeenCalledExactlyOnceWith(0);
    } else {
      expect(onDeleteReply).not.toHaveBeenCalled();
    }
  } finally {
    open.mockRestore();
  }
});

it.each([
  { designLanguage: false, theme: 'default' },
  { designLanguage: true, theme: 'default' },
  { designLanguage: true, theme: 'compact' },
] as const)('hides Edit without an editor in $theme (design language $designLanguage)', ({ designLanguage, theme }) => {
  renderWithDesignLanguage(
    designLanguage,
    <ReviewCard item={{ ...item, replies: [{ text: 'Thank you', canEdit: true }] }} canReply={false} theme={theme} />,
  );
  expect(screen.getByText('Thank you')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Edit reply' })).not.toBeInTheDocument();
});

it('delegates edits to a host handler when the card has no form slot', async () => {
  const onEditReply = vi.fn();
  render(
    <ReviewCard
      item={{ ...item, replies: [{ text: 'Thank you', canEdit: true }] }}
      canReply={false}
      onEditReply={onEditReply}
    />,
  );
  await userEvent.click(screen.getByRole('button', { name: 'Edit reply' }));
  expect(onEditReply).toHaveBeenCalledExactlyOnceWith(0);
});

import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { act, fireEvent, screen, within } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { CommentItem, type CommentItemComment, type CommentItemProps } from './CommentItem';

// The assistant's own panel is beside the point: a stand-in hands its generate button to the form's callback.
vi.mock('@vanguard/AIAssistant/AIAssistant', () => ({
  AIAssistant: (props: { children: ReactNode; generateCallback: () => Promise<string>; setValue: (v: string) => void }) => (
    <div>
      <button type="button" onClick={() => props.generateCallback().then(props.setValue, () => undefined)}>
        Generate reply
      </button>
      {props.children}
    </div>
  ),
}));

// jsdom has no ResizeObserver; the accordion and the textarea only need it to exist
(globalThis as any).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const FACEBOOK_PAGE = { pageExternalId: 'page-1', pageProfilePictureUrl: 'page.png', connectedPage: 'My Page' };

const fan: CommentItemComment = {
  externalId: 'c1',
  socialMediaEntityParentId: 7,
  socialMediaSourceType: 'FACEBOOK',
  from: { id: 'fan-1', name: 'Fan' },
  message: 'Great coffee!',
  createdTime: '2026-12-01',
  viewerReaction: 'NONE',
};

const renderItem = (props: Partial<CommentItemProps> = {}) =>
  render(
    <CommentItem
      comment={fan}
      services={{ facebook: FACEBOOK_PAGE, isFbConnected: true }}
      onAdjustReply={() => Promise.resolve('')}
      {...props}
    />,
  );

const button = (name: string) => screen.getByRole('button', { name });

describe('CommentItem', () => {
  // rc-webapp CommentItem.spec.tsx "should render" (comment and post of objectType "" only)
  test('renders a comment without data', () => {
    render(<CommentItem comment={{}} onAdjustReply={() => Promise.resolve('')} />);

    expect(screen.getByText(/Posted on/)).toBeInTheDocument();
  });

  test('shows the author, date and message', () => {
    renderItem();

    expect(screen.getByText('Fan')).toBeInTheDocument();
    expect(screen.getByText('Great coffee!')).toBeInTheDocument();
  });

  test('likes a fan comment and unlikes a liked one', () => {
    const onReact = vi.fn(() => Promise.resolve());
    const onUnreact = vi.fn(() => Promise.resolve());
    const { rerender } = renderItem({ onReact, onUnreact });

    fireEvent.click(button('Like'));
    expect(onReact).toHaveBeenCalledWith(fan);

    rerender(
      <CommentItem
        comment={{ ...fan, viewerReaction: 'LIKE' }}
        services={{ facebook: FACEBOOK_PAGE }}
        onReact={onReact}
        onUnreact={onUnreact}
        onAdjustReply={() => Promise.resolve('')}
      />,
    );
    fireEvent.click(button('Liked'));
    expect(onUnreact).toHaveBeenCalledWith({ ...fan, viewerReaction: 'LIKE' });
  });

  test("hides the page's own rankingCoach comment", () => {
    const onHide = vi.fn(() => Promise.resolve());
    const own = { ...fan, from: { id: 'page-1', name: 'My Page' }, canHide: true, application: { name: 'rankingCoach' } };
    renderItem({ comment: own, onHide });

    expect(screen.queryByRole('button', { name: 'Like' })).not.toBeInTheDocument();
    fireEvent.click(button('Hide'));
    expect(onHide).toHaveBeenCalledWith(own, true);
  });

  test('deletes a comment and shows the running delete on that comment only', () => {
    const onDelete = vi.fn(() => Promise.resolve());
    const { rerender } = renderItem({ onDelete });

    fireEvent.click(button('Delete comment'));
    expect(onDelete).toHaveBeenCalledWith(fan);

    rerender(
      <CommentItem
        comment={fan}
        pending={{ isDeletingComment: true, commentExternalId: 'c1' }}
        onAdjustReply={() => Promise.resolve('')}
      />,
    );
    expect(button('Delete comment')).toBeDisabled();
  });

  test('offers no delete on a fan comment on X', () => {
    renderItem({ comment: { ...fan, socialMediaSourceType: 'X' } });

    expect(screen.queryByRole('button', { name: 'Delete comment' })).not.toBeInTheDocument();
  });

  test('replies as the connected page', async () => {
    const onReply = vi.fn(() => Promise.resolve());
    renderItem({ onReply });

    fireEvent.click(button('Reply'));
    fireEvent.change(screen.getByPlaceholderText('Your reply message'), { target: { value: 'Thank you!' } });
    await act(async () => fireEvent.click(button('Send reply')));

    expect(onReply).toHaveBeenCalledWith('Thank you!', { comment: fan, from: { name: 'My Page', id: 'page-1' } });
  });

  test('fills the reply with the generated text', async () => {
    const onGenerateReply = vi.fn(() => Promise.resolve('Thanks a lot!'));
    renderItem({ onGenerateReply, onReply: vi.fn().mockResolvedValue(undefined) });

    fireEvent.click(button('Reply'));
    await act(async () => fireEvent.click(button('Generate reply')));

    expect(onGenerateReply).toHaveBeenCalledWith(fan);
    expect(screen.getByPlaceholderText('Your reply message')).toHaveValue('Thanks a lot!');
    expect(button('Send reply')).toBeEnabled();
  });

  test('notifies the host about the AI budget and keeps the existing draft', async () => {
    const onAiBudgetExceeded = vi.fn();
    const onGenerateReply = vi.fn().mockRejectedValue({ code: 'AI_BUDGET_EXCEEDED' });
    renderItem({ onGenerateReply, onAiBudgetExceeded });

    fireEvent.click(button('Reply'));
    fireEvent.change(screen.getByPlaceholderText('Your reply message'), { target: { value: 'My draft' } });
    await act(async () => fireEvent.click(button('Generate reply')));

    expect(onAiBudgetExceeded).toHaveBeenCalledOnce();
    expect(screen.getByPlaceholderText('Your reply message')).toHaveValue('My draft');
  });

  test('shows the first reply and hands the callbacks to it', () => {
    const onDelete = vi.fn(() => Promise.resolve());
    const reply = { ...fan, externalId: 'r1', from: { id: 'fan-2', name: 'Second fan' }, message: 'Agreed' };
    const second = { ...reply, externalId: 'r2', message: 'Me too' };
    renderItem({ comment: { ...fan, nestedComments: { elements: [reply, second] } }, onDelete });

    expect(screen.getByText('Agreed')).toBeInTheDocument();
    expect(screen.getByText('Show 1 replies')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete comment' })[1]);
    expect(onDelete).toHaveBeenCalledWith(reply);
  });

  test('wraps the actions in the host wrapper, a Fragment by default', () => {
    const Wrapper = ({ children }: { children: ReactNode }) => <div data-testid="actions">{children}</div>;
    renderItem({ ActionsWrapper: Wrapper });

    expect(within(screen.getByTestId('actions')).getByRole('button', { name: 'Reply' })).toBeInTheDocument();
  });
});

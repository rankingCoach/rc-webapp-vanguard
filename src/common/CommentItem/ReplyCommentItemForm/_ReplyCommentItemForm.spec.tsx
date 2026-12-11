import '@testing-library/jest-dom/vitest';
import { render } from '@test-utils/test-utils';
import { fireEvent, screen } from '@testing-library/react';
import React, { type ReactNode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ReplyCommentItemForm } from './ReplyCommentItemForm';

vi.mock('@vanguard/AIAssistant/AIAssistant', () => ({
  AIAssistant: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

// jsdom has no ResizeObserver; the textarea only needs it to exist
(globalThis as any).ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

const adjust = () => Promise.resolve('');
const comment = { externalId: 'c1', socialMediaSourceType: 'INSTAGRAM' };
const services = { instagram: { name: 'My Insta', pageExternalId: 'ig-1' }, isInstagramConnected: true };
const sendReply = () => screen.getByRole('button', { name: 'Send reply' });

describe('ReplyCommentItemForm', () => {
  // rc-webapp ReplyCommentItemForm.spec.tsx "should render" (post of objectType "" only)
  test('renders without a comment', () => {
    render(<ReplyCommentItemForm onAdjustReply={adjust} />);

    expect(screen.getByPlaceholderText('Your reply message')).toBeInTheDocument();
  });

  test('names the connected page of the comment', () => {
    render(<ReplyCommentItemForm comment={comment} services={services} onAdjustReply={adjust} />);

    expect(screen.getByText('My Insta')).toBeInTheDocument();
  });

  test('sends only with text and not while a reply is being added', () => {
    const onReply = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(<ReplyCommentItemForm comment={comment} onAdjustReply={adjust} onReply={onReply} />);
    expect(sendReply()).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('Your reply message'), { target: { value: 'Hi' } });
    expect(sendReply()).toBeEnabled();

    rerender(
      <ReplyCommentItemForm comment={comment} pending={{ isAddingReply: true }} onAdjustReply={adjust} onReply={onReply} />,
    );
    expect(sendReply()).toBeDisabled();
  });

  test('keeps an unsent draft when there is no reply handler', async () => {
    const actionFinished = vi.fn();
    render(<ReplyCommentItemForm comment={comment} actionFinished={actionFinished} onAdjustReply={adjust} />);

    const draft = screen.getByPlaceholderText('Your reply message');
    fireEvent.change(draft, { target: { value: 'Keep my draft' } });
    expect(sendReply()).toBeDisabled();
    fireEvent.click(sendReply());

    expect(actionFinished).not.toHaveBeenCalled();
    expect(draft).toHaveValue('Keep my draft');
  });

  test('cancel clears the text and closes', () => {
    const actionFinished = vi.fn();
    render(<ReplyCommentItemForm comment={comment} actionFinished={actionFinished} onAdjustReply={adjust} />);

    fireEvent.change(screen.getByPlaceholderText('Your reply message'), { target: { value: 'Hi' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(actionFinished).toHaveBeenCalled();
    expect(screen.getByPlaceholderText('Your reply message')).toHaveValue('');
  });
});

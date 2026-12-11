import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ReviewCard } from './ReviewCard';
import type { ReviewCardItem } from './ReviewCard.types';

describe('ReviewCard email rendering', () => {
  const review: ReviewCardItem = {
    message: 'A lovely visit',
    author: 'Alex Example',
    directoryName: 'Google Business Profile',
    avatarIcon: 'google',
    date: '',
    replies: [
      {
        text: 'Thank you',
        author: { name: 'Published reply' },
        canEdit: true,
        canDelete: true,
        publishingStatus: 'PUBLISHED',
      },
    ],
  };
  const renderReplyForm = () => <button>Reply</button>;

  it('keeps reply edit/delete controls in the ordinary conversation', () => {
    const markup = renderToStaticMarkup(
      <ReviewCard item={review} canReply={false} renderReplyForm={renderReplyForm} renderDeleteReply={() => <div />} />,
    );
    expect(markup).toContain('Edit');
    expect(markup).toContain('Delete');
  });

  it('preserves the review, reply and status while omitting edit/delete and reply forms in email', () => {
    const markup = renderToStaticMarkup(
      <>
        <ReviewCard
          item={review}
          canReply={false}
          isEmailRender
          proposedReply="Draft response"
          renderReplyForm={renderReplyForm}
          renderDeleteReply={() => <div />}
        />
        <ReviewCard item={{ ...review, replies: [] }} canReply isEmailRender renderReplyForm={renderReplyForm} />
      </>,
    );
    expect(markup).toContain('A lovely visit');
    expect(markup).toContain('Thank you');
    expect(markup).toContain('Published reply');
    expect(markup).not.toContain('<button');
  });

  it('keeps the reply form in an ordinary unanswered review', () => {
    expect(
      renderToStaticMarkup(<ReviewCard item={{ ...review, replies: [] }} canReply renderReplyForm={renderReplyForm} />),
    ).toContain('<button>Reply</button>');
  });
});

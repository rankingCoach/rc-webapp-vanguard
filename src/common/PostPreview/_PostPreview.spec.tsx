import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { PostPreview } from './PostPreview';

test('keeps the preview label for a post with no rendered channels', () => {
  render(<PostPreview title="Post preview" items={[]} />);
  expect(screen.getByText('Post preview')).toBeInTheDocument();
});

test('renders only the selected host previews in split-pane order', () => {
  const { rerender } = render(
    <PostPreview title="Post preview" carousel={false} hideHeading items={[<div key="facebook">Facebook post</div>]} />,
  );
  expect(screen.getByText('Facebook post')).toBeInTheDocument();
  expect(screen.queryByText('Post preview')).not.toBeInTheDocument();

  rerender(
    <PostPreview
      title="Post preview"
      carousel={false}
      hideHeading
      items={[<div key="linkedin">LinkedIn post</div>, <div key="x">X post</div>]}
    />,
  );
  expect(screen.queryByText('Facebook post')).not.toBeInTheDocument();
  expect(screen.getByText('LinkedIn post').nextElementSibling).toBe(screen.getByText('X post'));
});

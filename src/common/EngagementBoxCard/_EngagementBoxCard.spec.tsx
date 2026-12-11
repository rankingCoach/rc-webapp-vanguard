import { renderWithDesignLanguage } from '@test-utils/test-utils';
import { fireEvent, screen } from '@testing-library/react';
import { IconNames } from '@vanguard/Icon/IconNames';
import { expect, test, vi } from 'vitest';
import { EngagementBoxCard, EngagementBoxCardPlaceholder } from './EngagementBoxCard';

const summary = { name: 'Posts', total: 17, iconName: IconNames.message, description: 'Published this month' };

test.each([false, true])('shows the count and separate actions with design language %s', (designLanguage) => {
  const onLinkClick = vi.fn();
  const onCtaClick = vi.fn();
  renderWithDesignLanguage(
    designLanguage,
    <EngagementBoxCard
      {...summary}
      testId="posts"
      ctaText="Create post"
      onCtaClick={onCtaClick}
      linkText="See posts"
      onLinkClick={onLinkClick}
    />,
  );
  expect(screen.getByText('Posts')).toBeVisible();
  expect(screen.getByText('17')).toBeVisible();
  expect(screen.getByText('Published this month')).toBeVisible();
  expect(Boolean(screen.queryByTestId('posts_IconTile'))).toBe(designLanguage);

  fireEvent.click(screen.getByText('See posts'));
  expect(onLinkClick).toHaveBeenCalledOnce();
  expect(onCtaClick).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Create post' }));
  expect(onCtaClick).toHaveBeenCalledOnce();
  expect(onLinkClick).toHaveBeenCalledOnce();
});

test('withholds actions that have labels but no handlers', () => {
  renderWithDesignLanguage(false, <EngagementBoxCard {...summary} ctaText="Create post" linkText="See posts" />);
  expect(screen.queryByText('See posts')).toBeNull();
  expect(screen.queryByText('Create post')).toBeNull();
});

test('renders four loading shapes', () => {
  const { getAllByTestId } = renderWithDesignLanguage(false, <EngagementBoxCardPlaceholder />);
  expect(getAllByTestId('Skeleton')).toHaveLength(4);
});

import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { IconNames } from '@vanguard/Icon/IconNames';
import { cardSectionFullWidth } from '@common/CardSection/CardSection';
import { EngagementBoxCards } from './EngagementBoxCards';

test('spans a lone card and keeps actions hidden while loading', () => {
  const onCtaClick = vi.fn();
  const items = [{ type: 'events', name: 'Events', total: 3, iconName: IconNames.add, description: 'Recent events', ctaText: 'Create event', onCtaClick }];
  const { rerender } = render(<EngagementBoxCards items={items} isLoading />);
  expect(screen.queryByRole('button', { name: 'Create event' })).not.toBeInTheDocument();

  rerender(<EngagementBoxCards items={items} />);
  expect(screen.getByTestId('EngagementBoxCards_events')).toHaveClass(cardSectionFullWidth);
  screen.getByRole('button', { name: 'Create event' }).click();
  expect(onCtaClick).toHaveBeenCalledOnce();

  rerender(<EngagementBoxCards items={[...items, { ...items[0], type: 'posts', name: 'Posts' }]} />);
  expect(screen.getByTestId('EngagementBoxCards_events')).not.toHaveClass(cardSectionFullWidth);
});

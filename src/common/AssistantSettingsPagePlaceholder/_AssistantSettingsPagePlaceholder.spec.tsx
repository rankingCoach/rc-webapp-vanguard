import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AssistantSettingsPagePlaceholder } from './AssistantSettingsPagePlaceholder';

it('renders the host title, tab placeholder and four complete card placeholders', () => {
  const { container } = render(<AssistantSettingsPagePlaceholder title="AI Assistant" />);
  expect(screen.getByText('AI Assistant')).toBeInTheDocument();

  const cards = [...container.querySelectorAll<HTMLElement>('[data-slot="surface-card"]')];
  expect(cards).toHaveLength(5);
  expect(within(cards[0]).getAllByTestId('Skeleton')).toHaveLength(1);
  expect(within(cards[0]).getByTestId('Skeleton')).toHaveStyle({ width: '50%', height: '20px' });

  for (const card of cards.slice(1)) {
    const lines = within(card).getAllByTestId('Skeleton');
    expect(lines.map((line) => line.style.width)).toEqual(['60%', '100%', '100%', '100%', '50%']);
  }
});

import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { PresenceDashboardBodyPlaceholder } from './PresenceDashboardPlaceholders';

test('shows the same four loading panels as the Presence insights body', () => {
  render(<PresenceDashboardBodyPlaceholder />);
  expect(screen.getAllByTestId('Skeleton').map((panel) => panel.style.height)).toEqual([
    '200px',
    '200px',
    '200px',
    '350px',
  ]);
});

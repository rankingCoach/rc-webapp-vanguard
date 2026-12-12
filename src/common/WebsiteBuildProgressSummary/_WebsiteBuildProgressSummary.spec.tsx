import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { WebsiteBuildProgressSummary, type WebsiteBuildProgressSummaryProps } from './WebsiteBuildProgressSummary';

const props: WebsiteBuildProgressSummaryProps = {
  status: { tone: 'working', badge: 'Building', text: 'Writing your pages' },
  quality: 'Preview checks pending',
  phases: [{ key: 'write', label: 'Writing the pages', state: 'active' }],
  pages: [{ pageId: 'home', label: 'Home', state: 'needs_rewrite' }],
};

test('shows supplied status, quality, phase and page labels', () => {
  render(<WebsiteBuildProgressSummary {...props} />);
  expect(screen.getByText('Building')).toBeInTheDocument();
  expect(screen.getByText('Writing your pages')).toBeInTheDocument();
  expect(screen.getByTestId('website-build-progress-quality')).toHaveTextContent('Preview checks pending');
  expect(screen.getByText('Writing the pages').closest('[data-phase-state]')).toHaveAttribute('data-phase-state', 'active');
  expect(screen.getByText('Home').closest('[data-page-state]')).toHaveAttribute('data-page-state', 'needs_rewrite');
  expect(screen.getByText('needs a rewrite')).toBeInTheDocument();
});

test('allows each optional section to be turned off', () => {
  render(<WebsiteBuildProgressSummary {...props} showStatus={false} showPhases={false} showPages={false} />);
  expect(screen.queryByText('Building')).not.toBeInTheDocument();
  expect(screen.queryByTestId('website-build-progress-quality')).not.toBeInTheDocument();
  expect(screen.queryByTestId('website-build-progress-phases')).not.toBeInTheDocument();
  expect(screen.queryByTestId('website-build-progress-pages')).not.toBeInTheDocument();
});

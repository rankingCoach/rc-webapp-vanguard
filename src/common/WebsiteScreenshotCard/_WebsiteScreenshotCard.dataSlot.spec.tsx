import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { WebsiteScreenshotCard } from './WebsiteScreenshotCard';

describe('WebsiteScreenshotCard', () => {
  it('shows the name, the initials fallback without a screenshot, and the overlays', () => {
    render(
      <WebsiteScreenshotCard
        testId={'wsc'}
        name={'Gosh Comics'}
        fallbackInitials={'GC'}
        badge={<span>Badge</span>}
        cornerAction={<button type={'button'}>Act</button>}
      />,
    );
    expect(screen.getByTestId('wsc').getAttribute('data-slot')).toBe('website-screenshot-card');
    expect(screen.queryByText('Gosh Comics')).not.toBeNull();
    expect(screen.queryByText('GC')).not.toBeNull();
    expect(screen.queryByText('Badge')).not.toBeNull();
    expect(screen.queryByText('Act')).not.toBeNull();
  });

  it('renders the screenshot image when a url is given', () => {
    const { container } = render(
      <WebsiteScreenshotCard name={'Site'} screenshotUrl={'https://example.test/shot.png'} />,
    );
    expect(container.querySelector('img')?.getAttribute('src')).toBe('https://example.test/shot.png');
  });
});

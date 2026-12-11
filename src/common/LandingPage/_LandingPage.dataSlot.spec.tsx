import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LandingPage } from './LandingPage';

describe('LandingPage', () => {
  it('slots the page and renders the hero and final CTA, whose buttons call their handlers', () => {
    const onHero = vi.fn();
    const onFinal = vi.fn();
    const { container } = render(
      <LandingPage
        hero={{
          title: 'Transform Your Online Presence',
          subtitle: 'Grow online.',
          cta: { label: 'Get started', onClick: onHero },
        }}
        finalCTA={{ title: 'Ready?', cta: { label: 'Start now', onClick: onFinal } }}
      />,
    );
    expect(container.querySelector('[data-slot="landing-page"]')).not.toBeNull();
    expect(screen.queryByText('Transform Your Online Presence')).not.toBeNull();
    expect(screen.queryByText('Ready?')).not.toBeNull();
    fireEvent.click(screen.getByText('Get started'));
    fireEvent.click(screen.getByText('Start now'));
    expect(onHero).toHaveBeenCalledTimes(1);
    expect(onFinal).toHaveBeenCalledTimes(1);
  });

  it('renders only the hero when no other section is given', () => {
    const { container } = render(
      <LandingPage hero={{ title: 'Only hero', cta: { label: 'Go', onClick: () => {} } }} layout={'cards'} />,
    );
    expect(container.querySelector('[data-slot="landing-page"]')?.children.length).toBe(1);
  });
});

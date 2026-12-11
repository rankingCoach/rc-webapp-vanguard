import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { FlatPage } from './FlatPage';
import { FlatPageSection } from './FlatPageSection';

describe('FlatPage', () => {
  it('slots the page and renders the title, description and children', () => {
    const { container } = render(
      <FlatPage title={'Review sources'} description={'All platforms'} className={'mine'}>
        <FlatPageSection title={'Categories'}>
          <span>Body</span>
        </FlatPageSection>
      </FlatPage>,
    );
    const root = container.querySelector('[data-slot="flat-page"]');
    expect(root?.classList.contains('mine')).toBe(true);
    expect(screen.queryByText('Review sources')).not.toBeNull();
    expect(screen.queryByText('All platforms')).not.toBeNull();
    expect(screen.queryByText('Categories')).not.toBeNull();
    expect(screen.queryByText('Body')).not.toBeNull();
  });

  it('renders a centered title above an untitled section', () => {
    const { container } = render(
      <FlatPage title={'Centered'} centeredTitle>
        <span>Body</span>
      </FlatPage>,
    );
    const root = container.querySelector('[data-slot="flat-page"]');
    expect(root?.children.length).toBe(2);
    expect(root?.children[0].textContent).toContain('Centered');
    expect(root?.children[1].getAttribute('data-slot')).toBe('page-section');
  });

  it('renders without a title', () => {
    render(
      <FlatPage>
        <span>Only body</span>
      </FlatPage>,
    );
    expect(screen.queryByText('Only body')).not.toBeNull();
  });
});

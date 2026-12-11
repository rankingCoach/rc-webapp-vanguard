import { fireEvent, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

describe('FlatPage back link (design language)', () => {
  afterEach(() => {
    document.body.removeAttribute('data-design-language');
  });

  const renderWithBackLink = (onClick = vi.fn()) =>
    render(
      <FlatPage title={'Print materials'} backLink={{ label: 'Ask for reviews', onClick, testId: 'flat-page-back' }}>
        <span>Body</span>
      </FlatPage>,
    );

  it('renders no back button without the design-language attribute', () => {
    renderWithBackLink();
    expect(screen.queryByTestId('flat-page-back')).toBeNull();
  });

  it('renders the back button first and calls onClick with the attribute', () => {
    document.body.setAttribute('data-design-language', '');
    const onClick = vi.fn();
    const { container } = renderWithBackLink(onClick);
    const back = screen.getByTestId('flat-page-back');
    expect(back.textContent).toContain('Ask for reviews');
    expect(
      container.querySelector('[data-slot="flat-page"]')?.firstElementChild?.hasAttribute('data-flat-page-back'),
    ).toBe(true);
    fireEvent.click(back);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

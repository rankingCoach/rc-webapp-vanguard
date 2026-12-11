import { render, screen } from '@test-utils/test-utils';
import { PageSection as CorePageSection } from '@vanguard/PageSection/PageSection';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { PageSection, PageSectionBackground } from './PageSection';

const classCount = (testId: string) => screen.getByTestId(testId).classList.length;

describe('common PageSection', () => {
  it('renders the core section (data-slot page-section) with the consumer class', () => {
    render(
      <PageSection testId={'ps'} className={'mine'}>
        <span>Body</span>
      </PageSection>,
    );
    const root = screen.getByTestId('ps');
    expect(root.getAttribute('data-slot')).toBe('page-section');
    expect(root.classList.contains('mine')).toBe(true);
    expect(root.textContent).toContain('Body');
  });

  it('adds the column cap, column padding and cloud ground on the default ground', () => {
    render(<CorePageSection testId={'core'} />);
    render(<PageSection testId={'common'} />);
    expect(classCount('common')).toBe(classCount('core') + 3);
  });

  it('drops the column padding without default padding and the cloud ground on another background', () => {
    render(<CorePageSection testId={'core'} noDefaultPadding background={PageSectionBackground.transparent} />);
    render(<PageSection testId={'common'} noDefaultPadding background={PageSectionBackground.transparent} />);
    expect(classCount('common')).toBe(classCount('core') + 1);
  });
});

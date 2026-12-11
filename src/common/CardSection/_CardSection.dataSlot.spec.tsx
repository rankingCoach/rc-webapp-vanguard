import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { CardSection } from './CardSection';

describe('CardSection', () => {
  it('slots the section, header and grid and renders one paragraph per subtitle entry', () => {
    const { container } = render(
      <CardSection title={'Business information'} subtitle={['First line', 'Second line']} testId={'cs'}>
        <div>Card</div>
      </CardSection>,
    );
    const section = screen.getByTestId('cs');
    expect(section.tagName).toBe('SECTION');
    expect(section.getAttribute('data-slot')).toBe('card-section');
    expect(container.querySelector('[data-slot="card-section-header"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="card-section-grid"]')?.textContent).toBe('Card');
    expect(screen.queryByText('First line')).not.toBeNull();
    expect(screen.queryByText('Second line')).not.toBeNull();
    expect(container.querySelector('[data-slot="card-section-actions"]')).toBeNull();
  });

  it('renders header actions only when given', () => {
    const { container } = render(
      <CardSection title={'Title'} headerActions={<button type={'button'}>Edit</button>}>
        <div />
      </CardSection>,
    );
    expect(container.querySelector('[data-slot="card-section-actions"]')?.textContent).toBe('Edit');
  });
});

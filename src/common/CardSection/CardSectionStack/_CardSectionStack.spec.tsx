import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { CardSectionStack } from './CardSectionStack';

describe('CardSectionStack', () => {
  it('renders one slotted div with the stack class, the given class and its children', () => {
    render(
      <CardSectionStack className={'extra'} testId={'stack'}>
        <div>One</div>
        <div>Two</div>
      </CardSectionStack>,
    );
    const stack = screen.getByTestId('stack');
    expect(stack.tagName).toBe('DIV');
    expect(stack.getAttribute('data-slot')).toBe('card-section-stack');
    expect(stack.classList).toContain('extra');
    expect(stack.className).toMatch(/stack/);
    expect(stack.children).toHaveLength(2);
    expect(screen.getByText('One')).toBeInTheDocument();
    expect(screen.getByText('Two')).toBeInTheDocument();
  });

  it('renders only the stack class without a className', () => {
    render(
      <CardSectionStack testId={'stack'}>
        <div>One</div>
      </CardSectionStack>,
    );
    const stack = screen.getByTestId('stack');
    expect(stack.classList).toHaveLength(1);
  });
});

import { render, screen } from '@test-utils/test-utils';
import { TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { CardSection } from './CardSection';

const title = 'Business information';
const heading = () => screen.getByRole('heading', { name: title });

describe('CardSection titleType', () => {
  it('renders the title as a bold h4 without heading role attributes by default', () => {
    render(
      <CardSection title={title}>
        <div />
      </CardSection>,
    );
    const element = screen.getByRole('heading', { level: 4, name: title });
    expect(element.tagName).toBe('H4');
    expect(element.getAttribute('role')).toBeNull();
    expect(element.getAttribute('aria-level')).toBeNull();
    expect(element.getAttribute('data-type')).toBe('heading-4');
    expect(element.style.fontWeight).toMatch(/bold/);
  });

  it('keeps a non-heading title type a level-4 heading through role and aria-level', () => {
    render(
      <CardSection title={title} titleType={TextTypes.textIntro}>
        <div />
      </CardSection>,
    );
    const element = screen.getByRole('heading', { level: 4, name: title });
    expect(element.tagName).toBe('SPAN');
    expect(element.getAttribute('role')).toBe('heading');
    expect(element.getAttribute('aria-level')).toBe('4');
    expect(element.style.fontWeight).toMatch(/bold/);
  });

  it('adds no role attributes to another heading type', () => {
    render(
      <CardSection title={title} titleType={TextTypes.heading2}>
        <div />
      </CardSection>,
    );
    expect(heading().tagName).toBe('H2');
    expect(heading().getAttribute('role')).toBeNull();
    expect(heading().getAttribute('aria-level')).toBeNull();
  });

  it('adds no role attribute to a display type', () => {
    render(
      <CardSection title={title} titleType={TextTypes.display1}>
        <div />
      </CardSection>,
    );
    expect(heading().tagName).toBe('H1');
    expect(heading().getAttribute('role')).toBeNull();
  });
});

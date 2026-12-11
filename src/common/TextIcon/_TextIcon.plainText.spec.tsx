import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { TextIcon } from './TextIcon';

describe('TextIcon plainText', () => {
  it('renders caller text literally, without HTML parsing', () => {
    render(
      <TextIcon icon={IconNames.add} plainText>
        {'<b>A & B</b>'}
      </TextIcon>,
    );
    expect(screen.getByText('<b>A & B</b>')).toBeInTheDocument();
  });

  it('shows a dash when plainText has no children', () => {
    render(<TextIcon icon={IconNames.add} plainText />);
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

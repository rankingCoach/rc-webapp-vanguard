import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SectionMissing } from './SectionMissing';

const baseProps = {
  testId: 'categories-missing',
  title: 'Your categories are missing',
  description: ['Categories help customers find you.'],
  buttonText: 'Add your business categories',
};

describe('SectionMissing', () => {
  it('renders the add button with a derived testId', async () => {
    const buttonCallback = vi.fn();
    render(<SectionMissing {...baseProps} buttonCallback={buttonCallback} />);
    expect(await screen.findByTestId('categories-missing-button')).toBeInTheDocument();
    expect(screen.queryByText(/You don't have permission/)).toBeNull();
  });

  it('read-only shows the permission notice in place of the button', async () => {
    render(<SectionMissing {...baseProps} buttonCallback={() => {}} readOnly />);
    expect(await screen.findByText(/You don't have permission/)).toBeInTheDocument();
    expect(screen.queryByTestId('categories-missing-button')).toBeNull();
  });

  it('keeps the legacy container class', async () => {
    render(<SectionMissing {...baseProps} buttonCallback={() => {}} />);
    expect((await screen.findByTestId('categories-missing')).className).toContain(
      'BusinessProfileSectionMissing-container',
    );
  });
});

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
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
  it('renders one paragraph and the muted pill with a derived testId', async () => {
    const buttonCallback = vi.fn();
    render(
      <SectionMissing
        {...baseProps}
        description={['First sentence.', 'Second sentence.']}
        buttonCallback={buttonCallback}
      />,
    );
    expect(screen.getByTestId('categories-missing-icon')).toBeInTheDocument();
    expect(screen.getByText('First sentence. Second sentence.')).toBeInTheDocument();
    expect(await screen.findByTestId('categories-missing-button')).toBeInTheDocument();
    expect(screen.queryByText(/You don't have permission/)).toBeNull();
    screen.getByRole('button', { name: baseProps.buttonText }).click();
    expect(buttonCallback).toHaveBeenCalledOnce();
  });

  it('read-only shows the permission notice in place of the button', async () => {
    render(
      <VanguardEnvironmentProvider value={{ rights: { manageBusinessSettings: false } }}>
        <SectionMissing {...baseProps} buttonCallback={() => {}} readOnly />
      </VanguardEnvironmentProvider>,
    );
    expect(await screen.findByTestId('permission-notice')).toBeInTheDocument();
    expect(screen.queryByTestId('categories-missing-button')).toBeNull();
  });
});

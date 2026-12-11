import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  describe('design language (body attribute set)', () => {
    afterEach(() => document.body.removeAttribute('data-design-language'));

    it('renders the empty block with one paragraph and the muted pill', async () => {
      document.body.setAttribute('data-design-language', '');
      const { container } = render(
        <SectionMissing
          {...baseProps}
          description={['First sentence.', 'Second sentence.']}
          buttonCallback={() => {}}
        />,
      );
      expect(container.querySelector('[data-slot="empty-state-block"]')).not.toBeNull();
      expect(screen.getByTestId('categories-missing-icon')).toBeInTheDocument();
      expect(screen.getByText('First sentence. Second sentence.')).toBeInTheDocument();
      expect(await screen.findByTestId('categories-missing-button')).toBeInTheDocument();
      expect(screen.getByTestId('categories-missing').className).not.toContain(
        'BusinessProfileSectionMissing-container',
      );
    });

    it('read-only shows the permission notice in place of the button', async () => {
      document.body.setAttribute('data-design-language', '');
      render(
        <VanguardEnvironmentProvider value={{ rights: { manageBusinessSettings: false } }}>
          <SectionMissing {...baseProps} buttonCallback={() => {}} readOnly />
        </VanguardEnvironmentProvider>,
      );
      expect(await screen.findByTestId('permission-notice')).toBeInTheDocument();
      expect(screen.queryByTestId('categories-missing-button')).toBeNull();
    });
  });
});

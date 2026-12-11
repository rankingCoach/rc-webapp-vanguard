import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { PermissionNotice } from './PermissionNotice';

describe('PermissionNotice', () => {
  it('renders the default sentence in a warn InfoBox', async () => {
    const { container } = render(<PermissionNotice />);
    expect(await screen.findByText(/You don't have permission to perform this action/)).toBeInTheDocument();
    expect(container.querySelector('[data-slot="permission-notice"]')).not.toBeNull();
    expect(screen.getByTestId('info-box-content')).toBeInTheDocument();
  });

  it("renders the caller's description", async () => {
    render(<PermissionNotice description={'Ask your admin for access.'} />);
    expect(await screen.findByText('Ask your admin for access.')).toBeInTheDocument();
  });

  describe('design language (body attribute set)', () => {
    afterEach(() => document.body.removeAttribute('data-design-language'));

    it('renders the lock notice instead of the InfoBox once rights are known', async () => {
      document.body.setAttribute('data-design-language', '');
      render(
        <VanguardEnvironmentProvider value={{ rights: { manageReputation: false } }}>
          <PermissionNotice />
        </VanguardEnvironmentProvider>,
      );
      const notice = await screen.findByTestId('permission-notice');
      expect(notice.querySelector('svg')?.getAttribute('width')).toBe('18');
      expect(screen.getByText(/You don't have permission to perform this action/)).toBeInTheDocument();
      expect(screen.queryByTestId('info-box-content')).toBeNull();
    });

    it('renders nothing while rights are unknown', () => {
      document.body.setAttribute('data-design-language', '');
      const { container } = render(<PermissionNotice />);
      expect(container.querySelector('[data-slot="permission-notice"]')).toBeNull();
    });

    it('renders nothing when a provider is mounted with rights null', () => {
      document.body.setAttribute('data-design-language', '');
      const { container } = render(
        <VanguardEnvironmentProvider value={{ rights: null }}>
          <PermissionNotice />
        </VanguardEnvironmentProvider>,
      );
      expect(container.querySelector('[data-slot="permission-notice"]')).toBeNull();
    });
  });
});

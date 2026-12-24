import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import { VanguardEnvironmentProvider } from '@vanguard/VanguardEnvironment/VanguardEnvironment';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { PermissionNotice } from './PermissionNotice';

describe('PermissionNotice', () => {
  it('renders the lock and the default sentence', async () => {
    render(
      <VanguardEnvironmentProvider value={{ rights: { manageReputation: false } }}>
        <PermissionNotice />
      </VanguardEnvironmentProvider>,
    );
    const notice = await screen.findByTestId('permission-notice');
    expect(notice.getAttribute('data-slot')).toBe('permission-notice');
    expect(notice.querySelector('svg')?.getAttribute('width')).toBe('18');
    expect(screen.getByText(/You don't have permission to perform this action/)).toBeInTheDocument();
  });

  it("renders the caller's description", async () => {
    render(
      <VanguardEnvironmentProvider value={{ rights: {} }}>
        <PermissionNotice description={'Ask your admin for access.'} />
      </VanguardEnvironmentProvider>,
    );
    expect(await screen.findByText('Ask your admin for access.')).toBeInTheDocument();
  });

  it('renders nothing while the host loads the rights', () => {
    const { container } = render(
      <VanguardEnvironmentProvider value={{ rights: null, rightsLoading: true }}>
        <PermissionNotice />
      </VanguardEnvironmentProvider>,
    );
    expect(container.querySelector('[data-slot="permission-notice"]')).toBeNull();
  });

  it('renders when the rights did not arrive (a failed fetch) and without a provider', () => {
    const failed = render(
      <VanguardEnvironmentProvider value={{ rights: null }}>
        <PermissionNotice />
      </VanguardEnvironmentProvider>,
    );
    expect(failed.container.querySelector('[data-slot="permission-notice"]')).not.toBeNull();
    const without = render(<PermissionNotice />);
    expect(without.container.querySelector('[data-slot="permission-notice"]')).not.toBeNull();
  });
});

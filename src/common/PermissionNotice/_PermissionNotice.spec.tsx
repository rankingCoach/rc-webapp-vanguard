import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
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
});

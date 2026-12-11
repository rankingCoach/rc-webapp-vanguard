import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { PermissionNotice } from './PermissionNotice';

describe('PermissionNotice', () => {
  it('renders the default sentence in a warn InfoBox inside the slotted container', () => {
    const { container } = render(<PermissionNotice />);
    expect(container.querySelector('[data-slot="permission-notice"]')).not.toBeNull();
    expect(screen.queryByText(/You don't have permission/)).not.toBeNull();
  });

  it('renders a custom description', () => {
    render(<PermissionNotice description={'Ask your admin.'} />);
    expect(screen.queryByText('Ask your admin.')).not.toBeNull();
  });
});

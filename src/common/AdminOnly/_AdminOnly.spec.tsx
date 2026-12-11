import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { AdminOnly } from './AdminOnly';

// Which sessions count as admin-operated (customer, admin, superadmin, reseller admin, impersonation, no account yet)
// is the host's decision and stays tested in rc-webapp's container spec. Here: what the view does with the answer.
describe('AdminOnly', () => {
  test('renders nothing by default (no admin session known)', () => {
    render(
      <AdminOnly>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.queryByText('admin marker')).toBeNull();
  });

  test('renders nothing for a customer', () => {
    render(
      <AdminOnly isAdminOperatingSession={false}>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.queryByText('admin marker')).toBeNull();
  });

  test('frames its children with the "Admin only" notice for an admin', () => {
    render(
      <AdminOnly isAdminOperatingSession>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.getByText('admin marker')).toBeTruthy();
    expect(screen.getByTestId('admin-only-badge')).toBeTruthy();
    expect(screen.getByText('Admin only')).toBeTruthy();
  });

  test('renders its children bare when the notice is switched off', () => {
    render(
      <AdminOnly isAdminOperatingSession showAdminOnlyNotice={false}>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.getByText('admin marker')).toBeTruthy();
    expect(screen.queryByTestId('admin-only-badge')).toBeNull();
    expect(screen.queryByText('Admin only')).toBeNull();
  });

  test('adds the notice text beside the badge', () => {
    render(
      <AdminOnly isAdminOperatingSession noticeText={'Only an admin can change this.'}>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.getByText('Only an admin can change this.')).toBeTruthy();
  });

  test('shows the customer view, without the badge, to a customer', () => {
    render(
      <AdminOnly isAdminOperatingSession={false} customerView={<span>customer marker</span>}>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.getByText('customer marker')).toBeTruthy();
    expect(screen.queryByText('admin marker')).toBeNull();
    expect(screen.queryByTestId('admin-only-badge')).toBeNull();
  });

  test('shows the children, not the customer view, to an admin', () => {
    render(
      <AdminOnly isAdminOperatingSession customerView={<span>customer marker</span>}>
        <span>admin marker</span>
      </AdminOnly>,
    );

    expect(screen.getByText('admin marker')).toBeTruthy();
    expect(screen.queryByText('customer marker')).toBeNull();
  });
});

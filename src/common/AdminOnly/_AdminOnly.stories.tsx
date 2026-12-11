import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import React from 'react';
import { AdminOnly } from './AdminOnly';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/AdminOnly',
    component: AdminOnly,
  }),
};

type Story = StoryObj<typeof AdminOnly>;

const children = <span>Admin control</span>;

export const Admin: Story = { args: { isAdminOperatingSession: true, children } };

export const AdminWithNoticeText: Story = {
  args: { isAdminOperatingSession: true, noticeText: 'Only an admin can change this.', children },
};

export const AdminWithoutNotice: Story = {
  args: { isAdminOperatingSession: true, showAdminOnlyNotice: false, children },
};

export const CustomerView: Story = {
  args: { isAdminOperatingSession: false, customerView: <span>Read-only value</span>, children },
};

import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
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

export const HostlessNoticePaint: Story = {
  ...AdminWithNoticeText,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const frame = canvas.getByTestId('admin-only');
    const badge = canvas.getByTestId('admin-only-badge');
    const badgeText = within(badge).getByText('Admin only');
    const noticeText = canvas.getByText('Only an admin can change this.');
    const paints = readPresetStyles(() => ({
      frame: getComputedStyle(frame).backgroundColor,
      outline: getComputedStyle(frame).outlineStyle,
      badge: getComputedStyle(badge).backgroundColor,
      ink: [badgeText, noticeText].map((element) => getComputedStyle(element).color),
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(paints[scheme].frame).not.toBe('rgba(0, 0, 0, 0)');
      expect(paints[scheme].outline).toBe('dashed');
      expect(paints[scheme].badge).not.toBe('rgba(0, 0, 0, 0)');
      expect(paints[scheme].badge).not.toBe(paints[scheme].frame);
    }
    expect(paints.defaultLookLight.badge).not.toBe(paints.defaultLookDark.badge);
    expect(paints.defaultLookLight.ink).toEqual(['rgb(154, 88, 6)', 'rgb(154, 88, 6)']);
    expect(paints.defaultLookDark.ink).toEqual(['rgb(239, 135, 0)', 'rgb(239, 135, 0)']);
  },
};

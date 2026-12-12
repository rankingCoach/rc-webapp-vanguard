import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from 'storybook/test';

import { Website } from './Website';

const meta = {
  title: 'Vanguard/Common/Website',
  component: Website,
  args: {
    title: 'Business website',
    editLabel: 'Edit business website info',
    addLabel: 'Add a business website',
    showPreviewLabel: 'Show website preview',
    hidePreviewLabel: 'Hide website preview',
    domainName: 'example.org',
    cmsName: 'WordPress',
    securityBadge: <span>Secured</span>,
    securityIcon: <span aria-label="Secured">🔒</span>,
  },
} satisfies Meta<typeof Website>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DesktopSummary: Story = {
  args: {
    type: 'businessSummary',
    renderScreenshot: (layout) => <div data-layout={layout}>Website screenshot</div>,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Website screenshot')).toHaveAttribute('data-layout', 'overlaidDetails');
    await userEvent.click(canvas.getByRole('button', { name: args.hidePreviewLabel }));
    await expect(canvas.getByText('example.org')).toBeVisible();
    await expect(canvas.getByText('Secured')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: args.showPreviewLabel }));
    await expect(canvas.getByText('Website screenshot')).toBeVisible();
  },
};

export const MobileSummary: Story = {
  args: {
    type: 'businessSummary',
    isMobile: true,
    renderScreenshot: (layout) => <div data-layout={layout}>Website screenshot</div>,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Website screenshot')).toHaveAttribute('data-layout', 'badgeOnly');
    await expect(canvas.getByText('example.org')).toBeVisible();
  },
};

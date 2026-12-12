import type { Meta, StoryObj } from '@storybook/react';
import { useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { AiVisibilityPending, type AiVisibilityPendingProps } from './AiVisibilityPending';

const meta = {
  title: 'Vanguard/Common/AiVisibilityPending',
  component: AiVisibilityPending,
} satisfies Meta<typeof AiVisibilityPending>;

export default meta;
type Story = StoryObj<AiVisibilityPendingProps>;

const commonArgs = {
  title: 'Your AI Visibility Audit is currently in progress.',
  sections: [
    { id: 'overall', title: 'Overall AI Visibility', description: 'See how often models recommend your business.' },
    { id: 'models', title: 'Model results', description: 'Compare results across AI models.' },
  ],
  activeSectionId: 'overall',
  onSectionChange: fn(),
  preview: { loading: true },
} satisfies Partial<AiVisibilityPendingProps>;

const previewUrl = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const FullPreview = (args: AiVisibilityPendingProps) => {
  const [activeSectionId, setActiveSectionId] = useState(args.activeSectionId);
  return (
    <AiVisibilityPending
      {...args}
      activeSectionId={activeSectionId}
      onSectionChange={setActiveSectionId}
      preview={activeSectionId === args.activeSectionId ? args.preview : { loading: false, src: previewUrl }}
    />
  );
};

export const Full: Story = {
  args: {
    ...commonArgs,
    mode: 'full',
    intro: 'Your score will update automatically when the audit is ready.',
    children: <p>What is AI Visibility?</p>,
  },
  render: (args) => <FullPreview {...args} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const preview = canvasElement.querySelector('[data-slot="ai-visibility-pending-preview"]');
    await expect(preview).toHaveAttribute('aria-busy', 'true');
    await expect(canvas.getByText('What is AI Visibility?')).toBeInTheDocument();
    const next = canvas.getByRole('button', { name: 'Model results', expanded: false });
    next.focus();
    await userEvent.keyboard('{Enter}');
    await expect(next).toHaveAttribute('aria-expanded', 'true');
    await expect(preview).toHaveAttribute('aria-busy', 'false');
    await expect(preview?.querySelector('img')).toHaveAttribute('src', previewUrl);
  },
};

export const CompactDark: Story = {
  globals: { theme: 'dark' },
  args: { ...commonArgs, mode: 'compact', seeFullLabel: 'See full', onSeeFull: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const description = canvas.getByText('See how often models recommend your business.');
    await waitFor(() => expect(getComputedStyle(description).color).toBe('rgb(185, 197, 216)'));
    await expect(canvas.queryByText('What is AI Visibility?')).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'See full' }));
    if (args.mode === 'compact') await expect(args.onSeeFull).toHaveBeenCalledOnce();
  },
};

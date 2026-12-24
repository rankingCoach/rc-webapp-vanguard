import styles from './AiVisibilityPending.module.scss';
import type { Meta, StoryObj } from '@storybook/react';
import { userEvent as browserEvents, page } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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

/** The placeholder and the round toggles are grey tints, with a host theme and without one. */
export const PlaceholderPaint: Story = {
  args: { ...commonArgs, mode: 'compact', seeFullLabel: 'See full' },
  play: async ({ canvasElement }) => {
    const { innerWidth, innerHeight } = window;
    // Below 800 px the preview is hidden.
    await page.viewport(1280, 844);
    const scope = canvasElement.querySelector(`.${styles.container}`) as HTMLElement;
    const placeholder = canvasElement.querySelector(`.${styles.imagePlaceholder}`) as HTMLElement;
    try {
      await expect(placeholder).toBeVisible();
      await expectClassicPaint(scope, 'theme');
      const restoreTheme = withoutStorybookTheme();
      try {
        await expectClassicPaint(scope, 'no host theme');
        await expect(getComputedStyle(placeholder).backgroundColor).toBe('rgb(242, 245, 249)');
      } finally {
        restoreTheme();
      }
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
};

export const Dark: Story = {
  args: PlaceholderPaint.args,
  globals: { theme: 'dark' },
  play: ({ canvasElement }) => expectClassicPaint(canvasElement, 'dark'),
};

export const AccordionKeyboard: Story = {
  args: { ...commonArgs, mode: 'compact', seeFullLabel: 'See full', onSectionChange: fn() },
  render: (args) => (
    <>
      <button type="button">Before accordion</button>
      <AiVisibilityPending {...args} />
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole('button', { name: args.sections[0].title });
    await browserEvents.click(header);
    expect(header.matches(':focus-visible')).toBe(false);
    expect(getComputedStyle(header).outlineStyle).toBe('none');
    await browserEvents.click(canvas.getByRole('button', { name: 'Before accordion' }));
    await browserEvents.tab();
    await expect(header).toHaveFocus();
    expect(getComputedStyle(header).outlineStyle).toBe('solid');
    await browserEvents.keyboard('{Enter}');
    await expect(args.onSectionChange).toHaveBeenNthCalledWith(2, args.sections[0].id);
  },
};

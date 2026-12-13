import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { ReactNode } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { WebsiteReleaseStateLine } from './WebsiteReleaseStateLine';
import { describeWebsiteReleaseState, type WebsiteReleaseState } from './website-release-state';

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

export default {
  title: 'Components/WebsiteReleaseStateLine',
  component: WebsiteReleaseStateLine,
  beforeEach: look(true),
} satisfies Meta<typeof WebsiteReleaseStateLine>;

type Story = StoryObj<typeof WebsiteReleaseStateLine>;

const noop = () => undefined;
const wrap = (children: ReactNode) => <div style={{ background: "var(--fn-bg)", padding: 24 }}>{children}</div>;

const base: WebsiteReleaseState = {
  kind: 'previewOnly', previewUrl: 'https://preview.example/', liveUrl: null,
  publishAllowed: true, canPublish: true,
};

/** Nowak 2026-09-17: the rebuilt successor is in the preview, the predecessor is still live — Publish replaces it. */
export const PreviewWithLivePredecessor: Story = {
  args: {
    release: { ...base, liveUrl: "https://live.example/" },
    onPreview: noop,
    onViewLive: noop,
    onPublish: noop,
  },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId("website-release-publish")).toBeInTheDocument();
    await expect(canvas.getByTestId("website-release-view-live")).toBeInTheDocument();
  },
};

export const PreviewNotOnlineYet: Story = {
  args: { release: base, onPreview: noop, onViewLive: noop, onPublish: noop },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
};

export const NewerPreviewThanLive: Story = {
  args: {
    release: { ...base, kind: "previewAhead", liveUrl: "https://live.example/" },
    onPreview: noop,
    onViewLive: noop,
    onPublish: noop,
  },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
};

export const LiveUpToDate: Story = {
  args: {
    release: { ...base, kind: "liveUpToDate", liveUrl: "https://live.example/", canPublish: false },
    onPreview: noop,
    onViewLive: noop,
    onPublish: noop,
  },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByTestId("website-release-publish")).not.toBeInTheDocument();
  },
};

export const ChangesNotInPreviewYet: Story = {
  args: {
    release: { ...base, kind: "headUnbuilt", canPublish: false },
    onPreview: noop,
    onViewLive: noop,
    onPublish: noop,
    onBuildPreview: noop,
  },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // the head moved past the preview: the owner builds it from here, no publish yet
    await expect(await canvas.findByTestId("website-release-build-preview")).toBeInTheDocument();
    await expect(canvas.queryByTestId("website-release-publish")).not.toBeInTheDocument();
  },
};

export const PublishNotInPlan: Story = {
  args: { release: { ...base, publishAllowed: false, canPublish: false }, onPreview: noop, onViewLive: noop, onPublish: noop },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
};

export const CompactBandWithError: Story = {
  args: {
    release: { ...base, liveUrl: "https://live.example/" },
    onPreview: noop,
    onViewLive: noop,
    onPublish: noop,
    compact: true,
    publishError: "The preview changed since you reviewed it — look at the current preview, then publish again.",
  },
  render: (args) => wrap(<WebsiteReleaseStateLine {...args} />),
};

export const ClassicPreview: Story = { ...PreviewWithLivePredecessor, beforeEach: look(false) };
export const DesignLanguageDark: Story = { ...CompactBandWithError, globals: { theme: 'dark' } };

export const HostlessCompactPaint: Story = {
  ...CompactBandWithError,
  args: {
    ...CompactBandWithError.args,
    release: { ...base, publishAllowed: false, canPublish: false },
  },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement, args }) => {
    expect(getComputedStyle(document.body).getPropertyValue('--fn-bg-surface')).toBe('');
    const canvas = within(canvasElement);
    const root = canvas.getByTestId('website-release-state');
    const description = canvas.getByText(describeWebsiteReleaseState(args.release));
    const error = canvas.getByText(args.publishError!);
    const plan = canvas.getByText('Publishing is not included in your plan yet.');
    const read = () => {
      const { backgroundColor, borderBottomWidth, borderBottomColor } = getComputedStyle(root);
      return [
        backgroundColor, borderBottomWidth, borderBottomColor,
        ...[description, error, plan].map((element) => getComputedStyle(element).color),
      ];
    };
    const observed = readPresetStyles(read);
    expect([observed.defaultLookLight, observed.defaultLookDark]).toEqual([
      ['oklch(1 0 0)', '1px', 'oklch(0.922 0 0)', 'oklch(0.556 0 0)', 'oklch(0.577 0.245 27.325)', 'oklch(0.556 0 0)'],
      ['oklch(0.205 0 0)', '1px', 'oklch(1 0 0 / 0.1)', 'oklch(0.708 0 0)', 'oklch(0.704 0.191 22.216)', 'oklch(0.708 0 0)'],
    ]);

    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#fff0db', '--fn-divider-gl': '#deb493', '--fn-fg-light': '#455667',
      '--e500': '#e45072', '--fn-fg-lightest': '#6b7888',
    })) root.style.setProperty(name, value);
    expect(readPresetStyles(read).defaultLookLight).toEqual([
      'rgb(255, 240, 219)', '1px', 'rgb(222, 180, 147)', 'rgb(69, 86, 103)', 'rgb(228, 80, 114)', 'rgb(107, 120, 136)',
    ]);
  },
};

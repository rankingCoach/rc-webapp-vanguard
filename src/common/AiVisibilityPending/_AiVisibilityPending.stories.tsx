import type { Meta, StoryObj } from '@storybook/react';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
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


const readAccordionPaint = (header: HTMLElement, iconWrap: HTMLElement, fillLayer: '::before' | '::after') => {
  const size = (element: Element) => {
    const { width, height } = element.getBoundingClientRect();
    return { width, height };
  };
  const title = header.firstElementChild!;
  const glyph = iconWrap.querySelector('svg')!;
  const headerStyle = getComputedStyle(header);
  const titleStyle = getComputedStyle(title);
  const iconStyle = getComputedStyle(iconWrap, fillLayer);

  return {
    height: size(header).height,
    font: headerStyle.fontFamily,
    fontSize: headerStyle.fontSize,
    lineHeight: headerStyle.lineHeight,
    cursor: headerStyle.cursor,
    titleFont: titleStyle.font,
    titleInk: titleStyle.color,
    iconBox: size(iconWrap),
    glyphBox: size(glyph),
    fill: getComputedStyle(glyph.querySelector('path') ?? glyph).fill,
    iconBackground: iconStyle.backgroundColor,
    iconBlend: iconStyle.mixBlendMode,
  };
};

export const ClassicAccordionDirectChannel: Story = {
  args: { ...commonArgs, mode: 'compact', seeFullLabel: 'See full', onSectionChange: fn() },
  globals: { theme: 'light' },
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      if (previous !== null) document.body.setAttribute('data-design-language', previous);
    };
  },
  render: (args) => (
    <>
      {/* Relevant compiled declarations from rc-webapp's Direct Channel theme. */}
      <style>{`:root {
        --theme-typeface: 'Inter', sans-serif;
        --fn-bg: white;
        --fn-fg: #263349;
        --fn-fg-cta: #006a85;
        --button-muted-text-color: #263349;
        --button-muted-background-color: rgba(185, 197, 216, 0.25);
        --button-muted-hover-background-color: rgba(185, 197, 216, 0.16);
        --button-muted-blend-mode: multiply;
      }
      body { font-family: var(--theme-typeface); }`}</style>
      <button type="button">Before accordion</button>
      <AiVisibilityPending {...args} />
      {/* rc-webapp's clickable accordion div and original muted icon button. */}
      <div style={{ cursor: 'pointer' }}>
        <div data-testid="classic-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text type={TextTypes.text} fontWeight={FontWeights.bold}>{args.sections[0].title}</Text>
          <Button type={ButtonTypes.muted} rounded size={ButtonSizes.large} icon={IconNames.remove} />
        </div>
      </div>
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const header = canvas.getByRole('button', { name: args.sections[0].title });
    const reference = canvas.getByTestId('classic-header');
    const referenceIcon = within(reference).getByRole('button');
    const icon = header.querySelector<HTMLElement>('[aria-hidden="true"]')!;
    await waitFor(() => {
      expect(referenceIcon.querySelector('svg')).toBeInTheDocument();
      expect(icon.querySelector('svg')).toBeInTheDocument();
    });

    expect(readAccordionPaint(header, icon, '::before')).toEqual(readAccordionPaint(reference, referenceIcon, '::after'));
    const hoverReference = Array.from(referenceIcon.children).find((element) => element.className.includes('button-hover-layer'))!;
    await browserEvents.hover(referenceIcon);
    const hover = (layer: CSSStyleDeclaration) => [layer.backgroundColor, layer.mixBlendMode, layer.opacity, layer.transform];
    await waitFor(() => expect(getComputedStyle(hoverReference).opacity).toBe('1'));
    const baselineHover = hover(getComputedStyle(hoverReference));
    await browserEvents.hover(icon);
    await waitFor(() => expect(hover(getComputedStyle(icon, '::after'))).toEqual(baselineHover));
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

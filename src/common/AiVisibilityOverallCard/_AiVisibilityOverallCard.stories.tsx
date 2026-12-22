import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { AiVisibilityOverallCard, type AiVisibilityOverallCardProps } from './AiVisibilityOverallCard';

const base: AiVisibilityOverallCardProps = {
  description: 'AI assistants know Bistro Lumière well, but rarely suggest it to new customers.',
  percentage: 62,
  totalSources: 14,
  totalMentions: 9,
  enginesCount: 3,
  areasCount: 4,
  singleModelName: '',
  lastAuditedAt: '2026-01-10T10:00:00Z',
  lastAnalysis: { text: '2 days ago', absoluteTitle: 'Jan 10, 2026 at 10:00' },
  auditState: { kind: 'available' },
  isAuditingWithExistingAudit: false,
  onInfoClick: fn(),
  onRunAudit: fn(),
};
const meta = {
  title: 'Components/AiVisibilityOverallCard',
  component: AiVisibilityOverallCard,
  args: base,
  decorators: [
    (Story) => (
      <div
        style={{
          width: '100%',
          maxWidth: 1200,
          margin: '0 auto',
          padding: 32,
          boxSizing: 'border-box',
        }}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AiVisibilityOverallCard>;
export default meta;
type Story = StoryObj<typeof meta>;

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

const dl = { beforeEach: look(true), globals: { theme: 'dark' } };
const expectLevel = (canvas: HTMLElement, level: string) =>
  waitFor(() => expect(within(canvas).getByTestId('ai-visibility-overall-level')).toHaveAttribute('data-level', level));

export const Classic: Story = {
  beforeEach: look(false),
  args: {
    classicBackground: 'linear-gradient(135deg, var(--w400), var(--w900))',
    onRunAudit: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Total sources')).toBeVisible();

    const info = canvas.getByRole('button', { name: 'See more about AI Visibility' });
    // The rc subject is a span with the original .infoIcon style. Match it in the same classic theme.
    const reference = document.createElement('span');
    Object.assign(reference.style, {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: '1.5rem',
      aspectRatio: '1',
      borderRadius: '50%',
      background: 'rgba(var(--fn-bg-rgb), 0.2)',
    });
    info.parentElement!.append(reference);
    try {
      const readStyle = (element: HTMLElement) => {
        const {
          backgroundColor,
          borderTopWidth,
          borderRadius,
          color,
          display,
          fontFamily,
          fontSize,
          fontWeight,
          height,
          lineHeight,
          padding,
          width,
        } = getComputedStyle(element);
        return {
          backgroundColor,
          borderTopWidth,
          borderRadius,
          color,
          display,
          fontFamily,
          fontSize,
          fontWeight,
          height,
          lineHeight,
          padding,
          width,
        };
      };
      await expect(info.tagName).toBe('BUTTON');
      await expect(readStyle(info)).toEqual(readStyle(reference));
    } finally {
      reference.remove();
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Run audit' }));
    await expect(args.onRunAudit).toHaveBeenCalledOnce();
  },
};
export const HighScore: Story = {
  ...dl,
  args: { percentage: 91 },
  play: async ({ canvasElement }) => expectLevel(canvasElement, 'Excellent'),
};
export const MediumScore: Story = {
  ...dl,
  play: async ({ canvasElement }) => {
    await expectLevel(canvasElement, 'Stable');
    await within(canvasElement).findByTestId('ai-visibility-overall-run-audit');
  },
};
export const HostlessSurface: Story = {
  beforeEach: () => {
    const restoreLook = look(true)();
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      restoreLook();
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const card = await canvas.findByTestId('ai-visibility-overall-card');
    const level = canvas.getByTestId('ai-visibility-overall-level');
    const paint = readPresetStyles(() => ({
      gradient: getComputedStyle(card).backgroundImage.startsWith('linear-gradient'),
      ink: getComputedStyle(card).color,
      pill: getComputedStyle(level).backgroundColor,
    }));
    expect.soft(paint.defaultLookLight).toEqual({ gradient: true, ink: 'oklch(1 0 0)', pill: 'oklch(1 0 0)' });
    expect(paint.defaultLookDark).toEqual({ gradient: true, ink: 'oklch(0.985 0 0)', pill: 'oklch(0.205 0 0)' });
  },
};
export const LegacyInkDuringPresetSwitch: Story = {
  beforeEach: () => {
    const restoreLook = look(false)();
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      restoreLook();
    };
  },
  play: ({ canvasElement }) => {
    const sources = within(canvasElement).getByText('Total sources');
    const group = sources.parentElement!;
    const originalColor = group.style.color;
    group.style.color = 'var(--vgk-role-accent)';
    try {
      // Read the mounted classic branch as CSS switches, before React swaps in the agent surface.
      const ink = readPresetStyles(() => getComputedStyle(sources).color);
      expect(ink.defaultLookLight).toBe('oklch(1 0 0)');
      expect(ink.defaultLookDark).toBe('oklch(0.985 0 0)');
    } finally {
      group.style.color = originalColor;
    }
  },
};
export const LowScore: Story = {
  ...dl,
  args: { percentage: 28 },
  play: async ({ canvasElement }) => expectLevel(canvasElement, 'Bad'),
};
export const NoScore: Story = {
  ...dl,
  args: {
    percentage: 0,
    hasScore: false,
    totalSources: 0,
    totalMentions: 0,
    description: '',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByTestId('ai-visibility-overall-score')).toHaveTextContent('–');
    await expect(canvas.queryByTestId('ai-visibility-overall-level')).toBeNull();
    await expect(canvas.queryByTestId('ai-visibility-overall-sources')).toBeNull();
    await expect(canvas.queryByTestId('ai-visibility-overall-mentions')).toBeNull();
  },
};
export const WeeklyAutomaticAudit: Story = {
  ...dl,
  args: {
    auditState: { kind: 'automatic', automaticAuditFrequency: 'WEEKLY' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Your AI visibility is re-audited automatically every week.')).toBeVisible();
    await expect(canvas.queryByTestId('ai-visibility-overall-run-audit')).toBeNull();
  },
};
export const RescanCooldown: Story = {
  ...dl,
  args: {
    auditState: {
      kind: 'cooldown',
      nextAvailableAt: '2026-02-01T10:00:00Z',
      nextAnalysis: {
        text: 'tomorrow at 10:00',
        absoluteTitle: 'Feb 1, 2026 at 10:00',
      },
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Start analysis' })).toBeDisabled();
    await expect(canvas.getByTestId('ai-visibility-overall-schedule')).toHaveTextContent(
      'Next analysis available tomorrow at 10:00',
    );
  },
};
export const OneTimeAuditWithUpgrade: Story = {
  ...dl,
  args: {
    auditState: {
      kind: 'one-time',
      hasUpgrades: true,
      upgradePlanName: 'Pro',
      onUpsell: fn(),
    },
  },
  play: async ({ canvasElement, args }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Upgrade to Pro' }));
    if (args.auditState.kind === 'one-time') await expect(args.auditState.onUpsell).toHaveBeenCalledOnce();
  },
};
export const AuditRunning: Story = {
  ...dl,
  args: { isAuditingWithExistingAudit: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByRole('button', { name: 'Start analysis' })).toBeDisabled();
    await expect(canvas.getByText('A new audit is currently being generated')).toBeVisible();
  },
};

const readInfoPaint = (control: HTMLElement) => {
  const size = (node: Element) => {
    const { width, height } = node.getBoundingClientRect();
    return { width, height };
  };
  const css = getComputedStyle(control);
  const svg = control.querySelector('svg')!;
  const glyph = svg.querySelector('path') ?? svg;
  return {
    control: size(control),
    icon: size(svg),
    ink: css.color,
    fill: getComputedStyle(glyph).fill,
    background: css.backgroundColor,
    fontFamily: css.fontFamily,
    fontSize: css.fontSize,
    lineHeight: css.lineHeight,
    cursor: css.cursor,
  };
};

export const ClassicInfoActionDirectChannel: Story = {
  args: { infoLabel: 'À propos de la visibilité IA', onInfoClick: fn() },
  globals: { theme: 'light' },
  beforeEach: () => {
    const restoreLook = look(false)();
    const restoreTheme = withoutStorybookTheme();
    return () => {
      restoreTheme();
      restoreLook();
    };
  },
  render: (args) => (
    <>
      {/* Relevant compiled declarations from rc-webapp's Direct Channel theme. */}
      <style>{`:root {
        --theme-typeface: 'Inter', sans-serif;
        --fn-bg: white;
        --fn-bg-rgb: 255, 255, 255;
        --fn-fg-on-dark: white;
        --fn-bg-dark: #01040b;
      }
      body { font-family: var(--theme-typeface); }`}</style>
      <button type="button">Before score</button>
      <AiVisibilityOverallCard {...args} />
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'À propos de la visibilité IA' });
    await waitFor(() => expect(button.querySelector('svg')).toBeInTheDocument());

    // Reconstruct the pre-F12 span at 2670e694^ in the same flex and theme context.
    const paint = readInfoPaint(button);
    const span = document.createElement('span');
    span.setAttribute('role', 'button');
    span.style.cssText =
      'display:flex;align-items:center;justify-content:center;width:24px;aspect-ratio:1;border-radius:50%;background:rgba(var(--fn-bg-rgb),0.2);cursor:pointer';
    for (const child of button.childNodes) span.append(child.cloneNode(true));
    button.replaceWith(span);
    try {
      const baseline = readInfoPaint(span);
      expect(baseline.ink).toBe('rgb(255, 255, 255)');
      expect(baseline.fontSize).toBe('16px');
      expect(paint).toEqual(baseline);
    } finally {
      span.replaceWith(button);
    }

    await browserEvents.click(button);
    expect(button.matches(':focus-visible')).toBe(false);
    expect(getComputedStyle(button).outlineStyle).toBe('none');

    await browserEvents.click(canvas.getByRole('button', { name: 'Before score' }));
    await browserEvents.tab();
    await expect(button).toHaveFocus();
    expect(button.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(button).outlineStyle).toBe('solid');
    expect(getComputedStyle(button).outlineWidth).toBe('2px');
    await browserEvents.keyboard('{Enter}');
    await expect(args.onInfoClick).toHaveBeenCalledTimes(2);
  },
};

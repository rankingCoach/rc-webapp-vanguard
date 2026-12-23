import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents, page } from '@test-utils/storybook-browser-events';
import {
  expectClassicPaint,
  readPresetStyles,
  useLook,
  withoutStorybookTheme,
} from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { AiVisibilityOverallCard, type AiVisibilityOverallCardProps } from './AiVisibilityOverallCard';

const base: AiVisibilityOverallCardProps = {
  description: 'AI assistants know Bistro Lumière well, but rarely suggest it to new customers.',
  percentage: 62,
  totalSources: 14,
  totalMentions: 9,
  enginesCount: 3,
  areasCount: 4,
  singleModelName: '',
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

const dl = { beforeEach: useLook(''), globals: { theme: 'dark' } };
const expectLevel = (canvas: HTMLElement, level: string) =>
  waitFor(() => expect(within(canvas).getByTestId('ai-visibility-overall-level')).toHaveAttribute('data-level', level));

export const Classic: Story = {
  args: { onRunAudit: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Total sources')).toBeVisible();
    await expect(canvas.getByTestId('ai-visibility-overall-score')).toHaveTextContent('62/100');
    await expectClassicPaint(canvasElement, 'light');
    await userEvent.click(canvas.getByRole('button', { name: 'Start analysis' }));
    await expect(args.onRunAudit).toHaveBeenCalledOnce();
  },
};
export const Dark: Story = {
  globals: { theme: 'dark' },
  play: ({ canvasElement }) => expectClassicPaint(canvasElement, 'dark'),
};
/** Long translations on a phone wrap inside the card. */
export const PhoneLongTexts: Story = {
  args: {
    lastAnalysis: { text: 'vor 3 Wochen und 2 Tagen', absoluteTitle: '10. Januar 2026, 10:00' },
    description: 'KI-Assistenten kennen das Donaudampfschifffahrtsgesellschaftsmuseum, empfehlen es aber selten.',
    totalSources: 123456,
    totalMentions: 98765,
    auditState: { kind: 'one-time', hasUpgrades: true, upgradePlanName: 'Unternehmenspaket Premium', onUpsell: fn() },
  },
  play: async ({ canvasElement }) => {
    const { innerWidth, innerHeight } = window;
    await page.viewport(360, 844);
    try {
      const card = within(canvasElement).getByTestId('ai-visibility-overall-card');
      const right = card.getBoundingClientRect().right;
      for (const part of card.querySelectorAll('*')) {
        await expect(part.getBoundingClientRect().right, part.textContent ?? '').toBeLessThanOrEqual(right);
      }
      // The text itself, which can be wider than its box. The button cuts a long plan name with an ellipsis.
      const outside = [card, ...card.querySelectorAll<HTMLElement>('div, p, span')].filter(
        (part) => !part.closest('button') && part.scrollWidth > part.clientWidth && part.clientWidth > 0,
      );
      await expect(outside.map((part) => part.textContent)).toEqual([]);
      await expectClassicPaint(canvasElement, 'phone');
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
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
    const restoreLook = useLook('')();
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
    await expectClassicPaint(canvasElement, 'no host theme');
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

/** The info action keeps its host label and takes the ring of the dark surface from the keyboard only. */
export const InfoAction: Story = {
  args: { infoLabel: 'À propos de la visibilité IA', onInfoClick: fn() },
  render: (args) => (
    <>
      <button type="button">Before score</button>
      <AiVisibilityOverallCard {...args} />
    </>
  ),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    const button = canvas.getByRole('button', { name: 'À propos de la visibilité IA' });
    await browserEvents.click(button);
    expect(button.matches(':focus-visible')).toBe(false);
    expect(getComputedStyle(button).boxShadow).toBe('none');

    await browserEvents.click(canvas.getByRole('button', { name: 'Before score' }));
    await browserEvents.tab();
    await expect(button).toHaveFocus();
    expect(button.matches(':focus-visible')).toBe(true);
    expect(getComputedStyle(button).boxShadow).not.toBe('none');
    await expectClassicPaint(button, 'focused');
    await browserEvents.keyboard('{Enter}');
    await expect(args.onInfoClick).toHaveBeenCalledTimes(2);
  },
};

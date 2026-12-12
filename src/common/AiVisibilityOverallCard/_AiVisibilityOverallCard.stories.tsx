import type { Meta, StoryObj } from '@storybook/react-vite';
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

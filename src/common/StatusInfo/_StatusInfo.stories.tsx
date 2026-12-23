import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { IconNames } from '@vanguard/Icon/IconNames';
import { StatusInfo } from './StatusInfo';
import tagStyles from './GaStatusTag/GaStatusTag.module.scss';
import styles from './StatusInfo.module.scss';

const meta = {
  title: 'Components/StatusInfo',
  component: StatusInfo,
  args: {
    title: 'Campaign overview',
    description: 'Budget %amount%',
    formattedBudgetAmount: '$50.00',
    status: 'ACTIVE',
    badgeStatus: 'success',
    statusLabel: 'Active',
    statusIcon: IconNames.check,
    button: 'Pause campaign',
    buttonCta: fn(),
  },
} satisfies Meta<typeof StatusInfo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const BigBadge: Story = {
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Budget $50.00')).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Pause campaign' }));
    await expect(args.buttonCta).toHaveBeenCalledOnce();
  },
};
export const StatusRow: Story = {
  globals: { theme: 'dark' },
  args: { statusRow: true, buttonCta: fn() },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByTestId('ga-status-tag')).toHaveTextContent('Active');
    await userEvent.click(canvas.getByRole('button', { name: 'Pause campaign' }));
    await expect(args.buttonCta).toHaveBeenCalledOnce();
    await expectClassicPaint(canvas.getByTestId('ga-status-card'), 'active, dark');
  },
};
// Every state, with long German texts: nothing may leave the row, on phones either.
export const StatusRowStates: Story = {
  args: { statusRow: true },
  render: (args) => (
    <div style={{ display: 'grid', gap: 32, padding: 16 }}>
      <StatusInfo {...args} showSecondButton secondButtonMessage="Budget bearbeiten" button="Kampagne pausieren" title="Ihre Google-Ads-Kampagne ist aktiv" description="Ihre Anzeigen werden den Kundinnen und Kunden in Ihrer Umgebung angezeigt." statusLabel="Aktiv" />
      <StatusInfo {...args} status="PAUSED" badgeStatus="paused" statusLabel="Pausiert" button="Kampagne wieder aktivieren" title="Ihre Kampagne ist pausiert" />
      <StatusInfo {...args} status="DISAPPROVED" badgeStatus="danger" statusLabel="Anzeige wurde nicht genehmigt" title="Unternehmensidentitätsüberprüfung fehlgeschlagen" disapprovalReasons={['Nicht unterstützte Werbebehauptung']} />
      <StatusInfo {...args} badgeStatus="publishing" statusLabel="Wird veröffentlicht" requestedStatus="PAUSED" />
      <StatusInfo {...args} manageRights={false} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    // The spinner turns between two reads.
    const spinner = canvasElement.querySelector<SVGElement>(`.${tagStyles.spinner}`)!;
    spinner.style.animation = 'none';
    for (const card of canvas.getAllByTestId('ga-status-card')) {
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
      await expectClassicPaint(card, card.textContent ?? '');
    }
  },
};
export const RequestedPause: Story = {
  globals: { theme: 'dark' },
  args: { statusRow: true, requestedStatus: 'PAUSED' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('You have requested to pause the campaign!')).toBeVisible();
    await expect(canvas.getByTestId('ga-status-tag')).toHaveTextContent('Active');
    await expect(canvas.queryByRole('button', { name: 'Pause campaign' })).toBeNull();
  },
};

export const HostlessStatusInk: Story = {
  args: { statusRow: true },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const title = canvasElement.querySelector(`.${styles.rowTitle}`)!;
    const sentence = canvasElement.querySelector(`.${styles.rowSentence}`)!;
    const paint = readPresetStyles(() => [getComputedStyle(title).color, getComputedStyle(sentence).color]);
    expect.soft(paint.defaultLookLight).toEqual(['oklch(0.145 0 0)', 'oklch(0.556 0 0)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.985 0 0)', 'oklch(0.708 0 0)']);
  },
};

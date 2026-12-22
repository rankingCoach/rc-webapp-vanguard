import chat from '../common/ChatHistoryCard/ChatHistoryCard.module.scss';
import chip from '../common/ConnectionChip/ConnectionChip.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import './Cropper/Cropper.scss';

/**
 * Hostless default look, C–D ConnectionChip, Cropper, ChatHistoryCard: with no host theme these parts paint from Vanguard's roles (host variable
 * first). Expected values are read from role probes in the same look and scheme.
 */
const meta = { title: 'Vanguard/Hostless/C–D ConnectionChip, Cropper, ChatHistoryCard' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const ROLES = [
  '--vgk-role-surface',
  '--vgk-role-fg',
  '--vgk-role-fg-muted',
  '--vgk-role-line',
  '--vgk-role-accent',
  '--vgk-role-ok-fg',
  '--vgk-role-warn-fg',
  '--vgk-role-err-fg',
] as const;

export const HostlessLightAndDark: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      <span className={`${chip.chip} ${chip.success}`} data-testid="chip-success" />
      <span className={`${chip.chip} ${chip.warning}`} data-testid="chip-warning" />
      <span className={`${chip.chip} ${chip.danger}`} data-testid="chip-danger" />
      <span className={`${chip.chip} ${chip.neutral}`} data-testid="chip-neutral" />
      <div className={chat.historyCard} data-testid="chat-card" />
      <input className={chat.titleInput} data-testid="chat-title" />
      <div className="Cropper-modal">
        <div className="modal-body">
          <div className="CropperBase-container">
            <span className="cropper-point" data-testid="crop-point" />
            <span className="cropper-view-box" data-testid="crop-view" />
          </div>
        </div>
      </div>
      {ROLES.map((role) => (
        <span key={role} data-probe={role} style={{ color: `var(${role})` }} />
      ))}
    </div>
  ),
  play: ({ canvasElement }) => {
    const css = (id: string) => getComputedStyle(canvasElement.querySelector(`[data-testid="${id}"]`)!);
    const role = (name: (typeof ROLES)[number]) =>
      getComputedStyle(canvasElement.querySelector(`[data-probe="${name}"]`)!).color;
    const read = () => ({
      got: {
        chipSuccess: css('chip-success').color,
        chipWarning: css('chip-warning').color,
        chipDanger: css('chip-danger').color,
        chipNeutral: css('chip-neutral').color,
        chatCard: css('chat-card').backgroundColor,
        chatTitleInk: css('chat-title').color,
        chatTitleBorder: css('chat-title').borderTopColor,
        cropPoint: css('crop-point').backgroundColor,
        cropView: css('crop-view').backgroundColor,
      },
      want: {
        chipSuccess: role('--vgk-role-ok-fg'),
        chipWarning: role('--vgk-role-warn-fg'),
        chipDanger: role('--vgk-role-err-fg'),
        chipNeutral: role('--vgk-role-fg-muted'),
        chatCard: role('--vgk-role-surface'),
        chatTitleInk: role('--vgk-role-fg'),
        chatTitleBorder: role('--vgk-role-line'),
        cropPoint: role('--vgk-role-accent'),
        cropView: role('--vgk-role-surface'),
      },
    });
    const styles = readPresetStyles(read);
    expect.soft(styles.defaultLookLight.got).toEqual(styles.defaultLookLight.want);
    expect.soft(styles.defaultLookDark.got).toEqual(styles.defaultLookDark.want);
  },
};

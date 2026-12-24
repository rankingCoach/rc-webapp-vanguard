import type { Meta, StoryObj } from '@storybook/react';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { Icon, IconNames } from '@vanguard/Icon';
import { expect, within } from 'storybook/test';
import { ConnectionChip } from './ConnectionChip';

export default {
  title: 'BuildingBlocks/ConnectionChip',
  component: ConnectionChip,
} satisfies Meta<typeof ConnectionChip>;

type Story = StoryObj<typeof ConnectionChip>;

const capabilityChips = [
  { id: 'files', name: 'Files', level: 'Also delete with approval', mark: IconNames.folder, isAboveReading: true },
  { id: 'mail', name: 'Mail', level: 'Drafts', mark: IconNames.mail, isAboveReading: true },
  {
    id: 'calendar',
    name: 'Calendar',
    level: 'Own events with approval',
    mark: IconNames.calendar,
    isAboveReading: true,
  },
  { id: 'contacts', name: 'Contacts', level: 'Read', mark: IconNames.userRound, isAboveReading: false },
];

const Chips = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, background: 'var(--fn-bg)', padding: 24 }}>
    <ConnectionChip text="Connected" tone="success" testId="chip-connected" />
    <ConnectionChip text="Expired" tone="warning" testId="chip-expired" />
    <ConnectionChip text="Access withdrawn" tone="danger" testId="chip-withdrawn" />
    <ConnectionChip text="Connecting …" tone="neutral" testId="chip-connecting" />
    <ConnectionChip text="Team of the location" icon={IconNames.userRound} testId="chip-team" />
    <ConnectionChip text="Only for me" tone="accent" icon={IconNames.lock} testId="chip-owner-only" />
    <ConnectionChip text="Main connection" tone="accent" icon={IconNames.starActive} testId="chip-primary" />
    {capabilityChips.map(({ id, name, level, mark, isAboveReading }) => (
      <ConnectionChip
        key={id}
        text="%capability% · %level%"
        replacements={{ capability: name, level }}
        tone={isAboveReading ? 'accent' : 'neutral'}
        leading={
          <Icon forceSize={14} color="currentColor">
            {mark}
          </Icon>
        }
        testId={`chip-${id}`}
      />
    ))}
  </div>
);

const weightOf = (chip: HTMLElement) => getComputedStyle(chip.querySelector('.rc-text')!).fontWeight;

const classicChips = (dark: boolean): Story => ({
  ...(dark && { globals: { theme: 'dark' } }),
  render: () => <Chips />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expectClassicPaint(canvasElement, 'connection chips');
    const state = canvas.getByTestId('chip-connected');
    await expect(state).toHaveStyle({ borderRadius: '999px', height: '22px' });
    await expect(weightOf(state)).toBe('700');
    // Light text on the dark tint, dark text on the light one.
    await expect(getComputedStyle(canvas.getByTestId('chip-primary')).color).toBe(
      dark ? 'rgb(109, 179, 255)' : 'rgb(0, 54, 158)',
    );
  },
});

export const AllChips: Story = classicChips(false);
export const AllChipsDark: Story = classicChips(true);

export const AllChipsDefault: Story = {
  render: () => <Chips />,
  beforeEach: useLook('default'),
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByTestId('chip-connected');
    await expect(chip).toHaveStyle({ borderRadius: '999px', height: '22px' });
    await expect(weightOf(chip)).toBe('400');
  },
};

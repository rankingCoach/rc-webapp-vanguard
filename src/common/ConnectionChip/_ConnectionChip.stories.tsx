import type { Meta, StoryObj } from '@storybook/react';
import { Icon, IconNames } from '@vanguard/Icon';
import { expect, within } from 'storybook/test';
import { ConnectionChip } from './ConnectionChip';

export default {
  title: 'BuildingBlocks/ConnectionChip',
  component: ConnectionChip,
} satisfies Meta<typeof ConnectionChip>;

type Story = StoryObj<typeof ConnectionChip>;

const capabilityChips = [
  { id: 'files', name: 'Files', level: 'Also delete with approval', mark: IconNames.folder, isStrong: true },
  { id: 'mail', name: 'Mail', level: 'Drafts', mark: IconNames.mail, isStrong: true },
  { id: 'calendar', name: 'Calendar', level: 'Own events with approval', mark: IconNames.calendar, isStrong: true },
  { id: 'contacts', name: 'Contacts', level: 'Read', mark: IconNames.userRound, isStrong: false },
];

const Chips = () => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, background: 'var(--fn-bg)', padding: 24 }}>
    <ConnectionChip text="Connected" tone="success" isStrong testId="chip-connected" />
    <ConnectionChip text="Expired" tone="warning" isStrong testId="chip-expired" />
    <ConnectionChip text="Access withdrawn" tone="danger" isStrong testId="chip-withdrawn" />
    <ConnectionChip text="Connecting …" tone="neutral" isStrong testId="chip-connecting" />
    <ConnectionChip text="Team of the location" icon={IconNames.userRound} testId="chip-team" />
    <ConnectionChip text="Only for me" tone="accent" icon={IconNames.lock} testId="chip-owner-only" />
    <ConnectionChip text="Main connection" tone="accent" icon={IconNames.starActive} testId="chip-primary" />
    {capabilityChips.map(({ id, name, level, mark, isStrong }) => (
      <ConnectionChip
        key={id}
        text="%capability% · %level%"
        replacements={{ capability: name, level }}
        tone={isStrong ? 'accent' : 'neutral'}
        isStrong={isStrong}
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

export const AllChips: Story = {
  render: () => <Chips />,
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByTestId('chip-connected');
    await expect(chip).toBeVisible();
    await expect(chip).toHaveStyle({ borderRadius: '8px' });
  },
};

export const AllChipsDesignLanguage: Story = {
  render: () => <Chips />,
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  play: async ({ canvasElement }) => {
    const chip = within(canvasElement).getByTestId('chip-connected');
    await expect(chip).toBeVisible();
    await expect(chip).toHaveStyle({ borderRadius: '999px', height: '22px' });
  },
};

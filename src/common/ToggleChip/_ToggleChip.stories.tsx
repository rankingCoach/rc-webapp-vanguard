import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { Text } from '@vanguard/Text/Text';
import { useState } from 'react';
import { expect, within } from 'storybook/test';
import { ToggleChip } from './ToggleChip';

type Story = StoryObj<typeof ToggleChip>;

const meta = SbDecorator({
  title: 'BuildingBlocks/ToggleChip',
  component: ToggleChip,
});
export default { ...meta };

const KEYWORDS = ['robotics course arad', 'coding for kids', 'holiday camp arad', 'lego robotics'];

/** Four keyword chips in a white card, the first two pressed, as SWP-40's keywords dialog draws them. */
const ChipsInCard = () => {
  const [pressed, setPressed] = useState<string[]>(KEYWORDS.slice(0, 2));
  return (
    <div style={{ padding: 24, background: 'var(--fn-bg-var)' }}>
      <div
        className="rc-modal"
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 8,
          padding: 24,
          borderRadius: 24,
          background: 'var(--fn-bg-surface)',
        }}
      >
        <div className="modal-content" style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {KEYWORDS.map((keyword) => (
            <ToggleChip
              key={keyword}
              pressed={pressed.includes(keyword)}
              testId={`toggle-chip-${keyword.replaceAll(' ', '-')}`}
              onToggle={() =>
                setPressed((current) =>
                  current.includes(keyword) ? current.filter((item) => item !== keyword) : [...current, keyword],
                )
              }
            >
              <Text translate={false}>{keyword}</Text>
            </ToggleChip>
          ))}
        </div>
      </div>
    </div>
  );
};

/** Tinted pills 32 px high, the pressed ones in the selected colours; Space toggles a focused chip. */
export const Classic: Story = {
  render: () => <ChipsInCard />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pressed = canvas.getByTestId('toggle-chip-robotics-course-arad');
    const third = canvas.getByTestId('toggle-chip-holiday-camp-arad');
    for (const chip of canvas.getAllByRole('button')) chip.style.transition = 'none';
    await expect(getComputedStyle(third).height).toBe('32px');
    await expect(getComputedStyle(pressed).backgroundColor).not.toBe(getComputedStyle(third).backgroundColor);
    await expectClassicPaint(canvasElement, 'at rest');
    await userEvent.hover(third);
    await expectClassicPaint(canvasElement, 'hovered');
    await expect(third).toHaveAttribute('aria-pressed', 'false');
    third.focus();
    await userEvent.keyboard(' ');
    await expect(third).toHaveAttribute('aria-pressed', 'true');
    await expectClassicPaint(canvasElement, 'pressed and focused');
  },
};

export const ClassicDark: Story = {
  globals: { theme: 'dark' },
  render: () => <ChipsInCard />,
  play: ({ canvasElement }) => expectClassicPaint(canvasElement, 'dark'),
};

export const DefaultLook: Story = {
  beforeEach: useLook('default'),
  render: () => <ChipsInCard />,
};

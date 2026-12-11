import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Text } from '@vanguard/Text/Text';
import { useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { ToggleChip } from './ToggleChip';

// Vanguard's Storybook has no rcDesignLanguage toolbar yet: the story sets the body attribute itself.
const withDesignLanguageAttribute = () => {
  document.body.setAttribute('data-design-language', '');
  return () => document.body.removeAttribute('data-design-language');
};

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

/** Design language on: tinted pills 32 px high, the pressed ones in the selected step; Space toggles a focused chip. */
export const DesignLanguageOn: Story = {
  beforeEach: withDesignLanguageAttribute,
  render: () => <ChipsInCard />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const third = canvas.getByTestId('toggle-chip-holiday-camp-arad');
    await expect(getComputedStyle(third).height).toBe('32px');
    await expect(third).toHaveAttribute('aria-pressed', 'false');
    third.focus();
    await userEvent.keyboard(' ');
    await expect(third).toHaveAttribute('aria-pressed', 'true');
  },
};

/** Design language off: unstyled buttons (the caller's class draws them); they still toggle. */
export const DesignLanguageOff: Story = {
  render: () => <ChipsInCard />,
  play: async ({ canvasElement }) => {
    const first = within(canvasElement).getByTestId('toggle-chip-robotics-course-arad');
    await expect(first).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(first);
    await expect(first).toHaveAttribute('aria-pressed', 'false');
  },
};

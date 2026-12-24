import type { StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

import { AiVisibilitySearchesAndAnswers } from './AiVisibilitySearchesAndAnswers';

export default { title: 'Vanguard/Common/AI Visibility Searches and Answers' };

const categories = [
  { id: 'products', title: 'Products' },
  { id: 'services', title: 'Services' },
];
const questions = Array.from({ length: 11 }, (_, index) => ({
  id: index + 1,
  label: 'Question ' + (index + 1),
  categoryId: index === 10 ? 'services' : 'products',
}));
const onSeeFull = fn();

const fixture = (look: 'classic' | 'default', { compact = false, dark = false } = {}): StoryObj => ({
  ...(look === 'default' && { beforeEach: useLook('default') }),
  ...(dark && { globals: { theme: 'dark' } }),
  render: () => (
    <AiVisibilitySearchesAndAnswers
      categories={categories}
      questions={questions}
      compact={compact}
      onSeeFull={onSeeFull}
      renderQuestion={(question, { expanded }) => <article>{question.label}{expanded && <p>Answer preview</p>}</article>}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Question 1')).toBeVisible();
    if (compact) {
      await expect(canvas.queryByText('Question 3')).not.toBeInTheDocument();
      await userEvent.click(canvas.getByRole('button', { name: 'See full' }));
      await expect(onSeeFull).toHaveBeenCalledOnce();
      return;
    }
    await userEvent.click(canvas.getByRole('button', { name: 'Services' }));
    await expect(canvas.getByRole('button', { name: 'Services' })).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas.getByText('Question 11')).toBeVisible();
    await expect(canvas.queryByText('Question 1')).not.toBeInTheDocument();
    if (look === 'classic') {
      const selected = canvas.getByRole('button', { name: 'Services' });
      await waitFor(() => expect(selected.getAnimations({ subtree: true })).toHaveLength(0));
      await expectClassicPaint(canvasElement, 'selected category');
      if (!dark) await expect(getComputedStyle(selected, '::after').backgroundColor).toBe('rgb(184, 217, 255)');
      // Light text on the dark tint, dark text on the light step.
      await expect(getComputedStyle(selected).color).toBe(dark ? 'rgb(109, 179, 255)' : 'rgb(0, 54, 158)');
    }
  },
});

export const Classic = fixture('classic');
export const Default = fixture('default');
export const Dark = fixture('classic', { dark: true });
export const Compact = fixture('default', { compact: true });

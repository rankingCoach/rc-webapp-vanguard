import type { StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';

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

const fixture = (look: 'classic' | 'default', compact = false): StoryObj => ({
  beforeEach: () => {
    const body = document.body;
    const attribute = 'data-design-language';
    const previous = body.getAttribute(attribute);
    if (look === 'classic') body.removeAttribute(attribute);
    else body.setAttribute(attribute, 'default');
    return () => {
      if (previous === null) body.removeAttribute(attribute);
      else body.setAttribute(attribute, previous);
    };
  },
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
  },
});

export const Classic = fixture('classic');
export const Default = fixture('default');
export const Compact = fixture('default', true);

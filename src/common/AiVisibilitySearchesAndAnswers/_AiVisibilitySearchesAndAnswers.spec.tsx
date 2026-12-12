import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AiVisibilitySearchesAndAnswers } from './AiVisibilitySearchesAndAnswers';

const categories = [
  { id: 'products', title: 'Products' },
  { id: 'services', title: 'Services' },
];
const questions = Array.from({ length: 11 }, (_, index) => ({
  id: index + 1,
  label: 'Question ' + (index + 1),
  categoryId: index === 10 ? 'services' : 'products',
}));
const renderQuestion = (question: (typeof questions)[number], options: { expanded: boolean }) => (
  <div data-expanded={String(options.expanded)}>{question.label}</div>
);

describe('AiVisibilitySearchesAndAnswers', () => {
  it('paginates the full list and returns to page one when the category changes', async () => {
    const user = userEvent.setup();
    render(<AiVisibilitySearchesAndAnswers categories={categories} questions={questions} renderQuestion={renderQuestion} />);

    const pagination = screen.getByRole('navigation', { name: 'Pagination' });
    expect(screen.getByText('Question 1')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText('Question 10')).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByText('Question 11')).not.toBeInTheDocument();

    await user.click(within(pagination).getByRole('button', { name: '2' }));
    expect(screen.queryByText('Question 1')).not.toBeInTheDocument();
    expect(screen.getByText('Question 11')).toHaveAttribute('data-expanded', 'false');

    await user.click(screen.getByRole('button', { name: 'Services' }));
    expect(screen.getByRole('button', { name: 'Services' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Question 11')).toHaveAttribute('data-expanded', 'true');
    expect(screen.queryByRole('navigation', { name: 'Pagination' })).not.toBeInTheDocument();
  });

  it('shows the first two questions in compact mode and delegates the preview action', async () => {
    const user = userEvent.setup();
    const onSeeFull = vi.fn();
    render(
      <AiVisibilitySearchesAndAnswers compact categories={categories} questions={questions} renderQuestion={renderQuestion} onSeeFull={onSeeFull} />,
    );

    expect(screen.getByText('Question 1')).toHaveAttribute('data-expanded', 'true');
    expect(screen.getByText('Question 2')).toHaveAttribute('data-expanded', 'false');
    expect(screen.queryByText('Question 3')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'All' })).not.toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'See full' }));
    expect(onSeeFull).toHaveBeenCalledOnce();
  });

  it('keeps the page within bounds when the result set shrinks', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<AiVisibilitySearchesAndAnswers categories={categories} questions={questions} renderQuestion={renderQuestion} />);
    await user.click(screen.getByRole('button', { name: '2' }));

    rerender(<AiVisibilitySearchesAndAnswers categories={categories} questions={questions.slice(0, 3)} renderQuestion={renderQuestion} />);
    expect(screen.getByText('Question 1')).toBeInTheDocument();
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();
  });
});

it('labels the pagination landmark with the host copy', () => {
  render(
    <AiVisibilitySearchesAndAnswers
      categories={categories}
      questions={questions}
      renderQuestion={renderQuestion}
      paginationLabel="Weitere Suchfragen"
    />,
  );
  expect(screen.getByRole('navigation', { name: 'Weitere Suchfragen' })).toBeInTheDocument();
});

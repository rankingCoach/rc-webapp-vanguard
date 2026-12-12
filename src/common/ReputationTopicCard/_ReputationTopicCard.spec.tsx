import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, test } from 'vitest';

import { ReputationTopicCard } from './ReputationTopicCard';

const copy = {
  topicName: 'Service',
  description: 'What customers say about service',
  summary: 'Customers value prompt service.',
  subtopicsTitle: 'Subtopics breakdown',
  showMoreLabel: 'Show more',
  showLessLabel: 'Show less',
  gauge: <span>Rating gauge</span>,
  examples: <span>Positive examples</span>,
  subtopics: ['Speed', 'Quality', 'Courtesy', 'Value'].map((topic) => <p key={topic}>{topic}</p>),
};

test('shows three subtopics first and opens the remaining set', () => {
  render(<ReputationTopicCard {...copy} topicKey="CUSTOMER_SERVICE" />);
  const card = within(screen.getByTestId('reputation-topic-card-customer-service'));
  expect(card.getByRole('heading', { name: 'Service' })).toBeInTheDocument();
  expect(card.getByText('Speed')).toBeInTheDocument();
  expect(card.getByText('Courtesy')).toBeInTheDocument();
  expect(card.getByText('Value').closest('[data-slot="collapse"]')).not.toHaveAttribute('data-open');
  fireEvent.click(card.getByText('Show more'));
  expect(card.getByText('Value').closest('[data-slot="collapse"]')).toHaveAttribute('data-open');
  expect(card.getByText('Show less')).toBeInTheDocument();
});

test('simplified card keeps summary, gauge and examples while hiding topic heading and breakdown', () => {
  render(<ReputationTopicCard {...copy} isSimplifiedView />);
  expect(screen.queryByRole('heading', { name: 'Service' })).not.toBeInTheDocument();
  expect(screen.getByText(copy.summary)).toBeInTheDocument();
  expect(screen.getByText('Rating gauge')).toBeInTheDocument();
  expect(screen.getByText('Positive examples')).toBeInTheDocument();
  expect(screen.getByText('Subtopics breakdown')).not.toBeVisible();
});

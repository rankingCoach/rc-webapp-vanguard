import { render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { SubtopicDetails } from './SubtopicDetails';

afterEach(() => document.body.removeAttribute('data-design-language'));

test.each([undefined, '', 'default'])('shows the gauge and the review evidence in every look (%s)', (look) => {
  if (look !== undefined) document.body.setAttribute('data-design-language', look);
  render(
    <SubtopicDetails
      subtopic={{
        topic: 'Friendly staff',
        examples: ['They made time for us.'],
        improvementSuggestions: 'Show the team.',
      }}
      topicName="Service"
      gauge={<span>4.6 stars</span>}
      classicDetails={<div>Classic examples</div>}
    />,
  );

  expect(screen.getByText('Friendly staff')).toBeInTheDocument();
  expect(screen.getByText('Service')).toBeInTheDocument();
  expect(screen.getByText('4.6 stars')).toBeInTheDocument();
  expect(screen.getByText(/They made time for us/)).toBeInTheDocument();
  expect(screen.getByText('Show the team.')).toBeInTheDocument();
  expect(screen.queryByText('Classic examples')).not.toBeInTheDocument();
});

test('leaves out the blocks without data', () => {
  render(<SubtopicDetails subtopic={{ topic: 'Friendly staff' }} gauge={null} />);
  expect(screen.queryByTestId('reputation-topic-examples-examples')).not.toBeInTheDocument();
  expect(screen.queryByTestId('reputation-topic-examples-suggestions')).not.toBeInTheDocument();
});

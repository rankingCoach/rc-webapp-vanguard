import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { SubtopicDetails } from './SubtopicDetails';

test.each([false, true])('preserves the gauge and the review evidence with design language %s', (enabled) => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  try {
    render(
      <SubtopicDetails
        subtopic={{ topic: 'Friendly staff', examples: ['They made time for us.'], improvementSuggestions: 'Show the team.' }}
        topicName="Service"
        gauge={<span>4.6 stars</span>}
        classicDetails={<div>Classic examples</div>}
      />,
    );

    expect(screen.getByText('Friendly staff')).toBeInTheDocument();
    expect(screen.getByText('4.6 stars')).toBeInTheDocument();
    if (enabled) {
      expect(screen.getByText(/They made time for us/)).toBeInTheDocument();
      expect(screen.getByText('Show the team.')).toBeInTheDocument();
      expect(screen.queryByText('Classic examples')).not.toBeInTheDocument();
    } else {
      expect(screen.getByText('Classic examples')).toBeInTheDocument();
    }
  } finally {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  }
});

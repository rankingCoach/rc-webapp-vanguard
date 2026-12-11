import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { describe, expect, test, vi } from 'vitest';
import { ReviewsTypesCheckboxGroup } from './ReviewsTypesCheckboxGroup';

const Host = () => {
  const [value, setValue] = React.useState({});
  return <ReviewsTypesCheckboxGroup value={value} onChange={setValue} />;
};

describe('ReviewsTypesCheckboxGroup component tests', () => {
  test('should render', async () => {
    render(<ReviewsTypesCheckboxGroup />);
  });

  test('a single type reports the full selection with that type changed', async () => {
    const onChange = vi.fn();
    render(<ReviewsTypesCheckboxGroup value={{ automaticallyReplyToGoodReviews: true }} onChange={onChange} />);
    await userEvent.click(screen.getByText('Neutral'));
    expect(onChange).toHaveBeenCalledWith({
      automaticallyReplyToGoodReviews: true,
      automaticallyReplyToNeutralReviews: true,
      automaticallyReplyToBadReviews: false,
    });
  });

  test('All sets every type', async () => {
    const onChange = vi.fn();
    render(<ReviewsTypesCheckboxGroup value={{}} onChange={onChange} />);
    await userEvent.click(screen.getByText('All'));
    expect(onChange).toHaveBeenCalledWith({
      automaticallyReplyToGoodReviews: true,
      automaticallyReplyToNeutralReviews: true,
      automaticallyReplyToBadReviews: true,
    });
  });

  test('a change the host declines does not stay checked', async () => {
    const onChange = vi.fn();
    render(<ReviewsTypesCheckboxGroup value={{ automaticallyReplyToGoodReviews: false }} onChange={onChange} />);
    const positive = () => screen.getByText('Positive').closest('[data-slot="checkbox"]');
    await userEvent.click(screen.getByText('Positive'));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(positive()).not.toHaveAttribute('data-checked');
  });

  test('a change the host accepts shows checked', async () => {
    render(<Host />);
    await userEvent.click(screen.getByText('Positive'));
    expect(screen.getByText('Positive').closest('[data-slot="checkbox"]')).toHaveAttribute('data-checked');
  });
});

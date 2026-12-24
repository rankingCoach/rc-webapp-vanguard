import { render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { PublishingBoardPublishingModal } from './PublishingBoardPublishingModal';

const props = {
  title: 'Publishing channels',
  message: 'We are sending your data to the directories. This takes a moment.',
};

afterEach(() => document.body.removeAttribute('data-design-language'));

test.each([null, '', 'default'])('shows the standard loading panel without a dismiss action (look: %s)', (look) => {
  if (look !== null) document.body.setAttribute('data-design-language', look);
  render(<PublishingBoardPublishingModal {...props} />);
  const panel = screen.getByTestId('publishing-progress-dialog');
  expect(panel).toContainElement(screen.getByText(props.title));
  expect(panel).toContainElement(screen.getByText(props.message));
  expect(panel.querySelector('img')?.className).toContain('loadingImg');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('still accepts the deprecated loading label', () => {
  render(<PublishingBoardPublishingModal {...props} loadingLabel="Publishing" />);
  expect(screen.getByText(props.message)).toBeInTheDocument();
});

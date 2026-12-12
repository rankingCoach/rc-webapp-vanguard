import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';

import { PublishingBoardPublishingModal } from './PublishingBoardPublishingModal';

const props = {
  title: 'Publishing channels',
  message: 'We are sending your data to the directories. This takes a moment.',
  loadingLabel: 'Publishing',
};

test('preserves the classic header, loading image and message without a dismiss action', () => {
  render(<PublishingBoardPublishingModal {...props} />);
  expect(screen.getByTestId('publishing-progress-dialog')).toContainElement(screen.getByText(props.title));
  expect(screen.getByText(props.message)).toBeInTheDocument();
  expect(screen.getByRole('img', { name: props.loadingLabel })).toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});

test('uses the standard loading panel and omits the classic heading in design language', () => {
  document.body.setAttribute('data-design-language', 'designLanguage');
  try {
    render(<PublishingBoardPublishingModal {...props} />);
    const panel = screen.getByTestId('publishing-progress-dialog');
    expect(panel).toContainElement(screen.getByText(props.title));
    expect(panel).toContainElement(screen.getByText(props.message));
    expect(panel.querySelector('img')?.className).toContain('loadingImg');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  } finally {
    document.body.removeAttribute('data-design-language');
  }
});

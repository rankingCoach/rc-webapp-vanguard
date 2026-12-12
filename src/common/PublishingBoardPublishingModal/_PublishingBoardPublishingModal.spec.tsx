import { act, render, screen } from '@testing-library/react';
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

// Review 28 F6: 4.0 chose the dialog type when it opened. A look switch while the modal is open must not swap the panel
// (the host's copy was resolved for the look at open).
const switchLook = async (on: boolean) => {
  await act(async () => {
    if (on) document.body.setAttribute('data-design-language', 'designLanguage');
    else document.body.removeAttribute('data-design-language');
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
};
const isDesignLanguagePanel = () =>
  !!screen.getByTestId('publishing-progress-dialog').querySelector('img')?.className.includes('loadingImg');

test('keeps the design-language panel when the look switches to classic while open', async () => {
  document.body.setAttribute('data-design-language', 'designLanguage');
  try {
    render(<PublishingBoardPublishingModal {...props} />);
    expect(isDesignLanguagePanel()).toBe(true);
    await switchLook(false);
    expect(isDesignLanguagePanel()).toBe(true);
    expect(screen.getByText(props.message)).toBeInTheDocument();
  } finally {
    document.body.removeAttribute('data-design-language');
  }
});

test('keeps the classic panel when the look switches to design language while open', async () => {
  try {
    render(<PublishingBoardPublishingModal {...props} />);
    expect(screen.getByRole('img', { name: props.loadingLabel })).toBeInTheDocument();
    await switchLook(true);
    expect(screen.getByRole('img', { name: props.loadingLabel })).toBeInTheDocument();
    expect(isDesignLanguagePanel()).toBe(false);
  } finally {
    document.body.removeAttribute('data-design-language');
  }
});

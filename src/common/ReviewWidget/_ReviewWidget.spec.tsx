import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { ReviewWidget, type ReviewWidgetProps } from './ReviewWidget';

const labels: ReviewWidgetProps['labels'] = {
  copy: 'Copy the widget code',
  save: 'Save',
  buttonBackground: 'Button background color',
  buttonBackgroundHover: 'Button background hover color',
  buttonText: 'Button text color',
  buttonTextHover: 'Button text hover color',
  widgetText: 'Widget text color',
  widgetBackground: 'Widget background color',
};

const ready = {
  preview: <p>Review widget preview</p>,
  preferredSite: <p>Preferred review site</p>,
  cornerRoundness: <p>Corner Roundedness</p>,
  language: <p>Widget language</p>,
  positiveResponse: <p>Positive response</p>,
  negativeResponse: <p>Negative response</p>,
  colors: { buttonBackground: '#123456' },
  opacity: { value: 30, formatted: '30%', label: 'Widget background opacity', onValueChange: vi.fn() },
  onColorChange: vi.fn(),
  onCopy: vi.fn(),
  onSave: vi.fn(),
} satisfies NonNullable<ReviewWidgetProps['ready']>;

test('renders loading and disconnected slots before the editor', () => {
  const { rerender } = render(<ReviewWidget labels={labels} ready={ready} loading={<p>Loading widget</p>} />);
  expect(screen.getByText('Loading widget')).toBeInTheDocument();
  expect(screen.queryByText('Review widget preview')).not.toBeInTheDocument();

  rerender(<ReviewWidget labels={labels} empty={<p>Connect an account</p>} />);
  expect(screen.getByText('Connect an account')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
});

test('keeps preferred sites, editor responses, save and the opacity keyboard callback in the full panel', async () => {
  render(<ReviewWidget labels={labels} ready={ready} />);
  expect(screen.getByText('Preferred review site')).toBeInTheDocument();
  expect(screen.getByText('Positive response')).toBeInTheDocument();
  expect(screen.getByText('Negative response')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: labels.save }));
  expect(ready.onSave).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: labels.copy }));
  expect(ready.onCopy).toHaveBeenCalledOnce();
  const slider = within(screen.getByTestId('review-widget-transparency')).getByRole('slider');
  slider.focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(ready.opacity.onValueChange).toHaveBeenCalledWith(40);
});

test('simplified panel hides advanced settings while retaining the preview and code copy', () => {
  render(<ReviewWidget labels={labels} ready={ready} simplifiedView />);
  expect(screen.getByText('Review widget preview')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: labels.copy })).toBeInTheDocument();
  expect(screen.queryByText('Widget language')).not.toBeInTheDocument();
  expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: labels.save })).not.toBeInTheDocument();
});

test('shows the opacity as a value next to its label in every layout', () => {
  const { rerender } = render(<ReviewWidget labels={labels} ready={ready} />);
  expect(within(screen.getByTestId('review-widget-transparency')).getByText('30%')).toBeInTheDocument();
  rerender(<ReviewWidget labels={labels} ready={ready} layout="cards" />);
  expect(within(screen.getByTestId('review-widget-transparency')).getByText('30%')).toBeInTheDocument();
});

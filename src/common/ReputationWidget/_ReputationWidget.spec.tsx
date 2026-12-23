import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';

import { ReputationWidget, type ReputationWidgetProps } from './ReputationWidget';

const labels: ReputationWidgetProps['labels'] = {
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
  preview: <p>Reputation widget preview</p>,
  sizeField: <p>Widget size</p>,
  cornerRoundness: <p>Corner Roundedness</p>,
  reviewSources: <p>Reviews source</p>,
  ratings: { title: 'Reviews ratings', hint: 'Only 4 and 5 star reviews by default', label: 'Show only 5 star reviews', checked: false, onChange: vi.fn() },
  formLink: <p>Review form link</p>,
  language: <p>Widget language</p>,
  buttonText: <p>Link label</p>,
  colors: { widgetBackground: '#234567' },
  opacity: { value: 30, formatted: '30%', label: 'Widget background opacity', onValueChange: vi.fn() },
  onColorChange: vi.fn(),
  onCopy: vi.fn(),
  onSave: vi.fn(),
} satisfies NonNullable<ReputationWidgetProps['ready']>;

test('puts loading and the eligibility fallback ahead of the ready view', () => {
  const { rerender } = render(<ReputationWidget labels={labels} ready={ready} loading={<p>Loading widget</p>} />);
  expect(screen.getByText('Loading widget')).toBeInTheDocument();
  expect(screen.queryByText('Reputation widget preview')).not.toBeInTheDocument();

  rerender(<ReputationWidget labels={labels} empty={<p>No reviews yet</p>} layout="cards" />);
  expect(screen.getByText('No reviews yet')).toBeInTheDocument();
  expect(screen.queryByTestId('ReputationWidget_PreviewCard')).not.toBeInTheDocument();
});

test('exposes controlled ratings and opacity actions along with the other settings in cards layout', async () => {
  render(<ReputationWidget labels={labels} ready={ready} layout="cards" />);
  expect(screen.getByTestId('ReputationWidget_PreviewCard')).toHaveTextContent('Reputation widget preview');
  const settings = within(screen.getByTestId('ReputationWidget_SettingsCard'));
  expect(settings.getByText('Widget language')).toBeInTheDocument();
  expect(settings.getByText('Link label')).toBeInTheDocument();
  fireEvent.click(settings.getByRole('checkbox', { name: ready.ratings.label }));
  expect(ready.ratings.onChange).toHaveBeenCalledExactlyOnceWith(true);
  const slider = settings.getByRole('slider');
  slider.focus();
  await userEvent.keyboard('{ArrowRight}');
  expect(ready.opacity.onValueChange).toHaveBeenCalledWith(40);
  fireEvent.click(settings.getByRole('button', { name: 'Save' }));
  expect(ready.onSave).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: labels.copy })).not.toBeInTheDocument();
});

test('simplified panel shows size and copy without the advanced fields or save', () => {
  render(<ReputationWidget labels={labels} ready={ready} simplifiedView />);
  expect(screen.getByText('Widget size')).toBeInTheDocument();
  expect(screen.queryByText('Widget language')).not.toBeInTheDocument();
  expect(screen.queryByRole('slider')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: labels.copy }));
  expect(ready.onCopy).toHaveBeenCalledOnce();
});

test('shows the opacity as a value next to its label in every layout', () => {
  const { rerender } = render(<ReputationWidget labels={labels} ready={ready} />);
  expect(within(screen.getByTestId('reputation-widget-transparency')).getByText('30%')).toBeInTheDocument();
  rerender(<ReputationWidget labels={labels} ready={ready} layout="cards" />);
  expect(within(screen.getByTestId('reputation-widget-transparency')).getByText('30%')).toBeInTheDocument();
});

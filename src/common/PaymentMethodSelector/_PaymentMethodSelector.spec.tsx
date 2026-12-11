import { appScreen, fireEvent, render } from '@test-utils/test-utils';
import '@testing-library/jest-dom/vitest';
import React from 'react';
import { userEvent } from 'storybook/test';
import { describe, expect, test, vi } from 'vitest';
import { PaymentMethodSelector, PaymentMethodSelectorOption } from './PaymentMethodSelector';

const options: PaymentMethodSelectorOption[] = [
  { type: 'cc', content: <div>{'card form'}</div> },
  { type: 'elv', content: <div>{'sepa form'}</div> },
  { type: 'wlt', content: <div>{'paypal form'}</div> },
];

describe('PaymentMethodSelector', () => {
  test('renders one radio per option, named after its method, in the given order', () => {
    render(<PaymentMethodSelector options={options} selectedType={null} onSelect={vi.fn()} />);

    const radios = appScreen.getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual(['cc', 'elv', 'wlt']);
    expect(appScreen.getByRole('radio', { name: 'Credit or debit card' })).not.toBeChecked();
    expect(appScreen.getByRole('radio', { name: 'SEPA direct debit' })).not.toBeChecked();
    expect(appScreen.getByRole('radio', { name: 'PayPal' })).not.toBeChecked();
  });

  test('shows no option content while nothing is selected', () => {
    render(<PaymentMethodSelector options={options} selectedType={null} onSelect={vi.fn()} />);

    expect(appScreen.queryByText('card form')).not.toBeInTheDocument();
    expect(appScreen.queryByText('sepa form')).not.toBeInTheDocument();
    expect(appScreen.queryByText('paypal form')).not.toBeInTheDocument();
  });

  test('checks the selected option and shows only its content', () => {
    render(<PaymentMethodSelector options={options} selectedType={'elv'} onSelect={vi.fn()} />);

    expect(appScreen.getByRole('radio', { name: 'SEPA direct debit' })).toBeChecked();
    expect(appScreen.getByText('sepa form')).toBeInTheDocument();
    expect(appScreen.queryByText('card form')).not.toBeInTheDocument();
    expect(appScreen.queryByText('paypal form')).not.toBeInTheDocument();
  });

  // A click on the label text proves the whole header row selects. fireEvent, not user-event: user-event forwards a
  // label click by cloning a PointerEvent, which jsdom cannot construct.
  test('reports the type of an option whose header was clicked', () => {
    const onSelect = vi.fn();
    render(<PaymentMethodSelector options={options} selectedType={'cc'} onSelect={onSelect} />);

    fireEvent.click(appScreen.getByText('PayPal'));

    expect(onSelect).toHaveBeenCalledWith('wlt');
  });

  test('lets a keyboard user reach and select an option', async () => {
    const onSelect = vi.fn();
    const user = userEvent.setup();
    render(<PaymentMethodSelector options={options} selectedType={null} onSelect={onSelect} />);

    await user.tab();
    expect(appScreen.getByRole('radio', { name: 'Credit or debit card' })).toHaveFocus();

    await user.keyboard(' ');
    expect(onSelect).toHaveBeenCalledWith('cc');
  });

  test('names the radio group', () => {
    render(<PaymentMethodSelector options={options} selectedType={null} onSelect={vi.fn()} />);

    expect(appScreen.getByRole('radiogroup', { name: 'Payment method' })).toBeInTheDocument();
  });
});

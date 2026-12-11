import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@test-utils/test-utils';
import { expect, it, vi } from 'vitest';

import { Autocomplete, Select, Tabs, TogglerWithText } from '../index-wordpress';

vi.mock("@vanguard/LottieAnimationLoader/LottieAnimationLoader", () => ({ LottieAnimationLoader: () => null }));

it('passes the original React click to both WordPress Tabs callbacks in 4.0 order', () => {
  const onChange = vi.fn();
  const onValueChange = vi.fn();
  const onTabClick = vi.fn();
  render(
    <Tabs
      tabs={[{ label: 'First' }, { label: 'Second', value: 'second', onClick: onTabClick }]}
      onChange={onChange}
      onValueChange={onValueChange}
    />,
  );
  const tab = screen.getByRole('tab', { name: 'Second' });
  const click = new MouseEvent('click', { bubbles: true });
  fireEvent(tab, click);

  const reactEvent = onTabClick.mock.lastCall?.[0];
  expect(reactEvent.nativeEvent).toBe(click);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(reactEvent, 'second');
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('second', reactEvent);
  expect(onChange.mock.invocationCallOrder[0]).toBeLessThan(onValueChange.mock.invocationCallOrder[0]);
  expect(tab).toHaveAttribute('aria-selected', 'true');
});

it('passes a React FocusEvent to the WordPress Tabs callbacks when selection follows focus', () => {
  const onChange = vi.fn();
  const onTabFocus = vi.fn();
  render(<Tabs tabs={[{ label: 'First' }, { label: 'Second', onFocus: onTabFocus }]} selectionFollowsFocus onChange={onChange} />);
  const tab = screen.getByRole('tab', { name: 'Second' });
  fireEvent.focus(tab);

  const reactEvent = onTabFocus.mock.lastCall?.[0];
  expect(reactEvent.nativeEvent).toBeInstanceOf(FocusEvent);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(reactEvent, 1);
});

it('calls WordPress TogglerWithText.onChange with the legacy one-argument selection', () => {
  const onChange = vi.fn();
  const setLeftActive = vi.fn();
  render(
    <TogglerWithText
      left="First"
      right={{ value: 'Second' }}
      togglerState="left"
      onChange={onChange}
      setLeftActive={setLeftActive}
    />,
  );
  fireEvent.click(screen.getByText('Second'));

  expect(setLeftActive).toHaveBeenCalledExactlyOnceWith(false);
  expect(onChange).toHaveBeenCalledExactlyOnceWith('Second');
  expect(setLeftActive.mock.invocationCallOrder[0]).toBeLessThan(onChange.mock.invocationCallOrder[0]);
  expect(screen.getByTestId('right')).toHaveAttribute('data-selected');
});

it('keeps the 4.0 WordPress Autocomplete event, reason and raw option', async () => {
  const onChange = vi.fn();
  render(<Autocomplete options={['Apple', 'Banana']} onChange={onChange} />);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  const banana = await screen.findByRole('option', { name: 'Banana' });
  const click = new MouseEvent('click', { bubbles: true });
  fireEvent(banana, click);
  expect(onChange).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ nativeEvent: click }),
    'Banana',
    'selectOption',
    { option: 'Banana' },
  );
});

it('keeps the 4.0 WordPress Select event target and selected option', async () => {
  const onChange = vi.fn();
  const option = { key: 0, value: 'apple', title: 'Apple' };
  render(<Select id="fruit" options={[option]} onChange={onChange} />);
  fireEvent.mouseDown(screen.getByRole('combobox'));
  const apple = await screen.findByRole('option', { name: 'Apple' });
  fireEvent.click(apple);

  expect(onChange).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ type: 'click', target: expect.objectContaining({ value: 'apple' }) }),
    option,
  );
});

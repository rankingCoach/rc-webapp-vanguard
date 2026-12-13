import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { compileScssFile } from '../../vanguard-config/_spec-scss';
import { RadioButtonGroup } from '../RadioButtonGroup';
import { RadioButton } from './RadioButton';

/**
 * Review 61 note, after 8647740e removed `pointer-events: none` from `.RadioButton-input`: the enabled native radio takes
 * pointer input (user-event refuses to click through `pointer-events: none`, so this goes red if the rule returns), and
 * a disabled native radio still neither activates nor changes its checked state.
 */
let sheet: HTMLStyleElement;
beforeAll(() => {
  sheet = document.createElement('style');
  sheet.textContent = compileScssFile('src/core/RadioButton/RadioButton.scss');
  document.head.append(sheet);
  return () => sheet.remove();
});
afterEach(() => vi.restoreAllMocks());

const radio = (props: { value: string; disabled?: boolean; onChangeFn: () => void }) => (
  <RadioButton
    inputName={'native'}
    labelText={props.value}
    translate={false}
    theme={'standard'}
    checked={false}
    {...props}
  />
);

describe('RadioButton native input pointer activation', () => {
  it('the compiled sheet is in the document', () => {
    expect(sheet.textContent).toContain('.RadioButton-input');
  });

  it('an enabled native radio is hit-testable and activates on a pointer click', async () => {
    const onChangeFn = vi.fn();
    render(radio({ value: 'Enabled', onChangeFn }));
    const input = screen.getByRole('radio', { name: 'Enabled' });
    expect(getComputedStyle(input).pointerEvents).not.toBe('none');
    await userEvent.click(input);
    expect(onChangeFn).toHaveBeenCalledTimes(1);
  });

  it('a disabled native radio neither activates nor changes checked state, by input or by label', async () => {
    const onChangeFn = vi.fn();
    render(radio({ value: 'Disabled', disabled: true, onChangeFn }));
    const input = screen.getByRole('radio', { name: 'Disabled' });
    expect(input).toBeDisabled();
    await userEvent.click(input, { pointerEventsCheck: 0 });
    await userEvent.click(screen.getByText('Disabled'), { pointerEventsCheck: 0 });
    expect(onChangeFn).not.toHaveBeenCalled();
    expect(input).not.toBeChecked();
    expect(input).not.toHaveFocus();
  });

  it('in a group, clicking the disabled option keeps the selection; the enabled one takes it', async () => {
    render(
      <RadioButtonGroup
        name={'group'}
        translate={false}
        defaultValue={'first'}
        options={[
          { labelText: 'First', value: 'first' },
          { labelText: 'Second', value: 'second' },
          { labelText: 'Locked', value: 'locked', disabled: true },
        ]}
      />,
    );
    const [first, second, locked] = ['First', 'Second', 'Locked'].map((name) => screen.getByRole('radio', { name }));
    expect(first).toBeChecked();
    await userEvent.click(locked, { pointerEventsCheck: 0 });
    expect(locked).not.toBeChecked();
    expect(first).toBeChecked();
    await userEvent.click(second);
    expect(second).toBeChecked();
    expect(first).not.toBeChecked();
  });
});

import React from 'react';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@test-utils/test-utils';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { VerificationCodeInput } from './VerificationCodeInput';

const fireClickEvent = async (target: HTMLElement) => {
  // jsdom (nwsapi) cannot parse the `:has()` rule in InputBase.scss during the pointer-events check.
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  await user.click(target);
};

describe('VerificationCodeInput component tests', () => {
  test('should render no values', async () => {
    render(
      <VerificationCodeInput
        codeLength={6}
        values={[]}
        onlyNumeric={true}
        onCodeChanged={({ code, fulfilled }) => {
          return { code: code, fulfilled: fulfilled };
        }}
      />,
    );

    const digit1 = screen.getByTestId('digit-0').getElementsByTagName('input')[0];
    expect(digit1).toHaveValue('');
    expect(digit1).toHaveFocus();

    const digit2 = screen.getByTestId('digit-1').getElementsByTagName('input')[0];
    expect(digit2).toHaveValue('');

    const digit3 = screen.getByTestId('digit-2').getElementsByTagName('input')[0];
    expect(digit3).toHaveValue('');

    const digit4 = screen.getByTestId('digit-3').getElementsByTagName('input')[0];
    expect(digit4).toHaveValue('');
  });

  test('should render', async () => {
    render(
      <VerificationCodeInput
        codeLength={6}
        values={['1', '2', '3']}
        onlyNumeric={true}
        onCodeChanged={({ code, fulfilled }) => {
          return { code: code, fulfilled: fulfilled };
        }}
      />,
    );

    const digit1 = screen.getByTestId('digit-0').getElementsByTagName('input')[0];
    expect(digit1).toHaveValue('1');

    const digit2 = screen.getByTestId('digit-1').getElementsByTagName('input')[0];
    expect(digit2).toHaveValue('2');

    const digit3 = screen.getByTestId('digit-2').getElementsByTagName('input')[0];
    expect(digit3).toHaveValue('3');

    const digit4 = screen.getByTestId('digit-3').getElementsByTagName('input')[0];
    expect(digit4).toHaveValue('');
    expect(digit4).toHaveFocus();
  });

  test('should render all values', async () => {
    render(
      <VerificationCodeInput
        codeLength={6}
        values={['1', '2', '3', '4', '5', '6']}
        onlyNumeric={true}
        onCodeChanged={({ code, fulfilled }) => {
          return { code: code, fulfilled: fulfilled };
        }}
      />,
    );

    const digit1 = screen.getByTestId('digit-0').getElementsByTagName('input')[0];
    expect(digit1).toHaveValue('1');

    const digit2 = screen.getByTestId('digit-1').getElementsByTagName('input')[0];
    expect(digit2).toHaveValue('2');

    const digit3 = screen.getByTestId('digit-2').getElementsByTagName('input')[0];
    expect(digit3).toHaveValue('3');

    const digit4 = screen.getByTestId('digit-3').getElementsByTagName('input')[0];
    expect(digit4).toHaveValue('4');

    const digit5 = screen.getByTestId('digit-4').getElementsByTagName('input')[0];
    expect(digit5).toHaveValue('5');

    const digit6 = screen.getByTestId('digit-5').getElementsByTagName('input')[0];
    expect(digit6).toHaveValue('6');
    expect(digit6).toHaveFocus();
  });

  test('should render change focus by click', async () => {
    render(
      <VerificationCodeInput
        codeLength={6}
        values={['1', '2', '3']}
        onlyNumeric={true}
        onCodeChanged={({ code, fulfilled }) => {
          return { code: code, fulfilled: fulfilled };
        }}
      />,
    );

    const digit4 = screen.getByTestId('digit-3').getElementsByTagName('input')[0];
    expect(digit4).toHaveFocus();

    const digit2 = screen.getByTestId('digit-1').getElementsByTagName('input')[0];
    await fireClickEvent(digit2);
    expect(digit2).toHaveFocus();
  });
});

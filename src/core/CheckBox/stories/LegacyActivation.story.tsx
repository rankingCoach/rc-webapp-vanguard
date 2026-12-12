import React, { type ChangeEvent } from 'react';
import { expect, fn, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { CheckBox as WordPressCheckBox } from '../../../index-wordpress';
import type { Story } from './_CheckBox.default';

const calls: { checked: boolean; type: string; nativeClick: boolean }[] = [];
const onChange = fn((event: ChangeEvent<HTMLInputElement>) => {
  calls.push({ checked: event.currentTarget.checked, type: event.type, nativeClick: event.nativeEvent instanceof MouseEvent });
});

export const LegacyActivation: Story = {
  render: () => <WordPressCheckBox label="Legacy CheckBox" onChange={onChange} testId="legacy-checkbox" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole<HTMLInputElement>('checkbox');
    const box = canvas.getByTestId('legacy-checkbox').querySelector<HTMLElement>('.vanguard-checkbox');
    if (!box) throw new Error('Missing checkbox glyph');
    calls.length = 0;

    await userEvent.click(canvas.getByText('Legacy CheckBox'));
    const label = { checked: input.checked, calls: calls.splice(0) };
    await userEvent.click(box);
    const glyph = { checked: input.checked, calls: calls.splice(0) };
    input.focus();
    await userEvent.keyboard(' ');
    const space = { checked: input.checked, calls: calls.splice(0) };
    input.click();
    const inputClick = { checked: input.checked, calls: calls.splice(0) };

    await expect([label, glyph, space, inputClick]).toEqual(
      [true, false, true, false].map((checked) => ({
        checked,
        calls: [{ checked, type: 'change', nativeClick: true }],
      })),
    );
  },
};

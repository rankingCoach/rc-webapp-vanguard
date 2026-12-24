import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { ColorPicker } from './ColorPicker';
import type { Story } from './stories/_ColorPicker.default';

const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};
const look = (value: string) => () => {
  const previous = document.body.getAttribute('data-design-language');
  setLook(value);
  return () => setLook(previous);
};

/** The empty attribute keeps the classic colour field: a 48px square beside the text field. */
export const SquareBesideField: Story = {
  beforeEach: look(''),
  render: () => <ColorPicker label="Accent color" color="#336699" testId="square" />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const swatch = canvas.getByTestId('square-color');
    const field = canvas.getByTestId('square-text');
    const read = () => ({
      position: getComputedStyle(swatch).position,
      size: [swatch.offsetWidth, swatch.offsetHeight],
      radius: getComputedStyle(swatch).borderRadius,
      gap: Math.round(field.getBoundingClientRect().left - swatch.getBoundingClientRect().right),
      textInset: getComputedStyle(field.querySelector('input')!).paddingLeft,
    });
    for (const value of ['', null]) {
      setLook(value);
      await waitFor(() => expect(read()).toEqual({
        position: 'static', size: [48, 48], radius: '0px', gap: 8, textInset: '18px',
      }));
    }
  },
};

/** The default look only. */
export const RoundSwatch: Story = {
  beforeEach: look('default'),
  render: () => (
    <>
      <button type="button">Before color field</button>
      <ColorPicker label="Accent color" color="#336699" testId="accent" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const swatch = canvas.getByTestId('accent-color');

    await expect(swatch).toHaveStyle({ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%' });
    await expect(swatch.parentElement).toHaveStyle({ display: 'flex', position: 'relative', alignItems: 'center' });

    canvas.getByRole('button', { name: 'Before color field' }).focus();
    await userEvent.keyboard('{Tab}');
    await expect(swatch).toHaveFocus();
    await expect(getComputedStyle(swatch).boxShadow).not.toBe('none');

    const body = document.body;
    body.style.setProperty('--vgk-color-picker-swatch-size', '26px');
    try {
      await expect(swatch).toHaveStyle({ width: '26px', height: '26px' });
    } finally {
      body.style.removeProperty('--vgk-color-picker-swatch-size');
    }
  },
};

export default {
  ...SbDecorator({ title: 'Vanguard/ColorPicker/Design language', component: ColorPicker }),
};

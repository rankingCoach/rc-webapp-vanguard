import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expect, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';

import { ColorPicker } from './ColorPicker';
import type { Story } from './stories/_ColorPicker.default';

export const RoundSwatch: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <button type="button">Before color field</button>
      <ColorPicker label="Accent color" color="#336699" testId="accent" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const swatch = canvas.getByTestId('accent-color');
    const text = canvas.getByTestId('accent-text').querySelector('input');

    await expect(swatch).toHaveStyle({ position: 'absolute', width: '20px', height: '20px', borderRadius: '50%' });
    await expect(swatch.parentElement).toHaveStyle({ display: 'flex', position: 'relative', alignItems: 'center' });
    await expect(text).toHaveStyle({ paddingLeft: '44px' });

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

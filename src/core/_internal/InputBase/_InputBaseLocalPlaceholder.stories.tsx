import { contrastRatio, toSrgb } from '@test-utils/contrast';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';

import { Textarea } from '../../Textarea/Textarea';

export default { title: 'Vanguard/InputBase/Local placeholder ink' };

export const LocalLightTextareaInDarkLook = {
  globals: { theme: 'dark' },
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="local-light-backing" style={{
      backgroundColor: '#fff',
      '--fn-fg-light': '#b9c5d8',
      '--fn-fg-lightest': '#506586',
      '--vgk-field-fill': 'transparent',
    } as CSSProperties}>
      <Textarea label="Local notes" labelType="outer" placeholder="Placeholder sample" />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', 'dark'));
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    try {
      const canvas = within(canvasElement);
      const field = canvas.getByRole('textbox', { name: /^Local notes/ });
      const backing = getComputedStyle(canvas.getByTestId('local-light-backing')).backgroundColor;
      const { color, opacity } = getComputedStyle(field, '::placeholder');
      expect(getComputedStyle(field.closest('.MuiOutlinedInput-root')!).backgroundColor).toBe('rgba(0, 0, 0, 0)');
      expect(color).toBe('rgb(80, 101, 134)');
      expect(opacity).toBe('1');
      expect(contrastRatio(toSrgb(color), toSrgb(backing))).toBeCloseTo(5.92, 2);
    } finally {
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
    }
  },
};

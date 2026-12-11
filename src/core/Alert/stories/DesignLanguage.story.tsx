import { expect } from 'storybook/test';
import type { Story } from './_Alert.default';

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  args: { type: 'warn', children: 'Review the account connection.' },
  play: async ({ canvasElement }) => {
    const alert = canvasElement.querySelector<HTMLElement>('[data-slot="alert"]')!;
    await expect(alert).toHaveStyle({ display: 'flex', borderWidth: '0px', padding: '12px 16px' });
    await expect(alert.querySelector('[data-slot="text"]')).toHaveStyle({
      fontSize: '14px',
      lineHeight: '21px',
      fontWeight: '400',
    });
    const icon = getComputedStyle(alert, '::before');
    await expect(icon.width).toBe('18px');
    await expect(icon.maskImage).not.toBe('none');
  },
};

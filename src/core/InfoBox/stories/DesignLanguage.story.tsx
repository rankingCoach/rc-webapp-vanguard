import { expect, waitFor, within } from 'storybook/test';
import { ButtonTypes } from '@vanguard/Button/Button';
import type { Story } from './_InfoBox.default';

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  args: {
    title: 'Connection expired',
    description: 'Reconnect the account to continue.',
    type: 'warn',
    dismissible: true,
    positive: { type: ButtonTypes.muted, cta: () => undefined, text: 'Reconnect' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const content = canvas.getByTestId('info-box-content');
    const icon = await canvas.findByTestId('info-box-icon');
    const title = await canvas.findByTestId('info-box-title');

    await expect(content).toHaveStyle({ borderWidth: '0px', padding: '12px 16px', minHeight: '48px' });
    await expect(icon.parentElement).toHaveStyle({ height: '21px', margin: '0px' });
    await waitFor(() => expect(icon.querySelector('svg')).toHaveStyle({ width: '18px', height: '18px' }));
    await expect(title).toHaveStyle({ fontSize: '14px', lineHeight: '21px', fontWeight: '600' });
    await expect(canvas.getByTestId('info-box-description')).toHaveStyle({ fontSize: '14px', lineHeight: '21px' });
    await expect(canvas.getByTestId('info-box-body')).toHaveStyle({ display: 'flex', flexWrap: 'wrap' });
    await expect(canvas.getByRole('button', { name: 'Reconnect' })).toBeVisible();
  },
};

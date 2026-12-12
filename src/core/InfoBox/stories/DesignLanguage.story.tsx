import { expect, waitFor, within } from 'storybook/test';
import type { CSSProperties } from 'react';
import { userEvent } from '@test-utils/storybook-browser-events';
import { InfoBox } from '../InfoBox';
import { ButtonTypes } from '@vanguard/Button/Button';
import { getHoverLayer, getLayerStyle } from '@vanguard/Button/stories/_mutedSurfaces';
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
  render: (args) => (
    <div style={{
      '--button-muted-background-color': '#b90000',
      '--button-muted-hover-background-color': '#078b27',
      '--vgk-info-box-dismiss-fill': '#1144cc',
      '--vgk-info-box-dismiss-hover-fill': '#1155ee',
    } as CSSProperties}>
      <InfoBox {...args} />
    </div>
  ),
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

    const dismiss = await canvas.findByTestId('info-box-cta_button');
    const hoverLayer = getHoverLayer(dismiss);
    await expect(getLayerStyle(dismiss, '::after').backgroundColor).toBe('rgb(185, 0, 0)');
    await expect(hoverLayer).toHaveStyle({ opacity: '0' });
    await userEvent.hover(dismiss);
    await waitFor(() => expect(hoverLayer).toHaveStyle({ backgroundColor: '#078b27', opacity: '1' }));
  },
};

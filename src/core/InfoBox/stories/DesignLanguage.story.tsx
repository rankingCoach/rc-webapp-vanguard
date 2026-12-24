import { expect, waitFor, within } from 'storybook/test';
import type { CSSProperties } from 'react';
import { userEvent } from '@test-utils/storybook-browser-events';
import { useLook } from '@test-utils/storybook-preset-styles';
import { InfoBox } from '../InfoBox';
import { ButtonTypes } from '@vanguard/Button/Button';
import { getHoverLayer, getLayerStyle } from '@vanguard/Button/stories/_mutedSurfaces';
import type { Story } from './_InfoBox.default';

/** Only the default look has the notice strip: a bare tone glyph, smaller text and the buttons on the text's line. */
export const DefaultLook: Story = {
  beforeEach: useLook('default'),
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

    await expect(content).toHaveStyle({ borderWidth: '1px', padding: '12px 16px', minHeight: '0px', columnGap: '12px' });
    await expect(icon.parentElement).toHaveStyle({ height: '21px', margin: '0px' });
    await waitFor(() => expect(icon.querySelector('svg')).toHaveStyle({ width: '16px', height: '16px' }));
    await expect(title).toHaveStyle({ fontSize: '14px', lineHeight: '20px', fontWeight: '500' });
    await expect(canvas.getByTestId('info-box-description')).toHaveStyle({ fontSize: '14px', lineHeight: '20px' });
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

/** The empty attribute keeps the classic notice; `_InfoBoxDesignLanguage.stories.tsx` compares every painted property. */
export const DesignLanguage: Story = {
  ...DefaultLook,
  beforeEach: useLook(''),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const icon = await canvas.findByTestId('info-box-icon');
    await expect(canvas.getByTestId('info-box-content')).toHaveStyle({
      borderWidth: '1px',
      borderRadius: '16px',
      padding: '8px 8px 8px 12px',
      columnGap: 'normal',
    });
    await expect(icon.parentElement).toHaveStyle({ height: '28px', marginRight: '16px' });
    await waitFor(() => expect(getComputedStyle(icon, '::before').maskImage).not.toBe('none'));
    await expect(await canvas.findByTestId('info-box-title')).toHaveStyle({
      fontSize: '16px',
      lineHeight: '28px',
      fontWeight: '500',
    });
    await expect(canvas.getByTestId('info-box-description')).toHaveStyle({ fontSize: '14px', lineHeight: '24px' });
    await expect(canvas.getByTestId('info-box-body')).toHaveStyle({ display: 'block' });

    const dismiss = await canvas.findByTestId('info-box-cta_button');
    const hoverLayer = getHoverLayer(dismiss);
    await expect(getLayerStyle(dismiss, '::after').backgroundColor).toBe('rgb(185, 0, 0)');
    await userEvent.hover(dismiss);
    await waitFor(() => expect(hoverLayer).toHaveStyle({ backgroundColor: '#078b27', opacity: '1' }));
  },
};

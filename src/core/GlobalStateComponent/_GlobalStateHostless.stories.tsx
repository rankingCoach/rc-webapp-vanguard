import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';

import { GlobalStateComponent } from './GlobalStateComponent';

export default { title: 'Vanguard/GlobalStateComponent/Hostless' };

export const StateLayers: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <style>{'[data-slot="global-state"]::before { transition: none !important; }'}</style>
      <GlobalStateComponent hoverable>Hoverable content</GlobalStateComponent>
      <GlobalStateComponent blurred shimmering>Loading content</GlobalStateComponent>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const hoverable = canvas.getByText('Hoverable content');
    const blur = canvasElement.querySelector('[data-slot="global-state-blur"]')!;
    const shimmer = canvasElement.querySelector('[data-slot="global-state-shimmer"]')!;
    await userEvent.hover(hoverable);
    const painted = (color: string) => color !== 'rgba(0, 0, 0, 0)' && color !== 'transparent';
    const layers = readPresetStyles(() => ({
      hover: painted(getComputedStyle(hoverable, '::before').backgroundColor),
      blur: painted(getComputedStyle(blur).backgroundColor),
      shimmer: getComputedStyle(shimmer).backgroundImage.startsWith('linear-gradient('),
    }));
    const wanted = { hover: true, blur: true, shimmer: true };
    expect.soft(layers.defaultLookLight).toEqual(wanted);
    expect(layers.defaultLookDark).toEqual(wanted);
  },
};

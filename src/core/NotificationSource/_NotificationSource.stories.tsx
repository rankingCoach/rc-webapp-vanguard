import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { NotificationSource } from './NotificationSource';

export default { title: 'Vanguard/NotificationSource', component: NotificationSource };

export const HostlessSourcePaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="source-paint">
      <NotificationSource source="own" />
      <NotificationSource source="competitor" />
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('source-paint');
    const sources = [...wrapper.querySelectorAll('[data-slot="notification-source"]')];
    const read = () => sources.map((node) => [getComputedStyle(node).borderTopColor, getComputedStyle(node).color,
      getComputedStyle(node.querySelector('[data-slot="text"]')!).color]);
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual([Array(3).fill('rgb(19, 122, 42)'), Array(3).fill('rgb(154, 88, 6)')]);
    expect(paint.defaultLookDark).toEqual([Array(3).fill('rgb(54, 195, 79)'), Array(3).fill('rgb(239, 135, 0)')]);

    wrapper.style.setProperty('--s500', '#123456');
    wrapper.style.setProperty('--w500', '#234567');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual([Array(3).fill('rgb(18, 52, 86)'), Array(3).fill('rgb(35, 69, 103)')]);
    expect(hosted.defaultLookDark).toEqual(hosted.defaultLookLight);
  },
};

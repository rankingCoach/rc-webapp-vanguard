import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, waitFor, within } from 'storybook/test';
import { barRootOf, heightOf, makeTabs, scrollerOf } from './stories/_TabsVisual.default';
import { Tabs } from './Tabs';

export default { title: 'Vanguard/Tabs/Default density' };

const plain = makeTabs(['Overview', 'Activity']);
const icons = [{ ...plain[0], tabIcons: ['google'] }, { ...plain[1], tabIcons: ['google', 'twitter'] }];

export const NonFloatingDensity = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>
      <style>{`
        @layer vanguard.config { .tabs-restore-config { --vgk-tabs-non-floating-min-height: 48px; } }
        .tabs-wrap-example { flex-wrap: wrap; }
      `}</style>
      <Tabs theme="highlight" ariaLabel="Highlight tabs" tabs={plain} />
      <Tabs theme="underline" ariaLabel="Underline tabs" tabs={plain} />
      <Tabs theme="floating" ariaLabel="Floating tabs" tabs={plain} />
      <div className="tabs-restore-config">
        <Tabs theme="highlight" ariaLabel="Restored highlight tabs" tabs={plain} />
        <Tabs theme="underline" ariaLabel="Restored underline tabs" tabs={plain} />
      </div>
      <Tabs theme="highlight" ariaLabel="Highlight icon tabs" tabs={icons} />
      <Tabs theme="underline" ariaLabel="Underline icon tabs" tabs={icons} />
      <div style={{ width: 150 }}>
        <Tabs theme="highlight" tabListClassName="tabs-wrap-example" ariaLabel="Wrapped tabs" tabs={plain} />
      </div>
      <div style={{ width: 220 }}>
        <Tabs theme="underline" ariaLabel="Overflowing tabs" tabs={makeTabs(['Overview', 'Activity', 'Members', 'Settings'])} />
      </div>
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const list = (name: string) => canvas.getByRole('tablist', { name });
    const dimensions = (name: string) => {
      const tablist = list(name);
      return [heightOf(barRootOf(tablist)), ...within(tablist).getAllByRole('tab').map(heightOf)];
    };
    const results = readPresetStyles(() => ({
      highlight: dimensions('Highlight tabs'),
      underline: dimensions('Underline tabs'),
      floating: dimensions('Floating tabs'),
      restoredHighlight: dimensions('Restored highlight tabs'),
      restoredUnderline: dimensions('Restored underline tabs'),
      iconHighlight: dimensions('Highlight icon tabs'),
      iconUnderline: dimensions('Underline icon tabs'),
      wrapped: dimensions('Wrapped tabs'),
      overflowing: dimensions('Overflowing tabs'),
    }));
    for (const result of [results.defaultLookLight, results.defaultLookDark]) {
      expect(result.highlight).toEqual([36, 36, 36]);
      expect(result.underline).toEqual([36, 36, 36]);
      expect(result.floating).toEqual([36, 30, 30]);
      expect(result.restoredHighlight).toEqual([48, 48, 48]);
      expect(result.restoredUnderline).toEqual([48, 48, 48]);
      expect(result.iconHighlight).toEqual([36, 36, 36]);
      expect(result.iconUnderline).toEqual([36, 36, 36]);
      expect(result.wrapped).toEqual([74, 36, 36]);
      expect(result.overflowing).toEqual([36, 36, 36, 36, 36]);
    }

    const overflowing = list('Overflowing tabs');
    const scroller = scrollerOf(overflowing);
    const bar = barRootOf(overflowing);
    const next = await within(bar).findByRole('button', { name: 'Scroll to end' });
    const scrollControl = next.getBoundingClientRect();
    const barBounds = bar.getBoundingClientRect();
    expect(scroller.scrollWidth).toBeGreaterThan(scroller.clientWidth);
    expect(scrollControl.top).toBeGreaterThanOrEqual(barBounds.top);
    expect(scrollControl.bottom).toBeLessThanOrEqual(barBounds.bottom);
    await userEvent.click(next);
    await waitFor(() => expect(scroller.scrollLeft).toBeGreaterThan(0));
  },
};

import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { OpportunityCard } from './OpportunityCard';

export default { title: 'Components/OpportunityCard', component: OpportunityCard };

export const HostlessCardPaint = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="opportunity-paint">
      <style>{'[data-slot="opportunity-card"] { transition: none }'}</style>
      <OpportunityCard svg="directories" title="Business directories" subtitle="Check your listings." onClick={() => undefined} />
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const wrapper = within(canvasElement).getByTestId('opportunity-paint');
    const card = wrapper.querySelector('[data-slot="opportunity-card"]')!;
    const read = () => [getComputedStyle(card).backgroundColor, getComputedStyle(card).borderTopColor];
    const paint = readPresetStyles(read);
    expect(paint.defaultLookLight).toEqual(['oklch(1 0 0)', 'oklch(0.922 0 0)']);
    expect(paint.defaultLookDark).toEqual(['oklch(0.205 0 0)', 'oklch(1 0 0 / 0.1)']);
    await userEvent.hover(card);
    const hover = readPresetStyles(read);
    expect(hover.defaultLookLight).toEqual(['oklch(0.97 0 0)', 'oklch(0.922 0 0)']);
    expect(hover.defaultLookDark).toEqual(['oklch(0.269 0 0)', 'oklch(1 0 0 / 0.1)']);
    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--p100': '#234567', '--p300': '#345678',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
    await userEvent.unhover(card);
  },
};

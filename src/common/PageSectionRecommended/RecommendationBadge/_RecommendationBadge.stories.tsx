import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { RecommendationBadge } from './RecommendationBadge';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/PageSectionRecommended/RecommendationBadge',
    component: RecommendationBadge,
  }),
};

const render = () => (
  <div data-testid="labels" style={{ display: 'flex', gap: 16, padding: 32 }}>
    <RecommendationBadge testId="recommendation" />
    <RecommendationBadge testId="attention" tone="attention" title="Needs your attention" />
  </div>
);

export const Tones = {
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await expectClassicPaint(within(canvasElement).getByTestId('labels'), 'labels');
  },
};

/** Without a host theme the labels keep their own colours, in classic too. */
export const WithoutHostTheme = {
  beforeEach: withoutStorybookTheme,
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const read = () =>
      ['recommendation', 'attention'].map((id) => {
        const { backgroundColor, color } = getComputedStyle(canvas.getByTestId(id));
        return [backgroundColor, color];
      });
    const previous = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    const classic = read();
    if (previous !== null) document.body.setAttribute('data-design-language', previous);
    const paint = readPresetStyles(read);
    await expect(classic).toEqual(paint.designLanguageLight);
    await expect(classic[0]).toEqual(['rgb(255, 184, 0)', 'rgb(43, 29, 0)']);
    await expect(classic[1][1]).toBe('rgb(219, 125, 10)');
  },
};

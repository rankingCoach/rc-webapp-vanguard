import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, userEvent, within } from 'storybook/test';
import { WebReputationVsCompetitors } from './WebReputationVsCompetitors';
import styles from './WebReputationVsCompetitors.module.scss';

const meta = {
  title: 'Components/WebReputationVsCompetitors',
  component: WebReputationVsCompetitors,
  args: { ownRating: 4.2, bestInClassRating: 4.7, isLoading: false, onViewInsights: fn() },
} satisfies Meta<typeof WebReputationVsCompetitors>;
export default meta;
type Story = StoryObj<typeof meta>;

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const checkRatingLabels = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.getByText('Your avg. rating')).toBeInTheDocument();
  await expect(canvas.getByText('Best In Class rating')).toBeInTheDocument();
};
const checkNoRatingLabels = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  await expect(canvas.queryByText('Your avg. rating')).not.toBeInTheDocument();
  await expect(canvas.queryByText('Best In Class rating')).not.toBeInTheDocument();
};
const dark = { beforeEach: look(true), globals: { theme: 'dark' } };

export const Default: Story = {
  beforeEach: look(false),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Comparison with Best in class')).toBeInTheDocument();
    await checkRatingLabels(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'View insights' }));
    await expect(args.onViewInsights).toHaveBeenCalledOnce();
  },
};
export const Inline: Story = {
  ...dark,
  args: { isInline: true },
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Comparison with Best in class')).not.toBeInTheDocument();
    await checkRatingLabels(canvasElement);
  },
};
export const RowLayout: Story = {
  ...dark,
  args: { isInline: true, isRowLayout: true },
  play: async ({ canvasElement }) => {
    await checkRatingLabels(canvasElement);
    await expect(canvasElement.querySelector(`.${styles.content}`)).toHaveClass(styles.rowLayoutContent);
  },
};
export const Loading: Story = {
  beforeEach: look(false),
  args: { isLoading: true },
  play: async ({ canvasElement }) => checkNoRatingLabels(canvasElement),
};
export const LoadingInlineRowLayout: Story = {
  ...dark,
  args: { isLoading: true, isInline: true, isRowLayout: true },
  play: async ({ canvasElement }) => {
    await checkNoRatingLabels(canvasElement);
    await expect(canvasElement.querySelector(`.${styles.inlineContainer}`)).toHaveClass(styles.rowLayoutContainer);
  },
};

export const DividerDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const divider = canvasElement.querySelector(`.${styles.hr}`)!;
    const paint = readPresetStyles(() => getComputedStyle(divider).backgroundColor);
    expect([paint.defaultLookLight, paint.defaultLookDark]).toEqual(['oklch(0.922 0 0)', 'oklch(1 0 0 / 0.1)']);
  },
};

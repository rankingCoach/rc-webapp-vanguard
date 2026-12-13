import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, within } from 'storybook/test';
import { AutomatedRepliesTutorial } from './AutomatedRepliesTutorial';
import styles from './AutomatedRepliesTutorial.module.scss';

const image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

const meta = {
  title: 'Components/AutomatedRepliesTutorial',
  component: AutomatedRepliesTutorial,
  args: { animationSources: { accelerate: image, customise: image, context: image } },
} satisfies Meta<typeof AutomatedRepliesTutorial>;

export default meta;
type Story = StoryObj<typeof meta>;

export const AutomatedRepliesTutorialStory: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('img')).toHaveLength(3);
    await expect(canvas.getByText('Adaptive AI Assistant')).toBeVisible();
  },
};

export const HostlessTutorialCards: Story = {
  args: { theme: 'cards' },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const cards = canvasElement.querySelectorAll(`.${styles.tutorialCard}`);
    expect(cards).toHaveLength(3);
    const paint = readPresetStyles(() => Array.from(cards, (card) => getComputedStyle(card).backgroundColor));
    expect(paint.defaultLookLight).toEqual(Array(3).fill('oklch(1 0 0)'));
    expect(paint.defaultLookDark).toEqual(Array(3).fill('oklch(0.205 0 0)'));
  },
};

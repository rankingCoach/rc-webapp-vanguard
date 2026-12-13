import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import styles from './BusinessProfileCompleteness.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, within } from 'storybook/test';
import { BusinessProfileCompletenessDumb, type ProfileCompletenessView } from './BusinessProfileCompleteness';

const meta = {
  title: 'Components/BusinessProfileCompleteness',
  component: BusinessProfileCompletenessDumb,
  args: { isLoading: false, canManageOnlinePresence: true, onCtaClick: fn() },
  render: (args) => (
    <div style={{ width: '100%', maxWidth: 380 }}>
      <BusinessProfileCompletenessDumb {...args} />
    </div>
  ),
} satisfies Meta<typeof BusinessProfileCompletenessDumb>;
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

const score = (profileCompleteness: ProfileCompletenessView, designLanguage = false): Story => ({
  args: { profileCompleteness },
  beforeEach: look(designLanguage),
  globals: { theme: designLanguage ? 'dark' : 'light' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText(`${profileCompleteness.completionPercentage}%`)).toBeVisible();
    await expect(canvas.getByText(profileCompleteness.topRecommendedAction ?? 'Your profile is complete')).toBeVisible();
  },
});

export const Complete = score({ band: 'green', completionPercentage: 100 });
export const Green = score({
  band: 'green', completionPercentage: 82, topRecommendedAction: 'Let your customers know about your business in details',
});
export const Yellow = score({
  band: 'yellow', completionPercentage: 70, topRecommendedAction: 'Let customers know when you are open by listing your opening hours',
}, true);
export const Red = score({
  band: 'red', completionPercentage: 40, topRecommendedAction: 'Enhance your business visibility by including your Company Name on your profile',
});
export const Loading: Story = {
  args: { isLoading: true },
  beforeEach: look(true),
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-slot="skeleton"]')).toHaveLength(3);
  },
};

export const HostlessScoreGradients: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div>
      {['red', 'yellow', 'green'].map((band) => (
        <BusinessProfileCompletenessDumb key={band} isLoading={false} profileCompleteness={{ band }} />
      ))}
      <div className={styles.bgBlue} data-testid="blue-gradient" />
    </div>
  ),
  play: ({ canvasElement }) => {
    const surfaces = canvasElement.querySelectorAll('[data-slot="dashboard-card"], [data-testid="blue-gradient"]');
    expect(surfaces).toHaveLength(4);
    const looks = readPresetStyles(() => Array.from(surfaces, (surface) => {
      const { backgroundImage, backgroundColor } = getComputedStyle(surface);
      return { backgroundImage, backgroundColor };
    }));
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      for (const surface of looks[scheme]) {
        expect(surface.backgroundImage).toContain('linear-gradient(');
        expect(surface.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      }
      expect(new Set(looks[scheme].map(({ backgroundImage }) => backgroundImage)).size).toBe(4);
    }
    expect(looks.defaultLookLight.map(({ backgroundColor }) => backgroundColor)).not.toEqual(
      looks.defaultLookDark.map(({ backgroundColor }) => backgroundColor),
    );
  },
};

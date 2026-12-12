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

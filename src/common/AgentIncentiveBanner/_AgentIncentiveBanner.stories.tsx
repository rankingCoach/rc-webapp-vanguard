import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { AgentIncentiveBanner, type AgentIncentiveBannerProps } from './AgentIncentiveBanner';

const meta = {
  title: 'Components/AgentIncentiveBanner',
  component: AgentIncentiveBanner,
  args: {
    title: 'You are not published in all major directories',
    description: 'I can help you get published and guide you through every step of the process.',
    buttonText: 'Publish listings',
    canOpenAgent: true,
    onOpen: fn(),
  },
  parameters: { viewport: { options: { mobile: { name: 'Mobile', styles: { width: '390px', height: '844px' } } } } },
} satisfies Meta<typeof AgentIncentiveBanner>;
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

const wrap = (maxWidth: number) => (args: AgentIncentiveBannerProps) => (
  <div style={{ maxWidth, width: '100%' }}><AgentIncentiveBanner {...args} /></div>
);

const play: Story['play'] = async ({ canvasElement, args }) => {
  const button = await within(canvasElement).findByText(args.buttonText);
  await expect(button).toBeInTheDocument();
  await userEvent.click(button);
  await expect(args.onOpen).toHaveBeenCalled();
};

const mobile = { viewport: { value: 'mobile', isRotated: false } };

export const LargeDesktop: Story = { args: { variant: 'large' }, beforeEach: look(false), render: wrap(1000), play };
export const SlimDesktop: Story = { args: { variant: 'slim' }, beforeEach: look(false), render: wrap(1000), play };
export const LargeMobile: Story = { ...LargeDesktop, globals: mobile };
export const SlimMobile: Story = { ...SlimDesktop, globals: mobile };

export const LongTitleAndDescription: Story = {
  args: {
    variant: 'large',
    title: 'Your business is not published in all the major directories yet, and the ones where it is listed disagree on the opening hours and the phone number',
    description: 'I can compare every listing with your profile, correct what is wrong, publish you to the directories you are still missing and keep them in sync from now on. It takes a few minutes of your time and nothing goes live before you approve it.',
    buttonText: 'Publish my listings everywhere',
  },
  beforeEach: look(false),
  render: wrap(700),
  play,
};

export const LongTitleAndDescriptionMobile: Story = { ...LongTitleAndDescription, globals: mobile };

export const NoAgentAccess: Story = {
  args: { canOpenAgent: false },
  beforeEach: look(false),
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).queryByText('Publish listings')).toBeNull();
  },
};

export const DesignLanguage: Story = { ...SlimDesktop, beforeEach: look(true), globals: { theme: 'dark' } };

export const HostlessBannerTitle: Story = {
  ...LargeDesktop,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement, args }) => {
    const title = within(canvasElement).getByText(args.title);
    const ink = readPresetStyles(() => getComputedStyle(title).color);
    expect(ink.defaultLookLight).toBe('oklch(1 0 0)');
    expect(ink.defaultLookDark).toBe('oklch(0.985 0 0)');
  },
};

import { PageSectionBackground } from '@common/PageSection/PageSection';
import { Meta, StoryObj } from '@storybook/react';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { IconNames } from '@vanguard/Icon/IconNames';
import React from 'react';
import { expect } from 'storybook/test';
import feature from './FeatureSection/FeatureSection.module.scss';
import intro from './IntroSection/IntroSection.module.scss';
import { LandingPage } from './LandingPage';
import statsCard from './StatsSection/StatsCard/StatsCard.module.scss';

const meta: Meta<typeof LandingPage> = {
  title: 'Common/LandingPage',
  component: LandingPage,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof LandingPage>;

const mockIcon = <span style={{ fontSize: '24px' }}>⭐</span>;

export const Default: Story = {
  args: {
    hero: {
      badge: 'New Feature',
      title: 'Transform Your Online Presence',
      subtitle: 'Discover powerful tools to boost your SEO, manage reviews, and grow your business online.',
      cta: {
        label: 'Get Started',
        onClick: () => console.log('CTA clicked'),
      },
      background: PageSectionBackground.functionalBg,
    },
    intro: {
      title: 'Why Choose Our Platform?',
      subtitle: 'Everything you need to succeed online in one comprehensive solution.',
      items: [
        {
          icon: IconNames.star,
          title: 'SEO Optimization',
          description: 'Advanced tools to improve your search engine rankings and drive more traffic.',
          iconFillColor: '',
        },
        {
          icon: IconNames.star,
          title: 'Review Management',
          description: 'Monitor and respond to customer reviews across all major platforms.',
          iconFillColor: '',
        },
        {
          icon: IconNames.star,
          title: 'Social Media',
          description: 'Schedule posts, engage with your audience, and grow your social presence.',
          iconFillColor: '',
        },
      ],
    },
    features: [
      {
        title: 'Powerful Features for Your Success',
        subtitle: 'Explore our comprehensive suite of tools designed to help you achieve your goals.',
        items: [
          {
            title: 'SEO Analysis Tools',
            content: '',
            svg: '',
          },
          {
            title: 'Review Management',
            content: '',
            svg: '',
          },
        ],
        cta: {
          label: 'See upgrade options',
          onClick: () => {},
        },
      },
    ],
    finalCTA: {
      title: 'Ready to Get Started?',
      subtitle: 'Join thousands of businesses already using our platform to grow online.',
      cta: {
        label: 'Start Free Trial',
        onClick: () => console.log('Final CTA clicked'),
      },
    },
  },
};

export const WithoutIntro: Story = {
  args: {
    ...Default.args,
    intro: undefined,
  },
};

export const HostlessCards: Story = {
  args: {
    ...Default.args,
    layout: 'cards',
    intro: { ...Default.args!.intro!, cardStyle: true },
    stats: {
      title: 'Search performance',
      items: [{ title: '2× visibility', subtitle: 'Increase over the last quarter', svg: '' }],
      cta: { label: 'View results', onClick: () => {} },
    },
  },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const card = canvasElement.querySelector('.' + intro.item)!;
    const panel = canvasElement.querySelector('.' + feature.content)!;
    const stats = canvasElement.querySelector<HTMLElement>(`.${statsCard.statsCard}`)!;
    stats.style.color = 'rgb(135, 62, 92)';
    const statsText = Array.from(stats.querySelectorAll<HTMLElement>('[data-slot="text"]'));
    expect(statsText.map((element) => element.textContent)).toEqual([
      '2× visibility',
      'Increase over the last quarter',
    ]);
    const readInk = () => statsText.map((element) => getComputedStyle(element).color);
    const styles = readPresetStyles(() => ({
      fill: getComputedStyle(card).backgroundColor,
      gradient: getComputedStyle(panel).backgroundImage.startsWith('linear-gradient'),
      statsGradient: getComputedStyle(stats).backgroundImage.startsWith('linear-gradient'),
      statsInk: readInk(),
    }));
    expect.soft(styles.defaultLookLight).toEqual({
      fill: 'oklch(1 0 0)', gradient: true, statsGradient: true, statsInk: ['oklch(1 0 0)', 'oklch(1 0 0)'],
    });
    expect.soft(styles.defaultLookDark).toEqual({
      fill: 'oklch(0.205 0 0)', gradient: true, statsGradient: true, statsInk: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'],
    });
    expect.soft(statsText.map((element) => element.style.color)).toEqual([
      'var(--fn-fg-on-dark, var(--landing-stats-ink))', 'var(--fn-fg-on-dark, var(--landing-stats-ink))',
    ]);

    canvasElement.style.setProperty('--fn-fg-on-dark', 'rgb(141, 218, 183)');
    try {
      const { defaultLookLight, defaultLookDark } = readPresetStyles(readInk);
      const hostInk = ['rgb(141, 218, 183)', 'rgb(141, 218, 183)'];
      expect.soft(defaultLookLight).toEqual(hostInk);
      expect(defaultLookDark).toEqual(hostInk);
    } finally {
      canvasElement.style.removeProperty('--fn-fg-on-dark');
    }
  },
};

export const LightHero: Story = {
  args: {
    ...Default.args,
    hero: {
      ...Default.args!.hero!,
      background: undefined,
    },
  },
};

export const PurpleGradient: Story = {
  args: {
    ...Default.args,
    hero: {
      ...Default.args!.hero!,
      background: PageSectionBackground.functionalBg,
    },
  },
};

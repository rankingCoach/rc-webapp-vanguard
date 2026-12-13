import type { Meta } from '@storybook/react';
import React from 'react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { PageSection, PageSectionBackground } from './PageSection';
import description from './PageSection.description.md?raw';
import type { Story } from './stories/_PageSection.default';
import { baseStore } from '@stores/redux-base.store.ts';

import { Default as _Default } from './stories/Default.story';
import { DefaultUseCases as _DefaultUseCases } from './stories/DefaultUseCases.story';
import { WithHeader as _WithHeader } from './stories/WithHeader.story';
import { WithHeaderActionArea as _WithHeaderActionArea } from './stories/WithHeaderActionArea.story';
import { FrostedGlass as _FrostedGlass } from './stories/FrostedGlass.story';
import { RoundedEdgesComparison as _RoundedEdgesComparison } from './stories/RoundedEdgesComparison.story';
import { NoDefaultPadding as _NoDefaultPadding } from './stories/NoDefaultPadding.story';
import { Visibility as _Visibility } from './stories/Visibility.story';
import { BehaviorContract as _BehaviorContract } from './stories/BehaviorContract.story';
import { Backgrounds as _Backgrounds } from '@vanguard/PageSection/stories/Backgrounds.story.tsx';
import { GradientPrimaryMeshBreaks as _GradientPrimaryMeshBreaks } from './stories/GradientPrimaryMeshBreaks.story';

export const Default: Story = _Default;
export const DefaultUseCases: Story = _DefaultUseCases;
export const WithHeader: Story = _WithHeader;
export const WithHeaderActionArea: Story = _WithHeaderActionArea;
export const FrostedGlass: Story = _FrostedGlass;
export const RoundedEdgesComparison: Story = _RoundedEdgesComparison;
export const NoDefaultPadding: Story = _NoDefaultPadding;
export const Visibility: Story = _Visibility;
export const BehaviorContract: Story = _BehaviorContract;
export const Backgrounds: Story = _Backgrounds;
export const GradientPrimaryMeshBreaksBreaks: Story = _GradientPrimaryMeshBreaks;

export const HostlessGround: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="page-section-paint">
      <PageSection testId="functional" background={PageSectionBackground.functionalBg}>Functional</PageSection>
      <PageSection testId="gradient-top" background={PageSectionBackground.gradientBgVarTop}>Gradient top</PageSection>
      <PageSection testId="gradient-bottom" background={PageSectionBackground.gradientBgVarBottom}>Gradient bottom</PageSection>
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('page-section-paint');
    const canvas = within(wrapper);
    const read = () => ({
      base: getComputedStyle(canvas.getByTestId('functional')).backgroundColor,
      top: getComputedStyle(canvas.getByTestId('gradient-top')).backgroundImage,
      bottom: getComputedStyle(canvas.getByTestId('gradient-bottom')).backgroundImage,
    });
    const paint = readPresetStyles(read);
    for (const [actual, base, raised] of [
      [paint.defaultLookLight, 'oklch(1 0 0)', 'oklch(0.97 0 0)'],
      [paint.defaultLookDark, 'oklch(0.145 0 0)', 'oklch(0.269 0 0)'],
    ] as const) {
      expect(actual.base).toBe(base);
      expect(actual.top).toContain(`${base} 0%, ${raised} 18.27%`);
      expect(actual.bottom).toContain(`${raised} 84.25%, ${base} 100%`);
    }

    wrapper.style.setProperty('--fn-bg', '#123456');
    wrapper.style.setProperty('--fn-bg-var', '#234567');
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

const sb = SbDecorator({
  title: 'Vanguard/PageSection',
  component: PageSection,
  opts: {
    customStore: baseStore,
    description: description,
  },
});

const meta: Meta<typeof PageSection> = {
  ...sb,
  decorators: [
    ...(sb.decorators ?? []),
    (StoryFn) => (
      <div style={{ backgroundColor: '#eef1f4', padding: 40, minHeight: '100vh' }}>
        <StoryFn />
      </div>
    ),
  ],
  parameters: {
    ...(sb.parameters ?? {}),
    layout: 'padded',
    // if you want to be explicit, also preserve docs config:
    docs: {
      ...((sb.parameters as any)?.docs ?? {}),
    },
  },

};

export default meta;

import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import description from './SlideCarousel.description.md?raw';

import { SlideCarousel } from './SlideCarousel';
import { EXCLUDED_CONTROLS, SlideCarouselStory } from './stories/_SlideCarousel.default';
import { SlideCarouselBasic as _SlideCarouselBasic } from './stories/SlideCarouselBasic.story';
import { SlideCarouselWithArrows as _SlideCarouselWithArrows } from './stories/SlideCarouselWithArrows.story';
import { SlideCarouselWithBullets as _SlideCarouselWithBullets } from './stories/SlideCarouselWithBullets.story';
import { SlideCarouselWithArrowsAndBullets as _SlideCarouselWithArrowsAndBullets } from './stories/SlideCarouselWithArrowsAndBullets.story';
import { SlideCarouselCustomArrows as _SlideCarouselCustomArrows } from './stories/SlideCarouselCustomArrows.story';
import { SlideCarouselCustomBullets as _SlideCarouselCustomBullets } from './stories/SlideCarouselCustomBullets.story';
import { SlideCarouselAutoPlay as _SlideCarouselAutoPlay } from './stories/SlideCarouselAutoPlay.story';
import { SlideCarouselMultipleSlidesAtOnce as _SlideCarouselMultipleSlidesAtOnce } from './stories/SlideCarouselMultipleSlidesAtOnce.story';
import { SlideCarouselControlled as _SlideCarouselControlled } from './stories/SlideCarouselControlled.story';
import { SlideCarouselOutsideArrows as _SlideCarouselOutsideArrows } from './stories/SlideCarouselOutsideArrows.story';
import { SlideCarouselBulletsBelow as _SlideCarouselBulletsBelow } from './stories/SlideCarouselBulletsBelow.story';

export const SlideCarouselBasic: SlideCarouselStory = { ..._SlideCarouselBasic };
export const SlideCarouselWithArrows: SlideCarouselStory = { ..._SlideCarouselWithArrows };
export const SlideCarouselWithBullets: SlideCarouselStory = { ..._SlideCarouselWithBullets };
export const SlideCarouselWithArrowsAndBullets: SlideCarouselStory = { ..._SlideCarouselWithArrowsAndBullets };
export const SlideCarouselCustomArrows: SlideCarouselStory = { ..._SlideCarouselCustomArrows };
export const SlideCarouselCustomBullets: SlideCarouselStory = { ..._SlideCarouselCustomBullets };
export const SlideCarouselAutoPlay: SlideCarouselStory = { ..._SlideCarouselAutoPlay };
export const SlideCarouselMultipleSlidesAtOnce: SlideCarouselStory = { ..._SlideCarouselMultipleSlidesAtOnce };
export const SlideCarouselControlled: SlideCarouselStory = { ..._SlideCarouselControlled };
export const SlideCarouselOutsideArrows: SlideCarouselStory = { ..._SlideCarouselOutsideArrows };
export const SlideCarouselBulletsBelow: SlideCarouselStory = { ..._SlideCarouselBulletsBelow };

export const HostlessControls: SlideCarouselStory = {
  ..._SlideCarouselWithArrowsAndBullets,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const arrow = canvasElement.querySelector<HTMLElement>('[data-slot="slide-carousel-arrow"] > div')!;
    const bullet = canvasElement.querySelector('[data-slot="slide-carousel-bullet"]')!;
    arrow.style.transition = 'none';
    const paint = readPresetStyles(() => ({
      arrow: getComputedStyle(arrow).backgroundColor,
      ink: getComputedStyle(arrow).color,
      bullet: getComputedStyle(bullet).backgroundColor,
    }));
    expect.soft(paint.defaultLookLight.arrow).toMatch(/\/ 0\.5\)$/);
    expect.soft(paint.defaultLookDark.arrow).toMatch(/\/ 0\.5\)$/);
    expect.soft([paint.defaultLookLight.ink, paint.defaultLookLight.bullet]).toEqual(['oklch(0.145 0 0)', 'oklch(0.145 0 0)']);
    expect.soft([paint.defaultLookDark.ink, paint.defaultLookDark.bullet]).toEqual(['oklch(0.985 0 0)', 'oklch(0.985 0 0)']);
    await userEvent.hover(arrow);
    const hover = readPresetStyles(() => getComputedStyle(arrow).backgroundColor);
    expect.soft(hover.defaultLookLight).toMatch(/\/ 0\.7\)$/);
    expect(hover.defaultLookDark).toMatch(/\/ 0\.7\)$/);
  },
};

export default {
  ...SbDecorator({
    title: 'Vanguard/SlideCarousel',
    component: SlideCarousel,
    extra: {
      argTypes: disableControls(EXCLUDED_CONTROLS),
    },
    opts: {
      description: description,
    },
  }),
};

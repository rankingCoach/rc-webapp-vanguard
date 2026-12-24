import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import { expect, within } from 'storybook/test';
import { CardSection } from './CardSection';
import { CardSectionStack } from './CardSectionStack/CardSectionStack';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/CardSection',
    component: CardSection,
    opts: { maxWidth: '1200px' },
  }),
};

type Story = StoryObj<typeof CardSection>;

const title = 'Business information';
const subtitle = 'The details customers see on Google, Maps and directories.';
const twoCards = (
  <>
    <SurfaceCard padded>
      <Text>First card</Text>
    </SurfaceCard>
    <SurfaceCard padded>
      <Text>Second card</Text>
    </SurfaceCard>
  </>
);

/** The default title: an `<h4>` without role attributes. */
export const Default: Story = {
  args: { title, subtitle, children: twoCards },
  play: async ({ canvasElement }) => {
    const heading = await within(canvasElement).findByRole('heading', { level: 4, name: title });
    await expect(heading.tagName).toBe('H4');
    await expect(heading.getAttribute('role')).toBeNull();
  },
};

/** A non-heading title type stays a level-4 heading for assistive technology. */
export const TitleType: Story = {
  args: { title, subtitle, titleType: TextTypes.textIntro, children: twoCards },
  play: async ({ canvasElement }) => {
    const heading = await within(canvasElement).findByRole('heading', { level: 4, name: title });
    await expect(heading.tagName).toBe('SPAN');
    await expect(heading.getAttribute('role')).toBe('heading');
    await expect(heading.getAttribute('aria-level')).toBe('4');
    await expect(heading.getAttribute('data-type')).toBe('text-intro');
  },
};

/**
 * Four stacks on the two columns: the cards of two neighbouring stacks share their rows, and the lone tall card is as
 * high as the stack of two next to it.
 */
export const WithStacks: Story = {
  globals: { viewport: { value: 'desktop', isRotated: false } },
  parameters: { viewport: { options: { desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } } } } },
  args: {
    title,
    subtitle,
    children: (
      <>
        <CardSectionStack testId={'stack1'}>
          <SurfaceCard padded testId={'s1a'}>
            <Text>First stack, first card</Text>
          </SurfaceCard>
          <SurfaceCard padded testId={'s1b'}>
            <Text>First stack, second card</Text>
          </SurfaceCard>
        </CardSectionStack>
        <CardSectionStack>
          <SurfaceCard padded testId={'s2a'}>
            <Text>Second stack, first card, with a text long enough to wrap onto several lines on a narrow column</Text>
          </SurfaceCard>
          <SurfaceCard padded testId={'s2b'}>
            <Text>Second stack, second card</Text>
          </SurfaceCard>
        </CardSectionStack>
        <CardSectionStack>
          <SurfaceCard padded testId={'s3'}>
            <Text>Third stack, a lone card</Text>
            <Text>It is taller</Text>
            <Text>than the two cards</Text>
            <Text>of the stack</Text>
            <Text>next to it</Text>
            <Text>taken together.</Text>
            <Text>Both cards there</Text>
            <Text>grow to its height.</Text>
          </SurfaceCard>
        </CardSectionStack>
        <CardSectionStack>
          <SurfaceCard padded testId={'s4a'}>
            <Text>Fourth stack, first card</Text>
          </SurfaceCard>
          <SurfaceCard padded testId={'s4b'}>
            <Text>Fourth stack, second card</Text>
          </SurfaceCard>
        </CardSectionStack>
      </>
    ),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByTestId('s4b');
    const box = (testId: string) => canvas.getByTestId(testId).getBoundingClientRect();
    const near = (actual: number, expected: number) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(1);

    await expect(canvas.getByTestId('stack1').getAttribute('data-slot')).toBe('card-section-stack');
    await near(box('s1a').top, box('s2a').top);
    await near(box('s1a').height, box('s2a').height);
    await near(box('s1b').top, box('s2b').top);
    await near(box('s1b').height, box('s2b').height);
    await near(box('s3').top, box('s4a').top);
    await near(box('s3').bottom, box('s4b').bottom);
  },
};

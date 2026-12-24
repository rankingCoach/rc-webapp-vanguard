import { CardSection, cardSectionFullWidth } from '@common/CardSection/CardSection';
import { EditableCard } from '@common/EditableCard/EditableCard';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Text } from '@vanguard/Text/Text';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import { SurfaceCard, SurfaceCardProps } from './SurfaceCard';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/SurfaceCard',
    component: SurfaceCard,
    opts: { maxWidth: '480px' },
  }),
};

type Story = StoryObj<typeof SurfaceCard>;

/** The text is there, clear of the 24px corners that cut the card's content, and the card is the same in classic. */
const expectText = async (canvasElement: HTMLElement, text: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByText(text)).toBeVisible(), { timeout: 5000 });
  const range = document.createRange();
  for (const card of canvasElement.querySelectorAll<HTMLElement>('[data-slot="surface-card"]')) {
    const box = card.getBoundingClientRect();
    await expect(getComputedStyle(card).borderRadius).toBe('24px');
    for (const part of card.querySelectorAll('[data-slot="text"]')) {
      range.selectNodeContents(part);
      const { left, right, top, bottom } = range.getBoundingClientRect();
      // A box at least 8px inside a 24px corner on both sides never touches its curve.
      const inside = [left - box.left, box.right - right, top - box.top, box.bottom - bottom];
      await expect(Math.min(...inside), part.textContent ?? '').toBeGreaterThanOrEqual(8);
    }
    await expectClassicPaint(card, text);
  }
};

export const Padded: Story = {
  args: {
    padded: true,
    children: <Text>Gosh Comics, 44 Great Windmill Street, London</Text>,
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Gosh Comics, 44 Great Windmill Street, London'),
};

export const PlainContent: Story = {
  args: {
    children: <Text>A text directly in the card gets the padding of a padded card.</Text>,
  },
  play: ({ canvasElement }) =>
    expectText(canvasElement, 'A text directly in the card gets the padding of a padded card.'),
};

export const HostlessSurface: Story = {
  args: Padded.args,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const card = canvasElement.querySelector('[data-slot="surface-card"]')!;
    const paint = readPresetStyles(() => getComputedStyle(card).backgroundColor);
    expect.soft(paint.defaultLookLight).toBe('oklch(1 0 0)');
    expect(paint.defaultLookDark).toBe('oklch(0.205 0 0)');
  },
};

export const SingleEditableCard: Story = {
  args: {
    children: (
      <EditableCard title={'Contact'} editCallback={fn()}>
        <Text>Gosh Comics</Text>
      </EditableCard>
    ),
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Contact'),
};

export const StackedEditableCards: Story = {
  args: {
    children: (
      <>
        <EditableCard title={'Business type'} editCallback={fn()}>
          <Text>With physical location</Text>
        </EditableCard>
        <EditableCard title={'Service areas'} editCallback={fn()}>
          <Text>London, Soho, Manchester</Text>
        </EditableCard>
      </>
    ),
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Service areas'),
};

export const EditableCardWithoutEditButton: Story = {
  args: {
    children: (
      <EditableCard title={'Opening hours'} hideEditButton editCallback={fn()}>
        <Text>Monday to Friday, 9:00 to 18:00</Text>
      </EditableCard>
    ),
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Monday to Friday, 9:00 to 18:00'),
};

export const EditableCardClickableContainer: Story = {
  args: {
    children: (
      <EditableCard title={'Description'} hideEditButton shouldHaveOnClickEventOnContainer editCallback={fn()}>
        <Text maxLines={2} ellipsis translate={false}>
          Independent comic book shop in the heart of Soho with new releases, graphic novels, rare back issues and a
          friendly team that has been recommending stories to readers since 1993. Visit us for signings, pull lists and
          weekly events.
        </Text>
      </EditableCard>
    ),
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Description'),
};

export const CardGrid: Story = {
  parameters: { layout: 'fullscreen' },
  render: () => (
    <div style={{ maxWidth: 1200 }}>
      <CardSection title="Business information" subtitle="The details customers see on Google, Maps and directories.">
        <SurfaceCard padded>
          <Text>Half width</Text>
        </SurfaceCard>
        <SurfaceCard padded>
          <Text>Half width</Text>
        </SurfaceCard>
        <SurfaceCard padded className={cardSectionFullWidth}>
          <Text>Full width</Text>
        </SurfaceCard>
      </CardSection>
    </div>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, 'Business information'),
};

import { CardSection, cardSectionFullWidth } from '@common/CardSection/CardSection';
import { EditableCard } from '@common/EditableCard/EditableCard';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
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

const expectText = async (canvasElement: HTMLElement, text: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByText(text)).toBeVisible(), { timeout: 5000 });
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
    children: <Text>Content without padding sits flush against the card edge.</Text>,
  },
  play: ({ canvasElement }) => expectText(canvasElement, 'Content without padding sits flush against the card edge.'),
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

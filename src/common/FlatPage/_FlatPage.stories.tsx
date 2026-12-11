import { PageSection, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Text } from '@vanguard/Text/Text';
import React from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { FlatPage } from './FlatPage';
import { FlatPageSection } from './FlatPageSection';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/FlatPage',
    component: FlatPage,
    opts: { fullScreen: true, hideAllControls: true },
  }),
};

type Story = StoryObj<typeof FlatPage>;

const expectText = async (canvasElement: HTMLElement, text: string) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvas.getByText(text)).toBeVisible(), { timeout: 5000 });
};

export const TitleAndCardBody: Story = {
  render: () => (
    <FlatPage
      title="Review sources"
      description="Easily manage and centralize all your business review platforms in one place"
      headerActionArea={
        <Button type={ButtonTypes.muted} size={ButtonSizes.extraLarge}>
          {'Learn how sources work'}
        </Button>
      }
    >
      <PageSection roundedEdges={PageSectionRoundedEdges.both}>
        <Text>{'Body content lives in a card.'}</Text>
      </PageSection>
    </FlatPage>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, 'Review sources'),
};

export const WithSections: Story = {
  render: () => (
    <FlatPage title="AI Visibility" description="Monitoring your presence across major AI models">
      <FlatPageSection title="Categories" description="Compact grouped content">
        <PageSection roundedEdges={PageSectionRoundedEdges.both}>
          <Text>{'First card'}</Text>
        </PageSection>
      </FlatPageSection>
      <FlatPageSection title="Model comparison">
        <PageSection roundedEdges={PageSectionRoundedEdges.both}>
          <Text>{'Second card'}</Text>
        </PageSection>
      </FlatPageSection>
    </FlatPage>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, 'Model comparison'),
};

const longTitle = 'Reputation management and review response automation for every location of your business group';
const longDescription =
  'Collect new reviews, answer every review in your brand voice and keep an eye on what customers say about you and your competitors across Google, Facebook, Tripadvisor and many more review platforms, all from one place.';

export const LongTitleAndDescription: Story = {
  render: () => (
    <FlatPage title={longTitle} description={longDescription}>
      <PageSection roundedEdges={PageSectionRoundedEdges.both}>
        <Text>{'Body content lives in a card.'}</Text>
      </PageSection>
    </FlatPage>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, longTitle),
};

export const WithoutHeaderAction: Story = {
  render: () => (
    <FlatPage title="Notifications" description="Choose what you want to be told about">
      <PageSection roundedEdges={PageSectionRoundedEdges.both}>
        <Text>{'No header action, only the title block.'}</Text>
      </PageSection>
    </FlatPage>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, 'Notifications'),
};

export const PhoneViewport: Story = {
  parameters: { viewport: { defaultViewport: 'mobile2' } },
  render: () => (
    <FlatPage
      title={longTitle}
      description={longDescription}
      headerActionArea={
        <Button type={ButtonTypes.muted} size={ButtonSizes.extraLarge}>
          {'Learn how sources work'}
        </Button>
      }
    >
      <PageSection roundedEdges={PageSectionRoundedEdges.both}>
        <Text>{'Body content lives in a card.'}</Text>
      </PageSection>
    </FlatPage>
  ),
  play: ({ canvasElement }) => expectText(canvasElement, longTitle),
};

import { PageSection, PageSectionRoundedEdges } from '@common/PageSection/PageSection';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, useLook } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Text } from '@vanguard/Text/Text';
import React from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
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

/** The whole page paints the same in Classic and with the empty attribute; the buttons' colour fades are off. */
const expectPageInClassic = async (canvasElement: HTMLElement, state: string) => {
  for (const button of canvasElement.querySelectorAll('button')) button.style.transition = 'none';
  await expectClassicPaint(canvasElement, state);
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
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Review sources');
    await expectPageInClassic(canvasElement, 'title and card');
  },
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

/** A sub-page with its back button above the title (P21, SWP-24, 25), as the booster sub-pages render it. */
const renderWithBackLink = () => (
  <FlatPage
    title="Print materials"
    description="Bridge the gap between your physical and digital presence."
    backLink={{ label: 'Ask for reviews', onClick: fn(), testId: 'flat-page-back' }}
  >
    <PageSection roundedEdges={PageSectionRoundedEdges.both}>
      <Text>{'Body content lives in a card.'}</Text>
    </PageSection>
  </FlatPage>
);

/** A quiet text button with a chevron above the title, on its left edge. */
export const WithBackLink: Story = {
  render: renderWithBackLink,
  play: async ({ canvasElement }) => {
    const backButton = await within(canvasElement).findByTestId('flat-page-back');
    await expect(backButton).toHaveTextContent('Ask for reviews');
    await expect(getComputedStyle(backButton).height).toBe('32px');
    await expectPageInClassic(canvasElement, 'at rest');
    await userEvent.hover(backButton);
    await expect(getComputedStyle(backButton).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    await expectPageInClassic(canvasElement, 'hovered');
    await userEvent.unhover(backButton);
    await userEvent.tab();
    await expect(backButton).toHaveFocus();
    await expectPageInClassic(canvasElement, 'focused');
  },
};

export const WithBackLinkDark: Story = {
  globals: { theme: 'dark' },
  render: renderWithBackLink,
  play: async ({ canvasElement }) => {
    await expectText(canvasElement, 'Print materials');
    await expectPageInClassic(canvasElement, 'dark');
  },
};

export const WithBackLinkDefaultLook: Story = {
  beforeEach: useLook('default'),
  render: renderWithBackLink,
  play: ({ canvasElement }) => expectText(canvasElement, 'Ask for reviews'),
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

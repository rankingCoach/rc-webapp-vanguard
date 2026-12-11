import { GeneratedWithAIPill } from '@common/GeneratedWithAIPill/GeneratedWithAIPill';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';
import React from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { WebsiteScreenshotCard } from './WebsiteScreenshotCard';

export default {
  ...SbDecorator({
    title: 'BuildingBlocks/WebsiteScreenshotCard',
    component: WebsiteScreenshotCard,
    opts: { maxWidth: '440px' },
  }),
};

// A deterministic inline gradient placeholder — avoids a flaky network fetch to picsum.photos in Chromatic.
const screenshotDataUri =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='768' height='576'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%234a7ba6'/%3E%3Cstop offset='1' stop-color='%2323344a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='768' height='576' fill='url(%23g)'/%3E%3Ccircle cx='560' cy='140' r='90' fill='%23ffffff' fill-opacity='0.12'/%3E%3Crect x='60' y='360' width='340' height='140' rx='16' fill='%23ffffff' fill-opacity='0.15'/%3E%3C/svg%3E";

type Story = StoryObj<typeof WebsiteScreenshotCard>;

// Mirrors what `CompetitorCard` passes, `blurred`/`inverted` included — those are what make the button
// legible over an arbitrary screenshot, so a story without them misrepresents the card.
const removeAction = (
  <Popover message={'Remove competitor'}>
    <Button
      type={ButtonTypes.muted}
      size={ButtonSizes.medium}
      rounded={true}
      blurred={true}
      inverted={true}
      icon={IconNames.trash}
    />
  </Popover>
);

// The settings grid gives each card a fluid track width (capped by `opts.maxWidth`) and an auto row height —
// reproduce that here (instead of the decorator's viewport-stretched flex row) so the card's own aspect-ratio
// drives its height, and so narrowing the viewport exercises the same shrink the single-column mobile grid does.
const inGridColumn = (children: React.ReactNode) => <div style={{ width: '100%', maxWidth: 440 }}>{children}</div>;

export const WithScreenshot: Story = {
  args: {
    screenshotUrl: screenshotDataUri,
    name: 'Bright Smile Dental',
    linkLabel: 'brightsmiledental.com',
    linkUrl: 'https://brightsmiledental.com',
    cornerAction: removeAction,
    badge: <GeneratedWithAIPill text={'Found by us'} />,
    testId: 'website-screenshot-card',
  },
  render: (args) => inGridColumn(<WebsiteScreenshotCard {...args} />),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Bright Smile Dental')).toBeInTheDocument();
    await expect(await canvas.findByText('brightsmiledental.com')).toBeInTheDocument();
  },
};

export const FallbackInitials: Story = {
  args: {
    name: 'Bright Smile Dental',
    linkLabel: 'brightsmiledental.com',
    linkUrl: 'https://brightsmiledental.com',
    fallbackInitials: 'BS',
    fallbackColor: 'var(--p500)',
    cornerAction: removeAction,
    testId: 'website-screenshot-card',
  },
  render: (args) => inGridColumn(<WebsiteScreenshotCard {...args} />),
};

export const Loading: Story = {
  args: {
    isLoading: true,
    name: 'Bright Smile Dental',
    testId: 'website-screenshot-card',
  },
  render: (args) => inGridColumn(<WebsiteScreenshotCard {...args} />),
};

/**
 * The initials fallback in a narrow chat-tile column (220px) with a long name and a link: the initials stay centred in
 * the part above the overlaid name/link instead of running into them.
 */
export const FallbackInitialsNarrow: Story = {
  args: {
    name: 'Espresso International - Espresso Kaffee Online Shop',
    linkLabel: 'espresso-international.de',
    linkUrl: 'https://espresso-international.de',
    fallbackInitials: 'EI',
    fallbackColor: 'var(--p500)',
    cornerAction: removeAction,
    testId: 'website-screenshot-card',
  },
  render: (args) => (
    <div style={{ width: 220 }}>
      <WebsiteScreenshotCard {...args} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const initialsBottom = (await canvas.findByText('EI')).getBoundingClientRect().bottom;
    const nameTop = canvas
      .getByText('Espresso International - Espresso Kaffee Online Shop')
      .getBoundingClientRect().top;
    await expect(initialsBottom).toBeLessThan(nameTop);
    // The name and link (with its icon) end before the corner action begins.
    const detailsRight = canvas.getByRole('link').parentElement!.getBoundingClientRect().right;
    await expect(detailsRight).toBeLessThanOrEqual(canvas.getByRole('button').getBoundingClientRect().left);
  },
};

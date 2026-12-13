import { GeneratedWithAIPill } from '@common/GeneratedWithAIPill/GeneratedWithAIPill';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon';
import { Popover } from '@vanguard/Popover/Popover';
import React from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { WebsiteScreenshotCard } from './WebsiteScreenshotCard';
import styles from './WebsiteScreenshotCard.module.scss';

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

export const HostlessOverlayPaint: Story = {
  ...FallbackInitials,
  args: { ...FallbackInitials.args, fallbackColor: '#36485b', cornerAction: undefined },
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement, args }) => {
    expect(getComputedStyle(document.body).getPropertyValue('--fn-fg-on-dark')).toBe('');
    const canvas = within(canvasElement);
    const card = canvas.getByTestId('website-screenshot-card');
    const scrim = card.querySelector(`.${styles.scrim}`)!;
    const name = canvas.getByText(args.name);
    const initials = canvas.getByText(args.fallbackInitials!);
    const label = canvas.getByText(args.linkLabel!);
    const read = () => [
      getComputedStyle(card).backgroundColor, getComputedStyle(scrim).backgroundImage,
      ...[initials, name, label].map((element) => getComputedStyle(element).color),
    ];
    const reference = canvasElement.ownerDocument.createElement('span');
    card.append(reference);
    const gradient = (color: string) => {
      const stops = [[90, 0], [55, 30], [35, 50], [0, 70]].map(([opacity, position]) =>
        `color-mix(in srgb, ${color} ${opacity}%, transparent) ${position}%`,
      );
      reference.style.backgroundImage = `linear-gradient(to top, ${stops.join(', ')})`;
      return getComputedStyle(reference).backgroundImage;
    };
    const muted = (color: string) => {
      reference.style.color = `color-mix(in srgb, ${color} 70%, transparent)`;
      return getComputedStyle(reference).color;
    };

    try {
      const overlay = gradient('oklch(0 0 0)');
      const lightInk = 'oklch(1 0 0)';
      const darkInk = 'oklch(0.985 0 0)';
      const observed = readPresetStyles(read);
      expect([observed.defaultLookLight, observed.defaultLookDark]).toEqual([
        [lightInk, overlay, lightInk, lightInk, muted(lightInk)],
        ['oklch(0.205 0 0)', overlay, darkInk, darkInk, muted(darkInk)],
      ]);

      for (const [name, value] of Object.entries({
        '--fn-bg-surface': '#fff0db', '--fn-bg-dark-rgb': '23, 45, 67',
        '--fn-fg-on-dark': '#fff5e3', '--fn-fg-on-dark-rgb': '255, 245, 227',
      })) card.style.setProperty(name, value);
      expect(readPresetStyles(read).defaultLookLight).toEqual([
        'rgb(255, 240, 219)', gradient('rgb(23, 45, 67)'),
        'rgb(255, 245, 227)', 'rgb(255, 245, 227)', muted('rgb(255, 245, 227)'),
      ]);
    } finally {
      reference.remove();
    }
  },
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

const SLOW_SCREENSHOT_URL = 'https://story-assets.test/website-screenshot-card/slow-screenshot.svg';

/** Long enough to tab through the card while the picture is still decoding. */
const SLOW_SCREENSHOT_DELAY_MS = 3000;

const onRemove = fn();

/** True when the element's centre is painted by the element itself (nothing, e.g. a skeleton, covers it). */
const isPaintedOnTop = (element: HTMLElement): boolean => {
  const rect = element.getBoundingClientRect();
  const topElement = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return !!topElement && element.contains(topElement);
};

/**
 * Vanguard's Storybook has no msw (rc-webapp delays this request with a handler): the story holds the picture's `src`
 * back for the delay, then hands the image the same inline picture. React may assign `src` as a property or as an
 * attribute, so both paths are held.
 */
const withSlowScreenshot = () => {
  const srcDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src')!;
  const setAttribute = HTMLImageElement.prototype.setAttribute;
  const timeoutIds: ReturnType<typeof setTimeout>[] = [];
  const holdSlowScreenshot = (image: HTMLImageElement) => {
    timeoutIds.push(setTimeout(() => srcDescriptor.set!.call(image, screenshotDataUri), SLOW_SCREENSHOT_DELAY_MS));
  };
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    ...srcDescriptor,
    set(value: string) {
      if (value === SLOW_SCREENSHOT_URL) {
        holdSlowScreenshot(this);
        return;
      }
      srcDescriptor.set!.call(this, value);
    },
  });
  HTMLImageElement.prototype.setAttribute = function (name: string, value: string) {
    if (name === 'src' && value === SLOW_SCREENSHOT_URL) {
      holdSlowScreenshot(this);
      return;
    }
    setAttribute.call(this, name, value);
  };
  return () => {
    Object.defineProperty(HTMLImageElement.prototype, 'src', srcDescriptor);
    HTMLImageElement.prototype.setAttribute = setAttribute;
    timeoutIds.forEach(clearTimeout);
  };
};

/**
 * The picture downloads slowly: the skeleton covers only the picture, so the name, the link and the remove action
 * stay visible above it — every Tab stop is a visible control, and the remove action works before the picture shows.
 */
export const ControlsAboveDecodingSkeleton: Story = {
  beforeEach: withSlowScreenshot,
  args: {
    screenshotUrl: SLOW_SCREENSHOT_URL,
    name: 'Bright Smile Dental',
    linkLabel: 'brightsmiledental.com',
    linkUrl: 'https://brightsmiledental.com',
    cornerAction: (
      <Popover message={'Remove competitor'}>
        <Button
          type={ButtonTypes.muted}
          size={ButtonSizes.medium}
          rounded={true}
          blurred={true}
          inverted={true}
          icon={IconNames.trash}
          onClick={onRemove}
          testId="website-screenshot-card-remove"
        />
      </Popover>
    ),
    testId: 'website-screenshot-card',
  },
  render: (args) => inGridColumn(<WebsiteScreenshotCard {...args} />),
  play: async ({ canvasElement }) => {
    onRemove.mockClear();
    const canvas = within(canvasElement);
    const skeleton = await canvas.findByTestId('website-screenshot-card-skeleton');
    const link = canvas.getByRole('link');
    const removeButton = canvas.getByTestId('website-screenshot-card-remove');
    await expect(isPaintedOnTop(canvas.getByText('Bright Smile Dental'))).toBe(true);

    await userEvent.tab();
    await expect(link).toHaveFocus();
    await expect(isPaintedOnTop(link)).toBe(true);
    await userEvent.tab();
    await expect(removeButton.contains(document.activeElement)).toBe(true);
    await expect(isPaintedOnTop(removeButton)).toBe(true);
    await userEvent.click(removeButton);
    await expect(onRemove).toHaveBeenCalledTimes(1);
    // All of it happened while the picture was still decoding.
    await expect(skeleton).toBeInTheDocument();

    await waitFor(() => expect(canvas.queryByTestId('website-screenshot-card-skeleton')).toBeNull(), {
      timeout: SLOW_SCREENSHOT_DELAY_MS + 5000,
    });
    const image = canvasElement.querySelector('img')!;
    await expect(image.complete && image.naturalWidth > 0).toBe(true);
  },
};

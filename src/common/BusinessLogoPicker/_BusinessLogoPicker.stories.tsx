import { userEvent } from '@test-utils/storybook-browser-events';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect } from 'storybook/test';
import styles from './BusinessLogoPicker.module.scss';
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { BUSINESS_LOGO_PICKER_PAGE_SIZE, BusinessLogoPicker } from './BusinessLogoPicker';

type FixtureLogo = { fileId: string; fileName: string; previewImageSrc: string };

/** The shapes a real logo collection mixes: wordmarks, square marks, one tall lockup. */
const LOGO_SHAPES: [number, number, string][] = [
  [1600, 900, 'NORDLICHT'],
  [800, 800, 'NB'],
  [400, 1600, 'NL'],
  [1200, 400, 'BAKERY'],
  [800, 800, 'N'],
  [1600, 400, 'NORDLICHT BAKERY'],
];

/** A stand-in logo as an inline SVG: the colours are the mock image's own pixels, not app chrome. */
const logoSvgDataUrl = (widthInPixels: number, heightInPixels: number, labelText: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${widthInPixels}" height="${heightInPixels}" viewBox="0 0 ${widthInPixels} ${heightInPixels}">` +
      `<rect width="100%" height="100%" fill="#0f172a"/>` +
      `<text x="50%" y="50%" fill="#f8fafc" font-family="Helvetica, Arial, sans-serif" ` +
      `font-size="${Math.round(Math.min(widthInPixels / (labelText.length * 0.7), heightInPixels * 0.4))}" ` +
      `font-weight="700" text-anchor="middle" dominant-baseline="central">${labelText}</text></svg>`,
  )}`;

const fixtureLogos = (logoCount: number): FixtureLogo[] =>
  Array.from({ length: logoCount }, (_logo, logoIndex) => {
    const [widthInPixels, heightInPixels, labelText] = LOGO_SHAPES[logoIndex % LOGO_SHAPES.length];
    return {
      fileId: `logo-${logoIndex}`,
      fileName: `${labelText.toLowerCase().replace(/ /g, '-')}-${logoIndex}.svg`,
      previewImageSrc: logoSvgDataUrl(widthInPixels, heightInPixels, labelText),
    };
  });

const callbacks = {
  getPreviewImageSrc: (logo: FixtureLogo) => logo.previewImageSrc,
  onRetry: () => console.info('[Story] onRetry'),
  onShowMore: () => console.info('[Story] onShowMore'),
  onLogoChosen: (logo: FixtureLogo) => console.info('[Story] onLogoChosen', logo.fileId),
  onGenerateNewLogo: () => console.info('[Story] onGenerateNewLogo'),
  close: () => console.info('[Story] close'),
  requestedLogoCount: BUSINESS_LOGO_PICKER_PAGE_SIZE,
};

export default {
  ...SbDecorator({
    title: 'common/BusinessLogoPicker',
    component: BusinessLogoPicker,
    opts: { fullScreen: true },
  }),
};

type Story = StoryObj<typeof BusinessLogoPicker<FixtureLogo>>;

/** A mixed collection: wordmarks, square marks and one tall lockup, all fitted to square tiles. */
export const Default: Story = {
  args: { ...callbacks, logos: fixtureLogos(6) },
  play: async ({ canvasElement }) => {
    const title = canvasElement.querySelector('.modal-content [data-type="text-caption"]')!;
    await expect(title).toHaveStyle({ textTransform: 'none', letterSpacing: 'normal' });
    await expect(canvasElement.querySelector(`.${styles.modalBody}`)).toHaveStyle({ paddingBottom: '24px' });
    await expectClassicPaint(canvasElement.querySelector('.modal-content')!, 'dialog');
  },
};

/** A full page came back, so "Show more logos" appears. */
export const FullPage: Story = { args: { ...callbacks, logos: fixtureLogos(BUSINESS_LOGO_PICKER_PAGE_SIZE) } };

export const Loading: Story = { args: { ...callbacks, isLoading: true } };

/** No logos yet, on a plan that HAS the generator: the copy offers it and the button is there. */
export const EmptyCollection: Story = { args: { ...callbacks, logos: [] } };

/** No logos and no AI logo generation: the copy must not promise "generate one now". */
export const EmptyCollectionWithoutGenerator: Story = {
  args: { ...callbacks, logos: [], onGenerateNewLogo: undefined },
};

/** The request failed: a failure with a retry, never "You have no logos yet". */
export const FailedToLoad: Story = { args: { ...callbacks, isError: true } };

export const HostlessGridPaint: Story = {
  ...Default,
  beforeEach: withoutStorybookTheme,
  play: async ({ canvasElement }) => {
    const find = (name: string) => canvasElement.querySelector<HTMLElement>(`.${name}`)!;
    const tile = find(styles.tile);
    tile.style.transition = 'none';
    await userEvent.unhover(tile);
    const read = () => ({
      title: getComputedStyle(canvasElement.querySelector('.modal-content [data-type="text-caption"]')!).color,
      intro: getComputedStyle(find(styles.intro)).borderBottomWidth,
      scrollbar: getComputedStyle(find(styles.gridScroll)).scrollbarColor,
      footer: getComputedStyle(find(styles.footer)).borderTopWidth,
      fill: getComputedStyle(tile).backgroundColor,
      border: getComputedStyle(tile).borderTopWidth,
      tileInk: getComputedStyle(tile).color,
    });
    const rest = readPresetStyles(read);
    await userEvent.hover(tile);
    const hover = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(rest[scheme].fill).not.toBe('rgba(0, 0, 0, 0)');
      expect(rest[scheme].intro).not.toBe('0px');
      expect(rest[scheme].footer).not.toBe('0px');
      expect(rest[scheme].border).not.toBe('0px');
      expect(rest[scheme].scrollbar).not.toBe('auto');
      expect(rest[scheme].title).toBe(rest[scheme].tileInk);
      expect(hover[scheme].tileInk).not.toBe(rest[scheme].tileInk);
    }
    expect(rest.defaultLookLight.fill).not.toBe(rest.defaultLookDark.fill);
  },
};

export const HostlessEmptyPaint: Story = {
  ...EmptyCollection,
  beforeEach: withoutStorybookTheme,
  play: ({ canvasElement }) => {
    const disc = canvasElement.querySelector(`.${styles.stateIcon}`)!;
    const looks = readPresetStyles(() => getComputedStyle(disc).backgroundColor);
    expect(looks.defaultLookLight).not.toBe('rgba(0, 0, 0, 0)');
    expect(looks.defaultLookDark).not.toBe('rgba(0, 0, 0, 0)');
  },
};

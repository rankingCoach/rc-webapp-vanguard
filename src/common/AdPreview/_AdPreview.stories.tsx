import extensionStyles from './AdPreviewExtensions/AdPreviewExtensions.module.scss';
import callStyles from './CallAsset/CallAsset.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { AdPreview, type AdPreviewProps } from './AdPreview';
import type { AdPreviewAsset, AssetsProp } from './types';

const adProps = {
  headline1: 'Dentist in Lexington',
  headline2: 'Book online',
  description1: 'Schedule your visit',
  domain: 'example.com',
};
const baseAssets: AssetsProp = {
  localAddress: '362 East Main Street',
  assetsList: [
    { type: 'call', data: { callPhoneNumber: '+1 859-309-3039' } },
    { type: 'callout', data: { calloutText: 'Evening appointments' } },
    { type: 'location', data: { address: '362 East Main Street' } },
    { type: 'sitelink', data: { sitelinkText: 'Appointments', sitelinkDescription: 'Find a time' } },
  ],
};
const meta = {
  title: 'Components/AdPreview',
  component: AdPreview,
  args: { adProps },
} satisfies Meta<typeof AdPreview>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkText =
  (text: string): NonNullable<Story['play']> =>
  async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(text)).toBeVisible();
  };

const withAsset = (type: AdPreviewAsset['type'], text: string): Story => ({
  args: { assetsProps: { ...baseAssets, assetsList: baseAssets.assetsList.filter((asset) => asset.type === type) } },
  play: checkText(text),
});

export const WithAllAssets: Story = {
  globals: { theme: 'dark' },
  args: {
    adProps: { ...adProps, headline3: 'Local care', path1: 'dentistry', path2: 'book', highlightedProp: 'headline2' },
    assetsProps: baseAssets,
    isBordered: true,
  } satisfies AdPreviewProps,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Local care')).toBeVisible();
    await expect(canvas.getByText('Book online')).toHaveStyle({
      backgroundColor: 'color(srgb 1 0.721569 0 / 0.35)',
      borderRadius: '3px',
    });
    await expectClassicPaint(canvasElement, 'highlighted headline');
  },
};
export const HighlightedText: Story = { ...WithAllAssets, globals: { theme: 'light' } };
export const OnlyMandatoryData: Story = { play: checkText('Book online') };
export const WithCall: Story = withAsset('call', '+1 859-309-3039');
export const WithCallouts: Story = withAsset('callout', 'Evening appointments');
export const WithLocalAddress: Story = withAsset('location', '362 East Main Street');
export const WithSitelinks: Story = withAsset('sitelink', 'Appointments');
export const Mobile: Story = {
  globals: { theme: 'dark' },
  args: { assetsProps: baseAssets, mobileView: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Call +1 859-309-3039')).toBeVisible();
    await expect(canvas.queryByText('Find a time')).toBeNull();
  },
};

export const HostlessPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="ad-paint-probe">
      <AdPreview
        adProps={adProps}
        isBordered
        mobileView
        assetsProps={{ ...baseAssets, highlightedProp: 'sitelinkText' }}
      />
      <AdPreview adProps={adProps} mobileView assetsProps={{ ...baseAssets, highlightedProp: 'callPhoneNumber' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('ad-paint-probe');
    const canvas = within(wrapper);
    const [preview] = canvas.getAllByTestId('ad-preview-component');
    const [title] = canvas.getAllByTestId('ad-preview-title');
    const [sitelink] = canvas.getAllByText('Appointments');
    const [address] = canvas.getAllByText('362 East Main Street');
    const local = address.closest(`.${extensionStyles.localSection}`)!;
    const [, call] = canvas.getAllByText('Call +1 859-309-3039');
    const callContainer = call.closest(`.${callStyles.callAssetContainer}`)!;
    const read = () => ({
      surface: getComputedStyle(preview).backgroundColor,
      ink: [title, local, sitelink].map((node) => getComputedStyle(node).color),
      border: getComputedStyle(sitelink).borderTopWidth,
      shadows: [preview, local, callContainer].map((node) => getComputedStyle(node).boxShadow),
      highlights: [sitelink, call].map((node) => getComputedStyle(node).backgroundColor),
    });
    const looks = readPresetStyles(read);
    for (const [actual, surface, ink] of [
      [looks.defaultLookLight, 'oklch(1 0 0)', 'oklch(0.205 0 0)'],
      [looks.defaultLookDark, 'oklch(0.205 0 0)', 'oklch(0.922 0 0)'],
    ] as const) {
      expect(actual.surface).toBe(surface);
      expect(actual.ink).toEqual([ink, ink, ink]);
      expect(actual.border).toBe('1px');
      expect(actual.shadows.every((value) => value !== 'none')).toBe(true);
      expect(actual.highlights.every((value) => value !== 'rgba(0, 0, 0, 0)')).toBe(true);
    }

    for (const [name, value] of Object.entries({
      '--i900': '#123456',
      '--fn-fg-cta': '#456789',
      '--a2-500': '#234567',
      '--fn-bg-surface': '#345678',
      '--fn-shadow-rgb': '52, 86, 120',
      '--fn-divider-gl': '#56789a',
    }))
      wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(read);
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
    expect(hosted.defaultLookLight.highlights).toEqual(['rgb(35, 69, 103)', 'rgb(35, 69, 103)']);
  },
};

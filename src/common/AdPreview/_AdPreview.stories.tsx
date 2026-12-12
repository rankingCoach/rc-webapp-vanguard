import type { Meta, StoryObj } from '@storybook/react-vite';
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

const look = (enabled: boolean) => () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  if (enabled) body.setAttribute('data-design-language', '');
  else body.removeAttribute('data-design-language');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const checkText =
  (text: string): NonNullable<Story['play']> =>
  async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText(text)).toBeVisible();
  };

const withAsset = (type: AdPreviewAsset['type'], text: string): Story => ({
  beforeEach: look(false),
  args: { assetsProps: { ...baseAssets, assetsList: baseAssets.assetsList.filter((asset) => asset.type === type) } },
  play: checkText(text),
});

export const WithAllAssets: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: {
    adProps: { ...adProps, headline3: 'Local care', path1: 'dentistry', path2: 'book', highlightedProp: 'headline2' },
    assetsProps: baseAssets,
    isBordered: true,
  } satisfies AdPreviewProps,
  play: checkText('Local care'),
};
export const OnlyMandatoryData: Story = { beforeEach: look(false), play: checkText('Book online') };
export const WithCall: Story = withAsset('call', '+1 859-309-3039');
export const WithCallouts: Story = withAsset('callout', 'Evening appointments');
export const WithLocalAddress: Story = withAsset('location', '362 East Main Street');
export const WithSitelinks: Story = withAsset('sitelink', 'Appointments');
export const Mobile: Story = {
  beforeEach: look(true),
  globals: { theme: 'dark' },
  args: { assetsProps: baseAssets, mobileView: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Call +1 859-309-3039')).toBeVisible();
    await expect(canvas.queryByText('Find a time')).toBeNull();
  },
};

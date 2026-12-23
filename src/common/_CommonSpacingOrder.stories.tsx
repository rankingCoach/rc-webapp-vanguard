import { readPresetStyles } from '@test-utils/storybook-preset-styles';
import { CreditCardType } from '@vanguard/CreditCard/CreditCard';
import { IconNames } from '@vanguard/Icon/IconNames';
import type { StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';
import { AdPreview } from './AdPreview/AdPreview';
import { AutomatedRepliesTutorial } from './AutomatedRepliesTutorial/AutomatedRepliesTutorial';
import { BusinessDirectoriesList, type DirectoryListEntry } from './BusinessDirectoriesList';
import directories from './BusinessDirectoriesList/BusinessDirectoriesList.module.scss';
import { ReplyCommentItemForm } from './CommentItem/ReplyCommentItemForm/ReplyCommentItemForm';
import { EditGallery } from './EditGallery/EditGallery';
import { FeatureBox } from './FeatureBox/FeatureBox';
import { PageSectionRecommended } from './PageSectionRecommended/PageSectionRecommended';
import { PaymentMethod, PaymentType } from './PaymentMethod/PaymentMethod';
import { ReviewCardFormAskExtraPermissions } from './ReviewCard/ReviewCardForm/ReviewCardFormAskExtraPermissions/ReviewCardFormAskExtraPermissions';
import { SectionMissing } from './SectionMissing/SectionMissing';
import { SpendingForecastSection } from './SpendingForecastSection/SpendingForecastSection';

export default { title: 'BuildingBlocks/Common Spacing Order' };

type Story = StoryObj;
const noop = () => undefined;

function expectBothOrders<T>(read: () => T, expected: T) {
  const reset = document.createElement('style');
  reset.textContent = '.rc-text { margin: 0; margin-block-start: 0; margin-block-end: 0; }';
  const previousLook = document.body.getAttribute('data-design-language');
  const measure = (place: 'prepend' | 'append') => {
    document.head[place](reset);
    document.body.removeAttribute('data-design-language');
    const classic = read();
    return { classic, ...readPresetStyles(read) };
  };
  try {
    const looks = {
      classic: expected, designLanguageLight: expected, designLanguageDark: expected,
      defaultLookLight: expected, defaultLookDark: expected,
    };
    expect({ resetFirst: measure('prepend'), resetLast: measure('append') }).toEqual({ resetFirst: looks, resetLast: looks });
  } finally {
    reset.remove();
    if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
  }
}

export const AdPreviewSpacing: Story = {
  render: () => (
    <AdPreview
      adProps={{ headline1: 'Dentist', headline2: 'Book online', description1: 'Schedule your visit', description2: 'Free estimates', domain: 'example.com' }}
      assetsProps={{ assetsList: [
        { type: 'callout', data: { calloutText: 'Evening appointments' } },
        { type: 'callout', data: { calloutText: 'Local care' } },
      ] }}
    />
  ),
  play: ({ canvasElement }) => {
    const { getByText } = within(canvasElement);
    const dot = getByText('·');
    const separator = getByText('.', { exact: true });
    const text = ['Schedule your visit', 'Free estimates', 'Evening appointments', 'Local care'].map((value) => getByText(value));
    expectBothOrders(() => [
      getComputedStyle(dot).marginLeft,
      getComputedStyle(dot).marginRight,
      ...text.map((element) => getComputedStyle(element).marginTop),
      getComputedStyle(separator).marginTop,
      getComputedStyle(separator).marginRight,
    ], ['8px', '8px', '8px', '8px', '8px', '8px', '8px', '4px']);
  },
};

const pixelGif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
export const AutomatedRepliesSpacing: Story = {
  render: () => <AutomatedRepliesTutorial animationSources={{ accelerate: pixelGif, customise: pixelGif, context: pixelGif }} />,
  play: ({ canvasElement }) => {
    const element = within(canvasElement).getByText('Adapts to context Your AI Assistant gets it');
    expectBothOrders(() => [getComputedStyle(element).marginTop, getComputedStyle(element).marginBottom], ['8px', '8px']);
  },
};

const directory: DirectoryListEntry = {
  alias: 'search', name: 'Search', status: 'published', icon: '',
  statusDetails: { statusText: 'Published', readableStatus: 'Published', statusBadgeStatus: 'success',
    statusTextIcon: IconNames.info, iconColor: 'currentColor', iconCircleColor: 'transparent' },
};
export const DirectoryPanelSpacing: Story = {
  render: () => <BusinessDirectoriesList hideFilters layout="panel" groups={[{ title: 'Search', directories: [directory] }]} />,
  play: ({ canvasElement }) => {
    const panelRow = canvasElement.querySelector(`.${directories.row}`)!;
    expectBothOrders(() => getComputedStyle(panelRow).marginBottom, '32px');
  },
};

export const CommentReplySpacing: Story = {
  render: () => (
    <ReplyCommentItemForm
      comment={{ externalId: 'regression-comment', socialMediaSourceType: 'FACEBOOK' }}
      services={{ isFbConnected: true, facebook: { connectedPage: 'Example bakery', pageExternalId: 'fixture' } }}
      onAdjustReply={async (message) => message}
    />
  ),
  play: ({ canvasElement }) => {
    const customer = within(canvasElement).getByText('Example bakery');
    expectBothOrders(() => getComputedStyle(customer).marginBottom, '8px');
  },
};

export const GalleryFileNoteSpacing: Story = {
  render: () => <EditGallery photos={[]} />,
  play: ({ canvasElement }) => {
    const note = within(canvasElement).getByText('File size must be between 10kb and 5MB.');
    expectBothOrders(() => getComputedStyle(note).marginBottom, '16px');
  },
};

export const FeatureBoxActionWidth: Story = {
  render: () => (
    <FeatureBox title="Feature" animation="" bgAnimationIlustration={<div style={{ width: 680, height: 24 }} />}
      buttonPosition="right" btnText="Learn more" onClick={noop} />
  ),
  play: async ({ canvasElement }) => {
    const { page } = await import('vitest/browser');
    const previousViewport = [window.innerWidth, window.innerHeight] as const;
    try {
      await page.viewport(1000, 960);
      const button = await within(canvasElement).findByRole('button', { name: 'Learn more' });
      const parent = button.closest('[data-slot="animated-conditional"]')!;
      expect(parent.clientWidth).toBeGreaterThan(572);
      expectBothOrders(() => Math.round(button.getBoundingClientRect().width) === parent.clientWidth, true);
    } finally {
      await page.viewport(...previousViewport);
    }
  },
};

export const RecommendedTitleSpacing: Story = {
  render: () => <PageSectionRecommended title="Recommended service" />,
  play: ({ canvasElement }) => {
    const title = within(canvasElement).getByText('Recommended service');
    expectBothOrders(() => getComputedStyle(title).marginBottom, '16px');
  },
};

export const PaymentLabelSpacing: Story = {
  render: () => (
    <>
      <PaymentMethod type={PaymentType.CreditCard} data={{ type: CreditCardType.Visa, cardNumber: '4242', expireDate: '02/27' }} />
      <PaymentMethod type={PaymentType.Sepa} data={{ country: 'UK', accountOwner: 'Jane', accountNumberOrIBAN: '1234' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const labels = ['Expires on', 'Country', 'Account owner', 'Account number or IBAN'].map((text) => within(canvasElement).getByText(text));
    expectBothOrders(() => labels.map((label) => getComputedStyle(label).marginRight), ['8px', '8px', '8px', '8px']);
  },
};

export const ReviewPermissionTitleSpacing: Story = {
  render: () => <ReviewCardFormAskExtraPermissions title="Grant review permission" text="Please continue"
    negativeCtaText="Back" positiveCtaText="Continue" close={noop} />,
  play: async () => {
    const title = await within(document.body).findByText('Grant review permission');
    expectBothOrders(() => getComputedStyle(title).marginBottom, '16px');
  },
};

export const MissingSectionTitleSpacing: Story = {
  render: () => <SectionMissing title="No opening hours yet" description="Add opening hours." buttonText="Add opening hours" buttonCallback={noop} />,
  play: ({ canvasElement }) => {
    const title = within(canvasElement).getByText('No opening hours yet');
    const text = within(canvasElement).getByText('Add opening hours.');
    // the empty block's gap, whatever margins a host gives its texts
    expectBothOrders(() => Math.round(text.getBoundingClientRect().top - title.getBoundingClientRect().bottom), 12);
  },
};

export const SpendingForecastTitleSpacing: Story = {
  render: () => <SpendingForecastSection budgetSelected={5} />,
  play: ({ canvasElement }) => {
    const title = within(canvasElement).getByTestId('title');
    expectBothOrders(() => getComputedStyle(title).marginBottom, '4px');
  },
};

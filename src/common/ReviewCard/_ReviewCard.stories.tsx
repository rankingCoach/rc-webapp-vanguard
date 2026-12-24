import { ConfirmModal } from '@vanguard/StandardModals/ConfirmModal/ConfirmModal';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { ReviewCard } from './ReviewCard';
import styles from './ReviewCard.module.scss';
import headerStyles from './ReviewCardHeader/ReviewCardHeader.module.scss';
import { ReviewCardSkeleton } from './ReviewCardSkeleton/ReviewCardSkeleton';
import { mockReview, mockReviewLowRating, mockReviewNeutral, Story } from './stories/_ReviewCard.default';
import { Compact as _Compact } from './stories/Compact.story';
import { Default as _Default } from './stories/Default.story';
import { HiddenReplies as _HiddenReplies } from './stories/HiddenReplies.story';
import { LowRating as _LowRating } from './stories/LowRating.story';
import { MinimalTheme as _MinimalTheme } from './stories/MinimalTheme.story';
import { NeutralRating as _NeutralRating } from './stories/NeutralRating.story';
import { NoBorderTheme as _NoBorderTheme } from './stories/NoBorderTheme.story';
import { NoRating as _NoRating } from './stories/NoRating.story';
import { OnPageSurface as _OnPageSurface } from './stories/OnPageSurface.story';
import { QuietReplyActions as _QuietReplyActions } from './stories/QuietReplyActions.story';
import { ShortenedText as _ShortenedText } from './stories/ShortenedText.story';
import { WithReplies as _WithReplies } from './stories/WithReplies.story';
import { WithReplyPermissions as _WithReplyPermissions } from './stories/WithReplyPermissions.story';

export default {
  title: 'BuildingBlocks/ReviewCard',
  component: ReviewCard,
  args: {
    canReply: false,
    renderReplyForm: () => <button type="button">Update reply</button>,
    renderDeleteReply: () => <ConfirmModal title="Delete reply?" close={() => {}} />,
  },
};

export const Default: Story = { ..._Default };
export const LowRating: Story = { ..._LowRating };
export const NeutralRating: Story = { ..._NeutralRating };
export const NoRating: Story = { ..._NoRating };
export const WithReplies: Story = { ..._WithReplies };
export const HiddenReplies: Story = { ..._HiddenReplies };
export const ShortenedText: Story = { ..._ShortenedText };
export const MinimalTheme: Story = { ..._MinimalTheme };
export const NoBorderTheme: Story = { ..._NoBorderTheme };
export const Compact: Story = { ..._Compact };
export const WithReplyPermissions: Story = { ..._WithReplyPermissions };
export const OnPageSurface: Story = { ..._OnPageSurface };
export const QuietReplyActions: Story = { ..._QuietReplyActions };

export const HeaderAndRatingSpacing: Story = {
  render: () => (
    <>
      <ReviewCard item={mockReview} canReply={false} />
      <ReviewCard item={mockReview} canReply={false} insideSurfaceCard />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const sourceLabels = canvas.getAllByText('From', { exact: true });
    const ratingLabels = canvas.getAllByTestId('review-card-rating');
    const read = () => [...sourceLabels, ...ratingLabels].map((label) => getComputedStyle(label).marginRight);
    const reset = document.createElement('style');
    reset.textContent = '.rc-text { margin: 0; margin-block-end: 0; margin-block-start: 0; }';
    const previousLook = document.body.getAttribute('data-design-language');

    try {
      const measure = (place: 'prepend' | 'append') => {
        document.head[place](reset);
        document.body.removeAttribute('data-design-language');
        return { classic: read(), ...readPresetStyles(read) };
      };
      const margins = ['4px', '4px', '8px', '8px'];
      const expected = {
        classic: margins,
        designLanguageLight: margins,
        designLanguageDark: margins,
        defaultLookLight: margins,
        defaultLookDark: margins,
      };
      expect({ resetFirst: measure('prepend'), resetLast: measure('append') }).toEqual({
        resetFirst: expected,
        resetLast: expected,
      });
    } finally {
      reset.remove();
      if (previousLook !== null) document.body.setAttribute('data-design-language', previousLook);
    }
  },
};

export const HostlessReviewPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="review-paint">
      <ReviewCard item={mockReviewLowRating} canReply={false} />
      <ReviewCard item={mockReviewNeutral} canReply={false} />
      <ReviewCard item={mockReview} canReply={false} />
      <ReviewCard item={mockReview} canReply={false} theme="minimal" />
      <ReviewCardSkeleton testId="review-loading" />
      <ReviewCardSkeleton testId="review-loading-embedded" insideSurfaceCard />
    </div>
  ),
  play: ({ canvasElement }) => {
    const wrapper = within(canvasElement).getByTestId('review-paint');
    const canvas = within(wrapper);
    const cards = [...wrapper.querySelectorAll(`.${styles.cardContainer}`)];
    const header = wrapper.querySelector(`.${headerStyles.header}`)!;
    const loading = canvas.getByTestId('review-loading');
    const embedded = canvas.getByTestId('review-loading-embedded');
    const read = () => ({
      bars: cards.map((card) => getComputedStyle(card).boxShadow),
      surfaces: [header, loading, embedded].map((node) => getComputedStyle(node).backgroundColor),
      skeletonShadows: [loading, embedded].map((node) => getComputedStyle(node).boxShadow),
    });
    // the loading card has the frame of the card it stands for
    const frame = (node: Element) => [getComputedStyle(node).boxShadow, getComputedStyle(node).borderRadius];
    for (const [loaded, placeholder] of Object.values(readPresetStyles(() => [cards[0].parentElement!, loading].map(frame)))) {
      expect(placeholder).toEqual(loaded);
    }
    const paint = readPresetStyles(read);
    for (const [actual, surface] of [[paint.defaultLookLight, 'oklch(1 0 0)'], [paint.defaultLookDark, 'oklch(0.205 0 0)']] as const) {
      expect(actual.surfaces).toEqual([surface, surface, 'rgba(0, 0, 0, 0)']);
      expect(actual.bars.slice(0, 3).every((bar) => bar !== 'none')).toBe(true);
      expect(new Set(actual.bars.slice(0, 3)).size).toBe(3);
      expect(actual.bars[3]).toBe('none');
      expect(actual.skeletonShadows[0]).not.toBe('none');
      expect(actual.skeletonShadows[1]).toBe('none');
    }

    for (const [name, value] of Object.entries({
      '--fn-bg-surface': '#123456', '--fn-shadow-rgb': '99, 88, 77', '--e500': '#234567', '--w500': '#345678', '--s500': '#456789',
    })) wrapper.style.setProperty(name, value);
    const hosted = readPresetStyles(() => {
      const { bars, surfaces } = read();
      return { bars, surfaces };
    });
    expect(hosted.defaultLookLight).toEqual(hosted.designLanguageLight);
    expect(hosted.defaultLookDark).toEqual(hosted.designLanguageDark);
  },
};

export const ExcludedReviewSurfaces: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div data-testid="reviews">
      <ReviewCard item={mockReview} canReply={false} theme="compact" />
      <ReviewCard item={mockReview} canReply={false} theme="no-border" />
      <ReviewCard item={mockReview} canReply={false} theme="minimal" />
      <ReviewCard item={mockReview} canReply={false} insideSurfaceCard />
      <span data-role="surface" style={{ backgroundColor: 'var(--vgk-role-surface)', borderColor: 'var(--vgk-role-line)', boxShadow: 'var(--vgk-role-sh-card)' }} />
    </div>
  ),
  play: ({ canvasElement }) => {
    const review = within(canvasElement).getByTestId('reviews');
    const cards = [...review.querySelectorAll(`.${styles.card}`)];
    const read = () => {
      const [compact, borderless, minimal, embedded] = cards.map((card) => getComputedStyle(card));
      const surface = getComputedStyle(review.querySelector('[data-role="surface"]')!);
      return {
        actual: [compact.backgroundColor, compact.boxShadow, borderless.backgroundColor, borderless.boxShadow,
          minimal.backgroundColor, minimal.borderTopColor, minimal.boxShadow, embedded.backgroundColor, embedded.boxShadow],
        expected: [surface.backgroundColor, surface.boxShadow, surface.backgroundColor, 'none',
          surface.backgroundColor, surface.borderTopColor, 'none', 'rgba(0, 0, 0, 0)', 'none'],
      };
    };
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.actual).toEqual(defaultLookLight.expected);
    expect.soft(defaultLookDark.actual).toEqual(defaultLookDark.expected);
  },
};

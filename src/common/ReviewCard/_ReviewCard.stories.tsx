import { ConfirmModal } from '@vanguard/StandardModals/ConfirmModal/ConfirmModal';
import { ReviewCard } from './ReviewCard';
import { Story } from './stories/_ReviewCard.default';
import { Compact as _Compact } from './stories/Compact.story';
import { Default as _Default } from './stories/Default.story';
import { DesignLanguageQuietActions as _DesignLanguageQuietActions } from './stories/DesignLanguageQuietActions.story';
import { HiddenReplies as _HiddenReplies } from './stories/HiddenReplies.story';
import { LowRating as _LowRating } from './stories/LowRating.story';
import { MinimalTheme as _MinimalTheme } from './stories/MinimalTheme.story';
import { NeutralRating as _NeutralRating } from './stories/NeutralRating.story';
import { NoBorderTheme as _NoBorderTheme } from './stories/NoBorderTheme.story';
import { NoRating as _NoRating } from './stories/NoRating.story';
import { OnPageSurface as _OnPageSurface } from './stories/OnPageSurface.story';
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
export const DesignLanguageQuietActions: Story = { ..._DesignLanguageQuietActions };

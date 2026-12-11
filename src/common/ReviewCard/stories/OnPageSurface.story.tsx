import { ReviewCard } from '../ReviewCard';
import { mockReview, Story } from './_ReviewCard.default';

export default {};

/**
 * The card rendered on the APP PAGE SURFACE (`var(--fn-bg)`) — the same background the chat / Reputation reviews
 * page gives it. This is the state that exposes issue #3: in LIGHT mode `--fn-bg` (page) and `--fn-bg-surface`
 * (card) both resolve to white, so the white card on the white surface has no visible edge — only a near-invisible
 * shadow — and reads flat. In DARK mode the two tokens differ (#070d1a vs #142133), so the card separates.
 *
 * Verify with the toolbar Scheme switcher: Light = flat/edgeless (the bug), Dark = clearly separated. After the
 * fix (a `--fn-brd-gl` border on `.card`) the card edge is visible in Light too.
 */
export const OnPageSurface: Story = {
  args: {
    item: mockReview,
    hideReplies: false,
    theme: 'default',
    shortenTextTo: 125,
  },
  render: (args) => (
    <div style={{ background: 'var(--fn-bg)', padding: 32, minHeight: 360, width: '100%' }}>
      <ReviewCard {...args} />
    </div>
  ),
};

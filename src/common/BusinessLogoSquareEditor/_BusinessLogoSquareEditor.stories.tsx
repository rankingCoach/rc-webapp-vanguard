import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { BusinessLogoSquareEditor } from './BusinessLogoSquareEditor';
import { Story } from './stories/_BusinessLogoSquareEditor.default';
import { ReplacingExistingLogo as _ReplacingExistingLogo } from './stories/ReplacingExistingLogo.story';
import { SquareSource as _SquareSource } from './stories/SquareSource.story';
import { TallSource as _TallSource } from './stories/TallSource.story';
import { VectorSource as _VectorSource } from './stories/VectorSource.story';
import { WideWordmark as _WideWordmark } from './stories/WideWordmark.story';

export default {
  ...SbDecorator({
    title: 'common/BusinessLogoSquareEditor',
    component: BusinessLogoSquareEditor,
    // The editor is a panel inside a modal, not a page — capped so the two columns read as they will.
    opts: { withRedux: true, maxWidth: '1000px' },
  }),
};

export const WideWordmark: Story = { ..._WideWordmark };
export const SquareSource: Story = { ..._SquareSource };
export const TallSource: Story = { ..._TallSource };
export const VectorSource: Story = { ..._VectorSource };
export const ReplacingExistingLogo: Story = { ..._ReplacingExistingLogo };

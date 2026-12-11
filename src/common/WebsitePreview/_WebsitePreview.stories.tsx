import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Story } from './stories/_WebsitePreview.default';
import { Default as _Default } from './stories/Default.story';
import { HandshakeFailed as _HandshakeFailed } from './stories/HandshakeFailed.story';
import { MobileScreenSize as _MobileScreenSize } from './stories/MobileScreenSize.story';
import { SelectionBar as _SelectionBar } from './stories/SelectionBar.story';
import { WithControls as _WithControls } from './stories/WithControls.story';
import { WebsitePreview } from './WebsitePreview';

export default {
  ...SbDecorator({ title: 'common/WebsitePreview', component: WebsitePreview }),
};

export const Default: Story = { ..._Default };
export const WithControls: Story = { ..._WithControls };
export const SelectionBar: Story = { ..._SelectionBar };
export const HandshakeFailed: Story = { ..._HandshakeFailed };
export const MobileScreenSize: Story = { ..._MobileScreenSize };

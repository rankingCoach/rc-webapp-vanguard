import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button } from '@vanguard/Button/Button';
import { Story } from './stories/_ErrorModal.default';
import { Default as _Default, WithErrorCodes as _WithErrorCodes } from './stories/ErrorDialog.story';

export const Default: Story = { ..._Default };
export const WithErrorCodes: Story = { ..._WithErrorCodes };

export default {
  ...SbDecorator({
    title: 'Vanguard/ErrorModal',
    component: Button,
    opts: {},
  }),
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent, within } from 'storybook/test';
import { FBAnsIGConnectModal } from './FBAndIGConnectModal';

const meta = {
  title: 'Components/FBAndIGConnectModal',
  component: FBAnsIGConnectModal,
  args: { close: fn(), ctaPositive: fn() },
} satisfies Meta<typeof FBAnsIGConnectModal>;
export default meta;
type Story = StoryObj<typeof meta>;

const connection = (designLanguage: boolean, type: 'FBAndIG' | 'IG', theme: 'light' | 'dark'): Story => ({
  globals: { theme },
  args: { type, FBConnectedPage: 'Market Cafe' },
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    if (designLanguage) body.setAttribute('data-design-language', '');
    else body.removeAttribute('data-design-language');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const title = type === 'IG' ? 'Connect your Instagram' : 'Connect your Facebook and Instagram';
    await expect(canvas.getByText(title)).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Connect account' }));
    await expect(args.ctaPositive).toHaveBeenCalled();
  },
});

export const Classic = connection(false, 'FBAndIG', 'light');
export const DesignLanguage = connection(true, 'IG', 'dark');

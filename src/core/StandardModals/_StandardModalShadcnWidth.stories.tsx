import { deviceService } from '@services/device.service';
import type { StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';
import { ConfirmModal } from './ConfirmModal/ConfirmModal';
import { LoadingModal } from './LoadingModal/LoadingModal';

/**
 * Default look (shadcn new-york-v4): Dialog and AlertDialog content are `sm:max-w-lg` = 512px (shadcn-preset.md §1.2
 * item 4). The confirm and loading dialogs cap there; the design-language look keeps its 480px / 360px cards.
 */
export default { title: 'Vanguard/Standard modals/Shadcn width', component: ConfirmModal };

export const DialogWidths: StoryObj<typeof ConfirmModal> = {
  args: { close: () => {} },
  parameters: {
    viewport: { options: { desktop: { name: 'Desktop', styles: { width: '1280px', height: '900px' } } } },
  },
  globals: { viewport: { value: 'desktop', isRotated: false } },
  // the look is on before the dialogs mount, as in an app (the standard card reads it at render)
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = deviceService.clientWidth;
    const previousLook = document.body.getAttribute('data-design-language');
    deviceService.clientWidth = 1280;
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      deviceService.clientWidth = previous;
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
      restoreTheme();
    };
  },
  render: ({ close }) => (
    <>
      <ConfirmModal close={close} headerType="danger" title="Confirm" message="Confirm message" />
      <div data-testid="loading">
        <LoadingModal close={close} title="Loading" message="Please wait" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const confirm = canvasElement.querySelector<HTMLElement>('[data-slot="confirm-modal"] .rc-modal .modal-content')!;
    const loading = canvasElement.querySelector<HTMLElement>('[data-testid="loading"] .rc-modal .modal-content')!;
    await expect.soft(getComputedStyle(confirm).maxWidth).toBe('512px');
    await expect.soft(getComputedStyle(loading).maxWidth).toBe('512px');
    // the design-language look keeps its cards
    document.body.setAttribute('data-design-language', '');
    await waitFor(() => expect(getComputedStyle(confirm).maxWidth).toBe('480px'));
    await expect(getComputedStyle(loading).maxWidth).toBe('360px');
  },
};

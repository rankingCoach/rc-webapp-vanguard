import { deviceService } from '@services/device.service';
import type { StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { ConfirmModal } from './ConfirmModal/ConfirmModal';
import { ErrorModal } from './ErrorModal/ErrorModal';
import { LoadingModal } from './LoadingModal/LoadingModal';
import { SuccessModal } from './SuccessModal/SuccessModal';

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
    document.body.setAttribute('data-design-language', 'default');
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

const resultDialogs = (scheme: 'light' | 'dark'): StoryObj<typeof ConfirmModal> => ({
  ...DialogWidths,
  globals: { ...DialogWidths.globals, theme: scheme },
  render: ({ close }) => (
    <>
      <div data-testid="error-dialog">
        <ErrorModal close={close} fullscreen={false} title="Error" message="Error description" source="storybook" />
      </div>
      <div data-testid="specified-width">
        <ErrorModal close={close} fullscreen={false} title="Error" maxWidth="430px" source="storybook" />
      </div>
      <SuccessModal close={close} fullscreen={false} title="Success" message="Success description" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const error = canvas.getByTestId('error-dialog').querySelector('.modal-content')!;
    const specified = canvas.getByTestId('specified-width').querySelector('.modal-content')!;
    const descriptions = ['Error description', 'Success description'].map((text) => canvas.getByText(text));
    const mutedInk = scheme === 'light' ? 'oklch(0.556 0 0)' : 'oklch(0.708 0 0)';
    const title = canvas.getByText('Success');
    const description = canvas.getByText('Success description');
    const textStart = (element: HTMLElement) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return range.getBoundingClientRect().left;
    };

    expect.soft({
      title: getComputedStyle(title).textAlign,
      message: getComputedStyle(description).textAlign,
      leftEdgeDelta: Math.round(textStart(description) - textStart(title)),
    }).toEqual({ title: 'left', message: 'left', leftEdgeDelta: 0 });


    expect({
      width: getComputedStyle(error).width,
      specified: getComputedStyle(specified).maxWidth,
      descriptions: descriptions.map((description) => {
        const style = getComputedStyle(description);
        return { size: style.fontSize, ink: style.color };
      }),
    }).toEqual({
      width: '512px',
      specified: '430px',
      descriptions: Array(2).fill({ size: '14px', ink: mutedInk }),
    });

    canvasElement.style.setProperty('--fn-fg-light', '#123456');
    try {
      for (const description of descriptions) {
        await expect.soft(getComputedStyle(description).color).toBe('rgb(18, 52, 86)');
      }
    } finally {
      canvasElement.style.removeProperty('--fn-fg-light');
    }

    try {
      for (const look of ['', null]) {
        if (look === null) document.body.removeAttribute('data-design-language');
        else document.body.setAttribute('data-design-language', look);
        await waitFor(() => {
          const description = canvas.getByText('Success description');
          expect(description).toHaveClass('text-intro');
          expect(description.style.color).toBe('');
          expect(getComputedStyle(description).textAlign).toBe('center');
          expect(getComputedStyle(title).textAlign).toBe(look === null ? 'center' : 'left');
        });
      }
    } finally {
      document.body.setAttribute('data-design-language', 'default');
    }
  },
});

export const ResultDialogWidthAndDescriptionsLight = resultDialogs('light');
export const ResultDialogWidthAndDescriptionsDark = resultDialogs('dark');

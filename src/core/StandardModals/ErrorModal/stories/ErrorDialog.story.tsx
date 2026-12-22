import { Button } from '@vanguard/Button/Button';
import { ModalService } from '@vanguard/Modal/ModalService';
import React from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { Story } from './_ErrorModal.default';

const title = 'Your changes were not saved';
const message = 'We could not reach the server. Check your connection and try again.';

/** The dialog stays open after the checks, so the story shows it. */
const errorStory = (errorCodes?: string[]): Story => ({
  beforeEach: async () => {
    ModalService.closeAllModals();
    await waitFor(() => expect(document.querySelector('.rc-modal')).toBeNull());
  },
  render: () => (
    <Button
      onClick={() =>
        ModalService.openErrorModal({
          source: 'storybook',
          title,
          message,
          errorCodes,
          ctaPositive: { text: 'Close', cta: () => ModalService.closeErrorModal() },
        })
      }
    >
      Open modal
    </Button>
  ),
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open modal' }));
    const text = await screen.findByText(message);
    const dialog = text.closest<HTMLElement>('.modal-content')!;

    // 480px wide, and 16px free on both sides of a screen that is too narrow for it
    await waitFor(() => expect(dialog.offsetWidth).toBe(Math.min(480, window.innerWidth - 32)));
    // the red icon of the header says "error", so the animated picture is hidden
    await expect(dialog.querySelector('.modal-header')).toHaveAttribute('data-type', 'danger');
    await expect(text.parentElement!.querySelector('img')).toHaveStyle({ display: 'none' });

    const content = text.parentElement!.getBoundingClientRect();
    await expect(text).toHaveStyle({ fontSize: '14px', lineHeight: '21px', fontWeight: '400', textAlign: 'left' });
    await expect(Math.round(text.getBoundingClientRect().left)).toBe(Math.round(content.left));

    if (errorCodes) {
      const codes = screen.getByText(errorCodes.join(', '));
      await expect(codes).toHaveStyle({ fontSize: '12px', lineHeight: '16px', textAlign: 'left' });
      await expect(Math.round(codes.getBoundingClientRect().left)).toBe(Math.round(content.left));
      await expect(codes.getBoundingClientRect().top).toBeGreaterThan(text.getBoundingClientRect().bottom);
    } else {
      await expect(text.parentElement!.querySelectorAll('.rc-text')).toHaveLength(1);
    }
  },
});

export const Default = errorStory();
export const WithErrorCodes = errorStory(['CONNECTION_LOST', 'SAVE_FAILED']);

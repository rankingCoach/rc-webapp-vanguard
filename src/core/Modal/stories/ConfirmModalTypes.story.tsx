import { Button } from '@vanguard/Button/Button';
import React from 'react';
import { expect, screen, userEvent, waitFor, within } from 'storybook/test';
import { ModalService } from '../ModalService';
import { Story } from './_ModalService.default';

type ConfirmType = 'warn' | 'danger' | 'info' | 'success';

const content: Record<ConfirmType, { title: string; message: string; positive: string; token: string }> = {
  warn: {
    title: 'Unsaved changes',
    message: 'You have changes that are not saved. Leave this page anyway?',
    positive: 'Leave page',
    token: '--w500',
  },
  danger: {
    title: 'Delete report',
    message: 'This report will be deleted for good. Delete it?',
    positive: 'Delete',
    token: '--e500',
  },
  info: {
    title: 'New feature',
    message: 'You can now plan posts for several locations at once. Try it?',
    positive: 'Try it',
    token: '--p500',
  },
  success: {
    title: 'Post published',
    message: 'Your post is live. Do you want to view it?',
    positive: 'View post',
    token: '--s500',
  },
};

const tokenColour = (token: string) => {
  const probe = document.createElement('span');
  probe.style.color = `var(${token})`;
  document.body.append(probe);
  const { color } = getComputedStyle(probe);
  probe.remove();
  return color;
};

/** The dialog stays open after the checks, so the story shows it. */
const confirmStory = (type: ConfirmType): Story => {
  const { title, message, positive, token } = content[type];

  return {
    beforeEach: async () => {
      ModalService.closeAllModals();
      await waitFor(() => expect(document.querySelector('.rc-modal')).toBeNull());
    },
    render: () => (
      <Button
        onClick={() =>
          ModalService.openConfirmModal({
            closeFn: () => {},
            title,
            message,
            positiveCtaText: positive,
            negativeCtaText: 'Cancel',
            headerType: type,
          })
        }
      >
        Open modal
      </Button>
    ),
    play: async ({ canvasElement }) => {
      await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open modal' }));
      await expect(await screen.findByText(message)).toBeInTheDocument();

      const header = document.querySelector<HTMLElement>('.confirm-modal .modal-header')!;
      const disc = header.querySelector<HTMLElement>('.modal-header-icon-container')!;
      // read up front: the probe changes the page, which would restart a waitFor around it for ever
      const typeColour = tokenColour(token);
      const primaryColour = tokenColour('--p500');
      await expect(header).toHaveAttribute('data-type', type);
      // the type shows as an icon in its colour on a tinted disc, not as a line on top of the dialog
      await waitFor(() => expect(getComputedStyle(disc).color).toBe(typeColour));
      await expect(getComputedStyle(disc).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
      await expect(getComputedStyle(header).borderTopWidth).toBe('0px');
      // the confirm button keeps the primary colour for every type, danger included
      const confirm = screen.getByRole('button', { name: positive });
      await waitFor(() => expect(getComputedStyle(confirm).backgroundColor).toBe(primaryColour));
    },
  };
};

export const ConfirmWarning = confirmStory('warn');
export const ConfirmDanger = confirmStory('danger');
export const ConfirmInfo = confirmStory('info');
export const ConfirmSuccess = confirmStory('success');

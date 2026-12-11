// @vitest-environment jsdom

import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FileDropOverlay } from './FileDropOverlay';

const pressEscape = () => fireEvent.keyDown(document, { key: 'Escape' });

describe('FileDropOverlay', () => {
  it('closes only the last-opened dialog on Escape, then the one beneath it', () => {
    const closeUploadStage = vi.fn();
    const closeChatDialog = vi.fn();
    const { rerender } = render(
      <>
        <FileDropOverlay
          isShown
          isDialog
          layer="belowAdoPageComposer"
          title={'Upload stage'}
          onEscape={closeUploadStage}
          testId="upload-stage"
        />
        <FileDropOverlay
          isShown
          isDialog
          layer="aboveAdoWindows"
          title={'Add files to your message'}
          onEscape={closeChatDialog}
          testId="chat-dialog"
        />
      </>,
    );

    pressEscape();
    expect(closeChatDialog).toHaveBeenCalledTimes(1);
    expect(closeUploadStage).not.toHaveBeenCalled();

    rerender(
      <>
        <FileDropOverlay
          isShown
          isDialog
          layer="belowAdoPageComposer"
          title={'Upload stage'}
          onEscape={closeUploadStage}
          testId="upload-stage"
        />
        <FileDropOverlay
          isShown={false}
          isDialog
          layer="aboveAdoWindows"
          title={'Add files to your message'}
          onEscape={closeChatDialog}
          testId="chat-dialog"
        />
      </>,
    );

    pressEscape();
    expect(closeUploadStage).toHaveBeenCalledTimes(1);
    expect(closeChatDialog).toHaveBeenCalledTimes(1);
  });

  it('leaves Escape to the page while no dialog is open', () => {
    const closeDragHint = vi.fn();
    const escapeReachedThePage = vi.fn();
    document.addEventListener('keydown', escapeReachedThePage);
    render(
      <FileDropOverlay
        isShown
        layer="aboveAdoWindows"
        title={'Drop your files here'}
        onEscape={closeDragHint}
        testId="drag-hint"
      />,
    );

    pressEscape();
    document.removeEventListener('keydown', escapeReachedThePage);
    expect(closeDragHint).not.toHaveBeenCalled();
    expect(escapeReachedThePage).toHaveBeenCalledTimes(1);
  });
});

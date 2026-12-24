// @vitest-environment jsdom

import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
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

  it.each(['impersonal', 'personal'] as const)('labels the dialog in the %s wording', (writingStyle) => {
    const hostWindow = window as unknown as {
      TranslationsData?: Record<string, string>;
      translationsWritingStyle?: 'personal' | 'impersonal';
    };
    hostWindow.TranslationsData = {
      'Upload stage': 'Upload stage (personal)',
      'Upload stage_impersonal': 'Upload stage (impersonal)',
    };
    hostWindow.translationsWritingStyle = writingStyle;
    onTestFinished(() => {
      delete hostWindow.TranslationsData;
      delete hostWindow.translationsWritingStyle;
    });

    const { getByTestId } = render(
      <FileDropOverlay isShown isDialog layer="belowAdoPageComposer" title={'Upload stage'} testId="stage" />,
    );

    expect(getByTestId('stage')).toHaveAttribute('aria-label', `Upload stage (${writingStyle})`);
  });
});

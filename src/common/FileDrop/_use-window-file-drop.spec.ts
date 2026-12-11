// @vitest-environment jsdom

import { act, renderHook } from '@testing-library/react';
import { snackbarService } from '@vanguard/SnackbarRoot';
import { describe, expect, it, vi } from 'vitest';
import { useTopmostWindowFileDropTarget, useWindowFileDrop, WindowFileDropTarget } from './use-window-file-drop';

const IMAGE_DROP_TARGET: WindowFileDropTarget = {
  label: 'Upload them to your Media Library',
  fileConditions: { acceptedContentTypes: ['image/*'], acceptedFileTypesLabel: 'images' },
};

/** Dispatches a drag event on the window carrying the given dataTransfer stand-in. */
const dispatchWindowDragEvent = (eventName: string, dataTransfer: { types: string[]; files?: File[] }) => {
  const dragEvent = new Event(eventName, { bubbles: true, cancelable: true });
  Object.defineProperty(dragEvent, 'dataTransfer', { value: { files: [], dropEffect: 'none', ...dataTransfer } });
  act(() => {
    window.dispatchEvent(dragEvent);
  });
  return dragEvent;
};

const FILE_DRAG = { types: ['Files'] };
const TEXT_DRAG = { types: ['text/plain'] };

describe('useWindowFileDrop', () => {
  it('activates while files are dragged over the window', () => {
    const { result } = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));

    expect(result.current.isFileDragActive).toBe(false);
    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    expect(result.current.isFileDragActive).toBe(true);
  });

  it('ignores a drag that carries no files', () => {
    const onFilesDropped = vi.fn();
    const { result } = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped }));

    dispatchWindowDragEvent('dragenter', TEXT_DRAG);
    expect(result.current.isFileDragActive).toBe(false);

    dispatchWindowDragEvent('drop', TEXT_DRAG);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('stays active while the drag crosses elements inside the window', () => {
    const { result } = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));

    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    dispatchWindowDragEvent('dragleave', FILE_DRAG);
    expect(result.current.isFileDragActive).toBe(true);

    dispatchWindowDragEvent('dragleave', FILE_DRAG);
    expect(result.current.isFileDragActive).toBe(false);
  });

  it('takes the drop over from the browser and hands the files up', () => {
    const onFilesDropped = vi.fn();
    const droppedFile = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const { result } = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped }));

    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    const dragOverEvent = dispatchWindowDragEvent('dragover', FILE_DRAG);
    const dropEvent = dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedFile] });

    expect(dragOverEvent.defaultPrevented).toBe(true);
    expect(dropEvent.defaultPrevented).toBe(true);
    expect(onFilesDropped).toHaveBeenCalledWith([droppedFile]);
    expect(result.current.isFileDragActive).toBe(false);
  });

  it('refuses the files of a refusing host above the others, and keeps the browser from opening them', () => {
    const onFilesDroppedBelow = vi.fn();
    const onFilesDroppedOnRefusingHost = vi.fn();
    const droppedFile = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: onFilesDroppedBelow }));
    renderHook(() =>
      useWindowFileDrop({ target: { label: '', refusesFiles: true }, onFilesDropped: onFilesDroppedOnRefusingHost }),
    );

    const dragOverEvent = dispatchWindowDragEvent('dragover', FILE_DRAG);
    const dropEvent = dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedFile] });

    expect(dragOverEvent.defaultPrevented).toBe(true);
    expect((dragOverEvent as DragEvent).dataTransfer?.dropEffect).toBe('none');
    expect(dropEvent.defaultPrevented).toBe(true);
    expect(onFilesDroppedOnRefusingHost).not.toHaveBeenCalled();
    expect(onFilesDroppedBelow).not.toHaveBeenCalled();
  });

  it('hands a drag and its drop to the last-mounted host only', () => {
    const onFilesDroppedOnPage = vi.fn();
    const onFilesDroppedOnModal = vi.fn();
    const droppedFile = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const page = renderHook(() =>
      useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: onFilesDroppedOnPage }),
    );
    const modal = renderHook(() =>
      useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: onFilesDroppedOnModal }),
    );

    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    expect(modal.result.current.isFileDragActive).toBe(true);
    expect(page.result.current.isFileDragActive).toBe(false);

    dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedFile] });
    expect(onFilesDroppedOnModal).toHaveBeenCalledWith([droppedFile]);
    expect(onFilesDroppedOnPage).not.toHaveBeenCalled();
  });

  it('gives the drops back to the host below once the one on top unmounts', () => {
    const onFilesDroppedOnPage = vi.fn();
    const onFilesDroppedOnModal = vi.fn();
    const droppedFile = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: onFilesDroppedOnPage }));
    const modal = renderHook(() =>
      useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: onFilesDroppedOnModal }),
    );

    modal.unmount();
    dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedFile] });

    expect(onFilesDroppedOnPage).toHaveBeenCalledWith([droppedFile]);
    expect(onFilesDroppedOnModal).not.toHaveBeenCalled();
  });

  it('drops the drop hint of the host it takes the drag over from', () => {
    const page = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));

    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    expect(page.result.current.isFileDragActive).toBe(true);

    const modal = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));
    expect(page.result.current.isFileDragActive).toBe(false);
    expect(modal.result.current.isFileDragActive).toBe(false);
  });

  it("reports the topmost host's target, until the last host unmounts", () => {
    const stageTarget: WindowFileDropTarget = { ...IMAGE_DROP_TARGET, label: 'Add them to the upload' };
    const topmostTarget = renderHook(() => useTopmostWindowFileDropTarget());
    expect(topmostTarget.result.current).toBeNull();

    const page = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));
    expect(topmostTarget.result.current).toBe(IMAGE_DROP_TARGET);
    const stage = renderHook(() => useWindowFileDrop({ target: stageTarget, onFilesDropped: vi.fn() }));
    expect(topmostTarget.result.current).toBe(stageTarget);

    act(() => stage.unmount());
    expect(topmostTarget.result.current).toBe(IMAGE_DROP_TARGET);
    act(() => page.unmount());
    expect(topmostTarget.result.current).toBeNull();
  });

  it('hands up only the files the target takes and counts the others in one toast', () => {
    const openErrorSnackbar = vi.spyOn(snackbarService, 'openErrorSnackbar').mockImplementation(() => {});
    const onFilesDropped = vi.fn();
    const droppedImage = new File(['bytes'], 'photo.jpg', { type: 'image/jpeg' });
    const droppedDocument = new File(['%PDF'], 'menu.pdf', { type: 'application/pdf' });
    const page = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped }));

    dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedImage, droppedDocument] });

    expect(onFilesDropped).toHaveBeenCalledWith([droppedImage]);
    expect(openErrorSnackbar).toHaveBeenCalledTimes(1);
    expect(openErrorSnackbar.mock.calls[0][0]).toContain("1 file wasn't added.");

    onFilesDropped.mockClear();
    dispatchWindowDragEvent('drop', { types: ['Files'], files: [droppedDocument] });
    expect(onFilesDropped).not.toHaveBeenCalled();

    act(() => page.unmount());
    openErrorSnackbar.mockRestore();
  });

  it('stops listening once the page unmounts', () => {
    const onFilesDropped = vi.fn();
    const { unmount } = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped }));

    unmount();
    const dropEvent = dispatchWindowDragEvent('drop', { types: ['Files'], files: [] });

    expect(dropEvent.defaultPrevented).toBe(false);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('hands over every dropped file when the target names no conditions', () => {
    const onFilesDropped = vi.fn();
    renderHook(() => useWindowFileDrop({ target: { label: 'Upload them' }, onFilesDropped }));
    const notes = new File(['x'], 'notes.md', { type: '' });

    dispatchWindowDragEvent('drop', { ...FILE_DRAG, files: [notes] });

    expect(onFilesDropped).toHaveBeenCalledWith([notes]);
  });

  it('hands a drop that carries a folder to a host that takes folders, past its file conditions', () => {
    const onFilesDropped = vi.fn();
    const onFoldersDropped = vi.fn();
    renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped, onFoldersDropped }));
    const folderItems = [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }];

    const dropEvent = dispatchWindowDragEvent('drop', {
      ...FILE_DRAG,
      files: [new File([], 'Photos')],
      items: folderItems,
    } as never);

    expect(dropEvent.defaultPrevented).toBe(true);
    expect(onFoldersDropped).toHaveBeenCalledTimes(1);
    expect(onFoldersDropped.mock.calls[0][0].items).toBe(folderItems);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('is no host while it is not enabled', () => {
    const onFilesDropped = vi.fn();
    const { result } = renderHook(() =>
      useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped, enabled: false }),
    );
    const topmostTarget = renderHook(() => useTopmostWindowFileDropTarget());

    dispatchWindowDragEvent('dragenter', FILE_DRAG);
    dispatchWindowDragEvent('drop', { ...FILE_DRAG, files: [new File(['x'], 'a.png', { type: 'image/png' })] });

    expect(result.current.isFileDragActive).toBe(false);
    expect(onFilesDropped).not.toHaveBeenCalled();
    expect(topmostTarget.result.current).toBeNull();
  });

  it("tells a host whether the window's drops come to it: only the last mounted one", () => {
    const input = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));
    expect(input.result.current.isTopmostHost).toBe(true);

    const dialog = renderHook(() => useWindowFileDrop({ target: IMAGE_DROP_TARGET, onFilesDropped: vi.fn() }));
    expect(input.result.current.isTopmostHost).toBe(false);
    expect(dialog.result.current.isTopmostHost).toBe(true);

    act(() => dialog.unmount());
    expect(input.result.current.isTopmostHost).toBe(true);
  });
});

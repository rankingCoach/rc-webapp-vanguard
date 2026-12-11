// @vitest-environment jsdom

import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FILE_DRAG_HEARTBEAT_TIMEOUT_MS, useFileDropZone } from './use-file-drop-zone';

const DropZoneHarness = (props: {
  onFilesDropped: (droppedFiles: File[]) => void;
  onFoldersDropped?: (dataTransfer: DataTransfer) => void;
  disabled?: boolean;
}) => {
  const { fileDragPosition, dropZoneHandlers } = useFileDropZone(props);
  return (
    <div>
      <div data-testid="drop-zone" data-file-drag-position={fileDragPosition} {...dropZoneHandlers}>
        <span data-testid="drop-zone-child" />
      </div>
      <span data-testid="outside-the-drop-zone" />
    </div>
  );
};

const fileDrag = (files: File[] = []) => ({ dataTransfer: { types: ['Files'], files } });
const TEXT_DRAG = { dataTransfer: { types: ['text/plain'], files: [] } };
/** A drop of one folder: the browser lists it as a file, its item is a directory entry. */
const folderDrop = () => ({
  dataTransfer: {
    types: ['Files'],
    files: [new File([], 'Photos')],
    items: [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: true }) }],
  },
});
const buildImageFile = (fileName: string) => new File(['bytes'], fileName, { type: 'image/png' });

const fileDragPositionOfTheZone = () => screen.getByTestId('drop-zone').getAttribute('data-file-drag-position');

describe('useFileDropZone', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('invites while files are dragged elsewhere over the window and turns into the target over the zone', () => {
    render(<DropZoneHarness onFilesDropped={vi.fn()} />);
    expect(fileDragPositionOfTheZone()).toBe('none');

    fireEvent.dragEnter(screen.getByTestId('outside-the-drop-zone'), fileDrag());
    expect(fileDragPositionOfTheZone()).toBe('inWindow');

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), fileDrag());
    expect(fileDragPositionOfTheZone()).toBe('overDropZone');
  });

  it('stays over the zone while the drag crosses elements inside it', () => {
    render(<DropZoneHarness onFilesDropped={vi.fn()} />);

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), fileDrag());
    fireEvent.dragEnter(screen.getByTestId('drop-zone-child'), fileDrag());
    fireEvent.dragLeave(screen.getByTestId('drop-zone'), fileDrag());
    expect(fileDragPositionOfTheZone()).toBe('overDropZone');

    fireEvent.dragLeave(screen.getByTestId('drop-zone-child'), fileDrag());
    expect(fileDragPositionOfTheZone()).toBe('inWindow');
  });

  it('ignores a drag that carries no files', () => {
    const onFilesDropped = vi.fn();
    render(<DropZoneHarness onFilesDropped={onFilesDropped} />);

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), TEXT_DRAG);
    expect(fileDragPositionOfTheZone()).toBe('none');

    const dropEvent = fireEvent.drop(screen.getByTestId('drop-zone'), TEXT_DRAG);
    expect(dropEvent).toBe(true);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('takes the drop from the browser, hands the files up and hides again', () => {
    const onFilesDropped = vi.fn();
    const droppedFiles = [buildImageFile('shop.png'), buildImageFile('team.png')];
    render(<DropZoneHarness onFilesDropped={onFilesDropped} />);

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), fileDrag());
    const dragOverEvent = fileDrag();
    const isDragOverNotCancelled = fireEvent.dragOver(screen.getByTestId('drop-zone'), dragOverEvent);
    const isDropNotCancelled = fireEvent.drop(screen.getByTestId('drop-zone'), fileDrag(droppedFiles));

    expect(isDragOverNotCancelled).toBe(false);
    expect(isDropNotCancelled).toBe(false);
    expect(onFilesDropped).toHaveBeenCalledWith(droppedFiles);
    expect(fileDragPositionOfTheZone()).toBe('none');
  });

  it("hands a drop that carries a folder to a zone that takes folders, with the drop's transfer", () => {
    const onFilesDropped = vi.fn();
    const onFoldersDropped = vi.fn();
    render(<DropZoneHarness onFilesDropped={onFilesDropped} onFoldersDropped={onFoldersDropped} />);

    const drop = folderDrop();
    fireEvent.drop(screen.getByTestId('drop-zone'), drop);

    expect(onFoldersDropped).toHaveBeenCalledTimes(1);
    expect(onFoldersDropped.mock.calls[0][0].items).toBe(drop.dataTransfer.items);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });

  it('a zone that takes no folders gets a folder drop as files, as before; a file drop never goes to the folders', () => {
    const onFilesDropped = vi.fn();
    render(<DropZoneHarness onFilesDropped={onFilesDropped} />);
    fireEvent.drop(screen.getByTestId('drop-zone'), folderDrop());
    expect(onFilesDropped).toHaveBeenCalledTimes(1);

    const onFoldersDropped = vi.fn();
    const droppedFiles = [buildImageFile('shop.png')];
    render(<DropZoneHarness onFilesDropped={vi.fn()} onFoldersDropped={onFoldersDropped} />);
    fireEvent.drop(screen.getAllByTestId('drop-zone')[1], {
      dataTransfer: {
        types: ['Files'],
        files: droppedFiles,
        items: [{ kind: 'file', webkitGetAsEntry: () => ({ isDirectory: false }) }],
      },
    });
    expect(onFoldersDropped).not.toHaveBeenCalled();
  });

  it('a disabled zone takes no folder either', () => {
    const onFoldersDropped = vi.fn();
    render(<DropZoneHarness onFilesDropped={vi.fn()} onFoldersDropped={onFoldersDropped} disabled />);
    fireEvent.drop(screen.getByTestId('drop-zone'), folderDrop());
    expect(onFoldersDropped).not.toHaveBeenCalled();
  });

  it('keeps a drop on the zone from reaching a window-wide drop target beneath', () => {
    const windowDropListener = vi.fn();
    window.addEventListener('drop', windowDropListener);
    render(<DropZoneHarness onFilesDropped={vi.fn()} />);

    fireEvent.drop(screen.getByTestId('drop-zone'), fileDrag([buildImageFile('shop.png')]));
    window.removeEventListener('drop', windowDropListener);

    expect(windowDropListener).not.toHaveBeenCalled();
  });

  it("hides once the drag sends no dragover for longer than the browser's interval", () => {
    vi.useFakeTimers();
    render(<DropZoneHarness onFilesDropped={vi.fn()} />);

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), fileDrag());
    act(() => {
      vi.advanceTimersByTime(FILE_DRAG_HEARTBEAT_TIMEOUT_MS - 100);
    });
    fireEvent.dragOver(screen.getByTestId('drop-zone'), fileDrag());
    act(() => {
      vi.advanceTimersByTime(FILE_DRAG_HEARTBEAT_TIMEOUT_MS - 100);
    });
    expect(fileDragPositionOfTheZone()).toBe('overDropZone');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(fileDragPositionOfTheZone()).toBe('none');
  });

  it('while disabled shows nothing, takes no files and keeps the browser from opening them', () => {
    const onFilesDropped = vi.fn();
    render(<DropZoneHarness onFilesDropped={onFilesDropped} disabled />);

    fireEvent.dragEnter(screen.getByTestId('drop-zone'), fileDrag());
    expect(fileDragPositionOfTheZone()).toBe('none');

    const dragOverEvent = fileDrag();
    fireEvent.dragOver(screen.getByTestId('drop-zone'), dragOverEvent);
    expect((dragOverEvent.dataTransfer as { dropEffect?: string }).dropEffect).toBe('none');

    const isDropNotCancelled = fireEvent.drop(screen.getByTestId('drop-zone'), fileDrag([buildImageFile('shop.png')]));
    expect(isDropNotCancelled).toBe(false);
    expect(onFilesDropped).not.toHaveBeenCalled();
  });
});

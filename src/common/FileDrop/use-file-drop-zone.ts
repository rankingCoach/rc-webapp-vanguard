import { DragEvent as ReactDragEvent, useEffect, useRef, useState } from 'react';
import { dropCarriesFolder } from './drop-carries-folder';

/** Where a file drag stands relative to one drop zone. */
export type FileDragPosition = 'none' | 'inWindow' | 'overDropZone';

const dragCarriesFiles = (dataTransfer: DataTransfer | null): boolean =>
  Array.from(dataTransfer?.types ?? []).includes('Files');

/**
 * The browser fires `dragover` every 350ms (±200ms) for as long as a drag stays over the page, moving or not. A file
 * drag that sent none for longer has left the window, was dropped elsewhere or was cancelled with Escape — the one
 * signal that never miscounts, unlike `dragenter` / `dragleave`, which skip elements removed during the drag.
 */
export const FILE_DRAG_HEARTBEAT_TIMEOUT_MS = 600;

/**
 * File drops on one zone (the host spreads `dropZoneHandlers` on its element). `fileDragPosition` tells the host what
 * to show: `inWindow` while files are dragged anywhere over the window, `overDropZone` while they are over the zone.
 * Drags that carry no files (a text selection, a card dragged inside the chat) are left alone.
 *
 * The zone may be several elements that share the handlers (the page composer: its input and the whole-window overlay
 * beside it); the drag is over the zone while it is over any of them. None of them may contain another one, in the
 * React tree as well (a portal's events reach its React parents), or a drag over the inner one counts twice.
 *
 * Every file drag over the element is claimed and stops there: the zone under the pointer takes the files, an outer zone
 * around it and the window's own taker (`useWindowFileDrop`) neither take the drop nor count the drag as over
 * themselves. A disabled zone still claims
 * the drag, with the "no drop" cursor: a file let go over it is neither added nor opened by the browser in place of
 * the app.
 *
 * A zone that takes folders sets `onFoldersDropped`: a drop that carries a folder goes there instead of
 * `onFilesDropped`, with the drop's whole transfer, which the handler reads before it returns (`readTransferredFiles`).
 * Without it a folder arrives in `onFilesDropped` as the browser lists it.
 */
export const useFileDropZone = (args: {
  onFilesDropped: (droppedFiles: File[]) => void;
  onFoldersDropped?: (dataTransfer: DataTransfer) => void;
  disabled?: boolean;
}) => {
  const { onFilesDropped, onFoldersDropped, disabled = false } = args;
  const [isFileDragInWindow, setIsFileDragInWindow] = useState(false);
  const [isFileDragOverDropZone, setIsFileDragOverDropZone] = useState(false);
  // dragenter / dragleave fire again for every element the drag crosses inside the zone: the drag is over the zone
  // while more of them have been entered than left.
  const enteredElementCountRef = useRef(0);

  // Holds the current callback so the drop handler never calls a stale one.
  const onFilesDroppedRef = useRef(onFilesDropped);
  onFilesDroppedRef.current = onFilesDropped;
  const onFoldersDroppedRef = useRef(onFoldersDropped);
  onFoldersDroppedRef.current = onFoldersDropped;

  // Capture phase on the window: sees every file drag before any element (this zone included) stops it.
  useEffect(() => {
    let heartbeatTimeoutId: number | undefined;
    const endFileDrag = () => {
      window.clearTimeout(heartbeatTimeoutId);
      enteredElementCountRef.current = 0;
      setIsFileDragOverDropZone(false);
      setIsFileDragInWindow(false);
    };
    const keepFileDragAlive = (event: DragEvent) => {
      if (!dragCarriesFiles(event.dataTransfer)) return;
      setIsFileDragInWindow(true);
      window.clearTimeout(heartbeatTimeoutId);
      heartbeatTimeoutId = window.setTimeout(endFileDrag, FILE_DRAG_HEARTBEAT_TIMEOUT_MS);
    };
    window.addEventListener('dragenter', keepFileDragAlive, true);
    window.addEventListener('dragover', keepFileDragAlive, true);
    window.addEventListener('drop', endFileDrag, true);
    return () => {
      window.clearTimeout(heartbeatTimeoutId);
      window.removeEventListener('dragenter', keepFileDragAlive, true);
      window.removeEventListener('dragover', keepFileDragAlive, true);
      window.removeEventListener('drop', endFileDrag, true);
    };
  }, []);

  const dropZoneHandlers = {
    onDragEnter: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragCarriesFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      enteredElementCountRef.current += 1;
      setIsFileDragOverDropZone(true);
    },
    onDragOver: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragCarriesFiles(event.dataTransfer)) return;
      // Claiming the drag is what makes the browser fire `drop` here instead of opening the file in the tab.
      event.preventDefault();
      event.stopPropagation();
      event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
      // A drag held over the zone is over it, whatever the count says: a missed `dragenter`, or a heartbeat that ran
      // late on a busy page and ended the drag, must not leave the zone looking left while the files are still on it.
      if (enteredElementCountRef.current === 0) {
        enteredElementCountRef.current = 1;
        setIsFileDragOverDropZone(true);
      }
    },
    onDragLeave: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragCarriesFiles(event.dataTransfer)) return;
      event.stopPropagation();
      enteredElementCountRef.current = Math.max(0, enteredElementCountRef.current - 1);
      if (enteredElementCountRef.current === 0) setIsFileDragOverDropZone(false);
    },
    onDrop: (event: ReactDragEvent<HTMLElement>) => {
      if (!dragCarriesFiles(event.dataTransfer)) return;
      event.preventDefault();
      event.stopPropagation();
      enteredElementCountRef.current = 0;
      setIsFileDragOverDropZone(false);
      if (disabled) return;
      if (onFoldersDroppedRef.current && dropCarriesFolder(event.dataTransfer)) {
        onFoldersDroppedRef.current(event.dataTransfer);
        return;
      }
      const droppedFiles = Array.from(event.dataTransfer.files);
      if (!droppedFiles.length) return;
      onFilesDroppedRef.current(droppedFiles);
    },
  };

  const fileDragPosition: FileDragPosition =
    disabled || !isFileDragInWindow ? 'none' : isFileDragOverDropZone ? 'overDropZone' : 'inWindow';

  return { fileDragPosition, dropZoneHandlers };
};

/** The drag handlers a host spreads on its drop zone's element(s). */
export type FileDropZoneHandlers = ReturnType<typeof useFileDropZone>['dropZoneHandlers'];

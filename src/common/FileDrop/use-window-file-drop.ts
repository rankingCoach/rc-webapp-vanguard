import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { dropCarriesFolder } from './drop-carries-folder';
import { FileDropConditions, openRejectedFilesSnackbar, splitFilesByConditions } from './file-drop-conditions';

/**
 * What the taker of the window's file drops declares: what a drop does there and which files it takes. The window's
 * taker gets the drops no zone under the pointer took (`useFileDropZone`): an Ado input, or a dialog that covers the
 * window while it is open (an upload stage).
 */
export interface WindowFileDropTarget {
  /** What a drop on the window does here, in the customer's words ("Upload them to your Media Library"). */
  label: string;
  /**
   * The files the page takes. The others are named in one toast and never reach `onFilesDropped`. Without it every
   * dropped file is handed over and the host sorts them itself.
   */
  fileConditions?: FileDropConditions;
  /**
   * The window takes no files here (the Ado setup): a drag shows the "no drop" cursor, a drop does nothing and the
   * browser does not open the file in place of the app either.
   */
  refusesFiles?: boolean;
}

const dragCarriesFiles = (event: DragEvent): boolean => Array.from(event.dataTransfer?.types ?? []).includes('Files');

/** One mounted host waiting for file drops on the window. */
type WindowFileDropHost = {
  target: WindowFileDropTarget;
  onFilesDropped: (files: File[]) => void;
  /** The host's taker of a drop that carries a folder (`useWindowFileDrop`'s `onFoldersDropped`); none = files only. */
  onFoldersDroppedRef: { current: ((dataTransfer: DataTransfer) => void) | undefined };
  setIsFileDragActive: (isFileDragActive: boolean) => void;
};

/**
 * Every mounted host, in mount order — the LAST one gets the window's file drags, and the ones below
 * it neither see the drag nor the drop. That is what lets the upload stage take drops over from the
 * Media Library page underneath it while it is open, and hand them back when it closes, without the
 * two having to know about each other.
 */
const windowFileDropHosts: WindowFileDropHost[] = [];

const topmostHost = (): WindowFileDropHost | undefined => windowFileDropHosts[windowFileDropHosts.length - 1];

// Told whenever a host mounts, unmounts or changes its target (`useTopmostWindowFileDropTarget`).
const topmostHostListeners = new Set<() => void>();

const notifyTopmostHostListeners = () => {
  for (const listener of topmostHostListeners) {
    listener();
  }
};

const subscribeToTopmostHost = (listener: () => void) => {
  topmostHostListeners.add(listener);
  return () => topmostHostListeners.delete(listener);
};

const getTopmostHostTarget = (): WindowFileDropTarget | null => topmostHost()?.target ?? null;

// dragenter / dragleave fire again for every element the drag crosses, so count the pairs: the drag
// has left the window only once the counter is back at zero.
let enteredElementCount = 0;

const handleDragEnter = (event: DragEvent) => {
  if (!dragCarriesFiles(event)) {
    return;
  }
  enteredElementCount += 1;
  topmostHost()?.setIsFileDragActive(true);
};

const handleDragOver = (event: DragEvent) => {
  if (!dragCarriesFiles(event)) {
    return;
  }
  // Claiming the drag as a copy target is what makes the browser fire `drop` at all.
  event.preventDefault();
  if (event.dataTransfer) {
    event.dataTransfer.dropEffect = topmostHost()?.target.refusesFiles ? 'none' : 'copy';
  }
};

const handleDragLeave = (event: DragEvent) => {
  if (!dragCarriesFiles(event)) {
    return;
  }
  enteredElementCount = Math.max(0, enteredElementCount - 1);
  if (enteredElementCount === 0) {
    topmostHost()?.setIsFileDragActive(false);
  }
};

const handleDrop = (event: DragEvent) => {
  if (!dragCarriesFiles(event)) {
    return;
  }
  event.preventDefault();
  enteredElementCount = 0;
  const host = topmostHost();
  if (!host) {
    return;
  }
  host.setIsFileDragActive(false);
  if (host.target.refusesFiles) {
    return;
  }
  const onFoldersDropped = host.onFoldersDroppedRef.current;
  if (onFoldersDropped && event.dataTransfer && dropCarriesFolder(event.dataTransfer)) {
    onFoldersDropped(event.dataTransfer);
    return;
  }
  const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
  const { fileConditions } = host.target;
  if (!fileConditions) {
    if (droppedFiles.length > 0) {
      host.onFilesDropped(droppedFiles);
    }
    return;
  }
  const { acceptedFiles, rejectedFiles } = splitFilesByConditions(droppedFiles, fileConditions);
  openRejectedFilesSnackbar(rejectedFiles, fileConditions);
  if (acceptedFiles.length > 0) {
    host.onFilesDropped(acceptedFiles);
  }
};

const addWindowDragEventListeners = () => {
  window.addEventListener('dragenter', handleDragEnter);
  window.addEventListener('dragover', handleDragOver);
  window.addEventListener('dragleave', handleDragLeave);
  window.addEventListener('drop', handleDrop);
};

const removeWindowDragEventListeners = () => {
  window.removeEventListener('dragenter', handleDragEnter);
  window.removeEventListener('dragover', handleDragOver);
  window.removeEventListener('dragleave', handleDragLeave);
  window.removeEventListener('drop', handleDrop);
};

/**
 * Puts the host on top, which gives it the drags from here on. The host it takes over from drops its
 * drop hint, and the element counter starts over — it belongs to whoever is on top.
 */
const addWindowFileDropHost = (host: WindowFileDropHost) => {
  topmostHost()?.setIsFileDragActive(false);
  enteredElementCount = 0;
  windowFileDropHosts.push(host);
  if (windowFileDropHosts.length === 1) {
    addWindowDragEventListeners();
  }
  notifyTopmostHostListeners();
};

const removeWindowFileDropHost = (host: WindowFileDropHost) => {
  const hostIndex = windowFileDropHosts.indexOf(host);
  if (hostIndex < 0) {
    return;
  }
  windowFileDropHosts.splice(hostIndex, 1);
  enteredElementCount = 0;
  // Whoever is on top now inherits a drag it never saw start, so it starts without a drop hint.
  topmostHost()?.setIsFileDragActive(false);
  if (windowFileDropHosts.length === 0) {
    removeWindowDragEventListeners();
  }
  notifyTopmostHostListeners();
};

/**
 * Window-wide file drop for as long as the host component is mounted: reports whether files are
 * being dragged over the window (so the host can show its drop hint) and hands over the files of a
 * drop landing anywhere on it that meet the declared `target.fileConditions`; the others are named in
 * one error toast. Drags that carry no files — a text selection, an image card dragged inside the
 * page — are ignored.
 *
 * Listening on the window instead of one element is what stops the browser from taking a drop that
 * misses the intended area and opening the dropped file in place of the app. When several hosts are
 * mounted at once, only the LAST-mounted one is called — so the upload stage, which mounts over the
 * Media Library page, gets the drop and the page below it does not (which would otherwise open a
 * second upload stage on top of the first). A host that wants to ignore a drop must swallow it in its
 * own `onFilesDropped` rather than unmount the hook, or the host below takes it instead. A host with `enabled` false
 * is not a host at all: it takes no drags and the Ado inputs keep the window.
 *
 * A host that takes folders sets `onFoldersDropped`: a drop that carries a folder goes there instead of
 * `onFilesDropped` (and past `target.fileConditions`), with the drop's whole transfer, which the handler reads before
 * it returns (`readTransferredFiles`).
 */
export const useWindowFileDrop = (args: {
  target: WindowFileDropTarget;
  onFilesDropped: (files: File[]) => void;
  onFoldersDropped?: (dataTransfer: DataTransfer) => void;
  enabled?: boolean;
}) => {
  const { target, onFilesDropped, onFoldersDropped, enabled = true } = args;
  const [isFileDragActive, setIsFileDragActive] = useState(false);

  // Holds the current callback so the host is registered once, not on every render.
  const onFilesDroppedRef = useRef(onFilesDropped);
  onFilesDroppedRef.current = onFilesDropped;
  const onFoldersDroppedRef = useRef(onFoldersDropped);
  onFoldersDroppedRef.current = onFoldersDropped;
  // The target the host registers with; a later one is written onto the registered host below.
  const registeredTargetRef = useRef(target);
  const hostRef = useRef<WindowFileDropHost | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const host: WindowFileDropHost = {
      target: registeredTargetRef.current,
      onFilesDropped: (droppedFiles) => onFilesDroppedRef.current(droppedFiles),
      onFoldersDroppedRef,
      setIsFileDragActive,
    };
    hostRef.current = host;
    addWindowFileDropHost(host);

    return () => {
      hostRef.current = null;
      removeWindowFileDropHost(host);
    };
  }, [enabled]);

  // A page may change what a drop does (another tab, other rules); the readers of the topmost target hear of it.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || host.target === target) {
      return;
    }
    host.target = target;
    notifyTopmostHostListeners();
  }, [target]);

  const isTopmostHost = useSyncExternalStore(
    subscribeToTopmostHost,
    () => hostRef.current !== null && topmostHost() === hostRef.current,
    () => false,
  );

  return {
    isFileDragActive,
    /** The window's drops come here: no later-mounted host (a dialog over the window) has taken them over. */
    isTopmostHost,
  };
};

/**
 * The target of the `useWindowFileDrop` host on top (the Media Library page, its upload stage), which takes the file
 * drops on the whole window; null while no page takes them. The Ado inputs leave the window to it meanwhile and stay a
 * drop target of their own, drawn over the page's overlay.
 */
export const useTopmostWindowFileDropTarget = (): WindowFileDropTarget | null =>
  useSyncExternalStore(subscribeToTopmostHost, getTopmostHostTarget, getTopmostHostTarget);

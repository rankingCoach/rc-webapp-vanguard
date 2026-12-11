import { useEffect, useSyncExternalStore } from 'react';

/**
 * A content drop zone is a part of the app that keeps the files dropped on it for itself (the media browser). While
 * one is on screen the window has more than one place to drop files, so an Ado input does not cover the window with
 * its drop hint: each place shows itself, and the one under the pointer takes the files.
 */
let mountedContentDropZoneCount = 0;
const contentDropZoneListeners = new Set<() => void>();

const subscribeToContentDropZones = (listener: () => void) => {
  contentDropZoneListeners.add(listener);
  return () => contentDropZoneListeners.delete(listener);
};

const changeMountedContentDropZoneCount = (change: 1 | -1) => {
  mountedContentDropZoneCount += change;
  for (const listener of contentDropZoneListeners) listener();
};

const isAnyContentDropZoneMounted = () => mountedContentDropZoneCount > 0;

let shownContentDropLayerCount = 0;

const changeShownContentDropLayerCount = (change: 1 | -1) => {
  shownContentDropLayerCount += change;
  for (const listener of contentDropZoneListeners) listener();
};

const isAnyContentDropLayerShown = () => shownContentDropLayerCount > 0;

/** Counts the host as a content drop zone for as long as it is mounted and takes drops. */
export const useAnnounceContentDropZone = (takesDrops: boolean) => {
  useEffect(() => {
    if (!takesDrops) return;
    changeMountedContentDropZoneCount(1);
    return () => changeMountedContentDropZoneCount(-1);
  }, [takesDrops]);
};

/** Tells the other places to drop that this zone's drop layer is up: they go faint under it, as its folders do. */
export const useAnnounceContentDropLayerShown = (isShown: boolean) => {
  useEffect(() => {
    if (!isShown) return;
    changeShownContentDropLayerCount(1);
    return () => changeShownContentDropLayerCount(-1);
  }, [isShown]);
};

export const useIsAnyContentDropLayerShown = (): boolean =>
  useSyncExternalStore(subscribeToContentDropZones, isAnyContentDropLayerShown, isAnyContentDropLayerShown);

export const useIsAnyContentDropZoneMounted = (): boolean =>
  useSyncExternalStore(subscribeToContentDropZones, isAnyContentDropZoneMounted, isAnyContentDropZoneMounted);

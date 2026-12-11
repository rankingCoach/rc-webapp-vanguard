/** The Media Manager client API base path the preview + image-token endpoints live under. */
export const MEDIA_MANAGER_BASE = '/app/api/client/common/mediaManager';

/**
 * The frontend image-size vocabulary — the same SMALL/MEDIUM/LARGE/ORIGINAL the Media Library selector uses. The
 * backend maps it to the Manager's `thumbnail_size` (256w/512w/1024w; ORIGINAL → full resolution), so the frontend
 * never deals with the Manager's pixel-width values.
 */
export type MediaImageSize = 'SMALL' | 'MEDIUM' | 'LARGE' | 'ORIGINAL';

/**
 * Force a studio URL into editor mode. The bootstrap loader inside the studio learns WHERE to
 * fetch the bridge from by asking us over postMessage (handled in useEditorBridge) — it no longer
 * reads it off the URL — so this only needs to flag editor mode. See
 * docs/context/AWB-161-implement-website-editor-view-if/bridge-loader-plan.md.
 *
 * Callers prepare the `editorUrl` they hand to WebsitePreview; this is the shared step both the
 * builder page and the chat WebsiteEditor use so the `?editor=1` contract stays in one place.
 */
export const withEditorParams = (url: string): string => {
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('editor', '1');
    return parsed.toString();
  } catch {
    return url;
  }
};

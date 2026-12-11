// Public types for the shared WebsitePreview surface (iframe preview + device selector).
// Kept dependency-free so both the website-builder page and the chat directive can import it.

/** The device width the preview renders at. `desktop` is fluid; `tablet`/`mobile` are fixed widths. */
export type PreviewScreenSize = 'desktop' | 'tablet' | 'mobile';

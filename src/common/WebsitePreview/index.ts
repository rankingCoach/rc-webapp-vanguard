// Shared website-editor preview surface — iframe preview + screen-size selector + editor bridge.
// Consumed by the website-builder page and the AI chat WebsiteEditor.
//
// NOTE: the in-iframe bridge bundle (src/editor-bridge/) must import `editor-bridge.types`
// by its file path, NOT through this barrel — the barrel pulls in React components.

export type { EditModeToggleProps } from './EditModeToggle/EditModeToggle';
export { EditModeToggle } from './EditModeToggle/EditModeToggle';
export * from './editor-bridge.types';
// Selection → chip label helper, shared by the builder page's chat drawer and the editor directive.
export { getSelectionLabel } from './get-selection-label';
export type { BridgeStatus, UseEditorBridgeOptions, UseEditorBridgeResult } from './hooks/use-editor-bridge';
export { useEditorBridge } from './hooks/use-editor-bridge';
export type { ResponsiveScreenSize } from './hooks/use-responsive-screen-size';
export { useResponsiveScreenSize } from './hooks/use-responsive-screen-size';
export type { PreviewFrameProps } from './PreviewFrame/PreviewFrame';
export { PreviewFrame } from './PreviewFrame/PreviewFrame';
export type { ScreenSizeSelectorProps } from './ScreenSizeSelector/ScreenSizeSelector';
export { ScreenSizeSelector } from './ScreenSizeSelector/ScreenSizeSelector';
export type { WebsitePreviewControls, WebsitePreviewHandle, WebsitePreviewProps } from './WebsitePreview';
export { WebsitePreview } from './WebsitePreview';
export type { PreviewScreenSize } from './website-preview.types';
export { withEditorParams } from './with-editor-params';

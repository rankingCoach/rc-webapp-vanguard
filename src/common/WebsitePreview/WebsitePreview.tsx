import styles from './WebsitePreview.module.scss';
import { classNames } from '@helpers/classNames';
import React, { Ref, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditModeToggle } from './EditModeToggle/EditModeToggle';
import { EditorMode, ElementSelection } from './editor-bridge.types';
import { BridgeStatus, useEditorBridge } from './hooks/use-editor-bridge';
import { useResponsiveScreenSize } from './hooks/use-responsive-screen-size';
import { PreviewFrame } from './PreviewFrame/PreviewFrame';
import { ScreenSizeSelector } from './ScreenSizeSelector/ScreenSizeSelector';
import { SelectionActionsBar } from './SelectionActionsBar/SelectionActionsBar';
import { SelectionActionsOverlay } from './SelectionActionsBar/SelectionActionsOverlay';
import { PreviewScreenSize } from './website-preview.types';

/**
 * The control surface a host renders for itself (e.g. the builder page portals these into the
 * modal TopBar). Everything a device selector / mode toggle needs, lifted out of the component.
 */
export interface WebsitePreviewControls {
  /** Size currently on screen (desired clamped to what fits); `null` when the panel is too narrow. */
  screenSize: PreviewScreenSize | null;
  /** Sizes the panel is wide enough to offer, largest→smallest. */
  availableSizes: PreviewScreenSize[];
  setScreenSize: (size: PreviewScreenSize) => void;
  /** Current bridge mode — `edit` selects elements, `browse` navigates the site. */
  mode: EditorMode;
  setMode: (mode: EditorMode) => void;
  /** Handshake state — `idle` until there's something to connect to. */
  status: BridgeStatus;
  /** Page path the bridge last reported (browse-mode navigation); `null` before the first `ready`. */
  currentPage: string | null;
  /** Drop the current selection (also tells the bridge to remove its in-iframe ring). */
  clearSelection: () => void;
}

/** Imperative handle so sibling UI (a chat chip's ✕, an external mode toggle) can drive the bridge. */
export interface WebsitePreviewHandle {
  setMode: (mode: EditorMode) => void;
  clearSelection: () => void;
  /**
   * Replace the selected image slot's `<img>` src (+ optional alt) in the framed site. The host calls
   * this after the user picks or generates an image; the bridge applies it and refreshes the selection.
   */
  setSelectedImage: (src: string, alt?: string) => void;
  /**
   * Reload the framed site — on `pagePath` (a path or a full href the bridge reported as the current page) when given,
   * else on the editor URL's own page — with a cache-busting query param, so a freshly rebuilt preview replaces the one
   * on screen without a close/reopen. The bridge re-handshakes on the new document (`ready` → the same `init`).
   */
  reload: (pagePath?: string | null) => void;
}

export interface WebsitePreviewProps {
  /** Full studio URL, already carrying `?editor=1`. Undefined → renders the "nothing to preview" state. */
  editorUrl?: string;
  /** Starting bridge mode. Defaults to `edit`. */
  initialMode?: EditorMode;
  /** How long to wait for the bridge handshake before degrading to a view-only preview. */
  handshakeTimeoutMs?: number;
  /**
   * Mount the postMessage editor bridge (selection + edit/browse mode). Default `true`.
   *
   * TEMPORARY (dev) escape hatch: the website-builder Preview passes `false` to run the iframe as a
   * plain, view-only frame — no bridge handshake, no selection, no inline EditModeToggle — while the
   * selection-aware agent path is not yet wired. The bridge code stays in place; it just isn't loaded.
   */
  enableEditorBridge?: boolean;
  /**
   * Render the host's own control surface (device selector + mode toggle), typically portaled
   * elsewhere (e.g. a modal TopBar). When provided, the built-in inline selector is suppressed —
   * the host owns placement. When omitted, an inline device selector renders above the frame.
   */
  controls?: (controls: WebsitePreviewControls) => React.ReactNode;
  /** Fires whenever the in-iframe element selection changes (meta + rect, or null). */
  onSelectionChange?: (selection: ElementSelection | null) => void;
  /** Fires whenever the bridge handshake status changes — lets a host degrade/retry on `no-bridge`. */
  onStatusChange?: (status: BridgeStatus) => void;
  /**
   * Fires whenever the bridge-reported current page changes (browse-mode navigation, or the initial `ready`).
   * Lets a host stamp the page the customer is currently viewing onto data it associates with a selection (e.g. the
   * chat drawer's `WebsiteEditorSelection` composer widget, one `pagePath` per marked element).
   */
  onCurrentPageChange?: (pagePath: string | null) => void;
  /**
   * Fires when an inline text edit is saved (the user retyped the copy in place and hit Save). The
   * host assembles/sends the manual-edit payload from the verbatim old/new values + the selection.
   *
   * One of the opt-ins for the floating selection actions bar (see `onChangeImageRequested` /
   * `onGenerateImageRequested`): the bar renders only when at least one per-element action handler is
   * provided. The full-agentic chat drawer provides none (the selection is chat-chip context, not a
   * target of per-element actions), so no bar shows there; the dev editor-bridge page provides them.
   */
  onInlineEditSaved?: (edit: { oldValue: string; newValue: string }, selection: ElementSelection) => void;
  /**
   * The user asked to change the selected image — the host opens the media-library picker and applies
   * the pick via the `apiRef` handle's `setSelectedImage`. Enables the bar's "Change image" button.
   */
  onChangeImageRequested?: (selection: ElementSelection) => void;
  /**
   * The user asked to generate a new image for the selection — the host opens the AI generate modal and
   * applies the result via `setSelectedImage`. Enables the bar's "Generate image" button.
   */
  onGenerateImageRequested?: (selection: ElementSelection) => void;
  /** Imperative handle for sibling UI to drive the bridge. */
  apiRef?: Ref<WebsitePreviewHandle>;
  className?: string;
}

/**
 * Reusable website-editor surface: a device-framed iframe preview plus the screen-size selector,
 * wired to the postMessage editor bridge. Data in via `editorUrl`; selection/mode/status flow out
 * via `controls`, `onSelectionChange`, and `apiRef`. Carries no router/redux/portal coupling, so it
 * can be mounted both by the builder page and inside the AI chat drawer.
 */
export const WebsitePreview = (props: WebsitePreviewProps) => {
  const {
    editorUrl,
    initialMode = 'edit',
    handshakeTimeoutMs,
    enableEditorBridge = true,
    controls,
    onSelectionChange,
    onStatusChange,
    onCurrentPageChange,
    onInlineEditSaved,
    onChangeImageRequested,
    onGenerateImageRequested,
    apiRef,
    className,
  } = props;

  const [screenSize, setScreenSize] = useState<PreviewScreenSize>('desktop');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const previewMainRef = useRef<HTMLDivElement>(null);

  // The panel only offers the device frames it can show at full size; once even tablet stops
  // fitting, the selector hides and the site renders fully fluid. We never scale/zoom to fit.
  const { availableSizes, effectiveSize } = useResponsiveScreenSize(previewMainRef, screenSize);

  // TEMPORARY (dev): when the bridge is disabled, feed the hook no URL so it stays fully inert
  // (origin null → no postMessage listeners, status idle). The iframe below still frames `editorUrl`.
  const {
    status,
    selection,
    selectionRect,
    currentPage,
    mode,
    clearSelection,
    setMode,
    inlineEdit,
    startInlineEdit,
    confirmInlineEdit,
    cancelInlineEdit,
    setSelectedImage,
  } = useEditorBridge({
    iframeRef,
    editorUrl: enableEditorBridge ? editorUrl : undefined,
    initialMode,
    handshakeTimeoutMs,
  });

  // Surface selection changes to the host (e.g. the chat's selection chip) — on a CHANGE OF THE SELECTION only. The
  // callbacks ride in refs: a host's handler typically closes over the composer state, so its identity changes
  // whenever a chip is added, removed or sent; re-firing on that would hand the still-ringed element back to the
  // host right after it dismissed or sent the chip (the chip reappeared after every send).
  const onSelectionChangeRef = useRef(onSelectionChange);
  onSelectionChangeRef.current = onSelectionChange;
  useEffect(() => {
    onSelectionChangeRef.current?.(selection);
  }, [selection]);

  // Surface handshake status to the host (e.g. the chat drawer retries once on `no-bridge`) — same discipline.
  const onStatusChangeRef = useRef(onStatusChange);
  onStatusChangeRef.current = onStatusChange;
  useEffect(() => {
    onStatusChangeRef.current?.(status);
  }, [status]);

  // Surface the current page to the host (e.g. the chat drawer stamps it onto each newly marked element).
  useEffect(() => {
    onCurrentPageChange?.(currentPage);
  }, [currentPage, onCurrentPageChange]);

  // A rebuilt preview replaces the framed document in place: same origin (the bridge's listener stays valid), the
  // page the customer was on, a cache-busting param so the container's cached document is not served again.
  const reload = useCallback(
    (pagePath?: string | null) => {
      const frame = iframeRef.current;
      if (!frame || !editorUrl) return;
      try {
        const target = new URL(editorUrl);
        if (pagePath) {
          target.pathname = pagePath.startsWith('http') ? new URL(pagePath).pathname : pagePath;
        }
        target.searchParams.set('reload', String(Date.now()));
        frame.src = target.toString();
      } catch {
        frame.src = editorUrl;
      }
    },
    [editorUrl],
  );

  useImperativeHandle(apiRef, () => ({ setMode, clearSelection, setSelectedImage, reload }), [
    setMode,
    clearSelection,
    setSelectedImage,
    reload,
  ]);

  // Save an inline text edit: keep the typed text in the site and hand the host the verbatim old/new
  // values (+ the selection) so it can assemble/send the manual-edit payload. `confirmInlineEdit`
  // returns null if nothing was being edited; the selection is guaranteed present while the bar shows.
  const handleConfirmInlineEdit = useCallback(() => {
    const result = confirmInlineEdit();
    if (result && selection) onInlineEditSaved?.(result, selection);
  }, [confirmInlineEdit, selection, onInlineEditSaved]);

  const isInlineEditDirty = inlineEdit ? inlineEdit.text !== inlineEdit.oldValue : false;

  // The floating bar shows only when the host wired at least one per-element action. The agentic chat
  // drawer wires none (selection = chip context), so no bar there; the dev page wires all of them.
  const hasSelectionActions = Boolean(onInlineEditSaved || onChangeImageRequested || onGenerateImageRequested);

  // Inline mode toggle: leaving edit mode drops the selection — a stale chip + ring make no sense
  // while browsing. (The page does the same in its own `controls` render-prop.)
  const handleInlineModeChange = useCallback(
    (next: EditorMode) => {
      setMode(next);
      if (next !== 'edit') clearSelection();
    },
    [setMode, clearSelection],
  );

  return (
    <div data-slot={'website-preview'} className={classNames(styles.websitePreview, className)}>
      {controls ? (
        controls({
          screenSize: effectiveSize,
          availableSizes,
          setScreenSize,
          mode,
          setMode,
          status,
          currentPage,
          clearSelection,
        })
      ) : editorUrl ? (
        // Built-in control surface (no `controls` render-prop) — the chat-drawer case. The device
        // selector only fits when the panel is wide enough (`effectiveSize`); the mode toggle always
        // shows once there's a URL so the editor stays selectable even in a narrow drawer.
        <div className={styles.inlineControls}>
          {effectiveSize && (
            <ScreenSizeSelector value={effectiveSize} availableSizes={availableSizes} onChange={setScreenSize} />
          )}
          {/* The edit/browse toggle only exists for the bridge — hidden when the bridge is off, and hidden again once
              the handshake has given up (`no-bridge`): the framed page carries no bridge, so offering a mode switch
              that cannot do anything would be a lie. The host says what is unavailable instead. */}
          {enableEditorBridge && status !== 'no-bridge' && (
            <EditModeToggle mode={mode} onChange={handleInlineModeChange} disabled={status === 'idle'} />
          )}
        </div>
      ) : null}
      <div ref={previewMainRef} className={styles.previewMain}>
        <PreviewFrame effectiveSize={effectiveSize} editorUrl={editorUrl} status={status} iframeRef={iframeRef} />
      </div>
      {enableEditorBridge && selection && hasSelectionActions && (
        // Floating actions bar for the current selection, anchored just above the in-iframe ring.
        // Presentational bar + shared overlay; all state lives in the bridge hook above. Gated on
        // `hasSelectionActions` so the agentic chat drawer (selection = chip context only) shows no bar.
        <SelectionActionsOverlay iframeRef={iframeRef} selectionRect={selectionRect}>
          <SelectionActionsBar
            selectionMeta={selection.meta}
            isInlineEditing={inlineEdit !== null}
            isInlineEditDirty={isInlineEditDirty}
            onStartInlineEdit={startInlineEdit}
            onConfirmInlineEdit={handleConfirmInlineEdit}
            onCancelInlineEdit={cancelInlineEdit}
            onClearSelection={clearSelection}
            onChangeImage={onChangeImageRequested ? () => onChangeImageRequested(selection) : undefined}
            onGenerateImage={onGenerateImageRequested ? () => onGenerateImageRequested(selection) : undefined}
          />
        </SelectionActionsOverlay>
      )}
    </div>
  );
};

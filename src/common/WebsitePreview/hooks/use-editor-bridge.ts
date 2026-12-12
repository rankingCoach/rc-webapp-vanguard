import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BRIDGE_SOURCE,
  EDITOR_BRIDGE_PATH,
  EditorMode,
  ElementRect,
  ElementSelection,
  isBridgeEnvelope,
  ParentToBridgeMessage,
} from '../editor-bridge.types';

/**
 * connecting → waiting for the bridge's `ready` (or the iframe hasn't loaded yet)
 * connected  → handshake complete, selection events flow
 * no-bridge  → no `ready` within the timeout → degrade to a view-only preview
 * idle       → no editor URL to connect to
 */
export type BridgeStatus = 'idle' | 'connecting' | 'connected' | 'no-bridge';

export interface UseEditorBridgeOptions {
  iframeRef: RefObject<HTMLIFrameElement | null>;
  /** Full studio URL being framed; its origin is the only one we trust for postMessage. */
  editorUrl?: string;
  /** Starting mode. `edit` selects elements, `browse` navigates the site. Defaults to edit. */
  initialMode?: EditorMode;
  /** How long to wait for `ready` after each iframe load before degrading. */
  handshakeTimeoutMs?: number;
}

export interface UseEditorBridgeResult {
  status: BridgeStatus;
  /**
   * The element the user picked inside the iframe, with its (iframe-viewport) rect and meta.
   * The full-agentic flow only consumes its `meta` — it rides into the chat as the prompt's
   * context (which element the user is talking about); there are no per-element actions.
   */
  selection: ElementSelection | null;
  /**
   * The selected element's live rect in iframe-viewport coordinates, updated as it moves/resizes
   * (scroll, layout shift, typing). Combine with the iframe's own box to anchor a parent-side overlay
   * (e.g. the actions bar) over the selection ring. Null when nothing is selected.
   */
  selectionRect: ElementRect | null;
  /** Current page path reported by the bridge (browse-mode navigation). */
  currentPage: string | null;
  /** Drop the selection (also tells the bridge to remove its ring). */
  clearSelection: () => void;
  /** Current editor mode — `edit` selects elements, `browse` navigates the site. */
  mode: EditorMode;
  /** Toggle edit/browse mode inside the iframe. */
  setMode: (mode: EditorMode) => void;
  /**
   * Non-null while the current text selection is being edited in place inside the iframe. `oldValue`
   * is the text before the first keystroke; `text` tracks every keystroke, so Save reads it directly
   * with no round trip.
   */
  inlineEdit: { oldValue: string; text: string } | null;
  /** Make the current text selection editable in place. No-op without a text selection. */
  startInlineEdit: () => void;
  /**
   * Save the edit: keep the typed text in the site and return `{ oldValue, newValue }` for the payload,
   * then clear editing state. Returns null if nothing was being edited.
   */
  confirmInlineEdit: () => { oldValue: string; newValue: string } | null;
  /** Cancel the edit: restore the original text in the site and clear editing state. */
  cancelInlineEdit: () => void;
  /**
   * Replace the current image selection's `<img>` src (+ optional alt) in the site. No-op without an
   * image selection. The bridge applies it and re-posts the selection, so the refreshed `meta.imageSrc`
   * arrives through the existing `element:select` path — no optimistic state here.
   */
  setSelectedImage: (src: string, alt?: string) => void;
}

const DEFAULT_HANDSHAKE_TIMEOUT_MS = 6000;

const originOf = (url?: string): string | null => {
  if (!url) return null;
  try {
    const { origin } = new URL(url);
    // An opaque origin (a `data:` or `about:` URL) is "null": no message can be addressed to it.
    // A `blob:` URL carries the origin of the page that created it, so it is trusted like that page.
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
};

/**
 * Owns the entire postMessage relationship with the injected editor bridge: handshake,
 * strict origin checks, the handshake-timeout → view-only degrade, and typed sends.
 * Consumers only ever see `{ status, selection, ... }` — none of the messaging leaks out.
 */
export const useEditorBridge = (options: UseEditorBridgeOptions): UseEditorBridgeResult => {
  const { iframeRef, editorUrl, initialMode = 'edit', handshakeTimeoutMs = DEFAULT_HANDSHAKE_TIMEOUT_MS } = options;

  const previewOrigin = useMemo(() => originOf(editorUrl), [editorUrl]);

  const [status, setStatus] = useState<BridgeStatus>(previewOrigin ? 'connecting' : 'idle');
  const [selection, setSelection] = useState<ElementSelection | null>(null);
  const [selectionRect, setSelectionRect] = useState<ElementRect | null>(null);
  const [currentPage, setCurrentPage] = useState<string | null>(null);
  const [mode, setModeState] = useState<EditorMode>(initialMode);
  const [inlineEdit, setInlineEdit] = useState<{ oldValue: string; text: string } | null>(null);

  // Read the live text inside `confirmInlineEdit` without re-creating the callback on every keystroke.
  const inlineEditRef = useRef(inlineEdit);
  inlineEditRef.current = inlineEdit;

  // Read inside listeners without re-subscribing on every change.
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const send = useCallback(
    (message: ParentToBridgeMessage) => {
      const frame = iframeRef.current;
      if (!frame?.contentWindow || !previewOrigin) return;
      frame.contentWindow.postMessage(message, previewOrigin);
    },
    [iframeRef, previewOrigin],
  );

  // Listen for bridge → parent messages. Re-bound only when the trusted origin changes.
  useEffect(() => {
    if (!previewOrigin) return;

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== previewOrigin) return;
      if (!isBridgeEnvelope(event.data)) return;

      switch (event.data.type) {
        case 'loader:ready':
          // The bootstrap snippet is telling us it's embedded and ready. Ack with loader:config; it
          // loads the bridge from this message's origin (us) joined to the path we send. Only the
          // path travels — the origin is the browser-guaranteed sender, and `frame-ancestors` on the
          // studio page is what gates who may embed.
          send({
            source: BRIDGE_SOURCE,
            type: 'loader:config',
            payload: { path: EDITOR_BRIDGE_PATH },
          });
          break;
        case 'ready': {
          setStatus('connected');
          const payload = event.data.payload as { page: string };
          setCurrentPage(payload.page);
          send({
            source: BRIDGE_SOURCE,
            type: 'init',
            payload: { parentOrigin: window.location.origin, mode: modeRef.current },
          });
          break;
        }
        case 'element:select': {
          const payload = event.data.payload as ElementSelection;
          setSelection(payload);
          setSelectionRect(payload.rect);
          break;
        }
        case 'element:rect':
          setSelectionRect((event.data.payload as { rect: ElementRect }).rect);
          break;
        case 'element:deselect':
          setSelection(null);
          setSelectionRect(null);
          setInlineEdit(null);
          break;
        case 'inline-edit:started': {
          // The bridge's oldValue is authoritative — editing state only becomes non-null on this ack,
          // never optimistically on the `startInlineEdit` send.
          const oldValue = (event.data.payload as { oldValue: string }).oldValue;
          setInlineEdit({ oldValue, text: oldValue });
          break;
        }
        case 'inline-edit:change':
          setInlineEdit((current) =>
            current ? { ...current, text: (event.data.payload as { text: string }).text } : current,
          );
          break;
        case 'inline-edit:ended':
          // The user pressed Escape in the iframe; the bridge already restored the text. Drop editing
          // state but keep the selection.
          setInlineEdit(null);
          break;
        case 'page:navigate':
          setCurrentPage((event.data.payload as { href: string }).href);
          break;
        // No hover case: the bridge draws the hover ring locally and never emits a hover
        // message, so the parent only ever reacts to selections / navigation.
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [previewOrigin, send]);

  // Pointer-left-the-iframe detection. The bridge can't reliably notice the cursor leaving the
  // iframe — mouse-boundary events toward a sibling browsing context are sampled and routinely
  // dropped on a fast exit, so the hover ring gets stuck. The parent, by contrast, reliably regains
  // the pointer the instant it crosses back out of the iframe's box and fires `pointerleave` on the
  // iframe element. Use that as the authoritative signal and tell the bridge to drop its ring.
  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame || !previewOrigin) return;

    const onPointerLeave = () => send({ source: BRIDGE_SOURCE, type: 'hover:clear', payload: null });
    frame.addEventListener('pointerleave', onPointerLeave);
    return () => frame.removeEventListener('pointerleave', onPointerLeave);
  }, [iframeRef, previewOrigin, send]);

  // Handshake lifecycle: (re)start the degrade timer on every iframe load. A page
  // switch or post-rebuild reload re-runs the handshake from zero — no state survives.
  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame || !previewOrigin) {
      setStatus('idle');
      return;
    }

    setStatus('connecting');
    let timer: number | undefined;

    const onLoad = () => {
      setSelection(null);
      setSelectionRect(null);
      setInlineEdit(null);
      // The bridge pings `ready` on DOMContentLoaded, which beats the iframe's `load` event (the
      // latter waits for every image/font on a heavy generated page). So the handshake often
      // completes *before* this fires — don't downgrade an already-connected bridge back to
      // connecting, or the loading overlay reappears and lingers for the whole timeout. A real
      // navigation re-boots the bridge and re-sends `ready`, so this only ever holds a live link.
      setStatus((s) => (s === 'connected' ? s : 'connecting'));
      window.clearTimeout(timer);
      // If `ready` already flipped us to connected, this is a no-op.
      timer = window.setTimeout(() => setStatus((s) => (s === 'connected' ? s : 'no-bridge')), handshakeTimeoutMs);
    };

    frame.addEventListener('load', onLoad);
    return () => {
      frame.removeEventListener('load', onLoad);
      window.clearTimeout(timer);
    };
  }, [iframeRef, previewOrigin, handshakeTimeoutMs]);

  const clearSelection = useCallback(() => {
    setSelection(null);
    setSelectionRect(null);
    setInlineEdit(null);
    send({ source: BRIDGE_SOURCE, type: 'selection:clear', payload: null });
  }, [send]);

  const startInlineEdit = useCallback(() => {
    send({ source: BRIDGE_SOURCE, type: 'inline-edit:start', payload: null });
  }, [send]);

  const confirmInlineEdit = useCallback(() => {
    const current = inlineEditRef.current;
    setInlineEdit(null);
    send({ source: BRIDGE_SOURCE, type: 'inline-edit:stop', payload: { keepText: true } });
    return current ? { oldValue: current.oldValue, newValue: current.text } : null;
  }, [send]);

  const cancelInlineEdit = useCallback(() => {
    setInlineEdit(null);
    send({ source: BRIDGE_SOURCE, type: 'inline-edit:stop', payload: { keepText: false } });
  }, [send]);

  const setSelectedImage = useCallback(
    (src: string, alt?: string) => {
      // The bridge re-posts `element:select` after swapping, so the refreshed meta flows in through the
      // `element:select` handler above — nothing to set optimistically here.
      send({ source: BRIDGE_SOURCE, type: 'image:set', payload: { src, alt } });
    },
    [send],
  );

  const setMode = useCallback(
    (next: EditorMode) => {
      // modeRef stays in sync via the render above; the live bridge is told immediately.
      setModeState(next);
      send({ source: BRIDGE_SOURCE, type: 'mode:set', payload: { mode: next } });
    },
    [send],
  );

  return {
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
  };
};

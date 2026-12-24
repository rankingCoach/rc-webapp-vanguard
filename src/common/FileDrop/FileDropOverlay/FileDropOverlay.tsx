import styles from './FileDropOverlay.module.scss';
import { classNames } from '@helpers/classNames';
import { hostWritingStyle, translationService } from '@services/translation.service';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';
import { ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { FileDropZoneHandlers } from '../use-file-drop-zone';

/**
 * Where the overlay sits in the window's stack. `aboveAdoWindows`: a dialog the customer opened (the "+"), over every
 * Ado window and the page composer. `belowAdoWindows`: the drop hint of an open Ado chat, over the page and under the
 * Ado windows, so the chat that takes the files stays in view on top of it. `belowAdoPageComposer`: the drop hint of
 * the page composer, or a page's own target, over the page and its header but under the page composer and the Ado
 * windows.
 */
export type FileDropOverlayLayer = 'aboveAdoWindows' | 'belowAdoWindows' | 'belowAdoPageComposer';

const LAYER_CLASS_NAMES: Record<FileDropOverlayLayer, string> = {
  aboveAdoWindows: styles.aboveAdoWindows,
  belowAdoWindows: styles.belowAdoWindows,
  belowAdoPageComposer: styles.belowAdoPageComposer,
};

/**
 * The Escape handlers of the open overlay dialogs, in the order they opened. Escape closes only the last one: an Ado
 * "+" dialog opened over the Media Library's upload stage closes before the stage does. The key is claimed in the
 * capture phase, before the Ado window's own document listener (which would close the window).
 */
const openDialogEscapeHandlers: Array<() => void> = [];

const closeLastOpenedDialogOnEscape = (event: KeyboardEvent) => {
  const closeLastOpenedDialog = openDialogEscapeHandlers[openDialogEscapeHandlers.length - 1];
  if (event.key !== 'Escape' || !closeLastOpenedDialog) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  closeLastOpenedDialog();
};

const addOpenDialogEscapeHandler = (escapeHandler: () => void) => {
  openDialogEscapeHandlers.push(escapeHandler);
  if (openDialogEscapeHandlers.length === 1) {
    document.addEventListener('keydown', closeLastOpenedDialogOnEscape, true);
  }
};

const removeOpenDialogEscapeHandler = (escapeHandler: () => void) => {
  const escapeHandlerIndex = openDialogEscapeHandlers.indexOf(escapeHandler);
  if (escapeHandlerIndex < 0) return;
  openDialogEscapeHandlers.splice(escapeHandlerIndex, 1);
  if (openDialogEscapeHandlers.length === 0) {
    document.removeEventListener('keydown', closeLastOpenedDialogOnEscape, true);
  }
};

export interface FileDropOverlayProps {
  /** Mounted all the time, so it fades both in and out; hidden it takes no pointer and is out of the tab order. */
  isShown: boolean;
  layer: FileDropOverlayLayer;
  /** Files are held over the overlay: the badge pulses, "let go here". */
  isFileDragOver?: boolean;
  /**
   * Opened by the customer (the "+", staged files): a modal dialog that takes the focus, gives it back on close and
   * closes on Escape (`onEscape`). Otherwise a drop hint shown only during a drag, hidden from screen readers.
   */
  isDialog?: boolean;
  onEscape?: () => void;
  /** The host's zone handlers, where the overlay itself is (part of) the drop zone. */
  dropZoneHandlers?: FileDropZoneHandlers;
  title: string;
  titleReplacements?: TextReplacements;
  titleContext?: 'one' | 'other';
  description?: string;
  descriptionReplacements?: TextReplacements;
  /** What the target takes, under the description ("JPG, PNG, up to 2 MB each"). */
  hint?: string;
  hintReplacements?: TextReplacements;
  /** The staged files, in place of the upload badge above the heading. */
  previewSlot?: ReactNode;
  /** Under the text: options and the actions. */
  children?: ReactNode;
  testId: string;
}

/**
 * The full-window file drop layer of the Media HQ prototype (rc-mocks `rc-mediaHQ` DropStage): the window frosted, a
 * dark pool darkest in the middle, and on it a badge or the staged files, the heading, a line on what happens and the
 * actions, in white. Portalled to `<body>`, so no transformed ancestor pins it to a box.
 *
 * The drop itself belongs to the host (`useFileDropZone` or `useWindowFileDrop`); the overlay only shows where the files
 * go. It takes the pointer while shown, so a drag over a canvas iframe still lands on the host's zone.
 */
export const FileDropOverlay = (props: FileDropOverlayProps) => {
  const {
    isShown,
    layer,
    isFileDragOver = false,
    isDialog = false,
    onEscape,
    dropZoneHandlers,
    title,
    titleReplacements,
    titleContext,
    description,
    descriptionReplacements,
    hint,
    hintReplacements,
    previewSlot,
    children,
    testId,
  } = props;
  const overlayRef = useRef<HTMLDivElement>(null);
  const isOpenDialog = isShown && isDialog;

  // Holds the current callback so the listener is added once per opening.
  const onEscapeRef = useRef(onEscape);
  onEscapeRef.current = onEscape;

  // Escape closes the last-opened dialog and nothing beneath it (`openDialogEscapeHandlers`).
  useEffect(() => {
    if (!isOpenDialog) return;
    const escapeHandler = () => onEscapeRef.current?.();
    addOpenDialogEscapeHandler(escapeHandler);
    return () => removeOpenDialogEscapeHandler(escapeHandler);
  }, [isOpenDialog]);

  // The dialog takes the focus while open and gives it back to where it was (the "+") when it closes.
  useEffect(() => {
    if (!isOpenDialog) return;
    const previouslyFocusedElement = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    overlayRef.current?.focus({ preventScroll: true });
    return () => {
      if (previouslyFocusedElement?.isConnected) previouslyFocusedElement.focus({ preventScroll: true });
    };
  }, [isOpenDialog]);

  return createPortal(
    <div
      ref={overlayRef}
      data-slot={'file-drop-overlay'}
      className={classNames(
        styles.overlay,
        LAYER_CLASS_NAMES[layer],
        isShown && styles.shown,
        isFileDragOver && styles.fileDragOver,
      )}
      {...dropZoneHandlers}
      {...(isDialog && {
        role: 'dialog',
        'aria-modal': true,
        'aria-label': translationService.get(title, titleReplacements, titleContext, hostWritingStyle()).value,
        tabIndex: -1,
      })}
      // A drag hint is pointer-only: keyboard and screen-reader users add files through the "+" or a button.
      aria-hidden={!isOpenDialog}
      data-testid={testId}
      data-shown={isShown}
    >
      <div className={styles.content}>
        {previewSlot ?? (
          <span className={styles.badge}>
            <span className={styles.badgeRipple} />
            <span className={styles.badgeRipple} />
            <Icon forceSize={28} color="var(--fn-fg-on-dark, var(--file-drop-inverse-ink))">
              {IconNames.upload}
            </Icon>
          </span>
        )}
        <Text
          type={TextTypes.heading3}
          fontWeight={FontWeights.bold}
          color="var(--fn-fg-on-dark, var(--file-drop-inverse-ink))"
          textAlign="center"
          replacements={titleReplacements}
          context={titleContext}
        >
          {title}
        </Text>
        <Render if={!!description}>
          <Text
            color="var(--fn-fg-on-dark-light, var(--file-drop-muted-ink))"
            textAlign="center"
            replacements={descriptionReplacements}
          >
            {description ?? ''}
          </Text>
        </Render>
        <Render if={!!hint}>
          <Text
            type={TextTypes.textHelp}
            color="var(--fn-fg-on-dark-light, var(--file-drop-muted-ink))"
            textAlign="center"
            replacements={hintReplacements}
          >
            {hint ?? ''}
          </Text>
        </Render>
        {children}
      </div>
    </div>,
    document.body,
  );
};

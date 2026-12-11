import styles from './PreviewFrame.module.scss';
import { translationService } from '@services/translation.service';
import { Loader } from '@vanguard/Loader/Loader';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React, { RefObject } from 'react';
import { BridgeStatus } from '../hooks/use-editor-bridge';
import { fixedFrameWidth } from '../screen-size';
import { PreviewScreenSize } from '../website-preview.types';

export interface PreviewFrameProps {
  /** What to render: `desktop`/`null` → fluid full-width; `tablet`/`mobile` → fixed device width. */
  effectiveSize: PreviewScreenSize | null;
  /** Full studio URL (already carrying `?editor=1`). Undefined → nothing to preview yet. */
  editorUrl?: string;
  /** Handshake state from useEditorBridge — drives the loading / view-only treatments. */
  status: BridgeStatus;
  /** Attached to the real <iframe>; useEditorBridge talks to its contentWindow. */
  iframeRef: RefObject<HTMLIFrameElement | null>;
}

/**
 * Renders the generated website inside a sandboxed, cross-origin iframe. The iframe is given a
 * real viewport width — fluid (filling the panel) for desktop/responsive, or a fixed device
 * width for tablet/mobile — so the website's own responsive CSS reflows. We never scale/zoom
 * it down to fit. The selection/hover rings are painted by the bridge *inside* the iframe;
 * only loading and view-only chrome is parent-side here.
 */
export const PreviewFrame = (props: PreviewFrameProps) => {
  const { effectiveSize, editorUrl, status, iframeRef } = props;

  const fixedWidth = fixedFrameWidth(effectiveSize);

  return (
    <div className={styles.previewFrame} data-screen-size={effectiveSize ?? 'responsive'}>
      {editorUrl ? (
        <div className={styles.frame} style={fixedWidth ? { width: fixedWidth } : undefined}>
          <iframe
            ref={iframeRef}
            src={editorUrl}
            title={translationService.get('Website preview').value}
            className={styles.iframe}
            sandbox="allow-scripts allow-same-origin allow-forms"
            referrerPolicy="no-referrer"
            loading="eager"
          />
        </div>
      ) : (
        <div className={styles.message}>
          <Text type={TextTypes.text} color="var(--fn-fg-light)">
            No website to preview yet.
          </Text>
        </div>
      )}

      {editorUrl && status === 'connecting' && (
        <div className={styles.overlay}>
          <Loader loading />
        </div>
      )}
    </div>
  );
};

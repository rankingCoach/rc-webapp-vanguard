import styles from './SplitDialogPreview.module.scss';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode } from 'react';
import { SplitDialogSegment, type SplitDialogSegmentProps } from '../SplitDialogSegment/SplitDialogSegment';

export interface SplitDialogPreviewProps {
  /** The overline at the top left; translated. */
  label?: string;
  /** The glass segment under the label, where the pane shows more than one preview (Facebook · Instagram). */
  segment?: Omit<SplitDialogSegmentProps, 'look'>;
  testId?: string;
  children: ReactNode;
}

/**
 * The preview pane's content (sweep P31): the overline "Preview" (12 / 600, upper case, light) at the top left, the
 * glass segment where there is more than one preview, then the mock, centred. The pane itself (the flat tile with radius
 * 24 at its top-left corner) is the split view's right pane inside `SplitDialogFrame`.
 */
export const SplitDialogPreview = (props: SplitDialogPreviewProps) => {
  const { label = 'Preview', segment, testId, children } = props;

  return (
    <div data-slot="split-dialog-preview" className={styles.preview} data-testid={testId}>
      <div className={styles.overline}>
        <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={TEXT_INK_LIGHT} uppercase>
          {label}
        </Text>
      </div>
      {segment && <SplitDialogSegment {...segment} look={'glass'} />}
      <div className={styles.content}>{children}</div>
    </div>
  );
};

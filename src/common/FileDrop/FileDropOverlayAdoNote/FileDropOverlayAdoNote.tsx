import styles from './FileDropOverlayAdoNote.module.scss';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text, TextTypes } from '@vanguard/Text/Text';

export interface FileDropOverlayAdoNoteProps {
  testId: string;
}

/**
 * The line on the file drop overlay that says what Ado does with the files once they are in the Media Library: Ado's
 * mark, then the sentence, in the overlay's light text on the dark pool.
 */
export const FileDropOverlayAdoNote = (props: FileDropOverlayAdoNoteProps) => {
  const { testId } = props;

  return (
    <div className={styles.note} data-testid={testId}>
      <Icon forceSize={14} color="var(--fn-fg-on-dark-light, var(--file-drop-note-ink))">
        {IconNames.adoActive}
      </Icon>
      <Text type={TextTypes.textHelp} color="var(--fn-fg-on-dark-light, var(--file-drop-note-ink))">
        {'Ado adds the description and tags automatically after you upload.'}
      </Text>
    </div>
  );
};

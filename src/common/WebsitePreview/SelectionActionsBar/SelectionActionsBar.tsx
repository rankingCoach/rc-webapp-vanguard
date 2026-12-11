import styles from './SelectionActionsBar.module.scss';
import { translationService } from '@services/translation.service';
import { AiGlow } from '@vanguard/AiGlow/AiGlow';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { ElementMeta } from '../editor-bridge.types';

export interface SelectionActionsBarProps {
  /** Meta of the element the user selected in the iframe — the bar renders only when a selection exists. */
  selectionMeta: ElementMeta;
  /** True while the selection is being edited in place inside the iframe. */
  isInlineEditing: boolean;
  /** True while the typed text differs from the original — enables Save. */
  isInlineEditDirty: boolean;
  /** Start an inline text edit (shown/enabled only for a text selection). */
  onStartInlineEdit: () => void;
  /** Keep the typed text and build the manual-edit payload. */
  onConfirmInlineEdit: () => void;
  /** Discard the edit and restore the original text. */
  onCancelInlineEdit: () => void;
  /** Drop the selection entirely. */
  onClearSelection: () => void;
  /** Open the media-library picker for the selected image slot. The button shows only when provided. */
  onChangeImage?: () => void;
  /** Open the AI generate modal for the selected image slot. The button shows only when provided. */
  onGenerateImage?: () => void;
}

/**
 * The floating actions bar for the current selection: muted icon buttons on a white rounded-ends pill
 * wrapped in the Vanguard AiGlow. Presentational only — every bit of state lives in the caller (the
 * bridge harness / the preview). Not editing: "Edit text" (text slots only), "Change image" /
 * "Generate image" (image slots, each shown only when its handler is provided) + "Deselect".
 * Editing: "Save" (disabled until the text is dirty) + "Cancel". Button/section actions slot in later.
 */
export const SelectionActionsBar = (props: SelectionActionsBarProps) => {
  const {
    selectionMeta,
    isInlineEditing,
    isInlineEditDirty,
    onStartInlineEdit,
    onConfirmInlineEdit,
    onCancelInlineEdit,
    onClearSelection,
    onChangeImage,
    onGenerateImage,
  } = props;

  return (
    <AiGlow className={styles.aiGlow} borderRadius={999} borderWidth={3} blurWidth={16}>
      {/* aria-live: the whole button set swaps between the "not editing" and "editing" states, so
          announce the new actions to screen readers instead of changing them silently. */}
      <div
        className={styles.selectionActionsBar}
        data-testid="selection-actions-bar"
        role="group"
        aria-label={translationService.get('Selection actions').value}
        aria-live="polite"
      >
        {isInlineEditing ? (
          <>
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.medium}
              icon={IconNames.check}
              iconPosition="left"
              disabled={!isInlineEditDirty}
              onClick={onConfirmInlineEdit}
              testId="inline-edit-save"
            >
              Save
            </Button>
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.medium}
              icon={IconNames.close}
              iconPosition="left"
              onClick={onCancelInlineEdit}
              testId="inline-edit-cancel"
            >
              Cancel
            </Button>
          </>
        ) : (
          <>
            {selectionMeta.isText && (
              <Button
                type={ButtonTypes.muted}
                size={ButtonSizes.medium}
                icon={IconNames.edit}
                iconPosition="left"
                onClick={onStartInlineEdit}
                testId="inline-edit-start"
              >
                Edit text
              </Button>
            )}
            {selectionMeta.isImage && onChangeImage && (
              <Button
                type={ButtonTypes.muted}
                size={ButtonSizes.medium}
                icon={IconNames.image}
                iconPosition="left"
                onClick={onChangeImage}
                testId="image-change"
              >
                Change image
              </Button>
            )}
            {selectionMeta.isImage && onGenerateImage && (
              <Button
                type={ButtonTypes.muted}
                size={ButtonSizes.medium}
                icon={IconNames.ai}
                iconPosition="left"
                onClick={onGenerateImage}
                testId="image-generate"
              >
                Generate image
              </Button>
            )}
            <Button
              type={ButtonTypes.muted}
              size={ButtonSizes.medium}
              icon={IconNames.close}
              iconPosition="left"
              onClick={onClearSelection}
              testId="selection-deselect"
            >
              Deselect
            </Button>
          </>
        )}
      </div>
    </AiGlow>
  );
};

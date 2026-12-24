import styles from './SplitDialogHead.module.scss';
import { translationService } from '@services/translation.service';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { X } from 'lucide-react';
import { type SplitDialogStep, SplitDialogSteps } from '../SplitDialogSteps/SplitDialogSteps';

export interface SplitDialogHeadProps {
  /** The dialog's title (translated unless `translateTitle` is false); shown where the dialog has no steps. */
  title?: string;
  translateTitle?: boolean;
  /** The steps in the head row instead of a title. */
  steps?: SplitDialogStep[];
  activeStep?: string;
  /** Shows the round X. */
  onClose?: () => void;
  titleId: string;
  testIdPrefix: string;
  /** The title's test id where `<testIdPrefix>-title` names a field of the flow (the event's title). */
  titleTestId?: string;
  /** The X's test id where it is not `<testIdPrefix>-close` (the post setup's `create-post-close`). */
  closeTestId?: string;
}

/**
 * The head row of the full-screen dialog (sweep P24 / P31): 64 px, the title 16 / 700 or the steps at the left, the
 * round tinted X (40 px) at the right; no line under it.
 */
export const SplitDialogHead = (props: SplitDialogHeadProps) => {
  const {
    title,
    translateTitle = true,
    steps,
    activeStep,
    onClose,
    titleId,
    testIdPrefix,
    titleTestId,
    closeTestId,
  } = props;

  return (
    <div data-slot="split-dialog-head" className={styles.head}>
      <div className={styles.start}>
        {steps && steps.length > 0 ? (
          <SplitDialogSteps steps={steps} activeStep={activeStep ?? ''} testIdPrefix={testIdPrefix} />
        ) : (
          title && (
            <h2 id={titleId} className={styles.title} data-testid={titleTestId ?? `${testIdPrefix}-title`}>
              <Text
                type={TextTypes.text}
                fontWeight={FontWeights.bold}
                color="var(--heading-color, var(--fn-fg, #263349))"
                textWrap="no-wrap"
                ellipsis
                translate={translateTitle}
              >
                {title}
              </Text>
            </h2>
          )
        )}
      </div>
      {onClose && (
        <button
          type={'button'}
          className={styles.close}
          data-testid={closeTestId ?? `${testIdPrefix}-close`}
          aria-label={translationService.get('Close').value}
          onClick={onClose}
        >
          <X size={18} strokeWidth={2} aria-hidden={true} />
        </button>
      )}
    </div>
  );
};

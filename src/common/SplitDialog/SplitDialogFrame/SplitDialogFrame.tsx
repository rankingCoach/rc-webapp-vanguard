import styles from './SplitDialogFrame.module.scss';
import { classNames } from '@helpers/classNames';
import { type ReactNode, useId, useLayoutEffect, useRef, useState } from 'react';
import { SplitDialogHead } from '../SplitDialogHead/SplitDialogHead';
import { SplitDialogSegment } from '../SplitDialogSegment/SplitDialogSegment';
import { type SplitDialogStep } from '../SplitDialogSteps/SplitDialogSteps';

export interface SplitDialogPhonePreview {
  /** The preview shown instead of the form when the phone's switch says so. */
  content: ReactNode;
  /** The switch's two labels (translated), e.g. "Message" and "Preview". */
  formLabel: string;
  previewLabel: string;
}

export interface SplitDialogFrameProps {
  /** The dialog's title in the head row (a flow without steps: the event and post setup). */
  title?: string;
  translateTitle?: boolean;
  /** The title's test id where `<testId>-title` names a field of the flow (the event setup's title field). */
  titleTestId?: string;
  /** The X's test id where it is not `<testId>-close`. */
  closeTestId?: string;
  /** The steps in the head row (a flow with steps: the boost flow, the Google Ads setup). */
  steps?: SplitDialogStep[];
  activeStep?: string;
  /** The dialog's accessible name where the head shows steps (already translated). */
  accessibleName?: string;
  /** The round X; pass the same handler to Vanguard `Modal`'s `onClose` so Esc does what the X does. */
  onClose?: () => void;
  /** Below 768 px a switch "form | preview" under the head row (the boards show the form only; opt in per flow). */
  phonePreview?: SplitDialogPhonePreview;
  /** The root's test id; the parts take it as their prefix (`<testId>-close`, `<testId>-step-<key>`). */
  testId: string;
  /** The Vanguard `ModalSplitView` (with `ModalStepper` in its left pane) or a flow's own two panes. */
  children: ReactNode;
}

/**
 * The full-screen split dialog of the design language (sweep P24, P31): one white surface; the head row (64 px) with the
 * title or the steps and the round tinted X; under it the two panes of Vanguard's `ModalSplitView`: the form at the left
 * (padding 28 40, the pinned footer of `ModalStepper` with a hairline, Back tinted at the left, the main action at the
 * right, 40 px) and the preview at the right as a flat tile (`--fn-bg-var`, radius 24 at its top-left corner, no line
 * between the panes). Below 850 px the preview pane is not shown (Vanguard's `autoCloseWidth`), below 768 px the steps
 * are one line and the footer buttons 48 px.
 *
 * Render it inside `<Modal fullscreen onClose={…} showCloseButton={false}>` while the design language is on
 * (`useHasDesignLanguageAttribute()`); with the switch off the flow renders as before. Vanguard's own pagination dots
 * are hidden by the caller (`ModalStepper hidePagination`).
 */
export const SplitDialogFrame = (props: SplitDialogFrameProps) => {
  const {
    title,
    translateTitle,
    titleTestId,
    closeTestId,
    steps,
    activeStep,
    accessibleName,
    onClose,
    phonePreview,
    testId,
    children,
  } = props;
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [phoneView, setPhoneView] = useState<'form' | 'preview'>('form');
  const hasSteps = !!steps && steps.length > 0;

  // Vanguard's Modal has no accessible name: name the dialog after the head's title, or the caller's name
  useLayoutEffect(() => {
    const dialog = rootRef.current?.closest('.rc-modal');
    if (!dialog) {
      return;
    }
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    if (title && !hasSteps) {
      dialog.setAttribute('aria-labelledby', titleId);
      dialog.removeAttribute('aria-label');
    } else if (accessibleName) {
      dialog.setAttribute('aria-label', accessibleName);
      dialog.removeAttribute('aria-labelledby');
    }
  }, [title, hasSteps, accessibleName, titleId]);

  return (
    <div
      data-slot="split-dialog"
      ref={rootRef}
      data-testid={testId}
      className={classNames('design-language-split-dialog', styles.frame)}
    >
      <SplitDialogHead
        title={title}
        translateTitle={translateTitle}
        titleTestId={titleTestId}
        closeTestId={closeTestId}
        steps={steps}
        activeStep={activeStep}
        onClose={onClose}
        titleId={titleId}
        testIdPrefix={testId}
      />
      {phonePreview && (
        <div className={styles.phoneSwitch}>
          <SplitDialogSegment<'form' | 'preview'>
            look={'tinted'}
            value={phoneView}
            onChange={setPhoneView}
            testIdPrefix={`${testId}-view`}
            options={[
              { value: 'form', label: phonePreview.formLabel },
              { value: 'preview', label: phonePreview.previewLabel },
            ]}
          />
        </div>
      )}
      <div className={styles.body}>
        {children}
        {phonePreview && phoneView === 'preview' && (
          <div className={styles.phonePreview} data-testid={`${testId}-phone-preview`}>
            {phonePreview.content}
          </div>
        )}
      </div>
    </div>
  );
};

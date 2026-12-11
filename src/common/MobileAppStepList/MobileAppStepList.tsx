import styles from './MobileAppStepList.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface MobileAppStepListProps {
  /** The steps' translation keys, in order; `<b>` and `%appName%` are allowed. */
  steps: string[];
  /** Fills `%appName%` in the steps. */
  appName?: string;
  /**
   * The list's place where it sits (width, alignment). Its gap and margin are set through `--mobile-app-step-list-gap`
   * and `--mobile-app-step-list-margin`, which do not depend on which stylesheet loads last.
   */
  className?: string;
  testId?: string;
}

/**
 * The numbered steps of the mobile app surfaces — the login QR's sign-in steps, the phone's "Open in the app" steps and
 * the Ado sheet's store steps — on the invite surface: a mint number badge beside each step.
 */
export const MobileAppStepList = (props: MobileAppStepListProps) => {
  const { steps, appName = '', className, testId } = props;

  return (
    <ol className={classNames(styles.steps, className)} data-testid={testId}>
      {steps.map((step, stepIndex) => (
        <li key={step} className={styles.step}>
          <span className={styles.stepNumber} aria-hidden="true">
            <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} translate={false}>
              {String(stepIndex + 1)}
            </Text>
          </span>
          <Text type={TextTypes.text} replacements={{ appName }}>
            {step}
          </Text>
        </li>
      ))}
    </ol>
  );
};

import styles from './SplitDialogSteps.module.scss';
import { classNames } from '@helpers/classNames';
import { Text } from '@vanguard/Text/Text';
import { Check } from 'lucide-react';

export interface SplitDialogStep {
  /** The flow's own step name (a Vanguard `Step.name`); `<testIdPrefix>-step-<key>`. */
  key: string;
  /** Translated. */
  label: string;
}

export interface SplitDialogStepsProps {
  steps: SplitDialogStep[];
  /** The key of the current step; a key outside the list shows every step as open. */
  activeStep: string;
  testIdPrefix: string;
}

/**
 * The steps of the split dialog's head row (sweep P31): 24 px discs (done: tinted with the check, current: the accent
 * with its number, open: tinted with the number), the label 13 px (600 on the current step) and 24 px lines between.
 * Below 768 px one line: "Step 2 of 5 · Action". An ordered list; the current item carries `aria-current="step"`.
 */
export const SplitDialogSteps = (props: SplitDialogStepsProps) => {
  const { steps, activeStep, testIdPrefix } = props;
  const activeIndex = steps.findIndex((step) => step.key === activeStep);
  const current = steps[activeIndex];

  return (
    <div data-slot="split-dialog-steps" className={styles.steps}>
      <ol className={styles.track}>
        {steps.map((step, index) => {
          const state = index < activeIndex ? 'done' : index === activeIndex ? 'current' : 'open';
          return (
            <li
              key={step.key}
              data-testid={`${testIdPrefix}-step-${step.key}`}
              data-state={state}
              aria-current={state === 'current' ? 'step' : undefined}
              className={classNames(styles.step, styles[state])}
            >
              <span className={styles.disc} aria-hidden={true}>
                {state === 'done' ? <Check size={14} strokeWidth={2.5} /> : index + 1}
              </span>
              <span className={styles.label}>
                <Text>{step.label}</Text>
              </span>
            </li>
          );
        })}
      </ol>
      {current && (
        <p className={styles.phoneLine} data-testid={`${testIdPrefix}-step-line`}>
          <Text replacements={{ current: activeIndex + 1, total: steps.length }}>{'Step %current% of %total%'}</Text>
          <span aria-hidden={true}>{' · '}</span>
          <Text>{current.label}</Text>
        </p>
      )}
    </div>
  );
};

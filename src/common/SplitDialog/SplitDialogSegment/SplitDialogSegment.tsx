import styles from './SplitDialogSegment.module.scss';
import { classNames } from '@helpers/classNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface SplitDialogSegmentOption<Value extends string = string> {
  value: Value;
  /** Translated; set `translate: false` for a name (a channel's brand). */
  label: string;
  translate?: boolean;
}

export interface SplitDialogSegmentProps<Value extends string = string> {
  options: SplitDialogSegmentOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
  /** `glass` on a flat tile (the preview pane), `tinted` on the white surface (the phone's switch). */
  look?: 'glass' | 'tinted';
  /** The group's accessible name (already translated). */
  ariaLabel?: string;
  /** Each option gets `<testIdPrefix>-<value>`. */
  testIdPrefix: string;
  className?: string;
}

/**
 * The segment of the split dialog (sweep P31): one pill track, the chosen option in the selected step. Used for the
 * previews of the preview pane (Facebook · Instagram) and for the phone's switch between the form and the preview.
 * The options are toggle buttons (`aria-pressed`), as the SWP-53 view segment.
 */
export const SplitDialogSegment = <Value extends string = string>(props: SplitDialogSegmentProps<Value>) => {
  const { options, value, onChange, look = 'glass', ariaLabel, testIdPrefix, className } = props;

  return (
    <div
      data-slot="split-dialog-segment"
      role={'group'}
      aria-label={ariaLabel}
      className={classNames(styles.segment, styles[look], className)}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type={'button'}
          data-testid={`${testIdPrefix}-${option.value}`}
          aria-pressed={option.value === value}
          className={classNames(styles.option, option.value === value && styles.selected)}
          onClick={() => onChange(option.value)}
        >
          <Text
            type={TextTypes.textCaption}
            fontWeight={option.value === value ? FontWeights.bold : FontWeights.medium}
            color="inherit"
            textWrap="no-wrap"
            translate={option.translate ?? true}
          >
            {option.label}
          </Text>
        </button>
      ))}
    </div>
  );
};

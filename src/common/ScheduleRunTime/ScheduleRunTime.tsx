import { Popover } from '@vanguard/Popover/Popover';
import { RelativeTime } from '@vanguard/RelativeTime/RelativeTime';
import { Render } from '@vanguard/Render/Render';
import { Text, TextTypes } from '@vanguard/Text/Text';
import styles from "./ScheduleRunTime.module.scss";

export interface ScheduleRunTimeProps {
  /** Static translation key that leads the moment, e.g. "Running again" / "Will run" / "Next attempt". */
  labelKey: string;
  /** Parsed instant. Missing or invalid dates render no time label. */
  date: Date | null | undefined;
  /** Exact moment formatted in the business timezone by the caller. */
  exactDateTime: string;
  /** Text colour of label and moment; defaults to the muted meta-line colour. */
  color?: string;
  /** Shown INSTEAD of label + moment once the moment has passed, so a future-tense label never reads "… ago". */
  overdueLabelKey?: string;
  /** False renders the label alone ("Running now") — the moment then only shows on hover. Default true. */
  showRelativeTime?: boolean;
}

/**
 * "<label> <relative time>" for a scheduled task ("Running again in 5 hours"), worded by the translation catalogue
 * via `<RelativeTime>` — a sibling node, since `<Text>` stringifies replacements. Hover shows the exact moment.
 */
export const ScheduleRunTime = (props: ScheduleRunTimeProps) => {
  const {
    labelKey,
    date,
    exactDateTime,
    color = "var(--fn-fg-light)",
    overdueLabelKey,
    showRelativeTime = true,
  } = props;

  if (!date || !Number.isFinite(date.getTime())) return null;

  const isOverdue = !!overdueLabelKey && date.getTime() <= Date.now();

  return (
    <Popover
      message={
        <Text type={TextTypes.textHelp} translate={false}>
          {exactDateTime}
        </Text>
      }
      position="top"
      wrapChildren={false}
    >
      <span className={styles.runTime}>
        {isOverdue ? (
          <Text type={TextTypes.textCaption} color={color} display="inline">
            {overdueLabelKey ?? ""}
          </Text>
        ) : (
          <>
            <Text type={TextTypes.textCaption} color={color} display="inline">
              {labelKey}
            </Text>
            <Render if={showRelativeTime}>
              <RelativeTime type={TextTypes.textCaption} color={color} display="inline">
                {date}
              </RelativeTime>
            </Render>
          </>
        )}
        {/* The Popover opens on mouse hover only — screen readers get the exact moment from this hidden copy. */}
        <Text type={TextTypes.textCaption} translate={false} display="inline" className={styles.visuallyHidden}>
          {exactDateTime}
        </Text>
      </span>
    </Popover>
  );
};

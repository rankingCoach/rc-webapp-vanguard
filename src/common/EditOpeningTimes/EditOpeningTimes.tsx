import type { OpeningHoursDayIntervalType, OpeningHoursDayType } from '@common/OpeningTimes/OpeningTimes';
import { classNames } from '@helpers/classNames';
import { isOvernightInterval } from '@helpers/opening-hours';
import { parseDay } from '@helpers/parse-day';
import { Accordion } from '@vanguard/Accordion/Accordion';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { RadioButtonGroup } from '@vanguard/RadioButtonGroup/RadioButtonGroup';
import { Switch } from '@vanguard/Switch/Switch';
import { Text, TextTypes, FontWeights } from '@vanguard/Text/Text';
import { Textarea } from '@vanguard/Textarea/Textarea';
import { TimePicker } from '@vanguard/TimePicker/TimePicker';
import { memo, type ReactNode, useId, useRef, useState } from 'react';

import { CopyOpeningHours } from './CopyOpeningHours';
import styles from './EditOpeningTimes.module.scss';

const EMPTY_INTERVALS: OpeningHoursDayIntervalType[] = [{ from: '', to: '' }];
const modes = [
  { labelText: 'Open on selected hours', value: 'openOnSelectedHours' },
  { labelText: 'Always open', value: 'alwaysOpen' },
];

export interface EditOpeningTimesProps {
  alwaysOpen: boolean;
  days: readonly OpeningHoursDayType[];
  showAmPm: boolean;
  allowCopyHours?: boolean;
  openingHoursNotes?: string;
  /** Supply a field here when the host binds notes to its own form. */
  notesField?: ReactNode;
  intervalIssues?: readonly { dayOfWeek: string; message: string }[];
  onNotesValueChange?: (value: string) => void;
  onAlwaysOpenChange?: (alwaysOpen: boolean) => void;
  onDayOpenChange?: (day: string, open: boolean) => void;
  onDayAllDayChange?: (day: string, openAllDay: boolean) => void;
  onIntervalsChange?: (day: string, intervals: OpeningHoursDayIntervalType[]) => void;
  onCopyHours?: (source: string, targets: string[]) => void;
}

type DayProps = OpeningHoursDayType &
  Pick<
    EditOpeningTimesProps,
    'showAmPm' | 'allowCopyHours' | 'onDayOpenChange' | 'onDayAllDayChange' | 'onIntervalsChange' | 'onCopyHours'
  >;

function IntervalAction({ add, onClick }: { add: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      className={styles.intervalAction}
      onClick={onClick}
      data-testid={add ? 'business-profile-edit-ot-day-add' : 'business-profile-edit-ot-day-remove'}
    >
      <span aria-hidden="true">
        <Icon forceSize={16} color="var(--edit-opening-times-muted)">
          {add ? IconNames.add : IconNames.remove}
        </Icon>
      </span>
      <span className={styles.visuallyHidden}>
        <Text>{add ? 'Add hours' : 'Remove hours'}</Text>
      </span>
    </button>
  );
}

const OpeningTimesDay = memo(
  ({
    dayOfWeek,
    openAllDay,
    open,
    intervals: storedIntervals,
    showAmPm,
    allowCopyHours,
    onDayOpenChange,
    onDayAllDayChange,
    onIntervalsChange,
    onCopyHours,
  }: DayProps) => {
    const intervals = storedIntervals.length > 0 ? storedIntervals : EMPTY_INTERVALS;
    const [copyTargetsOpen, setCopyTargetsOpen] = useState(false);
    const copyButton = useRef<HTMLDivElement>(null);
    const id = useId();
    const canCopy =
      allowCopyHours &&
      open &&
      (openAllDay || (storedIntervals.length > 0 && storedIntervals.every(({ from, to }) => Boolean(from && to))));
    const closeCopyTargets = () => {
      setCopyTargetsOpen(false);
      copyButton.current?.querySelector('button')?.focus();
    };
    const changeInterval = (index: number, interval: OpeningHoursDayIntervalType) =>
      onIntervalsChange?.(
        dayOfWeek,
        intervals.map((item, position) => (position === index ? interval : item)),
      );

    return (
      <ComponentContainer testId={'business-profile-edit-ot-day-' + dayOfWeek} className={styles.dayEditor}>
        <div className={styles.toggle}>
          <div className={styles.dayLabel}>
            <Text type={TextTypes.text} fontWeight={FontWeights.medium}>
              {parseDay(dayOfWeek)}
            </Text>
          </div>
          <div className={styles.headerControls}>
            {canCopy && (
              <div ref={copyButton}>
                <Button
                  onClick={() => setCopyTargetsOpen((shown) => !shown)}
                  type={ButtonTypes.muted}
                  size={ButtonSizes.small}
                  pressed={copyTargetsOpen}
                  icon={IconNames.duplicate}
                  testId="business-profile-edit-ot-day-copy"
                >
                  Copy to…
                </Button>
              </div>
            )}
            {open && (
              <button
                type="button"
                className={classNames(styles.allDayChip, openAllDay && styles.allDayChipSelected)}
                aria-pressed={openAllDay}
                onClick={() => onDayAllDayChange?.(dayOfWeek, !openAllDay)}
                data-testid="business-profile-edit-ot-day-checkbox"
              >
                <Text
                  type={TextTypes.textCaption}
                  color={openAllDay ? 'var(--edit-opening-times-accent-on, var(--opening-times-default-accent-on))' : undefined}
                >
                  24h
                </Text>
              </button>
            )}
            <Switch
              checked={open}
              size="small"
              labelPos="right"
              onCheckedChange={(checked) => {
                setCopyTargetsOpen(false);
                onDayOpenChange?.(dayOfWeek, checked);
              }}
              testId="business-profile-edit-ot-day-switch"
            >
              <span className={styles.visuallyHidden}>
                <Text>{open ? 'Open' : 'Closed'}</Text>
              </span>
            </Switch>
          </div>
        </div>

        {open && !openAllDay && (
          <div className={styles.dates}>
            {intervals.map(({ from, to }, index) => (
              <div key={index} className={styles.row}>
                <ComponentContainer
                  className={styles.timePickers}
                  testId="business-profile-edit-ot-day-datepicker-group"
                >
                  <TimePicker
                    id={id + '-' + index + '-start'}
                    containerClassName={styles.timePicker}
                    hourListType="half"
                    freeSolo
                    label="From"
                    showAmPm={showAmPm}
                    value={from}
                    onValueChange={(value) => changeInterval(index, { from: value, to })}
                    testId="business-profile-edit-ot-day-datepicker-group-from"
                  />
                  <TimePicker
                    id={id + '-' + index + '-end'}
                    containerClassName={styles.timePicker}
                    hourListType="half"
                    freeSolo
                    label={isOvernightInterval(from, to) ? 'To (next day)' : 'To'}
                    showAmPm={showAmPm}
                    value={to}
                    onValueChange={(value) => changeInterval(index, { from, to: value })}
                    testId="business-profile-edit-ot-day-datepicker-group-to"
                  />
                </ComponentContainer>
                {index === 0 && intervals.length === 1 && from && to && (
                  <IntervalAction
                    add
                    onClick={() => onIntervalsChange?.(dayOfWeek, [...intervals, { from: to, to: '' }])}
                  />
                )}
                {index > 0 && (
                  <IntervalAction
                    add={false}
                    onClick={() =>
                      onIntervalsChange?.(
                        dayOfWeek,
                        intervals.filter((_, position) => position !== index),
                      )
                    }
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {canCopy && copyTargetsOpen && (
          <CopyOpeningHours
            dayOfWeek={dayOfWeek}
            onClose={closeCopyTargets}
            onApply={(targets) => {
              onCopyHours?.(dayOfWeek, targets);
              closeCopyTargets();
            }}
          />
        )}
      </ComponentContainer>
    );
  },
);
OpeningTimesDay.displayName = 'OpeningTimesDay';

export function EditOpeningTimes({
  alwaysOpen,
  days,
  openingHoursNotes,
  notesField,
  intervalIssues = [],
  onNotesValueChange,
  onAlwaysOpenChange,
  ...dayProps
}: EditOpeningTimesProps) {
  const [notesExpanded, setNotesExpanded] = useState(Boolean(openingHoursNotes));
  const id = useId();

  return (
    <div className={styles.businessProfileEditOt} data-testid="business-profile-edit-ot">
      <div className={styles.section}>
        <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold}>
          opening times
        </Text>
      </div>
      <div className={styles.section}>
        <RadioButtonGroup
          testId="business-profile-edit-ot-radio-group"
          direction="row"
          value={alwaysOpen ? 'alwaysOpen' : 'openOnSelectedHours'}
          onValueChange={(mode) => onAlwaysOpenChange?.(mode === 'alwaysOpen')}
          options={modes}
          name={id + '-opening-times'}
        />
      </div>

      {alwaysOpen ? (
        <div className={styles.alwaysOpen}>
          <Text type={TextTypes.text} fontWeight={FontWeights.bold}>
            Your business is open 24 hours a day, 7 days a week.
          </Text>
        </div>
      ) : (
        <>
          <div className={styles.week}>
            {days.map((day) => (
              <OpeningTimesDay key={day.dayOfWeek} {...day} {...dayProps} />
            ))}
          </div>
          {intervalIssues.length > 0 && (
            <div className={styles.notice}>
              {intervalIssues.map(({ dayOfWeek, message }) => (
                <InfoBox key={dayOfWeek} type="danger" description={message} />
              ))}
            </div>
          )}
          {days.some((day) => day.intervals.length > 2) && (
            <div className={styles.notice}>
              <InfoBox
                type="info"
                description="Some directories allow only two time slots per day. Since you've added more than two, only the first two will be published in those directories. We recommend using just two time slots per day for consistent opening times across all directories."
              />
            </div>
          )}
        </>
      )}

      <div>
        <Accordion
          variant="outlined"
          disableGutters
          expanded={notesExpanded}
          onExpandedChange={setNotesExpanded}
          accordionId={id + '-opening-times-notes'}
          summaryChildren={<Text type={TextTypes.text}>Additional information regarding opening times</Text>}
          detailsChildren={
            <div className={styles.notes}>
              {notesField ?? (
                <Textarea
                  placeholder="Write here additional information"
                  infoText="e.g. Opened also on national holidays."
                  value={openingHoursNotes}
                  onValueChange={onNotesValueChange}
                  testId="business-profile-edit-ot-description"
                />
              )}
            </div>
          }
        />
      </div>
    </div>
  );
}

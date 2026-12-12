import { parseDay } from '@helpers/parse-day';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { useState } from 'react';
import styles from './EditOpeningTimes.module.scss';

const WEEKDAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];
const WEEK = [...WEEKDAYS, 'sat', 'sun'];

interface CopyOpeningHoursProps {
  dayOfWeek: string;
  onClose: () => void;
  onApply: (days: string[]) => void;
}

export const CopyOpeningHours = ({ dayOfWeek, onClose, onApply }: CopyOpeningHoursProps) => {
  const [selectedDays, setSelectedDays] = useState<string[]>([]);
  const otherDays = WEEK.filter((day) => day !== dayOfWeek);
  const presets = [
    { label: 'All other days', days: otherDays },
    { label: 'Weekdays', days: WEEKDAYS.filter((day) => day !== dayOfWeek) },
  ];

  return (
    <fieldset
      className={styles.copyTargets}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      data-testid={'business-profile-edit-ot-day-copy-targets'}
    >
      <legend>
        <Text fontWeight={FontWeights.medium}>Copy opening hours to</Text>
      </legend>
      <Text type={TextTypes.textHelp}>Selected days will open with these hours, replacing their current hours.</Text>
      <div className={styles.presets}>
        {presets.map(({ label, days }) => (
          <Button
            key={label}
            onClick={() => setSelectedDays(days)}
            type={ButtonTypes.muted}
            size={ButtonSizes.small}
            pressed={days.length === selectedDays.length && days.every((day) => selectedDays.includes(day))}
          >
            {label}
          </Button>
        ))}
      </div>
      <div className={styles.dayChoices}>
        {otherDays.map((day) => (
          <label key={day} className={styles.dayChoice}>
            <input
              type="checkbox"
              checked={selectedDays.includes(day)}
              onChange={(event) => {
                const checked = event.currentTarget.checked;
                setSelectedDays((selected) =>
                  checked ? [...selected, day] : selected.filter((value) => value !== day),
                );
              }}
            />
            <Text>{parseDay(day)}</Text>
          </label>
        ))}
      </div>
      <div className={styles.copyActions}>
        <Button type={ButtonTypes.default} size={ButtonSizes.small} onClick={onClose}>
          Cancel
        </Button>
        <Button
          type={ButtonTypes.primary}
          size={ButtonSizes.small}
          disabled={selectedDays.length === 0}
          onClick={() => onApply(selectedDays)}
          testId={'business-profile-edit-ot-day-copy-apply'}
        >
          Apply
        </Button>
      </div>
    </fieldset>
  );
};

import styles from './DateRangePickerNavigator.module.scss';
import { formatLegacy, parseLegacy, weekdaysShortEn } from '@helpers/_internal/legacy-date';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { getDefaultOptions } from 'date-fns';
import React from 'react';
import { CalendarProps } from 'react-date-range';

export const DateRangePickerNavigator = (
  currFocusedDate: Date,
  changeShownDate: (value: Date | number | string, mode?: 'set' | 'setYear' | 'setMonth' | 'monthOffset') => void,
  props: CalendarProps,
) => {
  const { locale, weekStartsOn } = props;
  const focused = parseLegacy(currFocusedDate);
  const month = formatLegacy(focused, 'MMMM');
  const year = focused.getFullYear();

  const defaults: { weekStartsOn?: number; locale?: { options?: { weekStartsOn?: number } } } = getDefaultOptions();
  const firstDay =
    weekStartsOn ?? locale?.options?.weekStartsOn ?? defaults.weekStartsOn ?? defaults.locale?.options?.weekStartsOn ?? 0;
  const weekdays = weekdaysShortEn();
  const weekArray = translationService.translateArray([
    ...weekdays.slice(firstDay),
    ...weekdays.slice(0, firstDay),
  ]);

  const iconStyles = { padding: 20, height: 40 };
  const daysStyles = {
    padding: 'var(--date-range-weekday-padding, 8px)',
    paddingBlock: 'var(--date-range-weekday-padding-block, 8px)',
    height: 'var(--date-range-day-size, 40px)',
  };
  return (
    <div className={styles.navigator}>
      <div style={iconStyles} className={styles.headerRow}>
        <Button
          onClick={() => changeShownDate(-1, 'monthOffset')}
          iconColor={'--n700'}
          iconLeft={IconNames.arrowLeft}
          type={ButtonTypes.default}
          size={ButtonSizes.medium}
        />
        <div className={styles.monthLabel}>
          <Text textTight={true} fontWeight={FontWeights.bold}>
            {month}
          </Text>
          <Text translate={false} textTight={true} fontWeight={FontWeights.bold}>
            {year}
          </Text>
        </div>
        <Button
          onClick={() => changeShownDate(1, 'monthOffset')}
          iconColor={'--n700'}
          iconLeft={IconNames.arrowRight}
          type={ButtonTypes.default}
          size={ButtonSizes.medium}
        />
      </div>
      <div
        data-slot="date-range-weekdays"
        style={daysStyles}
        className={styles.headerRow}
      >
        {weekArray.map((day) => {
          return (
            <div
              className={styles.weekday}
              key={day}
              style={{ width: 'var(--date-range-day-size, 44px)' }}
            >
              <Text textTight={true} fontWeight={FontWeights.bold}>
                {day}
              </Text>
            </div>
          );
        })}
      </div>
    </div>
  );
};

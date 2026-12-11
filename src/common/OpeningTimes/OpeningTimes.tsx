import { OpeningTimesItem } from '@common/OpeningTimes/OpeningTimesItem/OpeningTimesItem';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

import { consolidateDays } from './OpeningTimes.helpers';
import styles from './OpeningTimes.module.scss';

/**
 * Types
 */
export type OpeningHoursDayIntervalType = {
  from: string;
  to: string;
};

export type OpeningHoursDayType = {
  dayOfWeek: string;
  openAllDay: boolean;
  open: boolean;
  intervals: OpeningHoursDayIntervalType[];
};

export type OpeningHoursType = {
  openingHoursNotes?: string;
  alwaysOpen: boolean;
  noHoursAvailable: boolean;
  openingHoursDays: OpeningHoursDayType[];
  showAmPm: boolean;
};

// Props
export type OpeningTimesProps = OpeningHoursType & {
  className?: string;
  testId?: string;
  /** If true, consolidates consecutive days with identical hours */
  simplified?: boolean;
  /** Maximum rows to display (only applies when simplified = true) */
  maxRows?: number;
  /** Shows "..." when rows are truncated (requires simplified + maxRows) */
  showMoreIndicator?: boolean;
};

/**
 * Component
 */
export const OpeningTimes = (props: OpeningTimesProps) => {
  const {
    openingHoursDays,
    noHoursAvailable,
    className,
    testId = 'OpeningTimes_Container',
    alwaysOpen,
    showAmPm,
    simplified = false,
    maxRows,
    showMoreIndicator = true,
  } = props;

  if (simplified) {
    if (noHoursAvailable) {
      return (
        <ComponentContainer data-slot={'opening-times'} className={classNames(className, styles.flex)} testId={testId}>
          <Text type={TextTypes.textHelp}>No Hours</Text>
        </ComponentContainer>
      );
    }

    const consolidatedDays = consolidateDays(openingHoursDays, showAmPm);
    const displayDays = maxRows ? consolidatedDays.slice(0, maxRows) : consolidatedDays;
    const hasMore = maxRows ? consolidatedDays.length > maxRows : false;

    return (
      <ComponentContainer
        data-slot={'opening-times'}
        className={classNames(className, styles.flex, styles.rightAligned)}
        testId={testId}
      >
        {displayDays.map((item, index) => {
          const isLastRow = index === displayDays.length - 1;
          const shouldShowIndicator = isLastRow && hasMore && showMoreIndicator;

          return (
            <div key={index} className={styles.simplifiedItem}>
              <div className={styles.dayRange}>
                <Text type={TextTypes.textHelp}>{item.firstDay}</Text>
                {item.lastDay && (
                  <div className={styles.dayRange}>
                    <Text translate={false}>{'-'}</Text>
                    <Text type={TextTypes.textHelp}>{item.lastDay}</Text>
                  </div>
                )}
              </div>
              <Text type={TextTypes.textHelp}>
                {item.hours}
                {shouldShowIndicator && ' ...'}
              </Text>
            </div>
          );
        })}
      </ComponentContainer>
    );
  }

  return (
    <ComponentContainer data-slot={'opening-times'} className={classNames(className, styles.flex)} testId={testId}>
      {openingHoursDays.map((item) => {
        return (
          <OpeningTimesItem
            key={item.dayOfWeek}
            {...item}
            noHoursAvailable={noHoursAvailable}
            alwaysOpen={alwaysOpen}
            showAmPm={showAmPm}
          />
        );
      })}
    </ComponentContainer>
  );
};

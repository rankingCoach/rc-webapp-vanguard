import { OpeningTimesItem } from '@common/OpeningTimes/OpeningTimesItem/OpeningTimesItem';
import { classNames } from '@helpers/classNames';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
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
  /** The rows' text type; `textHelp` when omitted. */
  textType?: TextTypes;
  /** The rows' weight; Text's default when omitted. */
  textWeight?: FontWeights;
  /** The rows' colour; Text's default when omitted. */
  textColor?: string;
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
    textType = TextTypes.textHelp,
    textWeight,
    textColor,
  } = props;

  if (simplified) {
    if (noHoursAvailable) {
      return (
        <ComponentContainer data-slot={'opening-times'} className={classNames(className, styles.flex)} testId={testId}>
          <Text type={textType} fontWeight={textWeight} color={textColor}>
            No Hours
          </Text>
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
                <Text type={textType} fontWeight={textWeight} color={textColor}>
                  {item.firstDay}
                </Text>
                {item.lastDay && (
                  <div className={styles.dayRange}>
                    <Text type={textType} fontWeight={textWeight} color={textColor} translate={false}>
                      {'-'}
                    </Text>
                    <Text type={textType} fontWeight={textWeight} color={textColor}>
                      {item.lastDay}
                    </Text>
                  </div>
                )}
              </div>
              <Text type={textType} fontWeight={textWeight} color={textColor}>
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

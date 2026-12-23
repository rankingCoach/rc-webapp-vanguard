import styles from './StarAverage.module.scss';
import { useFormatNumberInLocale } from '@custom-hooks/use-format-number-in-locale';
import { classNames } from '@helpers/classNames';
import { StarRating } from '@vanguard/StarRating/StarRating';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

/** The highest star average; a larger value is shown as five stars, as Vanguard's `Rating` clamps it. */
const MAX_STAR_AVERAGE = 5;

/** Vanguard's `Rating` sizes its value at 90 % of the star size when no value size is given. */
const VALUE_SIZE_PER_STAR_SIZE = 0.9;

const getValueType = (size: number) => {
  if (size <= 13) return TextTypes.textCaption;
  if (size <= 15) return TextTypes.textHelp;
  if (size <= 17) return TextTypes.text;
  if (size <= 22) return TextTypes.textIntro;
  return TextTypes.heading4;
};

export interface StarAverageProps {
  /** The average rating (0 … 5). */
  value: number;
  /** Size of one star in px. */
  starSize: number;
  /** The colour of the filled stars (a token name such as `--a2900`, or a CSS colour). */
  starColor: string;
  /** The colour of the empty stars; Vanguard's default when omitted. */
  starBackgroundColor?: string;
  /** The size of the value in px, shown in the closest text type; 90 % of the star size when omitted, as Vanguard's `Rating`. */
  valueSize?: number;
  /** The colour of the value. */
  valueColor?: string;
  /** A restricted value: a blurred "0,0" and grey stars, never the real average. */
  isBlurred?: boolean;
  className?: string;
  /** The root's test id; the value carries `<testId>-value`. */
  testId?: string;
}

/**
 * A star average: the value with one decimal, then five stars. It replaces Vanguard's `Rating`, which prints the value
 * with `toFixed(1)` ("4.8" on a German page) and has no formatter; this writes it in the app's number locale
 * (the VanguardEnvironment locale; rc-webapp feeds `Location.locale`. German without one: "4,8", "4,0").
 */
export const StarAverage = (props: StarAverageProps) => {
  const {
    value,
    starSize,
    starColor,
    starBackgroundColor,
    valueSize = starSize * VALUE_SIZE_PER_STAR_SIZE,
    valueColor = '--fn-fg',
    isBlurred = false,
    className,
    testId = 'star-average',
  } = props;
  const { format } = useFormatNumberInLocale();
  const shownValue = isBlurred ? 0 : Math.min(value, MAX_STAR_AVERAGE);

  return (
    <div className={classNames(styles.starAverage, className)} data-testid={testId}>
      <Text
        translate={false}
        fontWeight={FontWeights.bold}
        type={getValueType(valueSize)}
        color={valueColor}
        isBlurred={isBlurred}
        className={styles.value}
        testId={`${testId}-value`}
      >
        {format(shownValue, 1, 1)}
      </Text>
      <StarRating
        value={shownValue}
        size={starSize}
        readonly
        color={isBlurred ? 'var(--fn-fg-lightest)' : starColor}
        bgColor={starBackgroundColor}
        isBlurred={isBlurred}
      />
    </div>
  );
};

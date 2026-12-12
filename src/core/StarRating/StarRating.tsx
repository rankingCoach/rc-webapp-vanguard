import { dataFlag } from '@helpers/data-attributes';
import { useHover } from '@custom-hooks/use-hover';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import { parseCssVariable } from '../../helpers/css-variables-parser';
import {
  detailsFromEvent,
  type NonCancelableChangeDetails,
  type ValueChangeHandler,
  withoutCancel,
} from '../../primitives/core/change-details';
import { StarView } from './Star/Star';
import type { StarValueChangedEvent } from './Star/Star.types';
import styles from './StarRating.module.scss';

export interface StarRatingProps {
  disabled?: boolean;
  readonly?: boolean;
  value: number;
  size: number;
  color?: string;
  bgColor?: string;
  bgHoverColor?: string;
  maxNumberOfStars?: number;
  isBlurred?: boolean;
  step?: number;
  onValueChange?: ValueChangeHandler<number, NonCancelableChangeDetails<'item-press'>>;
}

export const StarRating = (props: StarRatingProps) => {
  const { size, maxNumberOfStars = 5, isBlurred, readonly = true, disabled = false, step = 0.5, onValueChange } = props;
  const interactive = !readonly && !disabled;
  let { value = 0, color, bgColor, bgHoverColor } = props;
  color = parseCssVariable(color);
  bgColor = parseCssVariable(bgColor);
  bgHoverColor = parseCssVariable(bgHoverColor);
  const [hoverValue, setHoverValue] = useState(0);
  const [isHoverInteractionEnabled, setIsHoverInteractionEnabled] = useState(!readonly);
  const reEnableTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (reEnableTimer.current) clearTimeout(reEnableTimer.current);
  }, []);
  const container = useRef<HTMLDivElement>(null);
  const isContainerHovered = useHover(container);

  if (value > maxNumberOfStars) {
    value = maxNumberOfStars;
  }

  const extractUniqueValue = (value: number, pos: number) => {
    const realValue = value - pos;
    return realValue > 0 ? realValue : 0;
  };

  const getRatingValueFromEvent = (event: StarValueChangedEvent, index: number) =>
    step === 1
      ? Math.ceil(event.value + index)
      : Math.min(Math.ceil((event.value + index) / step) * step, maxNumberOfStars);

  const handleChange = (value: StarValueChangedEvent, index: number, event: React.MouseEvent) => {
    if (!interactive || !onValueChange) return;

    onValueChange(
      getRatingValueFromEvent(value, index),
      withoutCancel(detailsFromEvent('item-press', event)) as NonCancelableChangeDetails<'item-press'>,
    );
    setIsHoverInteractionEnabled(false);
    setHoverValue(0);
    if (reEnableTimer.current) clearTimeout(reEnableTimer.current);
    reEnableTimer.current = setTimeout(() => setIsHoverInteractionEnabled(!readonly), 2000);
  };

  const handleHoverChange = (event: StarValueChangedEvent, index: number) => {
    if (!interactive || !isHoverInteractionEnabled) return;

    setHoverValue(getRatingValueFromEvent(event, index));
  };

  useEffect(() => {
    if (!isContainerHovered || disabled) setHoverValue(0);
  }, [isContainerHovered, disabled]);

  const starRatingClassName = useMemo(() => {
    const classes = [styles.starRating];
    if (interactive) classes.push(styles.starRatingInteractive);
    return classes.join(' ');
  }, [interactive]);

  return (
    <div data-slot={'star-rating'} data-readonly={dataFlag(readonly)} className={starRatingClassName} ref={container} data-testid="star-rating" data-rating={value}>
      {[...Array(maxNumberOfStars)].map((item, index) => {
        return (
          <StarView
            key={index}
            index={index}
            color={color}
            bgColor={bgColor}
            bgHoverColor={bgHoverColor}
            size={size}
            value={extractUniqueValue(value, index)}
            hoverValue={extractUniqueValue(hoverValue, index)}
            isBlurred={isBlurred}
            readonly={readonly}
            disabled={disabled}
            onChange={(value, event) => handleChange(value, index, event)}
            onHoverUpdate={(e) => handleHoverChange(e, index)}
          />
        );
      })}
    </div>
  );
};

import { alignItemsCenter, dFlex, gap2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React, { useEffect, useRef, useState } from 'react';

export interface ReviewsTypesSelection {
  automaticallyReplyToGoodReviews: boolean;
  automaticallyReplyToNeutralReviews: boolean;
  automaticallyReplyToBadReviews: boolean;
}

export interface ReviewsTypesCheckboxGroupProps {
  value?: Partial<ReviewsTypesSelection>;
  onChange?: (value: ReviewsTypesSelection) => void;
}

export const ReviewsTypesCheckboxGroup = (props: ReviewsTypesCheckboxGroupProps) => {
  const { value, onChange } = props;

  const {
    automaticallyReplyToGoodReviews = false,
    automaticallyReplyToBadReviews = false,
    automaticallyReplyToNeutralReviews = false,
  } = value ?? {};
  const current: ReviewsTypesSelection = {
    automaticallyReplyToGoodReviews,
    automaticallyReplyToNeutralReviews,
    automaticallyReplyToBadReviews,
  };

  // Controlled: CheckBox keeps its own checked state and resyncs only when `checked` changes, so a change the host
  // declines (value unchanged after onChange) would stay visibly checked. Remount the group in that case.
  const [attempt, setAttempt] = useState(0);
  const [resync, setResync] = useState(0);
  const proposed = useRef<ReviewsTypesSelection | undefined>(undefined);
  const containerRef = useRef<HTMLDivElement>(null);
  // The remount replaces the inputs: keep keyboard focus on the same checkbox.
  const focusedIndex = useRef<number | undefined>(undefined);
  const emit = (next: ReviewsTypesSelection) => {
    proposed.current = next;
    onChange?.(next);
    setAttempt((previous) => previous + 1);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per change attempt, after the host re-rendered
  useEffect(() => {
    const next = proposed.current;
    proposed.current = undefined;
    if (
      next &&
      (next.automaticallyReplyToGoodReviews !== automaticallyReplyToGoodReviews ||
        next.automaticallyReplyToNeutralReviews !== automaticallyReplyToNeutralReviews ||
        next.automaticallyReplyToBadReviews !== automaticallyReplyToBadReviews)
    ) {
      const inputs = Array.from(containerRef.current?.querySelectorAll('input') ?? []);
      const index = inputs.indexOf(document.activeElement as HTMLInputElement);
      focusedIndex.current = index >= 0 ? index : undefined;
      setResync((previous) => previous + 1);
    }
  }, [attempt]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: runs once per remount
  useEffect(() => {
    if (focusedIndex.current !== undefined) {
      containerRef.current?.querySelectorAll('input')[focusedIndex.current]?.focus();
      focusedIndex.current = undefined;
    }
  }, [resync]);

  return (
    <ComponentContainer key={resync} innerRef={containerRef} className={classNames(dFlex, alignItemsCenter, gap2)}>
      <CheckBox
        className="review-type"
        checked={
          automaticallyReplyToGoodReviews || automaticallyReplyToNeutralReviews || automaticallyReplyToBadReviews
        }
        intermediate={
          (!automaticallyReplyToGoodReviews ||
            !automaticallyReplyToBadReviews ||
            !automaticallyReplyToNeutralReviews) &&
          !(automaticallyReplyToGoodReviews && automaticallyReplyToBadReviews && automaticallyReplyToNeutralReviews)
        }
        onChange={(e) => {
          emit({
            ...current,
            automaticallyReplyToGoodReviews: e.target.checked,
            automaticallyReplyToNeutralReviews: e.target.checked,
            automaticallyReplyToBadReviews: e.target.checked,
          });
        }}
        label={'All'}
      />
      <CheckBox
        className="review-type"
        checked={automaticallyReplyToGoodReviews}
        onChange={(e) => {
          emit({
            ...current,
            automaticallyReplyToGoodReviews: e.target.checked,
          });
        }}
        label={'Positive'}
      />
      <CheckBox
        className="review-type"
        checked={automaticallyReplyToNeutralReviews}
        onChange={(e) => {
          emit({
            ...current,
            automaticallyReplyToNeutralReviews: e.target.checked,
          });
        }}
        label={'Neutral'}
      />
      <CheckBox
        className="review-type"
        checked={automaticallyReplyToBadReviews}
        onChange={(e) => {
          emit({
            ...current,
            automaticallyReplyToBadReviews: e.target.checked,
          });
        }}
        label={'Negative'}
      />
    </ComponentContainer>
  );
};

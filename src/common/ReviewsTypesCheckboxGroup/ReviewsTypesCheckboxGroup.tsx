import { alignItemsCenter, dFlex, gap2 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { CheckBox } from '@vanguard/CheckBox/CheckBox';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React from 'react';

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

  return (
    <ComponentContainer className={classNames(dFlex, alignItemsCenter, gap2)}>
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
          onChange?.({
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
          onChange?.({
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
          onChange?.({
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
          onChange?.({
            ...current,
            automaticallyReplyToBadReviews: e.target.checked,
          });
        }}
        label={'Negative'}
      />
    </ComponentContainer>
  );
};

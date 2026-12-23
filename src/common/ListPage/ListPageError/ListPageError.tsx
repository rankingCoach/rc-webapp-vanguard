import cardStyles from '../ListPageCard.module.scss';
import { EntityListError } from '@common/EntityListPage/EntityListError/EntityListError';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import React from 'react';

export interface ListPageErrorProps {
  /** Loads the list again (the page's refresh function). */
  onRetry: () => void;
}

/**
 * A failed list request (P13, SWP-13, 16, 23): the list error of P8 (the empty block with the red disc and "Try again")
 * in a white card, in place of the loader that would turn forever. Rendered by ListPage only under the design
 * language.
 */
export const ListPageError = (props: ListPageErrorProps) => {
  const { onRetry } = props;

  return (
    <SurfaceCard padded className={cardStyles.card} testId={'list-page-error'}>
      <EntityListError onRetry={onRetry} />
    </SurfaceCard>
  );
};

import cardStyles from '../ListPageCard.module.scss';
import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { FunnelX } from 'lucide-react';
import React from 'react';

export interface ListPageNoMatchProps {
  /** A translation key, e.g. "No reviews match your filter". */
  title: string;
  /** An optional sentence below the title (a translation key). */
  text?: string;
  /** The reset button's label (a translation key). */
  actionLabel?: string;
  onResetFilters: () => void;
}

/**
 * A filter without a match (P12, SWP-13, 16, 23): the design language's empty block in a white card, with one tinted
 * button that resets the filters, in place of the bare end message "You’ve reached the end of the list.". Rendered by
 * ListPage only under the design language.
 */
export const ListPageNoMatch = (props: ListPageNoMatchProps) => {
  const { title, text, actionLabel = 'Reset filters', onResetFilters } = props;

  return (
    <SurfaceCard padded className={cardStyles.card} testId={'list-page-no-match'}>
      <EmptyStateBlock
        testId={'list-page-no-match-block'}
        icon={FunnelX}
        title={title}
        text={text}
        actions={
          <Button
            testId={'list-page-filter-reset'}
            type={ButtonTypes.muted}
            size={ButtonSizes.large}
            onClick={onResetFilters}
          >
            {actionLabel}
          </Button>
        }
      />
    </SurfaceCard>
  );
};

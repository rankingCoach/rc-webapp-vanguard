import { FlatPageSection } from '@common/FlatPage/FlatPageSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { Fragment, type ReactElement, type ReactNode } from 'react';

import styles from './ReputationReviewSourcesList.module.scss';

export interface ReputationReviewSourcesListProps {
  layout?: 'panel' | 'cards';
  /**
   * `title`: already translated, trusted markup (as the 4.x view rendered its translated group titles), rendered once,
   * tags included, in both layouts; its accessible text is its text content.
   */
  groups: readonly { id: string; title?: string; items: readonly ReactElement[] }[];
  loading?: ReactElement;
  failure?: ReactElement;
  empty?: ReactNode;
}

export const ReputationReviewSourcesList = ({ layout = 'panel', groups, loading, failure, empty }: ReputationReviewSourcesListProps) => {
  if (loading) return loading;
  if (failure) return failure;
  if (empty) return <div data-testid="review-sources-empty">{empty}</div>;

  if (layout === 'cards') {
    return (
      <div className={styles.cardsGroups}>
        {groups.filter(({ items }) => items.length > 0).map(({ id, title, items }) => {
          const cards = (
            <div className={styles.cardsRow}>
              {items.map((item) => (
                <SurfaceCard key={item.key} className={styles.sourceCard} testId="ReputationReviewSources_SourceCard">
                  {item}
                </SurfaceCard>
              ))}
            </div>
          );
          return title ? (
            <FlatPageSection key={id} title={title} translateTitle={false}>{cards}</FlatPageSection>
          ) : <Fragment key={id}>{cards}</Fragment>;
        })}
      </div>
    );
  }

  return (
    <div>
      {groups.map(({ id, title, items }) => (
        <Fragment key={id}>
          <div className={styles.title}>
            <Text fontWeight={FontWeights.medium} translate={false}>{title ?? ''}</Text>
          </div>
          <div className={styles.row}>
            {items.map((item) => <div key={item.key}>{item}</div>)}
          </div>
        </Fragment>
      ))}
    </div>
  );
};

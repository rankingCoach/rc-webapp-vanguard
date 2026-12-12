import { AiVisibilityCategoriesCard, type AiVisibilityCategoriesCardProps } from '@common/AiVisibilityCategoriesCard/AiVisibilityCategoriesCard';
import { FlatPageSection } from '@common/FlatPage/FlatPageSection';
import styles from './AiVisibilityCategories.module.scss';

export type AiVisibilityCategory<Id extends string = string> = Omit<AiVisibilityCategoriesCardProps, 'onRecommendationsClick'> & {
  id: Id;
};

export interface AiVisibilityCategoriesProps<Id extends string = string> {
  categories: readonly AiVisibilityCategory<Id>[];
  onRecommendationsClick?: (id: Id) => void;
}

export const AiVisibilityCategories = <Id extends string>({
  categories,
  onRecommendationsClick,
}: AiVisibilityCategoriesProps<Id>) => (
  <FlatPageSection title="AI visibility categories">
    <div className={styles.aiVisibilityCategories}>
      {categories.map(({ id, ...card }) => (
        <AiVisibilityCategoriesCard
          key={id}
          {...card}
          onRecommendationsClick={onRecommendationsClick ? () => onRecommendationsClick(id) : undefined}
        />
      ))}
    </div>
  </FlatPageSection>
);

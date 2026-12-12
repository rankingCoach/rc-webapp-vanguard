import { cardSectionFullWidth } from '@common/CardSection/CardSection';
import {
  EngagementBoxCard,
  EngagementBoxCardPlaceholder,
  type EngagementBoxCardProps,
} from '@common/EngagementBoxCard/EngagementBoxCard';

export type EngagementBoxCardsItem = Omit<EngagementBoxCardProps, 'className' | 'testId'> & {
  type: string;
};

export interface EngagementBoxCardsProps {
  items: readonly EngagementBoxCardsItem[];
  isLoading?: boolean;
  testId?: string;
}

export const EngagementBoxCards = ({ items, isLoading, testId = 'EngagementBoxCards' }: EngagementBoxCardsProps) => {
  const className = items.length === 1 ? cardSectionFullWidth : undefined;

  return items.map(({ type, ...item }) =>
    isLoading ? (
      <EngagementBoxCardPlaceholder key={type} className={className} />
    ) : (
      <EngagementBoxCard key={type} {...item} className={className} testId={`${testId}_${type}`} />
    ),
  );
};

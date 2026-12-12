import { ViewInsightsBtn } from '@common/ViewInsightsBtn/ViewInsightsBtn';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { FontWeights, Text } from '@vanguard/Text/Text';
import styles from './LocalVisibilityVsCompetitorsContent.module.scss';

export type LocalVisibilityResult =
  | { kind: 'ranked'; rank: number; city: string; message: string }
  | { kind: 'unranked'; message: string; suggestion?: string };

export interface LocalVisibilityVsCompetitorsContentProps {
  result: LocalVisibilityResult;
  onViewInsights: () => void;
}

export const LocalVisibilityVsCompetitorsContent = ({ result, onViewInsights }: LocalVisibilityVsCompetitorsContentProps) => (
  <div className={styles.container}>
    <span />
    <div className={styles.content}>
      {result.kind === 'unranked' ? (
        <div className={styles.unrankedContainer}>
          <Text translate={false} fontWeight={FontWeights.bold}>{escapeHtmlText(result.message)}</Text>
          {result.suggestion && <Text translate={false} color="--fn-fg-light">{escapeHtmlText(result.suggestion)}</Text>}
        </div>
      ) : (
        <div className={classNames(styles.rankingContainer, result.rank === 1 && styles.goldenRank)}>
          <Text translate={false} fontWeight={FontWeights.bold}>
            {result.message.replace(/%rank_number%|%city_name%/g, (field) =>
              field === '%rank_number%' ? String(result.rank) : escapeHtmlText(result.city),
            )}
          </Text>
        </div>
      )}
      <div className={styles.hr} />
    </div>
    <ViewInsightsBtn onViewInsights={onViewInsights} />
  </div>
);

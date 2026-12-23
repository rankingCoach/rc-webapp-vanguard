import styles from './InsightsReportCard.module.scss';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface InsightsReportCardProps {
  title: string;
  children: ReactNode;
  /**
   * `false`: the children are cards themselves (such as chart cards), the title stays a section title above them.
   */
  card?: boolean;
  testId?: string;
}

/**
 * Cards layout of the Google Ads insights: one white card with the report's title inside it. Vanguard's tables in the
 * report take the quiet data-table look.
 */
export const InsightsReportCard = (props: InsightsReportCardProps) => {
  const { title, children, card = true, testId } = props;

  if (card) {
    return (
      <section data-testid={testId}>
        <SurfaceCard padded className={styles.reportCard}>
          <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} className={styles.cardTitle}>
            {title}
          </Text>
          {children}
        </SurfaceCard>
      </section>
    );
  }

  return (
    <section className={styles.report} data-testid={testId}>
      <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} className={styles.title}>
        {title}
      </Text>
      {children}
    </section>
  );
};

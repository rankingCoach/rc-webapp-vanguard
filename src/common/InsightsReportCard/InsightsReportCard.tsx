import styles from './InsightsReportCard.module.scss';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

export interface InsightsReportCardProps {
  title: string;
  children: ReactNode;
  /**
   * `false`: the children are cards themselves (the design language's chart cards), the title stays a section title
   * above them.
   */
  card?: boolean;
  testId?: string;
}

/**
 * Cards layout of the Google Ads insights: a report's title on the page background, the report in a card below it.
 * Under the design language (SWP-56 note 7) the title is the card's own title inside it (18 / 24 / 700) and Vanguard's
 * tables in the report take the data-table look of P28.
 */
export const InsightsReportCard = (props: InsightsReportCardProps) => {
  const { title, children, card = true, testId } = props;
  const hasDesignLanguage = useHasDesignLanguageAttribute();

  if (hasDesignLanguage && card) {
    return (
      <section data-testid={testId}>
        <SurfaceCard padded className={styles.designLanguageCard}>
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
      {card ? <SurfaceCard padded>{children}</SurfaceCard> : children}
    </section>
  );
};

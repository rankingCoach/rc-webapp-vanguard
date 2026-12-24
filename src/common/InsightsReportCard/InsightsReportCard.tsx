import styles from './InsightsReportCard.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { TableTextContext, type TableTextPresentation } from '@vanguard/Table/TableTextContext';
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

/** The quiet data table's type: light caption titles, the first column bold at the left. */
const REPORT_TABLE_TEXT: TableTextPresentation = {
  header: { type: TextTypes.textCaption, fontWeight: FontWeights.bold, color: TEXT_INK_LIGHT },
  cell: { type: TextTypes.textHelp, color: TEXT_INK },
  firstCell: { fontWeight: FontWeights.bold, textAlign: 'left' },
};

/**
 * Cards layout of the Google Ads insights: one white card with the report's title inside it. Vanguard's tables in the
 * report take the quiet data-table look; a cell that renders its own Text gives it the same props.
 */
export const InsightsReportCard = (props: InsightsReportCardProps) => {
  const { title, children, card = true, testId } = props;

  if (card) {
    return (
      <section data-testid={testId}>
        <SurfaceCard padded className={styles.reportCard}>
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={TEXT_INK} role="heading" aria-level={4}>
            {title}
          </Text>
          <TableTextContext.Provider value={REPORT_TABLE_TEXT}>{children}</TableTextContext.Provider>
        </SurfaceCard>
      </section>
    );
  }

  return (
    <section className={styles.report} data-testid={testId}>
      <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={TEXT_INK} role="heading" aria-level={4}>
        {title}
      </Text>
      {children}
    </section>
  );
};

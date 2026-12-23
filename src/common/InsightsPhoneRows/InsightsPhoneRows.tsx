import styles from './InsightsPhoneRows.module.scss';
import { useState } from 'react';
import { FontWeights } from '@vanguard/Text/Text';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { InsightsPhoneRow, InsightsPhoneRowData } from './InsightsPhoneRow/InsightsPhoneRow';
import { InsightsPhoneRowsSkeleton } from './InsightsPhoneRowsSkeleton/InsightsPhoneRowsSkeleton';

export type { InsightsPhoneFigure, InsightsPhoneRowData } from './InsightsPhoneRow/InsightsPhoneRow';

/** Rows shown before "Show more", as many as the table's first page. */
export const INSIGHTS_PHONE_ROWS_INITIAL_COUNT = 6;

export interface InsightsPhoneRowsProps {
  rows: InsightsPhoneRowData[];
  isLoading: boolean;
  /** Root test id; the rows take `<testId>-row`, the toggle `<testId>-toggle`. */
  testId: string;
}

/**
 * Design language, phones (SWP-99 rule: a table of more than two columns becomes rows and never scrolls sideways
 * inside a card): an insights table of the Google Ads overview as rows. Each row has its name on its own line and the
 * figures under it in three fixed columns (the ad card's figures, SWP-56). The first six rows show; "Show more" lists
 * all of them. Rendered under the design language only, shown below 768 px (the table above).
 */
export const InsightsPhoneRows = (props: InsightsPhoneRowsProps) => {
  const { rows, isLoading, testId } = props;
  const [isExpanded, setIsExpanded] = useState(false);

  const visibleRows = isExpanded ? rows : rows.slice(0, INSIGHTS_PHONE_ROWS_INITIAL_COUNT);
  const hasMoreRows = rows.length > INSIGHTS_PHONE_ROWS_INITIAL_COUNT;

  return (
    <div className={styles.list} data-testid={testId}>
      {isLoading ? (
        <InsightsPhoneRowsSkeleton testId={`${testId}-loading`} />
      ) : (
        visibleRows.map((row) => <InsightsPhoneRow key={row.id} row={row} testId={`${testId}-row`} />)
      )}
      {!isLoading && hasMoreRows && (
        <Button
          type={ButtonTypes.muted}
          size={ButtonSizes.small}
          fontWeight={FontWeights.bold}
          htmlType={'button'}
          className={styles.toggle}
          testId={`${testId}-toggle`}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  );
};

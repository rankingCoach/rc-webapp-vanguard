import { InsightsReportCard } from '@common/InsightsReportCard/InsightsReportCard';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { px3, px6, pxMobile2, py2, py4 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import type { ReactNode } from 'react';

import styles from './AccountOverviewInsights.module.scss';

export interface AccountOverviewInsightsProps {
  layout?: 'panel' | 'cards';
  isReport?: boolean;
  labels: { performance: string; budget: string; taxes: string };
  header: ReactNode;
  summary: ReactNode;
  upsell?: ReactNode;
  performance: ReactNode;
  keywords: ReactNode;
  searchTerms: ReactNode;
  budget: ReactNode;
  taxes?: ReactNode;
}

export const AccountOverviewInsights = ({
  layout = 'panel', isReport, labels, header, summary, upsell, performance, keywords, searchTerms, budget, taxes,
}: AccountOverviewInsightsProps) => {
  const designLanguage = useHasDesignLanguageAttribute();

  if (layout === 'cards') {
    return (
      <div className={styles.cardsLayout} data-testid="ga-insights">
        <div className={styles.cardsStack}>
          {header}
          <SurfaceCard padded>{summary}</SurfaceCard>
        </div>
        {!isReport && upsell}
        <InsightsReportCard title={labels.performance} card={!designLanguage} testId="ga-report-performance">
          {performance}
        </InsightsReportCard>
        {keywords}
        {searchTerms}
        <InsightsReportCard title={labels.budget} testId="ga-report-budget">{budget}</InsightsReportCard>
        {taxes != null && (
          <InsightsReportCard title={labels.taxes} testId="ga-report-taxes">{taxes}</InsightsReportCard>
        )}
      </div>
    );
  }

  return (
    <>
      <div className={classNames(styles.container, py4, px6, pxMobile2)}>{header}{summary}</div>
      {!isReport && upsell}
      <div className={classNames(styles.container, py2, px3, pxMobile2)}>
        {performance}
        {keywords}
        {searchTerms}
        {budget}
        {taxes}
      </div>
    </>
  );
};

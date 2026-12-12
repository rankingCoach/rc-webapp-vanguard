import { CardSection, cardSectionFullWidth } from '@common/CardSection/CardSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactElement, ReactNode } from 'react';

import styles from './OnlineVisibilityReport.module.scss';

export interface OnlineVisibilityReportProps {
  title: string;
  subtitle?: string;
  competitorsTitle: string;
  competitors: ReactNode;
  score?: ReactElement;
  rankings?: ReactElement;
  children?: ReactNode;
  testId?: string;
}

export const OnlineVisibilityReport = ({
  title, subtitle, competitorsTitle, competitors, score, rankings, children, testId = 'OnlineVisibilityReport',
}: OnlineVisibilityReportProps) => {
  const reportCardClassName = classNames(styles.card, !(score && rankings) && cardSectionFullWidth);
  return (
    <CardSection title={title} subtitle={subtitle} testId={testId}>
      {score && <SurfaceCard padded className={reportCardClassName}>{score}</SurfaceCard>}
      {rankings && <SurfaceCard padded className={reportCardClassName}>{rankings}</SurfaceCard>}
      <SurfaceCard className={classNames(cardSectionFullWidth, styles.card)} testId="presence-insights-competitors">
        <div className={styles.competitorsTitle}>
          <Text fontWeight={FontWeights.bold} type={TextTypes.textIntro} translate={false}>
            {escapeHtmlText(competitorsTitle)}
          </Text>
        </div>
        {competitors}
      </SurfaceCard>
      {children}
    </CardSection>
  );
};

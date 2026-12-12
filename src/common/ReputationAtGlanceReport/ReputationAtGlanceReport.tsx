import { cardSectionFullWidth } from '@common/CardSection/CardSection';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { dFlex, justifyContentCenter, mb6, mt6 } from '@globalStyles';
import { classNames } from '@helpers/classNames';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { HeaderTypes } from '@vanguard/Header';
import { IconNames } from '@vanguard/Icon';
import { PageSection, type PageSectionBackground, type PageSectionProps } from '@vanguard/PageSection/PageSection';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';

import styles from './ReputationAtGlanceReport.module.scss';

export interface ReputationAtGlanceReportProps {
  /**
   * Already translated, trusted markup (the 4.x title was "Your rating <em>at a glance</em>"): rendered once, tags
   * included, in both layouts.
   */
  title: string;
  analysisTitle: string;
  layout?: 'panel' | 'cards';
  sectionHeaderVisible?: boolean;
  analysisHeadingVisible?: boolean;
  background?: PageSectionBackground;
  isLoading?: boolean;
  description?: ReactNode;
  ranking?: ReactNode;
  gauge: ReactNode;
  table?: ReactNode;
  /** Classic placeholder for the full group. */
  placeholder?: ReactNode;
  /** Individual card placeholders, supplied for visible card parts. */
  loadingCards?: { description?: ReactNode; ranking?: ReactNode; gauge: ReactNode; table: ReactNode };
  rankOnePill?: ReactNode;
  insights?: { label: string; onClick: () => void };
}

const containerId = 'ReputationAtGlanceReport_Container';

export const ReputationAtGlanceReport = ({
  title, analysisTitle, layout = 'panel', sectionHeaderVisible = true, analysisHeadingVisible = true, background,
  isLoading, description, ranking, gauge, table, placeholder, loadingCards, rankOnePill, insights,
}: ReputationAtGlanceReportProps) => {
  const hasDesignLanguage = useHasDesignLanguageAttribute();

  if (layout === 'cards') {
    return (
      <section className={styles.glanceSection} data-testid={containerId}>
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitleRow}>
            <Text type={TextTypes.heading4} fontWeight={FontWeights.bold} translate={false}>{title}</Text>
            {!isLoading && rankOnePill}
          </div>
          {isLoading ? loadingCards?.description : description}
        </div>
        {isLoading ? loadingCards?.ranking : ranking && (
          <SurfaceCard padded className={styles.card} testId="ReputationAtGlanceReport_RankingCard">
            {ranking}
          </SurfaceCard>
        )}
        <div className={styles.gbpSection}>
          <Text
            type={hasDesignLanguage ? TextTypes.heading4 : TextTypes.heading3}
            textAlign={hasDesignLanguage ? undefined : 'center'}
            fontWeight={FontWeights.bold}
            className={hasDesignLanguage ? styles.analysisTitlePlain : styles.analysisTitle}
            testId="ReputationAtGlanceReport_AnalysisTitle"
            translate={false}
          >
            {escapeHtmlText(analysisTitle)}
          </Text>
          <div className={styles.gbpGrid}>
            {isLoading ? (
              <>{loadingCards?.gauge}{loadingCards?.table}</>
            ) : (
              <>
                <SurfaceCard padded className={classNames(styles.card, cardSectionFullWidth)}>{gauge}</SurfaceCard>
                {table && <SurfaceCard padded className={classNames(styles.card, cardSectionFullWidth)}>{table}</SurfaceCard>}
              </>
            )}
            {insights && (
              <div className={classNames(cardSectionFullWidth, styles.cta)}>
                <Button
                  type={ButtonTypes.muted}
                  size={ButtonSizes.large}
                  iconRight={IconNames.arrowRight}
                  onClick={insights.onClick}
                  translate={false}
                >
                  {insights.label}
                </Button>
              </div>
            )}
          </div>
        </div>
      </section>
    );
  }

  const section: PageSectionProps = sectionHeaderVisible ? { title, headerType: HeaderTypes.sectionHeader, translateTitle: false } : {};
  return (
    <PageSection {...section} testId={containerId} background={background}>
      {isLoading ? placeholder : description}
      {ranking && <div className={styles.ranking}>{ranking}</div>}
      <div className={mb6}>
        <Render if={!isLoading} className={styles.reputationReport}>
          {analysisHeadingVisible && (
            <Text
              type={TextTypes.heading3}
              textAlign="center"
              fontWeight={FontWeights.bold}
              className={styles.analysisTitle}
              translate={false}
            >
              {escapeHtmlText(analysisTitle)}
            </Text>
          )}
          {gauge}
        </Render>
      </div>
      {!isLoading && table}
      {insights && (
        <div className={classNames(dFlex, justifyContentCenter, mt6)}>
          <Button
            size={ButtonSizes.extraLarge}
            iconRight={IconNames.arrowRight}
            type={ButtonTypes.primary}
            onClick={insights.onClick}
            translate={false}
          >
            {insights.label}
          </Button>
        </div>
      )}
    </PageSection>
  );
};

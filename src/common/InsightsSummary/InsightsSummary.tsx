import { AccountInsightItem } from '@common/AccountInsightItem/AccountInsightItem';
import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import classNames from 'classnames';
import { CloudOff } from 'lucide-react';

import styles from './InsightsSummary.module.scss';

export interface InsightsSummaryMetric {
  testId: string;
  text: string;
  infoText: string;
  value: string;
}

export interface InsightsSummaryError {
  title: string;
  text: string;
  retryLabel: string;
  onRetry: () => void;
}

export interface InsightsSummaryProps {
  metrics: readonly InsightsSummaryMetric[];
  error?: InsightsSummaryError;
  isLoading?: boolean;
  isReport?: boolean;
  className?: string;
}

export const InsightsSummary = ({ metrics, error, isLoading, isReport, className }: InsightsSummaryProps) => {
  const designLanguage = useHasDesignLanguageAttribute();
  return (
    <>
      <ComponentContainer className={classNames(styles.container, className)}>
        {metrics.map((metric) => (
          <AccountInsightItem key={metric.testId} {...metric} isSummaryFigure isReport={isReport} isLoading={isLoading} />
        ))}
      </ComponentContainer>
      {designLanguage && error && (
        <EmptyStateBlock
          testId="ga-insights-error"
          icon={CloudOff}
          tone="danger"
          title={<span>{error.title}</span>}
          text={<span>{error.text}</span>}
          actions={(
            <Button
              testId="ga-insights-retry"
              type={ButtonTypes.muted}
              size={ButtonSizes.large}
              onClick={error.onRetry}
              translate={false}
            >
              {error.retryLabel}
            </Button>
          )}
        />
      )}
    </>
  );
};

import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { AnimatedConditional } from '@vanguard/AnimatedConditional/AnimatedConditional';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { DataTable, DataTableBody, DataTableCell, DataTableHead, DataTableRow } from '@vanguard/DataTable/DataTable';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode, useState } from 'react';

import styles from './OnlineVisibilityReportRankingsTable.module.scss';

export interface VisibilityRankingKeyword {
  name: string;
  position: number | string;
  delta: number;
  isBlurred?: boolean;
  isHidden?: boolean;
}

export interface OnlineVisibilityReportRankingsTableProps {
  providerIcon?: ReactNode;
  title?: string;
  locationName?: string;
  tableLabel: string;
  columnLabel: string;
  keywords: readonly VisibilityRankingKeyword[];
  isLoading?: boolean;
}

const PositionChange = ({ delta, isBlurred }: Pick<VisibilityRankingKeyword, 'delta' | 'isBlurred'>) => {
  const hasChange = delta !== 0;
  const [hasShown, setHasShown] = useState(hasChange);
  if (hasChange && !hasShown) setHasShown(true);

  return (
    <AnimatedConditional condition={hasChange} className={styles.badgeContainer}>
      {hasShown && (
        <StatusBadge
          className="keyword-ranking-position-badge"
          status={delta > 0 ? 'success' : 'danger'}
          numberValue={delta}
          isBlurred={isBlurred}
          text={delta > 0 ? '+' : ''}
          iconVariant="reverse"
          icon={delta > 0 ? IconNames.arrowUp : IconNames.arrowDown}
        />
      )}
    </AnimatedConditional>
  );
};

export const OnlineVisibilityReportRankingsTable = ({
  providerIcon, title, locationName, tableLabel, columnLabel, keywords, isLoading,
}: OnlineVisibilityReportRankingsTableProps) => {
  const { SvgIcon } = useDynamicImport('gifs/loading.gif');

  if (isLoading || keywords.length === 0) {
    return (
      <div className={styles.loadingEmptyContainer}>
        <div>
          <div className={styles.placeholderTitle}>
            <Text fontWeight={FontWeights.bold} type={TextTypes.text} translate={false}>
              {title}
            </Text>
          </div>
          <Skeleton className={styles.keywordPlaceholder} style={{ borderRadius: 8, width: 112 }} />
          <Skeleton className={styles.keywordPlaceholder} style={{ borderRadius: 8, width: 104 }} />
          <Skeleton className={styles.keywordPlaceholder} style={{ borderRadius: 8, width: 120 }} />
          <Skeleton className={styles.keywordPlaceholder} style={{ borderRadius: 8, width: 88 }} />
          <Skeleton className={styles.keywordPlaceholder} style={{ borderRadius: 8, width: 120 }} />
        </div>
        <div>
          <img className={styles.loadingImg} src={SvgIcon || undefined} alt="" />
        </div>
      </div>
    );
  }

  return (
    <ComponentContainer testId={"keywords-rankings-list"}>
      <div className={styles.container}>
        <div className={styles.keywordsTitle}>
          {providerIcon}
          <Text type={TextTypes.text} fontWeight={FontWeights.bold} translate={false}>
            {title}
          </Text>
          <Text type={TextTypes.textHelp} className={styles.location} translate={false}>
            {locationName}
          </Text>
        </div>

        <DataTable size="small" aria-label={tableLabel}>
          <DataTableHead>
            <DataTableRow>
              <DataTableCell>
                <Text fontWeight={FontWeights.bold} type={TextTypes.text} translate={false}>
                  {columnLabel}
                </Text>
              </DataTableCell>
            </DataTableRow>
          </DataTableHead>

          <DataTableBody>
            {keywords.map((keyword, i) => {
              if (keyword.isHidden) {
                return null;
              }

              return (
                <DataTableRow key={`${keyword.name}:${i}`}>
                  <DataTableCell className={styles.keyword} align="left">
                    <Text isBlurred={keyword.isBlurred} type={TextTypes.text} translate={false}>
                      {keyword.name}
                    </Text>
                  </DataTableCell>

                  <DataTableCell className={styles.position} align="right">
                    <Text
                      isBlurred={keyword.isBlurred}
                      className={styles.positionValue}
                      fontWeight={FontWeights.medium}
                      translate={false}
                    >
                      {keyword.position}
                    </Text>
                  </DataTableCell>

                  <DataTableCell align="right">
                    <PositionChange delta={keyword.delta} isBlurred={keyword.isBlurred} />
                  </DataTableCell>
                </DataTableRow>
              );
            })}
          </DataTableBody>
        </DataTable>
      </div>
    </ComponentContainer>
  );
};

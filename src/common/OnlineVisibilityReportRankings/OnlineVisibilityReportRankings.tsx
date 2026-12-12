import {
  OnlineVisibilityReportRankingsTable,
  type VisibilityRankingKeyword,
} from '@common/OnlineVisibilityReportRankingsTable/OnlineVisibilityReportRankingsTable';
import { escapeHtmlText } from '@helpers/escape-html-text';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import { Tabs } from '@vanguard/Tabs/Tabs';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode, useState } from 'react';

import styles from './OnlineVisibilityReportRankings.module.scss';

interface PlatformRankings {
  label: string;
  keywords: readonly VisibilityRankingKeyword[];
}

export interface OnlineVisibilityReportRankingsProps {
  title: string;
  keywordLabel: string;
  positionLabel: string;
  emptyLabel: string;
  maps: PlatformRankings;
  organic: PlatformRankings;
  layout?: 'columns' | 'tabs';
  hideHeader?: boolean;
  locationName?: string;
  locationSelector?: ReactNode;
  isLoading?: boolean;
  unavailable?: boolean;
  /** Host action used in place of the rankings when a website is required. */
  missingWebsite?: ReactNode;
}

type RankingCopy = Pick<OnlineVisibilityReportRankingsProps, 'keywordLabel' | 'positionLabel' | 'emptyLabel' | 'isLoading'>;

const PlatformTable = ({
  platform, keywordLabel, positionLabel, emptyLabel, isLoading, testId,
}: RankingCopy & { platform: PlatformRankings; testId: string }) => {
  const keywords = platform.keywords.filter((keyword) => !keyword.isHidden);
  return (
    <table className={styles.table} aria-label={platform.label} data-testid={testId}>
      <thead>
        <tr>
          <th scope="col"><Text fontWeight={FontWeights.bold} translate={false}>{escapeHtmlText(keywordLabel)}</Text></th>
          <th scope="col"><Text fontWeight={FontWeights.bold} translate={false}>{escapeHtmlText(positionLabel)}</Text></th>
        </tr>
      </thead>
      <tbody>
        {isLoading ? Array.from({ length: 5 }, (_, index) => (
          <tr key={index}>
            <td><Skeleton className={styles.placeholder} /></td>
            <td><Skeleton className={styles.placeholder} /></td>
          </tr>
        )) : keywords.length > 0 ? keywords.map((keyword, index) => (
          <tr key={`${keyword.name}:${index}`}>
            <th scope="row">
              <Text type={TextTypes.textHelp} translate={false} isBlurred={keyword.isBlurred}>{escapeHtmlText(keyword.name)}</Text>
            </th>
            <td>
              <div className={styles.position}>
                <Text type={TextTypes.textHelp} fontWeight={FontWeights.medium} translate={false} isBlurred={keyword.isBlurred}>
                  {typeof keyword.position === 'string' ? escapeHtmlText(keyword.position) : keyword.position}
                </Text>
                {keyword.delta !== 0 && (
                  <StatusBadge
                    status={keyword.delta > 0 ? 'success' : 'danger'}
                    numberValue={keyword.delta}
                    text={keyword.delta > 0 ? '+' : ''}
                    iconVariant="reverse"
                    icon={keyword.delta > 0 ? IconNames.arrowUp : IconNames.arrowDown}
                    isBlurred={keyword.isBlurred}
                  />
                )}
              </div>
            </td>
          </tr>
        )) : (
          <tr>
            <td colSpan={2}><Text type={TextTypes.textHelp} translate={false}>{escapeHtmlText(emptyLabel)}</Text></td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

/**
 * The host passes translated labels, and a string Tab label is translated again by Tab's Text. So the label goes in as a
 * node rendered once (translate off), with the ink and selected style Tab gives a floating single-icon string label
 * (Tab.tsx, floatingLabelColor / selectedLabelStyle).
 */
const FloatingTabLabel = ({ label, selected }: { label: string; selected: boolean }) => {
  const designLanguage = useHasDesignLanguageAttribute();
  const color = selected
    ? 'var(--button-muted-inverted-on-dark-text-color, #263349)'
    : 'var(--button-muted-text-color, var(--vanguard-tabs-muted-ink, #263349))';
  const style =
    selected && designLanguage
      ? {
          display: 'block',
          color: 'var(--button-muted-inverted-on-dark-text-color, var(--vanguard-tabs-selected-ink, #263349))',
          fontWeight: 'var(--vanguard-tabs-selected-weight, 400)',
        }
      : undefined;
  return (
    <Text data-tab-label="" color={color} style={style} translate={false}>
      {escapeHtmlText(label)}
    </Text>
  );
};

const RankingsTabs = ({
  maps, organic, ...copy
}: RankingCopy & { maps: PlatformRankings; organic: PlatformRankings }) => {
  const [selected, setSelected] = useState<'maps' | 'organic'>('maps');
  return (
    <Tabs
      tabs={[
        {
          label: <FloatingTabLabel label={maps.label} selected={selected === 'maps'} />, value: 'maps', tabIcons: ['googlemaps'],
          component: <div className={styles.panel}><PlatformTable platform={maps} {...copy} testId="PresenceRankings_MapsTable" /></div>,
        },
        {
          label: <FloatingTabLabel label={organic.label} selected={selected === 'organic'} />, value: 'organic',
          tabIcons: ['googlesearch'],
          component: <div className={styles.panel}><PlatformTable platform={organic} {...copy} testId="PresenceRankings_OrganicTable" /></div>,
        },
      ]}
      value={selected}
      onValueChange={(platform: unknown) => {
        if (platform === 'maps' || platform === 'organic') setSelected(platform);
      }}
      tabConfig={{ theme: 'floating', tabHeight: 'small' }}
      className={styles.tabs}
      testId="PresenceRankings_Tab"
    />
  );
};

export const OnlineVisibilityReportRankings = ({
  title, maps, organic, layout = 'columns', hideHeader, locationName, locationSelector, unavailable,
  missingWebsite, ...copy
}: OnlineVisibilityReportRankingsProps) => {
  if (unavailable) return null;
  if (missingWebsite) return <>{missingWebsite}</>;

  return (
    <ComponentContainer>
      {!hideHeader && (
        <div className={styles.header}>
          <div>
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false}>{escapeHtmlText(title)}</Text>
            {layout === 'tabs' && locationName && (
              <Text type={TextTypes.textHelp} translate={false} className={styles.location}>{escapeHtmlText(locationName)}</Text>
            )}
          </div>
          {locationSelector}
        </div>
      )}
      {layout === 'tabs' ? <RankingsTabs maps={maps} organic={organic} {...copy} /> : (
        <div className={styles.columns}>
          {([['googlemaps', maps], ['googlesearch', organic]] as const).map(([icon, platform]) => (
            <div className={styles.platform} key={icon}>
              <OnlineVisibilityReportRankingsTable
                providerIcon={<Avatar icon={icon} size="small" />}
                title={platform.label}
                locationName={locationName}
                tableLabel={platform.label}
                columnLabel={copy.keywordLabel}
                keywords={platform.keywords}
                isLoading={copy.isLoading}
              />
            </div>
          ))}
        </div>
      )}
    </ComponentContainer>
  );
};

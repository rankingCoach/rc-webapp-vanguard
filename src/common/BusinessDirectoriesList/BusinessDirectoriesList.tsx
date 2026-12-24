import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { BusinessDirectoriesCard } from '@common/BusinessDirectoriesCard/BusinessDirectoriesCard';
import type {
  DirectoriesListCardProps,
  DirectoryErrorAction,
  StatusDetails,
} from '@common/BusinessDirectoriesCard/types';
import {
  BusinessDirectoriesCardsPlaceholder,
  BusinessDirectoriesListPlaceholder,
} from '@common/BusinessDirectoriesListPlaceholder/BusinessDirectoriesListPlaceholder';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import {
  BusinessDirectoriesFilters,
  type BusinessDirectoriesFilter,
} from './BusinessDirectoriesFilters/BusinessDirectoriesFilters';
import { BusinessDirectoriesPhoneRow } from './BusinessDirectoriesPhoneRow/BusinessDirectoriesPhoneRow';
import styles from './BusinessDirectoriesList.module.scss';

export interface DirectoryListEntry extends Omit<DirectoriesListCardProps, 'statusDetails'> {
  alias: string;
  display?: boolean;
  statusDetails: Omit<StatusDetails, 'errorSolutions'> & {
    errorSolutions?: readonly { message?: string; solution?: string; action: DirectoryErrorAction }[];
  };
}

export interface BusinessDirectoriesListGroup {
  title: string;
  display?: boolean;
  directories: readonly DirectoryListEntry[];
}

export interface BusinessDirectoriesListProps {
  groups: readonly BusinessDirectoriesListGroup[];
  visible?: boolean;
  /** The original host treats loading and error alike in the list. */
  loading?: boolean;
  hideFilters?: boolean;
  layout?: 'panel' | 'cards';
  /** The phone composition: a filter segment and compact rows, in every look. */
  phoneLayout?: boolean;
  filters?: readonly BusinessDirectoriesFilter[];
  directoriesCount?: number;
  onFilterToggle?: (key: string, checked: boolean) => void;
  onSelectFilter?: (key?: string) => void;
}

export function BusinessDirectoriesList({
  groups,
  visible = true,
  loading = false,
  hideFilters = false,
  layout = 'panel',
  phoneLayout = false,
  filters = [],
  directoriesCount,
  onFilterToggle,
  onSelectFilter,
}: BusinessDirectoriesListProps) {
  if (!visible) return null;

  const cards = layout === 'cards';
  const compact = cards && phoneLayout;
  if (loading) {
    return cards ? (
      <BusinessDirectoriesCardsPlaceholder hideFilters={hideFilters} />
    ) : (
      <BusinessDirectoriesListPlaceholder />
    );
  }

  return (
    <ComponentContainer testId="BusinessDirectoriesList_Container">
      <div className={cards ? styles.cardsLayout : undefined}>
        {!hideFilters && (
          <BusinessDirectoriesFilters
            filters={filters}
            directoriesCount={directoriesCount}
            layout={layout}
            phoneLayout={compact}
            onFilterToggle={onFilterToggle}
            onSelectFilter={onSelectFilter}
          />
        )}
        {groups
          .filter(({ display }) => display !== false)
          .map(({ title, directories }) => {
            const shownDirectories = directories.filter(({ display }) => display !== false);
            return (
              <div key={title} className={cards ? styles.group : undefined}>
                <div className={cards ? styles.groupTitle : styles.directoryGroupTitle}>
                  <Text
                    type={cards ? TextTypes.textCaption : TextTypes.text}
                    fontWeight={cards ? FontWeights.bold : FontWeights.medium}
                    color={cards ? TEXT_INK_LIGHT : undefined}
                    uppercase={cards}
                  >
                    {title.toLowerCase()}
                  </Text>
                </div>
                {compact ? (
                  <SurfaceCard padded className={styles.phoneGroup} testId="directories-phone-group">
                    {shownDirectories.map((directory) => (
                      <BusinessDirectoriesPhoneRow key={directory.alias} {...directory} />
                    ))}
                  </SurfaceCard>
                ) : (
                  <div className={cards ? styles.cards : styles.row}>
                    {shownDirectories.map((directory) =>
                      cards ? (
                        <BusinessDirectoriesCard key={directory.alias} {...directory} layout="cards" />
                      ) : (
                        <div key={directory.alias}>
                          <BusinessDirectoriesCard {...directory} />
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </ComponentContainer>
  );
}

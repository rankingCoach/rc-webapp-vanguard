import styles from './EntityListEmpty.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';
import type { EmptyStateConfig } from '../types';

type EntityListEmptyProps = {
  isSearchActive: boolean;
  emptyState?: EmptyStateConfig;
  onClearSearch: () => void;
};

export const EntityListEmpty = (props: EntityListEmptyProps) => {
  const { isSearchActive, emptyState, onClearSearch } = props;

  const noItemsMessage = emptyState?.noItemsMessage ?? 'No items yet';
  const noResultsMessage = emptyState?.noResultsMessage ?? 'No items match your search';

  return (
    <div data-testid={isSearchActive ? 'entity-list-no-results' : 'entity-list-empty'} className={styles.root}>
      <Render if={!!emptyState?.icon}>
        <div className={styles.iconCircle}>{emptyState?.icon}</div>
      </Render>

      <Render if={isSearchActive}>
        <Text className={styles.title} type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={TEXT_INK}>
          {noResultsMessage}
        </Text>
        <div className={styles.actions}>
          <Button
            testId={'entity-list-clear-search'}
            type={ButtonTypes.muted}
            size={ButtonSizes.extraLarge}
            onClick={onClearSearch}
          >
            Clear search
          </Button>
          <Render if={!!emptyState?.onAction && !!emptyState?.actionLabel}>
            <Button
              testId={'entity-list-empty-action'}
              size={ButtonSizes.extraLarge}
              type={ButtonTypes.primary}
              onClick={emptyState?.onAction}
            >
              {emptyState?.actionLabel ?? ''}
            </Button>
          </Render>
        </div>
      </Render>

      <Render if={!isSearchActive}>
        <Text className={styles.title} type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={TEXT_INK}>
          {noItemsMessage}
        </Text>
        <Render if={!!emptyState?.description}>
          <Text className={styles.description} type={TextTypes.textHelp} color={TEXT_INK_LIGHT}>
            {emptyState?.description}
          </Text>
        </Render>
        <Render if={!!emptyState?.onAction && !!emptyState?.actionLabel}>
          <div className={styles.actions}>
            <Button
              testId={'entity-list-empty-action'}
              size={ButtonSizes.extraLarge}
              type={ButtonTypes.primary}
              onClick={emptyState?.onAction}
            >
              {emptyState?.actionLabel ?? ''}
            </Button>
          </div>
        </Render>
      </Render>
    </div>
  );
};

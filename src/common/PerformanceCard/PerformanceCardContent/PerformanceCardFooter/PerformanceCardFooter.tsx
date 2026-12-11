import { Render } from '@vanguard/Render/Render';
import { Text } from '@vanguard/Text/Text';
import React from 'react';
import { useFormatDateBasedOnLocale } from '@custom-hooks/use-format-date-based-on-locale';
import { PerformanceCardItem } from '../../PerformanceCard';
import styles from './PerformanceCardFooter.module.scss';

export interface PerformanceCardFooterProps {
  item: PerformanceCardItem;
  isEmailRender?: boolean;
}

/** The card's footer under the design language: a hairline, the quiet link at the left, "Created on" at the right. */
export const PerformanceCardFooter = (props: PerformanceCardFooterProps) => {
  const { item, isEmailRender = false } = props;
  const { creationDate, bottomPreviewLinkOnClick, bottomPreviewLinkText, bottomPreviewLinkTextReplacements } = item;
  const formatDateBasedOnLocale = useFormatDateBasedOnLocale();
  const showsSourceLink = !isEmailRender && !!bottomPreviewLinkText;

  if (!creationDate && !showsSourceLink) {
    return null;
  }

  return (
    <div className={styles.footer}>
      <Render if={showsSourceLink}>
        <button
          type={'button'}
          data-testid={'performance-card-open-source'}
          className={styles.sourceLink}
          onClick={bottomPreviewLinkOnClick}
        >
          <Text className={styles.sourceLinkText} replacements={bottomPreviewLinkTextReplacements}>
            {bottomPreviewLinkText ?? ''}
          </Text>
        </button>
      </Render>
      <Render if={!!creationDate}>
        <Text
          className={styles.created}
          testId={'performance-card-created'}
          replacements={{
            created_on_date: creationDate ? formatDateBasedOnLocale(new Date(creationDate), 'date') : '',
          }}
        >
          {'Created on %created_on_date%'}
        </Text>
      </Render>
    </div>
  );
};

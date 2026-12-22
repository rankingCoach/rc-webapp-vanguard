import { CircleAlert, ExternalLink } from 'lucide-react';
import { Render } from '@vanguard/Render/Render';
import { Text } from '@vanguard/Text/Text';
import React from 'react';
import { PerformanceCardItem } from '../../PerformanceCard';
import styles from './PerformanceCardLinks.module.scss';

export interface PerformanceCardLinksProps {
  item: PerformanceCardItem;
}

/**
 * The card's left column under the design language: the post text (two lines), the short link as plain text, the
 * original link as a quiet text link with the new-tab icon, or the broken link's reason as a flat tile.
 */
export const PerformanceCardLinks = (props: PerformanceCardLinksProps) => {
  const { item } = props;
  const {
    title,
    shortLink,
    shortLinkText,
    link,
    linkText,
    linkStatusIsError,
    linkStatusText,
    linkStatusTextReplacements,
  } = item;

  return (
    <div className={styles.links}>
      <div className={styles.titleClamp}>
        <Text className={styles.title} display="inline" translate={false} testId={'performance-card-title'}>
          {title}
        </Text>
      </div>
      <div className={styles.field}>
        <Text className={styles.label}>{shortLinkText}</Text>
        <Text
          className={styles.value}
          translate={false}
          ellipsis
          textWrap="no-wrap"
          testId={'performance-card-short-link'}
        >
          {shortLink}
        </Text>
      </div>
      <Render if={!!link}>
        <div className={styles.field}>
          <Text className={styles.label}>{linkText ?? ''}</Text>
          {linkStatusIsError ? (
            <div data-testid={'performance-card-error'} className={styles.error}>
              <CircleAlert size={16} strokeWidth={2} aria-hidden={true} className={styles.errorIcon} />
              <Text className={styles.errorText} replacements={linkStatusTextReplacements}>
                {linkStatusText ?? ''}
              </Text>
            </div>
          ) : (
            <a
              data-testid={'performance-card-original-link'}
              className={styles.link}
              href={link}
              target={'_blank'}
              rel={'noreferrer'}
            >
              <Text className={styles.linkText} translate={false} ellipsis textWrap="no-wrap">
                {link}
              </Text>
              <ExternalLink size={14} strokeWidth={2} aria-hidden={true} className={styles.linkIcon} />
            </a>
          )}
        </div>
      </Render>
    </div>
  );
};

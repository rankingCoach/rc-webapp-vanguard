import styles from './WebsiteScreenshotCard.module.scss';
import { classNames } from '@helpers/classNames';
import { IconNames } from '@vanguard/Icon';
import { Icon, IconSize } from '@vanguard/Icon/Icon';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React, { useState } from 'react';

export interface WebsiteScreenshotCardProps {
  /** Fills the whole card; undefined renders the initials fallback. */
  screenshotUrl?: string;
  isLoading?: boolean;
  /** The bold white line overlaid at the bottom-left. */
  name: string;
  /** The smaller line under the name, linked with an open-in-new-tab icon. */
  linkLabel?: string;
  /** Where `linkLabel` opens. */
  linkUrl?: string;
  /** True when `linkLabel` is static copy rather than business data (a domain must never be translated). */
  translateLinkLabel?: boolean;
  /** Centered on the fallback tile when there is no screenshot. */
  fallbackInitials?: string;
  /** CSS colour value behind the fallback initials. */
  fallbackColor?: string;
  /** Overlaid over the bottom-right corner. */
  cornerAction?: React.ReactNode;
  /** Overlaid over the top-right corner. */
  badge?: React.ReactNode;
  /** Fired when the `screenshotUrl` image fails to load, so the caller can fall back to another source. */
  onImageError?: () => void;
  /** Fired once the `screenshotUrl` image has decoded (a caller can bound a download that never finishes). */
  onImageLoad?: () => void;
  /**
   * Applied to the picture box (screenshot or initials), e.g. a caller dimming a removed tile's picture while the
   * overlaid name and corner action stay at full strength.
   */
  mediaClassName?: string;
  testId?: string;
}

/**
 * Full-bleed website-preview card: an image (or an initials fallback tile) fills the whole surface,
 * a dark scrim keeps the bottom-overlaid name/link legible, and callers can pin a badge (top-right)
 * and an action (bottom-right) over it. Purely presentational — it never fetches. A loading or decoding picture is
 * covered by a skeleton that stays beneath the name, link, badge and action, so those remain visible and operable.
 */
export const WebsiteScreenshotCard = (props: WebsiteScreenshotCardProps) => {
  const {
    screenshotUrl,
    isLoading = false,
    name,
    linkLabel,
    linkUrl,
    translateLinkLabel = false,
    fallbackInitials,
    fallbackColor,
    cornerAction,
    badge,
    onImageError,
    onImageLoad,
    mediaClassName,
    testId,
  } = props;
  const [decodedUrl, setDecodedUrl] = useState<string>();
  // The picture loads under the skeleton; the picture reveals once it has decoded, never half-drawn.
  const isDecoding = !isLoading && !!screenshotUrl && decodedUrl !== screenshotUrl;

  return (
    <div className={styles.card} data-slot={'website-screenshot-card'} data-testid={testId}>
      <Render if={!isLoading}>
        <div
          className={classNames(styles.media, !screenshotUrl && styles.mediaFallback, mediaClassName)}
          style={screenshotUrl ? undefined : { background: fallbackColor }}
        >
          {screenshotUrl ? (
            <img
              className={styles.screenshot}
              src={screenshotUrl}
              alt={''}
              onLoad={() => {
                setDecodedUrl(screenshotUrl);
                onImageLoad?.();
              }}
              onError={() => {
                setDecodedUrl(screenshotUrl);
                onImageError?.();
              }}
            />
          ) : (
            <Text
              type={TextTypes.heading3}
              fontWeight={FontWeights.bold}
              color="var(--fn-fg-on-dark, var(--website-screenshot-on-dark-ink))"
              translate={false}
              aria-hidden={'true'}
            >
              {fallbackInitials}
            </Text>
          )}
        </div>
      </Render>

      {/* Covers only the picture: the overlays below are painted above it and stay visible and operable. */}
      <Render if={isLoading || isDecoding}>
        <div className={styles.placeholder}>
          <Skeleton type={SkeletonTypes.fill} height={'100%'} testId={testId ? `${testId}-skeleton` : undefined} />
        </div>
      </Render>

      {/* Darkens the foot of the card so the overlaid name/link stay readable. */}
      <div className={styles.scrim} />

      <Render if={!!badge}>
        <div className={styles.badge}>{badge}</div>
      </Render>

      <div className={classNames(styles.details, !!cornerAction && styles.detailsBesideCornerAction)}>
        {/* `ellipsis` only truncates with `no-wrap`; a wrapped name would climb over the picture. */}
        <Text
          fontWeight={FontWeights.bold}
          color="var(--fn-fg-on-dark, var(--website-screenshot-on-dark-ink))"
          translate={false}
          textWrap={'no-wrap'}
          ellipsis={true}
        >
          {name}
        </Text>

        <Render if={!!linkLabel && !!linkUrl}>
          <a className={styles.linkRow} href={linkUrl} target={'_blank'} rel={'noopener noreferrer'}>
            <Text
              type={TextTypes.textCaption}
              color="var(--website-screenshot-link-ink, rgba(var(--fn-fg-on-dark-rgb), 0.7))"
              translate={translateLinkLabel}
              textWrap={'no-wrap'}
              ellipsis={true}
            >
              {linkLabel}
            </Text>
            <Icon type={IconSize.small} color="var(--website-screenshot-link-ink, rgba(var(--fn-fg-on-dark-rgb), 0.7))">
              {IconNames.newTab}
            </Icon>
          </a>
        </Render>
      </div>

      <Render if={!!cornerAction}>
        <div className={styles.cornerAction}>{cornerAction}</div>
      </Render>
    </div>
  );
};

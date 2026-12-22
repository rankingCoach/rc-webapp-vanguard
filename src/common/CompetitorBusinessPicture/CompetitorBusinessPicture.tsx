import { type ReactNode, useState } from "react";
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { classNames } from "@helpers/classNames";
import { getNameInitials } from "@helpers/string-helpers";
import { generateColorFromInitials } from "@helpers/color-helpers";
import { useHasDesignLanguageAttribute } from "@helpers/is-design-language";
import styles from "./CompetitorBusinessPicture.module.scss";

export interface CompetitorBusinessPictureProps {
  /** The business name over the picture's foot; its initials stand in when no picture loads. */
  name: string;
  mediaUrl?: string;
  isLoading?: boolean;
  onImageError?: () => void;
  onImageLoad?: () => void;
  categoryName?: string | null;
  /** Over the picture's top right corner (the settings card's "Found by us" pill); the category keeps to the left half. */
  cornerBadge?: ReactNode;
  /** Over the picture, above the name (the chat card's rating). */
  aboveName?: ReactNode;
  skeletonTestId?: string;
}

/**
 * The 16:9 picture of a competitor business card (`CompetitorCard` on the settings page, `CompetitorSelectionBusinessCard`
 * in the chat): website screenshot, else the stored profile photo, else (SOCIAL) the Facebook page picture, else the
 * initials on a colour from them; the category chip over its top, the name over its darkened foot. A `span`, so it can
 * sit inside the chat card's `<button>`.
 */
export const CompetitorBusinessPicture = (props: CompetitorBusinessPictureProps) => {
  const {
    name,
    mediaUrl,
    isLoading = false,
    onImageError,
    onImageLoad,
    categoryName,
    cornerBadge,
    aboveName,
    skeletonTestId = "competitor-business-picture-skeleton",
  } = props;
  const [decodedUrl, setDecodedUrl] = useState<string>();
  // The picture loads under the skeleton and shows once decoded, never half-drawn.
  const isDecoding = !isLoading && !!mediaUrl && decodedUrl !== mediaUrl;
  const initials = getNameInitials(name);
  // Design language (GST-73 note 4): the category is a light glass tag over the picture, so its text turns dark.
  const categoryTextColor = useHasDesignLanguageAttribute() ? "var(--fn-fg)" : "var(--fn-fg-on-dark)";

  return (
    <span
      className={styles.picture}
      style={mediaUrl || isLoading ? undefined : { background: `var(${generateColorFromInitials(initials)})` }}
    >
      {mediaUrl && !isLoading ? (
        <img
          className={styles.pictureImage}
          src={mediaUrl}
          alt=""
          onLoad={() => {
            setDecodedUrl(mediaUrl);
            onImageLoad?.();
          }}
          onError={() => {
            setDecodedUrl(mediaUrl);
            onImageError?.();
          }}
        />
      ) : null}
      {!mediaUrl && !isLoading ? (
        <span className={styles.initials} aria-hidden="true">
          <Text
            type={TextTypes.heading3}
            fontWeight={FontWeights.bold}
            color="var(--fn-fg-on-dark, light-dark(var(--vgk-role-surface), var(--vgk-role-fg)))"
            translate={false}
          >
            {initials.join("")}
          </Text>
        </span>
      ) : null}
      {isLoading || isDecoding ? (
        <span className={styles.pictureSkeleton}>
          <Skeleton type={SkeletonTypes.fill} height={"100%"} testId={skeletonTestId} />
        </span>
      ) : null}
      <span className={styles.scrim} />

      {categoryName ? (
        <span className={classNames(styles.categoryChip, !!cornerBadge && styles.categoryChipBesideBadge)}>
          <Text type={TextTypes.textCaption} color={categoryTextColor} textWrap="no-wrap" ellipsis translate={false}>
            {categoryName}
          </Text>
        </span>
      ) : null}

      {cornerBadge ? <span className={styles.cornerBadge}>{cornerBadge}</span> : null}

      <span className={styles.identity}>
        {aboveName}
        <Text
          type={TextTypes.textIntro}
          fontWeight={FontWeights.bold}
          color="var(--fn-fg-on-dark, light-dark(var(--vgk-role-surface), var(--vgk-role-fg)))"
          textTight
          textWrap="no-wrap"
          ellipsis
          translate={false}
        >
          {name}
        </Text>
      </span>
    </span>
  );
};

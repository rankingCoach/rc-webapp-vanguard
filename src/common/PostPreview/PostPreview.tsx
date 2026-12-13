import { escapeHtmlText } from '@helpers/escape-html-text';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FadedCarousel } from '@vanguard/FadedCarousel/FadedCarousel';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactElement } from 'react';

import styles from './PostPreview.module.scss';

export interface PostPreviewProps {
  title: string;
  /** Selected channel previews in display order. */
  items: ReactElement[];
  hideHeading?: boolean;
  carousel?: boolean;
  isInCreatePostForm?: boolean;
}

export const PostPreview = ({
  title, items, hideHeading = false, carousel = true, isInCreatePostForm = false,
}: PostPreviewProps) => (
  <ComponentContainer className={styles.preview}>
    {!hideHeading && (
      <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} translate={false}>{escapeHtmlText(title)}</Text>
    )}
    {carousel ? items.length > 0 && (
      <FadedCarousel items={items} arrows={{ showBorder: false }} className={isInCreatePostForm ? styles.carousel : undefined} />
    ) : items}
  </ComponentContainer>
);

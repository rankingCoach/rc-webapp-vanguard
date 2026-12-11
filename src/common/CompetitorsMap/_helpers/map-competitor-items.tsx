import styles from '@common/CompetitorsMap/CompetitorsMapSidebar/CompetitorsMapSidebar.module.scss';
import { CompetitorMapItem } from '@common/CompetitorsMap/CompetitorsMap.slice';
import { StarAverage } from '@common/StarAverage/StarAverage';
import { classNames } from '@helpers/classNames';
import React, { ReactNode } from 'react';
import type { ListItemType } from '@vanguard/ListItems/ListItem/ListItem';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface CompetitorsMapListItemOptions {
  ratingColor: string;
  hasSidebarPositionCircle: boolean;
  /** Replaces the "#position" block of every row (the competitor selection card puts its checkbox there). */
  renderRowLeft?: (item: CompetitorMapItem) => ReactNode;
  /** An extra line under the category/address line (the reason a rival is tracked). */
  renderRowExtra?: (item: CompetitorMapItem) => ReactNode;
}

export const mapCompetitorsEntityAsListItems = (
  competitors: CompetitorMapItem[],
  options: CompetitorsMapListItemOptions,
): ListItemType<CompetitorMapItem>[] => {
  const { ratingColor, hasSidebarPositionCircle, renderRowLeft, renderRowExtra } = options;
  const result: ListItemType<CompetitorMapItem>[] = [];

  competitors.forEach((item) => {
    result.push({
      element: item,
      id: item.id,
      title: <div className={styles.titleLine}>{String(item.companyName)}</div>,
      content: (
        <div className={styles.contentLine}>
          <StarAverage
            value={item.rating}
            starSize={12}
            valueSize={12}
            valueColor={'--fn-fg-light'}
            starColor={ratingColor}
            testId={`competitors-map-rating-${item.id}`}
          />
          &nbsp;&nbsp;{'(' + item.reviewsCount + ')'}
        </div>
      ),
      last: (
        <>
          <div className={styles.lastLine}>
            <Text type={TextTypes.textCaption} color={'--fn-fg-light'} textWrap={'no-wrap'}>
              {item.categoryName ?? ''}
            </Text>
            <Text type={TextTypes.textCaption} color={'--fn-fg-light'}>
              •
            </Text>
            {item.formattedAddress && (
              <Text type={TextTypes.textCaption} color={'--fn-fg-light'} textWrap={'no-wrap'} ellipsis={true}>
                {item.formattedAddress}
              </Text>
            )}
          </div>
          {renderRowExtra?.(item)}
        </>
      ),
      left: renderRowLeft ? (
        renderRowLeft(item)
      ) : (
        <div className={classNames(styles.leftContent, hasSidebarPositionCircle ? styles.left_content_circle : '')}>
          {/* Both glyphs share the SAME text type so the "#" and the number render at one size + baseline (they
              previously used different types → mismatched sizes/line-heights → the position read staggered). The
              two-tone stays: muted "#", full-strength number. */}
          {item.position !== null ? (
            <>
              <Text
                type={TextTypes.textIntro}
                fontWeight={FontWeights.bold}
                color={'--fn-fg-lightest'}
                translate={false}
              >
                #
              </Text>
              <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={'--fn-fg'} translate={false}>
                {String(item.position)}
              </Text>
            </>
          ) : (
            <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={'--fn-fg-lightest'} translate={false}>
              –
            </Text>
          )}
        </div>
      ),
      right: (
        <div className={styles.rightContent}>
          {item.imageUrl ? <img src={item.imageUrl} alt={''} /> : null}
          {/* Shown only on phones under the design language (SWP-96): the own row says "You" there. */}
          {item.isOwnLocation && (
            <span className={styles.ownTag} data-testid={'competitors-map-own-tag'}>
              <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color={'inherit'}>
                {'You'}
              </Text>
            </span>
          )}
        </div>
      ),
      isSticky: item.isOwnLocation,
    });
  });

  return result;
};

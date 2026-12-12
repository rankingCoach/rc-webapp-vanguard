import styles from './PerformanceCard.module.scss';
import { PerformanceCardBottom } from '@common/PerformanceCard/PerformanceCardBottom/PerformanceCardBottom';
import { PerformanceCardChartData } from '@common/PerformanceCard/PerformanceCardChartData/PerformanceCardChartData';
import { PerformanceCardContent } from '@common/PerformanceCard/PerformanceCardContent/PerformanceCardContent';
import { classNames } from '@helpers/classNames';
import React from 'react';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { InfoBox } from '@vanguard/InfoBox/InfoBox';
import { Link } from '@vanguard/Link/Link';
import { Render } from '@vanguard/Render/Render';
import { FontWeights, Text, TextReplacements, TextTypes } from '@vanguard/Text/Text';

export type PerformanceCardItem = {
  id: string;
  title: string;
  shortLink: string;
  shortLinkText: string;
  link?: string;
  linkText?: string;
  linkStatusIsError?: boolean;
  linkStatusText?: string;
  linkStatusTextReplacements?: TextReplacements;
  bottomPreviewLinkOnClick?: () => void;
  bottomPreviewLinkText?: string;
  bottomPreviewLinkTextReplacements?: TextReplacements;
  bottomStatusText?: string;
  creationDate?: string;
  performance?: [number, number | null][];
  performanceTotal?: number;
};
export interface PerformanceCardProps {
  item: PerformanceCardItem;
  /**
   * Rendered inside a SurfaceCard (cards layouts): no own background or radius, the SurfaceCard is the surface; the
   * bottom strip becomes a flat nested tile.
   */
  insideSurfaceCard?: boolean;
  /**
   * The link performance page under the design language (SWP-16): RC markup (links column, accent chart, the clicks
   * figure, the footer under a hairline). Other callers (review booster, the ADO widget) keep today's card.
   */
  designLanguageLook?: boolean;
  /** Design language look only: the link with the most clicks of the list carries the pill "Best result" (SWP-16). */
  isBestResult?: boolean;
  /** Rendered into an email (rc-webapp: ddd-agents `useIsEmailWidgetRender()`): no source link, nothing to click. */
  isEmailRender?: boolean;
}
export const PerformanceCard = (props: PerformanceCardProps) => {
  const {
    item,
    insideSurfaceCard = false,
    designLanguageLook = false,
    isBestResult = false,
    isEmailRender = false,
  } = props;

  if (designLanguageLook) {
    return <PerformanceCardContent item={item} isBestResult={isBestResult} isEmailRender={isEmailRender} />;
  }

  const {
    id,
    title,
    shortLink,
    shortLinkText,
    link,
    linkText,
    linkStatusIsError,
    linkStatusText,
    linkStatusTextReplacements,
  } = item;

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      className={classNames(styles.card, insideSurfaceCard && styles.insideSurfaceCard)}
      key={id}
      testId={`PerformanceCard_${id}`}
    >
      <div className={styles.top}>
        <div className={styles.leftSide}>
          <Text
            type={TextTypes.textIntro}
            fontWeight={FontWeights.bold}
            maxLines={2}
            seeMore={{
              seeMoreContent: '...',
            }}
          >
            {title}
          </Text>
          <div>
            <Text fontWeight={FontWeights.bold}>{shortLinkText}</Text>
            <Text type={TextTypes.textHelp} color={'var(--p500, var(--performance-short-link-ink))'} translate={false}>
              {shortLink}
            </Text>
          </div>
          <Render if={!!link}>
            <div>
              <Text fontWeight={FontWeights.bold}>{linkText}</Text>
              <Render if={!linkStatusIsError}>
                <Link
                  type={TextTypes.textHelp}
                  maxLines={1}
                  seeMore={{
                    seeMoreContent: '...',
                  }}
                  href={link}
                  target={'_blank'}
                  translate={false}
                >
                  {link}
                </Link>
              </Render>
              <Render if={linkStatusIsError}>
                <InfoBox
                  type={'danger'}
                  position={'start'}
                  description={linkStatusText}
                  replacements={linkStatusTextReplacements}
                />
              </Render>
            </div>
          </Render>
        </div>
        <PerformanceCardChartData {...props} />
      </div>
      <PerformanceCardBottom {...props} />
    </ComponentContainer>
  );
};

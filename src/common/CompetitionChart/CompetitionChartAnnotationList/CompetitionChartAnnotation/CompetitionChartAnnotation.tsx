import { Avatar } from '@vanguard/Avatar/Avatar';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { StarRating } from '@vanguard/StarRating/StarRating';
import React from 'react';
import styles from './CompetitionChartAnnotation.module.scss';
import { classNames } from '@helpers/classNames';
import { alignItemsCenter, alignItemsStart, dFlex, gap1 } from '@globalStyles';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';

export interface CompetitionChartAnnotationProps {
  logo?: string;
  svg?: string;
  color: string;
  /** The stars' colour; defaults to the line colour (`color`). */
  starColor?: string;
  /** The analysed business: its card is the light accent step in the design language. */
  isOwn?: boolean;
  companyName: string;
  scoreRating: number;
  lineHeight: number;
  clicked?: boolean;
  isMobile?: boolean;
  /** Desktop only: moves the card sideways off its line (px) so it stays inside the chart and clear of the other cards. */
  cardOffsetX?: number;
}

export const CompetitionChartAnnotation = (props: CompetitionChartAnnotationProps) => {
  const {
    logo,
    svg,
    companyName,
    scoreRating,
    color,
    starColor = color,
    isOwn = false,
    lineHeight = 170,
    clicked,
    isMobile,
    cardOffsetX = 0,
  } = props;
  const { SvgIcon } = useDynamicImport(`reputation/${svg}.svg`);

  return (
    <ComponentContainer
      className={
        isMobile ? styles.CompetitionChartAnnotationContainerMobile : styles.CompetitionChartAnnotationContainer
      }
    >
      <div
        data-testid="competition-chart-annotation-card"
        data-marker-card={true}
        className={classNames(
          isMobile ? styles.CompetitionChartAnnotationContentMobile : styles.CompetitionChartAnnotationContent,
          clicked ? (isMobile ? styles.clickedMobile : styles.clicked) : undefined,
          isOwn && styles.own,
        )}
        style={isMobile ? undefined : { left: cardOffsetX }}
      >
        {logo && <div className={styles.logo} style={{ backgroundImage: `url(${logo})` }} />}
        {SvgIcon && <StyledSVG src={SvgIcon} className={isMobile ? styles.svgMobile : styles.svg} />}
        {!logo && !SvgIcon && (
          <div className={styles.avatar}>
            <Avatar name={companyName} size={isMobile ? 'medium' : 'large'} noHover={true} />
          </div>
        )}

        <div className={classNames(styles.titleContainer, isMobile ? alignItemsStart : alignItemsCenter)}>
          <Text
            type={TextTypes.textIntro}
            fontWeight={FontWeights.bold}
            color={'var(--p900, var(--dl-fg))'}
            className={styles.title}
            textWrap={'no-wrap'}
            translate={!!svg}
          >
            {companyName}
          </Text>

          <div className={classNames(dFlex, gap1, styles.score)}>
            <Text
              type={TextTypes.textIntro}
              fontWeight={FontWeights.medium}
              color={'var(--p900, var(--dl-fg))'}
              translate={false}
            >
              {scoreRating}
            </Text>
            <StarRating value={scoreRating} size={20} color={starColor} />
          </div>
        </div>
      </div>

      <div
        data-testid="competition-chart-annotation-line"
        className={isMobile ? styles.lineMobile : styles.line}
        style={
          isMobile
            ? { background: color, width: `${lineHeight + (clicked ? 10 : 0)}px` }
            : { background: color, height: `${lineHeight + (clicked ? 10 : 0)}px` }
        }
      >
        <div
          className={isMobile ? styles.pointMobile : styles.point}
          style={isMobile ? { borderLeft: `19px solid ${color}` } : { borderBottom: `19px solid ${color}` }}
        />
        <div className={isMobile ? styles.diamondMobile : styles.diamond} style={{ background: color }} />
      </div>
    </ComponentContainer>
  );
};

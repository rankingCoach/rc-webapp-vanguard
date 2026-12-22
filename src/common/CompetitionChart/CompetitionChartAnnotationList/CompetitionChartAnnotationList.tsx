import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './CompetitionChartAnnotationList.module.scss';
import { CompetitionChartAnnotation } from './CompetitionChartAnnotation/CompetitionChartAnnotation';
import { CompetitionChartProps } from '../CompetitionChart';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { getPosition } from '../competition-chart-geometry';
import { placeAnnotationCards } from './competition-chart-annotation-layout';
import { classNames } from '@helpers/classNames';
import { useHasDesignLanguageAttribute } from '@helpers/is-design-language';

export type CompetitionChartAnnotationListProps = Omit<CompetitionChartProps, 'competitors'> & {
  annotationsPosition: number[];
  isMobile?: boolean;
};

type ClickedAnnotationIndex = 0 | 1 | 2 | 3;

interface ChartMarker {
  key: 'industry-standard' | 'business' | 'best-in-class';
  testId: string;
  clickIndex: ClickedAnnotationIndex;
  position: number;
  companyName: string;
  scoreRating: number;
  svg?: string;
  logo?: string;
}

interface MeasuredCardSizes {
  containerWidth: number;
  cardWidths: number[];
}

const DESKTOP_LINE_HEIGHT = 240;
const MOBILE_LINE_HEIGHT = 145;
/** Horizontal space kept between two marker cards where the chart width allows it. */
const CARD_GAP = 8;
const MARKER_ANCHOR_SELECTOR = '[data-marker-anchor]';
const MARKER_CARD_SELECTOR = '[data-marker-card]';

const EMPTY_SIZES: MeasuredCardSizes = { containerWidth: 0, cardWidths: [] };

const readCardSizes = (container: HTMLDivElement | null): MeasuredCardSizes => {
  if (!container) return EMPTY_SIZES;
  const cards = Array.from(container.querySelectorAll<HTMLElement>(MARKER_ANCHOR_SELECTOR)).map((anchor) =>
    anchor.querySelector<HTMLElement>(MARKER_CARD_SELECTOR),
  );
  return {
    containerWidth: container.offsetWidth,
    cardWidths: cards.map((card) => card?.offsetWidth ?? 0),
  };
};

const areSameSizes = (first: MeasuredCardSizes, second: MeasuredCardSizes): boolean =>
  first.containerWidth === second.containerWidth && first.cardWidths.join() === second.cardWidths.join();

export const CompetitionChartAnnotationList = (props: CompetitionChartAnnotationListProps) => {
  const {
    bestInClassScore,
    industryStandardScore,
    businessScore,
    businessName,
    businessLogo,
    annotationsPosition,
    isMobile,
  } = props;

  const [clickedAnnotationIndex, setClickedAnnotationIndex] = useState<ClickedAnnotationIndex>(2);
  const [cardSizes, setCardSizes] = useState<MeasuredCardSizes>(EMPTY_SIZES);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hasDesignLanguage = useHasDesignLanguageAttribute();

  const getColor = (value: number): string => {
    let color: string = 'var(--e500)';
    if (getPosition(value, industryStandardScore, businessScore, bestInClassScore) == 'position_mid') {
      color = 'var(--a2900)';
    }
    if (getPosition(value, industryStandardScore, businessScore, bestInClassScore) == 'position_high') {
      color = 'var(--s400)';
    }
    return color;
  };

  const markers: ChartMarker[] = [
    {
      key: 'industry-standard' as const,
      testId: 'competition-chart-annotation-industry-standard',
      clickIndex: 1 as const,
      position: annotationsPosition?.[0] ?? 0,
      companyName: 'Industry standard',
      scoreRating: industryStandardScore,
      svg: getPosition(industryStandardScore, industryStandardScore, businessScore, bestInClassScore),
    },
    {
      key: 'business' as const,
      testId: 'competition-chart-annotation-business',
      clickIndex: 2 as const,
      position: annotationsPosition?.[1] ?? 0,
      companyName: businessName,
      scoreRating: businessScore,
      logo: businessLogo,
    },
    {
      key: 'best-in-class' as const,
      testId: 'competition-chart-annotation-best-in-class',
      clickIndex: 3 as const,
      position: annotationsPosition?.[2] ?? 0,
      companyName: 'Best in class',
      scoreRating: bestInClassScore,
      svg: getPosition(bestInClassScore, industryStandardScore, businessScore, bestInClassScore),
    },
  ].filter((marker) => marker.position > 0 && marker.scoreRating >= 1);

  /**
   * Desktop placement: cards measured after render, then kept inside the chart and moved apart by `placeAnnotationCards`.
   * Until the sizes are known (first paint, mobile) every card stays centred on its line.
   */
  const hasMeasuredSizes = !isMobile && cardSizes.containerWidth > 0 && cardSizes.cardWidths.length === markers.length;
  const cardLefts = hasMeasuredSizes
    ? placeAnnotationCards(
        markers.map((marker, index) => ({ lineX: marker.position, cardWidth: cardSizes.cardWidths[index] })),
        cardSizes.containerWidth,
        CARD_GAP,
      )
    : [];

  // Runs after every render and only stores sizes that changed, so the placement follows text, logos and new scores.
  useLayoutEffect(() => {
    if (isMobile) return;
    const measuredSizes = readCardSizes(containerRef.current);
    setCardSizes((previousSizes) => (areSameSizes(previousSizes, measuredSizes) ? previousSizes : measuredSizes));
  });

  // Container width changes (chat resize) and card size changes (icon loaded) re-measure as well.
  useEffect(() => {
    if (isMobile || typeof ResizeObserver === 'undefined' || !containerRef.current) return;
    const resizeObserver = new ResizeObserver(() => {
      const measuredSizes = readCardSizes(containerRef.current);
      setCardSizes((previousSizes) => (areSameSizes(previousSizes, measuredSizes) ? previousSizes : measuredSizes));
    });
    resizeObserver.observe(containerRef.current);
    containerRef.current
      .querySelectorAll<HTMLElement>(MARKER_CARD_SELECTOR)
      .forEach((card) => resizeObserver.observe(card));
    return () => resizeObserver.disconnect();
  }, [isMobile, markers.length]);

  /**
   * Return view
   * ---
   */
  return (
    <ComponentContainer
      className={styles.container}
      testId={'CompetitionChartAnnotationList_Container'}
      innerRef={containerRef}
    >
      {markers.map((marker, index) => {
        const cardLeft = cardLefts[index];
        const cardOffsetX = cardLeft === undefined ? 0 : cardLeft + cardSizes.cardWidths[index] / 2 - marker.position;
        return (
          <div
            key={marker.key}
            data-testid={marker.testId}
            data-marker-anchor={true}
            className={classNames(styles.annotation, !isMobile && styles.annotationDesktop)}
            onClick={() => setClickedAnnotationIndex(marker.clickIndex)}
            style={
              isMobile
                ? {
                    top: marker.position - 58, //minus half of the width to be placed based of the line
                  }
                : {
                    left: marker.position,
                    bottom: '35px',
                  }
            }
          >
            <CompetitionChartAnnotation
              companyName={marker.companyName}
              scoreRating={marker.scoreRating}
              // Design language (SWP-17 note 9): a thin quiet line, the own one in the accent; the stars gold.
              color={
                hasDesignLanguage
                  ? marker.key === 'business'
                    ? 'var(--p500, var(--vgk-role-accent-fallback))'
                    : 'var(--fn-fg-lightest)'
                  : getColor(marker.scoreRating)
              }
              starColor={hasDesignLanguage ? 'var(--a2900)' : undefined}
              isOwn={marker.key === 'business'}
              lineHeight={isMobile ? MOBILE_LINE_HEIGHT : DESKTOP_LINE_HEIGHT}
              svg={marker.svg}
              logo={marker.logo}
              clicked={clickedAnnotationIndex === marker.clickIndex}
              isMobile={isMobile}
              cardOffsetX={cardOffsetX}
            />
          </div>
        );
      })}
    </ComponentContainer>
  );
};

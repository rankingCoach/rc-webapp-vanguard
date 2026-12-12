/**
 * Horizontal layout of the marker cards above the competition chart (industry standard, own business, best in class).
 * ---
 * Every card hangs on a vertical line at `lineX` and keeps the chart's fixed height. A card is centred on its line when
 * there is room; otherwise it is moved sideways, never past the container edges and never so far that its line leaves
 * the card's width. Close cards are moved apart as far as those limits allow; a slight overlap that remains is accepted
 * (the clicked card is raised above the others).
 */
export interface AnnotationCardAnchor {
  lineX: number;
  cardWidth: number;
}

interface CardLeftBounds {
  minLeft: number;
  maxLeft: number;
}

const MAX_SPREAD_PASSES = 50;

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);

/** The card's left edge may range so that its line stays within the card and the card stays within the container. */
const getCardLeftBounds = (anchor: AnnotationCardAnchor, containerWidth: number): CardLeftBounds => {
  const minLeft = Math.max(0, Math.min(anchor.lineX - anchor.cardWidth, containerWidth - anchor.cardWidth));
  const maxLeft = Math.max(minLeft, Math.min(anchor.lineX, containerWidth - anchor.cardWidth));
  return { minLeft, maxLeft };
};

/**
 * Moves overlapping neighbours apart, each by half of the overlap within its own bounds, until no pair overlaps or the
 * bounds allow no further move. Returns the card lefts in the order of the sorted anchors.
 */
const spreadCards = (sortedAnchors: AnnotationCardAnchor[], sortedBounds: CardLeftBounds[], gap: number): number[] => {
  const cardLefts = sortedAnchors.map((anchor, index) =>
    clamp(anchor.lineX - anchor.cardWidth / 2, sortedBounds[index].minLeft, sortedBounds[index].maxLeft),
  );
  for (let pass = 0; pass < MAX_SPREAD_PASSES; pass++) {
    let hasMoved = false;
    for (let index = 0; index < cardLefts.length - 1; index++) {
      const overlap = cardLefts[index] + sortedAnchors[index].cardWidth + gap - cardLefts[index + 1];
      if (overlap <= 0) continue;
      const leftCardLeft = Math.max(cardLefts[index] - overlap / 2, sortedBounds[index].minLeft);
      const remainingOverlap = overlap - (cardLefts[index] - leftCardLeft);
      const rightCardLeft = Math.min(cardLefts[index + 1] + remainingOverlap, sortedBounds[index + 1].maxLeft);
      hasMoved = hasMoved || leftCardLeft !== cardLefts[index] || rightCardLeft !== cardLefts[index + 1];
      cardLefts[index] = leftCardLeft;
      cardLefts[index + 1] = rightCardLeft;
    }
    if (!hasMoved) break;
  }
  return cardLefts;
};

/** Returns the left edge of every card, in the order of the given anchors. */
export const placeAnnotationCards = (
  anchors: AnnotationCardAnchor[],
  containerWidth: number,
  gap: number,
): number[] => {
  const anchorIndexesByLineX = anchors.map((_, index) => index).sort((a, b) => anchors[a].lineX - anchors[b].lineX);
  const sortedAnchors = anchorIndexesByLineX.map((anchorIndex) => anchors[anchorIndex]);
  const sortedBounds = sortedAnchors.map((anchor) => getCardLeftBounds(anchor, containerWidth));
  const sortedCardLefts = spreadCards(sortedAnchors, sortedBounds, gap);

  const cardLefts: number[] = new Array(anchors.length);
  anchorIndexesByLineX.forEach((anchorIndex, sortedIndex) => {
    cardLefts[anchorIndex] = sortedCardLefts[sortedIndex];
  });
  return cardLefts;
};

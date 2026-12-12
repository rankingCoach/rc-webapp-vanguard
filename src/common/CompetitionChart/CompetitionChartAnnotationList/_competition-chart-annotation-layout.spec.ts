import { describe, expect, test } from 'vitest';
import { type AnnotationCardAnchor, placeAnnotationCards } from './competition-chart-annotation-layout';

const GAP = 8;

const expectInsideContainerAndAboveLines = (
  anchors: AnnotationCardAnchor[],
  cardLefts: number[],
  containerWidth: number,
) => {
  anchors.forEach((anchor, index) => {
    const cardRight = cardLefts[index] + anchor.cardWidth;
    expect(cardLefts[index]).toBeGreaterThanOrEqual(0);
    expect(cardRight).toBeLessThanOrEqual(containerWidth);
    expect(anchor.lineX).toBeGreaterThanOrEqual(cardLefts[index]);
    expect(anchor.lineX).toBeLessThanOrEqual(cardRight);
  });
};

describe('placeAnnotationCards', () => {
  test('centres a lone card on its line', () => {
    expect(placeAnnotationCards([{ lineX: 400, cardWidth: 160 }], 800, GAP)).toEqual([320]);
  });

  test('keeps a card at the 5-star edge inside the container instead of clipping it', () => {
    expect(placeAnnotationCards([{ lineX: 800, cardWidth: 160 }], 800, GAP)).toEqual([640]);
  });

  test('keeps a card at the 1-star edge inside the container', () => {
    expect(placeAnnotationCards([{ lineX: 0, cardWidth: 160 }], 800, GAP)).toEqual([0]);
  });

  test('pushes close cards apart when both still sit above their lines', () => {
    const anchors = [
      { lineX: 500, cardWidth: 150 },
      { lineX: 560, cardWidth: 140 },
    ];

    const cardLefts = placeAnnotationCards(anchors, 800, GAP);

    expectInsideContainerAndAboveLines(anchors, cardLefts, 800);
    expect(cardLefts[0] + anchors[0].cardWidth + GAP).toBeLessThanOrEqual(cardLefts[1]);
  });

  test('keeps industry 4.8 and best in class 5.0 at the right edge inside the chart, as far apart as possible', () => {
    const anchors = [
      { lineX: 736, cardWidth: 150 },
      { lineX: 800, cardWidth: 140 },
    ];

    const cardLefts = placeAnnotationCards(anchors, 800, GAP);

    expectInsideContainerAndAboveLines(anchors, cardLefts, 800);
    // The best in class card sits at the edge, the industry card as far left as its line allows.
    expect(cardLefts).toEqual([586, 660]);
  });

  test('keeps three close cards inside the chart, in the order of their lines, whatever the input order', () => {
    const anchors = [
      { lineX: 707, cardWidth: 186 },
      { lineX: 611, cardWidth: 198 },
      { lineX: 675, cardWidth: 256 },
    ];

    const cardLefts = placeAnnotationCards(anchors, 820, GAP);

    expectInsideContainerAndAboveLines(anchors, cardLefts, 820);
    expect(cardLefts[1]).toBeLessThan(cardLefts[2]);
    expect(cardLefts[2]).toBeLessThan(cardLefts[0]);
  });

  test('keeps cards inside a chart too narrow to show them side by side', () => {
    const anchors = [
      { lineX: 220, cardWidth: 160 },
      { lineX: 260, cardWidth: 160 },
      { lineX: 300, cardWidth: 160 },
    ];

    expectInsideContainerAndAboveLines(anchors, placeAnnotationCards(anchors, 320, GAP), 320);
  });

  test('leaves a card wider than the container at the left edge', () => {
    expect(placeAnnotationCards([{ lineX: 100, cardWidth: 400 }], 300, GAP)).toEqual([0]);
  });

  test('returns no placement for no anchors', () => {
    expect(placeAnnotationCards([], 800, GAP)).toEqual([]);
  });
});

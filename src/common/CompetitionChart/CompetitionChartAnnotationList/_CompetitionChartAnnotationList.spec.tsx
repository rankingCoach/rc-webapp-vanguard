import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '@test-utils/test-utils';
import { CompetitionChartAnnotationList } from './CompetitionChartAnnotationList';

const CONTAINER_WIDTH = 800;
const CARD_WIDTH = 150;
const CARD_HEIGHT = 120;
/** Every desktop marker keeps the chart's original line height: the chart does not grow for close scores. */
const DESKTOP_LINE_HEIGHT = 240;
/** The selected card (own business by default) rises by a 10px longer line, as before. */
const CLICKED_LINE_EXTRA = 10;

interface RenderedCard {
  testId: string;
  left: number;
  right: number;
  lineHeight: number;
}

/** jsdom has no layout: the list container and the cards report fixed sizes so the placement can be checked. */
const stubElementSizes = () => {
  const testIdOf = (element: HTMLElement) => element.getAttribute('data-testid') ?? '';
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    if (testIdOf(this) === 'CompetitionChartAnnotationList_Container') return CONTAINER_WIDTH;
    if (testIdOf(this) === 'competition-chart-annotation-card') return CARD_WIDTH;
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return testIdOf(this) === 'competition-chart-annotation-card' ? CARD_HEIGHT : 0;
  });
};

const readRenderedCard = (testId: string): RenderedCard => {
  const anchor = screen.getByTestId(testId);
  const card = anchor.querySelector<HTMLElement>('[data-testid="competition-chart-annotation-card"]');
  const line = anchor.querySelector<HTMLElement>('[data-testid="competition-chart-annotation-line"]');
  if (!card || !line) throw new Error(`${testId} renders no card or no line`);
  const lineX = Number.parseFloat(anchor.style.left);
  const cardOffset = Number.parseFloat(card.style.left || '0');
  const left = lineX + cardOffset - CARD_WIDTH / 2;
  return { testId, left, right: left + CARD_WIDTH, lineHeight: Number.parseFloat(line.style.height) };
};

const renderAnnotationList = (annotationsPosition: number[], scores: { industry: number; own: number; best: number }) =>
  render(
    <CompetitionChartAnnotationList
      industryStandardScore={scores.industry}
      businessScore={scores.own}
      bestInClassScore={scores.best}
      businessName={'Michael Ivory Photography'}
      businessLogo={''}
      annotationsPosition={annotationsPosition}
    />,
  );

const expectCardsVisibleAtTheOriginalHeight = (cards: RenderedCard[]) => {
  cards.forEach((card) => {
    expect(card.left, `${card.testId} is cut off at the left edge`).toBeGreaterThanOrEqual(0);
    expect(card.right, `${card.testId} is cut off at the right edge`).toBeLessThanOrEqual(CONTAINER_WIDTH);
    expect(
      [DESKTOP_LINE_HEIGHT, DESKTOP_LINE_HEIGHT + CLICKED_LINE_EXTRA],
      `${card.testId} is raised above the chart`,
    ).toContain(card.lineHeight);
  });
};

describe('CompetitionChartAnnotationList', () => {
  beforeEach(stubElementSizes);
  afterEach(() => vi.restoreAllMocks());

  test('keeps industry standard 4.8 and best in class 5.0 visible at the 5-star edge ', () => {
    renderAnnotationList([736, 0, 800], { industry: 4.8, own: 0, best: 5 });

    expect(screen.queryByTestId('competition-chart-annotation-business')).not.toBeInTheDocument();
    expectCardsVisibleAtTheOriginalHeight([
      readRenderedCard('competition-chart-annotation-industry-standard'),
      readRenderedCard('competition-chart-annotation-best-in-class'),
    ]);
  });

  test('keeps three close markers inside the chart (industry 4.4, own 4.6, best in class 4.7)', () => {
    renderAnnotationList([611, 675, 707], { industry: 4.4, own: 4.6, best: 4.7 });

    expectCardsVisibleAtTheOriginalHeight([
      readRenderedCard('competition-chart-annotation-industry-standard'),
      readRenderedCard('competition-chart-annotation-business'),
      readRenderedCard('competition-chart-annotation-best-in-class'),
    ]);
  });

  test('leaves a marker with room around it centred on its line', () => {
    renderAnnotationList([400, 0, 0], { industry: 3.5, own: 0, best: 0 });

    const industryCard = readRenderedCard('competition-chart-annotation-industry-standard');
    expect(industryCard.left).toBe(400 - CARD_WIDTH / 2);
    expect(screen.queryByTestId('competition-chart-annotation-best-in-class')).not.toBeInTheDocument();
  });
});

import '@testing-library/jest-dom/vitest';
import { renderWithDesignLanguage, screen } from '@test-utils/test-utils';
import { expect, it } from 'vitest';
import { InsightsReportCard } from './InsightsReportCard';

it.each([
  { designLanguage: false, card: true },
  { designLanguage: true, card: true },
  { designLanguage: false, card: false },
  { designLanguage: true, card: false },
])('places the title and content for $designLanguage / card $card', ({ designLanguage, card }) => {
  renderWithDesignLanguage(
    designLanguage,
    <InsightsReportCard title="Search terms" card={card} testId="report">
      <div>Report contents</div>
    </InsightsReportCard>,
  );
  const report = screen.getByTestId('report');
  const title = screen.getByText('Search terms');
  const contents = screen.getByText('Report contents');
  const surface = report.querySelector('[data-slot="surface-card"]');

  expect(report.tagName).toBe('SECTION');
  expect(title).toHaveAttribute('data-type', 'heading-4');
  if (card) {
    expect(surface).toContainElement(contents);
    if (designLanguage) {
      expect(surface).toContainElement(title);
    } else {
      expect(title.parentElement).toBe(report);
    }
  } else {
    expect(surface).not.toBeInTheDocument();
    expect(title.parentElement).toBe(report);
    expect(contents.parentElement).toBe(report);
  }
});

import { render } from '@test-utils/test-utils';
import { describe, expect, it } from 'vitest';
import { ChartLegendLine } from './ChartLegendLine';

const SERIES = [{ key: 'clicks', label: 'Clicks', value: '120' }];

describe('ChartLegendLine', () => {
  it('marks the lines, its items and the figure with data-slot', () => {
    const { container, rerender } = render(<ChartLegendLine series={SERIES} />);
    expect(container.querySelector('[data-slot="chart-legend-line"]')).not.toBeNull();
    expect(container.querySelector('[data-slot="chart-legend-line-item"]')).not.toBeNull();
    rerender(<ChartLegendLine series={SERIES} variant="figure" />);
    expect(container.querySelector('[data-slot="chart-legend-figure"]')).not.toBeNull();
  });
});

import { render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { FeaturesAndBenefitsBox } from './FeaturesAndBenefitsBox';

describe('FeaturesAndBenefitsBox', () => {
  it('renders one item per feature with its icon element and text', () => {
    const { container } = render(
      <FeaturesAndBenefitsBox
        featuresList={[
          { content: 'First feature', iconElement: <i data-testid={'icon-1'} /> },
          { content: 'Second feature' },
        ]}
      />,
    );
    const grid = container.querySelector('[data-slot="features-and-benefits-box"]');
    expect(grid?.children.length).toBe(2);
    expect(screen.queryByTestId('icon-1')).not.toBeNull();
    expect(screen.queryByText('Second feature')).not.toBeNull();
  });

  it('renders an empty grid without features', () => {
    const { container } = render(<FeaturesAndBenefitsBox />);
    expect(container.querySelector('[data-slot="features-and-benefits-box"]')?.children.length).toBe(0);
  });
});

import '@testing-library/jest-dom/vitest';
import { appScreen, render } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { SpendingForecastSection } from './SpendingForecastSection';

describe('SpendingForecastSection component tests', () => {
  test('should render product title and description', async () => {
    const title = 'Spending forecast';
    const budgetSelected = '5,00';
    const description = `Based on your set daily budget (${budgetSelected}&nbsp;€), we forecast that you will spend a maximum of ${`${parseInt(budgetSelected) * 30},00`}&nbsp;€ per month. You will be charged depending on your actual spending at your next billing.`;

    render(<SpendingForecastSection budgetSelected={5} />);

    const titleEl = await appScreen.findByTestId('title');
    expect(titleEl.innerHTML).toBe(title);
    const descriptionEl = await appScreen.findByTestId('description');
    expect(descriptionEl.innerHTML).toBe(description);
  });
});

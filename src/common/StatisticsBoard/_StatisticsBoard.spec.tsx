import '@testing-library/jest-dom/vitest';
import { appScreen, render, screen } from '@test-utils/test-utils';
import React from 'react';
import { describe, expect, test } from 'vitest';
import { StatisticsBoard } from './StatisticsBoard';

describe('StatisticsBoard component tests', () => {
  test('should render', async () => {
    const TestId = 'StatisticsBoard_test1';
    render(<StatisticsBoard testId={TestId} items={[]} />);
    screen.getByTestId(TestId);
  });

  test('should return the number of children elements that corresponds to the items', async () => {
    const TestId = 'StatisticsBoard_test2';
    render(<StatisticsBoard testId={TestId} items={[]} />);
    const box = await appScreen.findByTestId(TestId);
    // rc-webapp's Render wrapped items in an element (box.children[1]); Vanguard's Render is a fragment.
    expect(box.childElementCount).toBe(0);
  });

  test('renders one element per item', async () => {
    const TestId = 'StatisticsBoard_test3';
    render(
      <StatisticsBoard
        testId={TestId}
        items={[
          { title: 'A', description: 'a' },
          { title: 'B', description: 'b' },
        ]}
      />,
    );
    const box = await appScreen.findByTestId(TestId);
    expect(box.childElementCount).toBe(2);
  });

  test('itemVariant applies to items without their own variant', async () => {
    render(
      <StatisticsBoard
        itemVariant="colorful"
        items={[
          { testId: 'a', title: 'A', description: 'a' },
          { testId: 'b', title: 'B', description: 'b', variant: 'standard' },
        ]}
      />,
    );
    expect((await appScreen.findByTestId('a')).querySelector('[class*="colorful"]')).not.toBeNull();
    expect((await appScreen.findByTestId('b')).querySelector('[class*="colorful"]')).toBeNull();
  });
});

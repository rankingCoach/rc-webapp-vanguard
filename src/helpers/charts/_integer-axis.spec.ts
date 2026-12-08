import { describe, expect, test } from 'vitest';
import { computeDataMax, computeIntegerYAxis } from './integer-axis';

describe('computeIntegerYAxis', () => {
  test.each([
    [0, { min: 0, max: 4, tickAmount: 4 }],
    [1, { min: 0, max: 1, tickAmount: 1 }],
    [2, { min: 0, max: 2, tickAmount: 2 }],
    [3, { min: 0, max: 3, tickAmount: 3 }],
    [4, { min: 0, max: 4, tickAmount: 4 }],
  ])('small max %i → step 1', (dataMax, expected) => {
    expect(computeIntegerYAxis(dataMax)).toEqual(expected);
  });

  test.each([5, 7, 10, 37, 101, 999999])('invariants hold for dataMax %i', (dataMax) => {
    const { min, max, tickAmount } = computeIntegerYAxis(dataMax);
    expect(min).toBe(0);
    expect(Number.isFinite(max)).toBe(true);
    expect(max).toBeGreaterThanOrEqual(dataMax);
    expect(tickAmount).toBeGreaterThanOrEqual(1);
    expect(tickAmount).toBeLessThanOrEqual(6);
    expect(max % tickAmount).toBe(0); // integer step → integer, non-duplicate ticks
    expect(Number.isInteger(max / tickAmount)).toBe(true);
  });

  test('negative or NaN dataMax collapses to empty-axis default', () => {
    expect(computeIntegerYAxis(-5)).toEqual({ min: 0, max: 4, tickAmount: 4 });
    expect(computeIntegerYAxis(NaN)).toEqual({ min: 0, max: 4, tickAmount: 4 });
  });
});

describe('computeDataMax', () => {
  test('grouped mode → max single value, nulls skipped', () => {
    expect(
      computeDataMax(
        [
          [1, 5, null],
          [3, 2, 9],
        ],
        false,
      ),
    ).toBe(9);
  });

  test('stacked mode → max per-datapoint column sum, null as 0', () => {
    expect(
      computeDataMax(
        [
          [1, 5, null],
          [3, 2, 9],
        ],
        true,
      ),
    ).toBe(9); // col2: 0+9
  });

  test('negatives floored to 0 for the max computation', () => {
    expect(computeDataMax([[-3, -1]], false)).toBe(0);
  });

  test('empty series → 0', () => {
    expect(computeDataMax([], false)).toBe(0);
  });
});

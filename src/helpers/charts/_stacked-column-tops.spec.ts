import { describe, expect, test } from 'vitest';
import { BarBox, buildRoundedTopPath, groupColumns, isVisibleSegment, parseBarBox } from './stacked-column-tops';

const WEEK_LIKE_PATH_TO =
  'M 4.277287946428572 166.348L 4.277287946428572 116.4436Q 4.277287946428572 116.4436 4.277287946428572 116.4436L 166.8142299107143 116.4436Q 166.8142299107143 116.4436 166.8142299107143 116.4436L 166.8142299107143 116.4436L 166.8142299107143 166.348L 166.8142299107143 166.348z';

const box = (x1: number, x2: number, yTop: number, yBase: number): BarBox => ({ x1, x2, yTop, yBase });

describe('parseBarBox', () => {
  test('reads the box of an ApexCharts bar path', () => {
    expect(parseBarBox(WEEK_LIKE_PATH_TO)).toEqual(box(4.277287946428572, 166.8142299107143, 116.4436, 166.348));
  });

  test('accepts comma separators and exponents', () => {
    expect(parseBarBox('M 1e-7,10 L 1e-7,2 Q 1e-7,2 5,2 L 5,10 z')).toEqual(box(1e-7, 5, 2, 10));
  });

  test.each([null, '', 'M z', 'M 1 2 L 3', 'M NaN NaN L 1 2 z', 'M 1 2 C 1 2 3 4 5 6 z'])(
    'returns null for %j',
    (pathTo) => {
      expect(parseBarBox(pathTo)).toBeNull();
    },
  );
});

describe('isVisibleSegment', () => {
  test('rejects zero-height boxes, so a column of only zero-height boxes yields nothing', () => {
    const boxes = [box(10, 50, 60, 60), box(10, 50, 60, 60), box(70, 110, 100, 120)];
    expect(boxes.filter(isVisibleSegment)).toEqual([box(70, 110, 100, 120)]);
  });

  test('rejects the null box of an unreadable bar', () => {
    expect(isVisibleSegment(null)).toBe(false);
  });
});

describe('groupColumns', () => {
  test('groups 6 stacked series into 3 columns', () => {
    const like = [box(10, 50, 40, 150), box(70, 110, 120, 150), box(130, 170, 110, 150)];
    const love = [box(10, 50, 20, 40), box(70, 110, 120, 120), box(130, 170, 90, 110)];
    const zero = [box(10, 50, 20, 20), box(70, 110, 120, 120), box(130, 170, 90, 90)];
    expect(groupColumns([...like, ...love, ...zero, ...zero, ...zero, ...zero])).toEqual([
      box(10, 50, 20, 150),
      box(70, 110, 120, 150),
      box(130, 170, 90, 150),
    ]);
  });

  test('merges boxes of one column whose x differs by float noise', () => {
    expect(groupColumns([box(4.277287946428572, 166.8, 116, 166), box(4.277287946428571, 166.8, 90, 116)])).toEqual([
      box(4.277287946428571, 166.8, 90, 166),
    ]);
  });

  test('keeps 31 narrow adjacent columns apart', () => {
    const days = Array.from({ length: 31 }, (_, day) => box(day * 11.6, day * 11.6 + 11, 50, 100));
    expect(groupColumns(days)).toHaveLength(31);
  });

  test('leaves its input array untouched', () => {
    const boxes = [box(70, 110, 100, 120), box(10, 50, 60, 120), box(10, 50, 40, 60)];
    groupColumns(boxes);
    expect(boxes).toEqual([box(70, 110, 100, 120), box(10, 50, 60, 120), box(10, 50, 40, 60)]);
  });
});

describe('buildRoundedTopPath', () => {
  test('draws an 8px rounded top and a flat bottom', () => {
    expect(buildRoundedTopPath(box(10, 50, 20, 120))).toBe(
      'M 10 120 L 10 28 Q 10 20 18 20 L 42 20 Q 50 20 50 28 L 50 120 Z',
    );
  });

  test('caps the radius at half the width of a narrow column', () => {
    expect(buildRoundedTopPath(box(10, 20, 20, 120))).toBe(
      'M 10 120 L 10 25 Q 10 20 15 20 L 15 20 Q 20 20 20 25 L 20 120 Z',
    );
  });

  test('caps the radius at the height of a short column', () => {
    expect(buildRoundedTopPath(box(10, 50, 117, 120))).toBe(
      'M 10 120 L 10 120 Q 10 117 13 117 L 47 117 Q 50 117 50 120 L 50 120 Z',
    );
  });

  test('keeps the full radius when only the top segment is shorter than 8px', () => {
    expect(groupColumns([box(10, 50, 22, 120), box(10, 50, 20, 22)]).map(buildRoundedTopPath)).toEqual([
      'M 10 120 L 10 28 Q 10 20 18 20 L 42 20 Q 50 20 50 28 L 50 120 Z',
    ]);
  });
});

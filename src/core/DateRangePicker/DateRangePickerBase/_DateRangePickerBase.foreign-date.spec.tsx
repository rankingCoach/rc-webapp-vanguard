import { render } from '@test-utils/test-utils';
import { expect, test, vi } from 'vitest';

import { DateRangePickerBase } from './DateRangePickerBase';

test('uses today for invalid dates made before a host clock freeze', () => {
  const RealDate = globalThis.Date;
  const invalid = new RealDate(NaN);
  const frozenAt = new RealDate(2026, 0, 12, 12).getTime();
  class FrozenDate extends RealDate {
    constructor(...args: unknown[]) {
      super(...((args.length ? args : [frozenAt]) as [number]));
    }
    static now() {
      return frozenAt;
    }
  }

  vi.stubGlobal('Date', FrozenDate);
  try {
    const { container } = render(
      <DateRangePickerBase view="calendar" condition initialDate={{ startDate: invalid, endDate: invalid }} />,
    );
    expect(container.querySelector('.rdrDay:has(.rdrStartEdge.rdrEndEdge)')).toHaveTextContent('12');
  } finally {
    vi.unstubAllGlobals();
  }
});

import { OpeningTimesItem } from '@common/OpeningTimes/OpeningTimesItem/OpeningTimesItem';
import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';

describe('OpeningTimesItem component tests', () => {
  test('should render', async () => {
    render(
      <OpeningTimesItem
        noHoursAvailable={false}
        showAmPm={false}
        intervals={[]}
        open={true}
        openAllDay={true}
        dayOfWeek={'mon'}
      />,
    );
  });
});

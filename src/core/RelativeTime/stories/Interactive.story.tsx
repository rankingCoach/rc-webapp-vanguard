import React, { useState } from 'react';
import { RelativeTime } from '../RelativeTime';
import { DateTimePicker } from '@vanguard/DateTimePicker/DateTimePicker';
import { Text, TextTypes } from '@vanguard/Text/Text';
import { Story } from './_RelativeTime.default';

export const Interactive: Story = {
  render: () => {
    const [dateTime, setDateTime] = useState<Date | null>(null);

    return (
      <div style={{ padding: 20, maxWidth: 400, display: 'flex', gap: 10, flexDirection: 'column' }}>
        <Text type={TextTypes.heading3}>RelativeTime Interactive Demo</Text>
        <DateTimePicker locale="en-US" onValueChange={setDateTime} />
        <Text>
          <strong>Selected DateTime:</strong> {dateTime ? dateTime.toISOString() : 'None'}
        </Text>
        {dateTime && (
          <div>
            <strong>Relative Time:</strong> <RelativeTime>{dateTime}</RelativeTime>
          </div>
        )}
      </div>
    );
  },
};

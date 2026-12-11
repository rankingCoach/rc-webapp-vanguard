import { appScreen, render } from '@test-utils/test-utils';
import { waitFor } from '@testing-library/react';
import React from 'react';
import { describe, test } from 'vitest';
import { EventsIllustration } from './EventsIllustration';

describe('EventsIllustration component tests', () => {
  test('should render', async () => {
    render(<EventsIllustration />);
  });
});

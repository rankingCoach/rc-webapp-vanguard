import { appScreen, render } from '@test-utils/test-utils';
import { waitFor } from '@testing-library/react';
import React from 'react';
import { describe, test } from 'vitest';
import { ChatIllustration } from './ChatIllustration';

describe('ChatIllustration component tests', () => {
  test('should render', async () => {
    render(<ChatIllustration />);
  });
});

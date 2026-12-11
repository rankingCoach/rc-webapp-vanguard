import { render } from '@test-utils/test-utils';
import React from 'react';
import { describe, test } from 'vitest';
import { TutorialStep } from './TutorialStep';

describe('TutorialStep component tests', () => {
  test('should render', async () => {
    render(<TutorialStep description={''} title={''} />);
  });
});

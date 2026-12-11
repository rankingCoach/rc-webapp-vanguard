import { appScreen, render } from '@test-utils/test-utils';
import { waitFor } from '@testing-library/react';
import React from 'react';
import { describe, test, vi } from 'vitest';
import { FeatureBox } from './FeatureBox';

// jsdom has no canvas; the dataSlot spec mocks the Lottie player the same way.
vi.mock('@vanguard/LottieAnimationLoader/LottieAnimationLoader', () => ({ LottieAnimationLoader: () => null }));

describe('FeatureBox component tests', () => {
  test('should render', async () => {
    render(<FeatureBox onClick={() => {}} animation={''} featuresList={[]} title={''} />);
  });
});

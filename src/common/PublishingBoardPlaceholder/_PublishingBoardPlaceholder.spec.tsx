import React from 'react';
import { describe, expect, test } from 'vitest';
import { render } from '@test-utils/test-utils';

import { PublishingBoardCardsPlaceholder, PublishingBoardPlaceholder } from './PublishingBoardPlaceholder';

describe('PublishingBoardPlaceholder component tests', () => {
  test('should render', async () => {
    render(<PublishingBoardPlaceholder />);
  });
});

test('renders three loading cards with their original skeleton shapes', () => {
  const { getByTestId } = render(<PublishingBoardCardsPlaceholder />);
  const loading = getByTestId('PublishingBoard_Loading');

  expect(loading.children).toHaveLength(3);
  expect(loading.children[0].querySelectorAll('[data-slot="skeleton"]')).toHaveLength(6);
  expect(loading.children[1].querySelectorAll('[data-slot="skeleton"]')).toHaveLength(6);
  expect(loading.children[2].querySelectorAll('[data-slot="skeleton"]')).toHaveLength(8);
});

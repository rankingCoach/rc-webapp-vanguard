import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { CallAsset } from './CallAsset';

test('renders nothing when no call asset is supplied', () => {
  const { container } = render(<CallAsset />);
  expect(container).toBeEmptyDOMElement();
});

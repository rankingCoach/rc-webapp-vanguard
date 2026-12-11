import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { AdoGlyph } from './AdoGlyph';

test.each([
  [undefined, 16],
  [24, 24],
])('renders a decorative current-color glyph at size %s', (size, width) => {
  const { container } = render(<AdoGlyph size={size} />);
  const svg = container.querySelector('svg');

  expect(svg).toHaveAttribute('width', String(width));
  expect(svg).toHaveAttribute('height', String(width));
  expect(svg).toHaveAttribute('fill', 'currentColor');
  expect(svg).toHaveAttribute('aria-hidden', 'true');
  expect(svg).toHaveAttribute('focusable', 'false');
  expect(svg?.querySelector('path')).toHaveAttribute('fill-rule', 'evenodd');
});

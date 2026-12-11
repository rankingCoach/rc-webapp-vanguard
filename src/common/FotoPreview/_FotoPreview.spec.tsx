import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { FotoPreview } from './FotoPreview';

test('renders a placeholder for an empty media list', () => {
  const { container } = render(<FotoPreview mediaItems={[]} />);
  expect(container.firstElementChild).toBeInTheDocument();
  expect(screen.queryByRole('img')).not.toBeInTheDocument();
});

test('omits empty sources and shows the first four valid assets in order', () => {
  render(<FotoPreview mediaItems={['', 'a', 'b', 'c', 'd', 'e'].map((name) => ({ src: name && `/${name}.png` }))} platform="x" />);
  expect(screen.getAllByRole('img').map((img) => img.getAttribute('src'))).toEqual([
    '/a.png', '/b.png', '/c.png', '/d.png',
  ]);
});

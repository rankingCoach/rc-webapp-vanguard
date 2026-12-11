import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { StackedImagesPreview } from './StackedImagesPreview';

test('skips loading sources while preserving image order and available badge text', () => {
  const { container, rerender } = render(
    <StackedImagesPreview images={['/one.png', '', '/three.png']} badgeTitle="3 photos" badgeSubtitle="Gallery" />,
  );

  const sources = () => Array.from(container.querySelectorAll('img'), (image) => image.getAttribute('src'));
  expect(sources()).toEqual(['/one.png', '/three.png']);
  expect(screen.getByText('3 photos')).toBeInTheDocument();
  expect(screen.getByText('Gallery')).toBeInTheDocument();

  rerender(<StackedImagesPreview images={['/one.png', '/two.png', '/three.png']} isHovered />);
  expect(sources()).toEqual(['/one.png', '/two.png', '/three.png']);
  expect(screen.queryByText('3 photos')).not.toBeInTheDocument();
});

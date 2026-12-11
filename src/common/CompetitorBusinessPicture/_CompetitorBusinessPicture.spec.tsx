import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { CompetitorBusinessPicture } from './CompetitorBusinessPicture';

const name = 'Market Cafe';

test('keeps the skeleton until the image reports a load, then notifies the host', () => {
  const onImageLoad = vi.fn();
  const { container } = render(<CompetitorBusinessPicture name={name} mediaUrl="/photo.jpg" onImageLoad={onImageLoad} />);
  expect(screen.getByTestId('competitor-business-picture-skeleton')).toBeInTheDocument();
  fireEvent.load(container.querySelector('img')!);
  expect(onImageLoad).toHaveBeenCalledOnce();
  expect(screen.queryByTestId('competitor-business-picture-skeleton')).not.toBeInTheDocument();
});

test('allows the host to try another source after an image fails', () => {
  const onImageError = vi.fn();
  const { container, rerender } = render(<CompetitorBusinessPicture name={name} mediaUrl="/bad.jpg" onImageError={onImageError} />);
  fireEvent.error(container.querySelector('img')!);
  expect(onImageError).toHaveBeenCalledOnce();

  rerender(<CompetitorBusinessPicture name={name} categoryName="Coffee shop" />);
  expect(screen.getByText('MC')).toBeInTheDocument();
  expect(screen.getByText('Coffee shop')).toBeInTheDocument();
  expect(container.querySelector('img')).not.toBeInTheDocument();
});

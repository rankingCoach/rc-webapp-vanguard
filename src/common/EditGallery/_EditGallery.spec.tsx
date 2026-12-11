import { render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { EditGallery } from './EditGallery';

const { renderGallery } = vi.hoisted(() => ({ renderGallery: vi.fn((_props: unknown) => null) }));
vi.mock('@vanguard/Gallery/Gallery/Gallery', () => ({ Gallery: renderGallery }));

test('shows photo restrictions and passes the photos and change callback to an editable gallery', () => {
  const photos = [{ objectType: 'photo', publicUrl: '/photo.png' }];
  const onChange = vi.fn();
  render(<EditGallery photos={photos} onChange={onChange} />);

  expect(screen.getByText('Photo gallery')).toBeVisible();
  expect(screen.getByText('You can add up to 30 images.')).toBeVisible();
  expect(screen.getByText(/minimum size of 720px tall by 720px wide/)).toHaveTextContent('3000px tall by 3000px wide');
  expect(screen.getByText('File size must be between 10kb and 5MB.')).toBeVisible();
  expect(renderGallery.mock.calls[0]?.[0]).toEqual({ mediaItems: photos, onChange, editMode: true });
});

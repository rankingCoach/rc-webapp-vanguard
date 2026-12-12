import { fireEvent, render, screen } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { WebsiteReleaseStateLine } from './WebsiteReleaseStateLine';
import type { WebsiteReleaseState } from './website-release-state';

const preview: WebsiteReleaseState = {
  kind: 'previewOnly',
  previewUrl: 'https://preview.example/',
  liveUrl: 'https://live.example/',
  canPublish: true,
  publishAllowed: true,
};

test('keeps the existing live site and preview accessible until the host publishes', () => {
  const onPublish = vi.fn();
  const onViewLive = vi.fn();
  render(<WebsiteReleaseStateLine release={preview} onViewLive={onViewLive} onPublish={onPublish} />);
  expect(screen.getByText('New version not online yet')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Preview' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View live site' }));
  fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
  expect(onViewLive).toHaveBeenCalledOnce();
  expect(onPublish).toHaveBeenCalledOnce();
});

test('shows Build preview instead of Publish when the preview is behind the edits', () => {
  const onBuildPreview = vi.fn();
  render(
    <WebsiteReleaseStateLine
      release={{ ...preview, kind: 'headUnbuilt', canPublish: false }}
      onBuildPreview={onBuildPreview}
      onPublish={vi.fn()}
    />,
  );
  expect(screen.queryByRole('button', { name: 'Publish' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Build preview' }));
  expect(onBuildPreview).toHaveBeenCalledOnce();
});

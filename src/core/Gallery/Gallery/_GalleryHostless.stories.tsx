import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browserEvents } from '@test-utils/storybook-browser-events';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { ContentType } from '@vanguard/Documents/Document.types';
import { IconNames } from '@vanguard/Icon';
import { expect, fn, waitFor, within } from 'storybook/test';

import { GalleryMediaItem } from './GalleryMediaItem/GalleryMediaItem';
import { PhotoPlaceholder } from './PhotoPlaceholder/PhotoPlaceholder';

const thumbnail = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAIBRAA7';
const media = { publicThumbnailUrl: thumbnail, fileType: ContentType.VIDEO_MP4, objectType: 'MediaItemFile' as const };

const meta = { title: 'Vanguard/Gallery/Hostless', component: GalleryMediaItem, args: { mediaItem: media } } satisfies Meta<typeof GalleryMediaItem>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MediaTilePaint: Story = {
  beforeEach: () => {
    const restore = withoutStorybookTheme();
    const previousLook = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'default');
    return () => {
      restore();
      if (previousLook === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previousLook);
    };
  },
  render: () => (
    <div className="vg-gallery-probe">
      <style>{'.vg-gallery-probe * { transition: none !important; }'}</style>
      <GalleryMediaItem mediaItem={media} selectable isSelected />
      <GalleryMediaItem mediaItem={media} actions={[{ text: 'Open details', callback: fn(), icon: IconNames.image }]} />
      <span data-testid="gallery-ink-roles" style={{ color: 'var(--vgk-role-accent)', borderColor: 'light-dark(var(--vgk-role-background), var(--vgk-role-fg))' }} />
      <PhotoPlaceholder visible text="Add photos" icons={[IconNames.image, IconNames.media]} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const query = (slot: string) => canvasElement.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;
    await waitFor(() => expect(query('gallery-media-item-action')).toBeInTheDocument());
    const action = query('gallery-media-item-action');
    await browserEvents.hover(action);
    const background = (element: Element) => getComputedStyle(element).backgroundColor;
    const styles = readPresetStyles(() => {
      const selected = canvasElement.querySelector('[data-slot="gallery-media-item-options"][data-selected]')!;
      return [
        background(query('gallery-media-item-container')),
        background(selected),
        background(action.parentElement!.parentElement!),
        background(action),
        background(query('photo-placeholder')),
        background(query('photo-placeholder-icons')),
      ];
    });
    const painted = (color: string) => color !== 'rgba(0, 0, 0, 0)';
    const wanted = [true, true, true, true, true, true];
    expect.soft(styles.defaultLookLight.map(painted)).toEqual(wanted);
    expect(styles.defaultLookDark.map(painted)).toEqual(wanted);
    const gradient = readPresetStyles(() => getComputedStyle(query('gallery-media-item-video-metadata')).backgroundImage);
    expect.soft(gradient.defaultLookLight).toContain('linear-gradient');
    expect(gradient.defaultLookDark).toContain('linear-gradient');
  },
};

export const MediaTileInk: Story = {
  ...MediaTilePaint,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const action = await canvas.findByText('Open details');
    const duration = canvasElement.querySelector('[data-slot="gallery-media-item-video-metadata"] .rc-text')!;
    const label = canvas.getByText('Add photos');
    const roles = canvas.getByTestId('gallery-ink-roles');
    const inks = readPresetStyles(() => ({
      action: getComputedStyle(action).color === getComputedStyle(roles).borderColor,
      duration: getComputedStyle(duration).color === getComputedStyle(roles).borderColor,
      label: getComputedStyle(label).color === getComputedStyle(roles).color,
    }));
    const wanted = { action: true, duration: true, label: true };
    expect.soft(inks.defaultLookLight).toEqual(wanted);
    expect(inks.defaultLookDark).toEqual(wanted);
  },
};

const selectTile = fn();
const viewDetails = fn();
const iconAction = fn();
const addPhoto = fn();

export const KeyboardGalleryActions: Story = {
  beforeEach: () => {
    for (const action of [selectTile, viewDetails, iconAction, addPhoto]) action.mockClear();
    return withoutStorybookTheme();
  },
  render: () => (
    <>
      <button type="button">Before gallery</button>
      <GalleryMediaItem mediaItem={{ ...media, mediaItemLabel: 'Sample video' }} selectable onSelect={selectTile} />
      <GalleryMediaItem mediaItem={media} actions={[{
        text: 'Open details',
        callback: viewDetails,
        icon: <button type="button" onClick={iconAction}>Own icon action</button>,
      }]} />
      <PhotoPlaceholder visible text="Add photos" onClick={addPhoto} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const action = await canvas.findByText('Open details');
    const tile = canvasElement.querySelector<HTMLElement>('[data-slot="gallery-media-item-container"]')!;
    canvas.getByRole('button', { name: 'Before gallery' }).focus();
    await browserEvents.tab();
    expectFocusOutlineInEveryLook(tile);
    expect(canvas.getByRole('button', { name: 'Sample video' })).toBe(tile);
    expect(tile).toHaveAttribute('aria-pressed', 'false');
    await browserEvents.keyboard('{Enter}');
    await browserEvents.keyboard(' ');
    expect(selectTile.mock.calls).toEqual([[true], [true]]);
    await browserEvents.tab();
    const native = canvas.getByRole('button', { name: 'Own icon action' });
    expect(native).toHaveFocus();
    expect(native.parentElement!.closest('[role="button"]')).toBeNull();
    await browserEvents.keyboard('{Enter}');
    await browserEvents.keyboard(' ');
    expect(iconAction).toHaveBeenCalledTimes(2);
    expect(viewDetails).not.toHaveBeenCalled();
    await browserEvents.tab();
    expectFocusOutlineInEveryLook(action);
    expect(canvas.getByRole('button', { name: 'Open details' })).toBe(action);
    const overlay = action.closest('[data-slot="gallery-media-item-options"]')!;
    expect(getComputedStyle(overlay).opacity).toBe('1');
    await browserEvents.keyboard('{Enter}');
    await browserEvents.keyboard(' ');
    expect(viewDetails).toHaveBeenCalledTimes(2);
    await browserEvents.tab();
    const placeholder = canvas.getByRole('button', { name: 'Add photos' });
    expectFocusOutlineInEveryLook(placeholder);
    await browserEvents.keyboard('{Enter}');
    await browserEvents.keyboard(' ');
    expect(addPhoto).toHaveBeenCalledTimes(2);
  },
};

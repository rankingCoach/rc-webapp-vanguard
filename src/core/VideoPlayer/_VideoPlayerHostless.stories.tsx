import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor } from 'storybook/test';
import { VideoPlayer } from './VideoPlayer';

const meta = { title: 'Vanguard/VideoPlayer/Hostless skin', component: VideoPlayer } satisfies Meta<typeof VideoPlayer>;
export default meta;
type Story = StoryObj<typeof meta>;

// One second of 8-bit PCM silence. A local data URL gives Video.js a real buffered range.
const pcmHeader = atob('UklGRmQfAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YUAfAAA=');
const audio = `data:audio/wav;base64,${btoa(pcmHeader + '\x80'.repeat(8000))}`;
const captions = `data:text/vtt,${encodeURIComponent('WEBVTT\n\n00:00:00.000 --> 00:00:01.000\nCaption\n')}`;

export const PlayerPaint: Story = {
  beforeEach: withoutStorybookTheme,
  args: {
    opts: {
      src: audio,
      type: 'audio/wav',
      tracks: [{ kind: 'captions', src: captions, srclang: 'en', label: 'English' }],
    },
  },
  render: (args) => (
    <div data-testid="hostless-video" style={{ width: 480 }}>
      <style>{'[data-testid="hostless-video"] .vjs-big-play-button { transition: none }'}</style>
      <VideoPlayer {...args} />
    </div>
  ),
  play: async ({ canvasElement: canvas }) => {
    expect(getComputedStyle(document.body).getPropertyValue('--fn-bg')).toBe('');
    const root = canvas.querySelector<HTMLElement>('[data-slot="video-player"]')!;
    const painters = ['.vjs-big-play-button', '.vjs-control-bar', '.vjs-menu-button .vjs-menu-content'];
    const rails = ['.vjs-progress-holder.vjs-slider', '.vjs-load-progress', '.vjs-load-progress div'];
    const markers = ['.vjs-play-progress', '.vjs-volume-level', '.vjs-volume-bar.vjs-slider-bar'];
    await waitFor(() => {
      for (const selector of [...painters, ...rails, ...markers]) expect(root.querySelector(selector)).not.toBeNull();
    });

    const styles = (selector: string) => getComputedStyle(root.querySelector(selector)!);
    const read = () => ({
      playerInk: getComputedStyle(root).color,
      chrome: painters.map((selector) => [styles(selector).backgroundColor, styles(selector).color]),
      rails: rails.map((selector) => styles(selector).backgroundColor),
      markers: markers.map((selector) => styles(selector).backgroundColor),
    });
    const reference = canvas.ownerDocument.createElement('span');
    root.append(reference);
    const mixed = (color: string, tint: number) => {
      reference.style.backgroundColor = `color-mix(in srgb, ${color} ${tint}%, transparent)`;
      return getComputedStyle(reference).backgroundColor;
    };
    const lightRail = mixed('oklch(0.922 0 0)', 50);
    const darkRail = mixed('oklch(1 0 0 / 0.1)', 50);
    const expected = (playerInk: string, surface: string, ink: string, marker: string, rail: string, buffered: string) => ({
      playerInk,
      chrome: painters.map(() => [surface, ink]),
      rails: [rail, rail, buffered],
      markers: markers.map(() => marker),
    });

    try {
      const observed = readPresetStyles(read);
      expect({ light: observed.defaultLookLight, dark: observed.defaultLookDark }).toEqual({
        light: expected(
          'oklch(1 0 0)', 'oklch(1 0 0)', 'oklch(0.145 0 0)', 'oklch(0.205 0 0)', lightRail, mixed('oklch(0.556 0 0)', 75),
        ),
        dark: expected(
          'oklch(0.985 0 0)', 'oklch(0.205 0 0)', 'oklch(0.985 0 0)', 'oklch(0.922 0 0)', darkRail, mixed('oklch(0.708 0 0)', 75),
        ),
      });

      for (const [name, value] of Object.entries({
        '--fn-bg': '#e5f6fa', '--fn-fg': '#234567', '--fn-fg-on-dark': '#119977', '--p200': '#228899', '--i400': '#884499',
      })) root.style.setProperty(name, value);
      const brandedRail = mixed('#228899', 50);
      expect(readPresetStyles(read).defaultLookLight).toEqual({
        playerInk: 'rgb(17, 153, 119)',
        chrome: painters.map(() => ['rgb(229, 246, 250)', 'rgb(35, 69, 103)']),
        rails: [brandedRail, brandedRail, mixed('#884499', 75)],
        markers: markers.map(() => 'rgb(17, 153, 119)'),
      });
    } finally {
      reference.remove();
    }
  },
};

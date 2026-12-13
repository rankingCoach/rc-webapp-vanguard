import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { useRef } from 'react';
import { expect, fn, within } from 'storybook/test';
import { PreviewFrame } from './PreviewFrame/PreviewFrame';
import frameStyles from './PreviewFrame/PreviewFrame.module.scss';
import { ScreenSizeSelector } from './ScreenSizeSelector/ScreenSizeSelector';
import { SelectionActionsBar } from './SelectionActionsBar/SelectionActionsBar';
import { SAMPLE_EDITOR_URL } from './stories/_WebsitePreview.default';

export default { title: 'common/WebsitePreview/Hostless chrome' };

const PreviewChrome = () => {
  const iframe = useRef<HTMLIFrameElement>(null);

  return (
    <div data-testid="preview-probe" style={{ display: 'flex', flexDirection: 'column', width: 450, height: 310 }}>
      <style>{'[data-testid="preview-probe"] * { transition: none }'}</style>
      <div>
        <ScreenSizeSelector value="tablet" availableSizes={['tablet', 'mobile']} onChange={fn()} />
        <SelectionActionsBar
          selectionMeta={{
            kind: 'slot', tag: 'h1', classes: [], blockId: 'hero', allowedOps: [],
            isText: true, isImage: false, data: {}, attributes: {},
          }}
          isInlineEditing={false}
          isInlineEditDirty={false}
          onStartInlineEdit={fn()}
          onConfirmInlineEdit={fn()}
          onCancelInlineEdit={fn()}
          onClearSelection={fn()}
        />
      </div>
      <PreviewFrame effectiveSize={null} editorUrl={SAMPLE_EDITOR_URL} status="connecting" iframeRef={iframe} />
    </div>
  );
};

export const PreviewPaint: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => <PreviewChrome />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const root = canvas.getByTestId('preview-probe');
    expect(getComputedStyle(document.body).getPropertyValue('--fn-bg')).toBe('');
    const frame = root.querySelector(`.${frameStyles.frame}`)!;
    const backdrop = root.querySelector(`.${frameStyles.previewFrame}`)!;
    const overlay = root.querySelector(`.${frameStyles.overlay}`)!;
    const selected = canvas.getByRole('button', { name: 'Tablet' });
    const unselected = canvas.getByRole('button', { name: 'Mobile' });
    const track = selected.closest('[data-slot="toggle-button-group"]')!;
    const actions = canvas.getByTestId('selection-actions-bar');
    const background = (el: Element) => getComputedStyle(el).backgroundColor;
    const read = () => ({
      frame: background(frame),
      shadow: getComputedStyle(frame).boxShadow,
      backdrop: background(backdrop),
      overlay: background(overlay),
      track: background(track),
      selected: background(selected),
      selectedInk: getComputedStyle(selected).color,
      unselectedInk: getComputedStyle(unselected).color,
      actions: background(actions),
    });
    const reference = canvasElement.ownerDocument.createElement('span');
    root.append(reference);
    const overlayFill = (surface: string) => {
      reference.style.backgroundColor = `color-mix(in srgb, ${surface} 40%, transparent)`;
      return background(reference);
    };
    reference.style.boxShadow = '0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)';
    const shadow = getComputedStyle(reference).boxShadow;
    const expected = (surface: string, variant: string, ink: string, accent: string) => ({
      frame: surface,
      shadow,
      backdrop: variant,
      overlay: overlayFill(surface),
      track: variant,
      selected: surface,
      selectedInk: accent,
      unselectedInk: ink,
      actions: surface,
    });

    try {
      const observed = readPresetStyles(read);
      expect({ light: observed.defaultLookLight, dark: observed.defaultLookDark }).toEqual({
        light: expected('oklch(1 0 0)', 'oklch(0.97 0 0)', 'oklch(0.145 0 0)', 'oklch(0.145 0 0)'),
        dark: expected('oklch(0.205 0 0)', 'oklch(0.269 0 0)', 'oklch(0.985 0 0)', 'oklch(0.985 0 0)'),
      });

      await userEvent.hover(unselected);
      const hover = readPresetStyles(() => background(unselected));
      const lightHover = 'oklch(0.97 0 0 / 0.8)';
      const darkHover = 'oklch(0.269 0 0 / 0.8)';
      expect.soft([hover.defaultLookLight, hover.defaultLookDark]).toEqual([lightHover, darkHover]);
      await userEvent.hover(selected);
      const selectedHover = readPresetStyles(() => background(selected));
      expect.soft([selectedHover.defaultLookLight, selectedHover.defaultLookDark]).toEqual(['oklch(1 0 0)', 'oklch(0.205 0 0)']);
      await userEvent.unhover(selected);

      for (const [name, value] of Object.entries({
        '--fn-bg': '#abcbee', '--fn-bg-surface': '#fff0db', '--fn-bg-var': '#f6edda', '--fn-bg-rgb': '75, 120, 166',
        '--fn-fg': '#111c2c', '--fn-fg-cta': '#654321', '--fn-shadow-rgb': '40, 50, 60',
      })) root.style.setProperty(name, value);
      const branded = readPresetStyles(read).defaultLookLight;
      expect(branded).toMatchObject({
        frame: 'rgb(255, 240, 219)', shadow: 'rgba(40, 50, 60, 0.12) 0px 2px 8px 0px',
        backdrop: 'rgb(246, 237, 218)', overlay: overlayFill('rgb(75, 120, 166)'),
        track: 'rgb(246, 237, 218)', selected: 'rgb(171, 203, 238)', selectedInk: 'rgb(101, 67, 33)',
        unselectedInk: 'rgb(17, 28, 44)', actions: 'rgb(171, 203, 238)',
      });
    } finally {
      reference.remove();
    }
  },
};

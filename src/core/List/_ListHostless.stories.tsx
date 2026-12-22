import { userEvent } from '@test-utils/storybook-browser-events';
import type { StoryObj } from '@storybook/react-vite';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';

import { List } from './List';

export default { title: 'Vanguard/List/Hostless' };

export const ListNoteInk: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <List type="none" listElements={[{ content: 'First account' }]} headerNote="Available accounts" />
      <span data-testid="role" style={{ color: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const target = canvas.getByText('Available accounts');
    const role = canvas.getByTestId('role');
    const paint = readPresetStyles(() => getComputedStyle(target).color === getComputedStyle(role).color);
    expect.soft(paint.defaultLookLight).toBe(true);
    expect(paint.defaultLookDark).toBe(true);
  },
};

export const KeyboardListDisclosure: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <button type="button">Before list</button>
      <List type="none" listElements={[{ content: 'First feature' }, { content: 'Second feature' }]} limit={1} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const disclosure = canvasElement.querySelector<HTMLElement>('[data-slot="cta-with-icon"]')!;
    canvas.getByRole('button', { name: 'Before list' }).focus();
    await userEvent.tab();
    expectFocusOutlineInEveryLook(disclosure);
    expect(canvas.getByRole('button', { name: 'Show all features' })).toBe(disclosure);
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{Enter}');
    expect(disclosure).toHaveAccessibleName('Show less');
    expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    expect(disclosure).toHaveFocus();
    await userEvent.keyboard(' ');
    expect(disclosure).toHaveAccessibleName('Show all features');
    expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    expect(disclosure).toHaveFocus();
  },
};

export const IconItemShape: StoryObj = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ fontSize: '16px', lineHeight: '24px', fontWeight: 400 }}>
      <div data-testid="icon-rows">
        <List
          type="icon"
          listElements={[
            { content: 'First item' },
            { content: 'Custom tile', iconBackgroundColor: '#123456' },
            { content: <span style={{ fontSize: '20px' }}>Caller content</span> },
          ]}
        />
      </div>
      <List type="none" listElements={[{ content: 'Plain row' }]} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const host = canvas.getByTestId('icon-rows');
    const text = canvas.getByText('First item');
    const row = text.closest('[data-slot=list-item]')!;
    const customRow = canvas.getByText('Custom tile').closest('[data-slot=list-item]')!;
    const plainRow = canvas.getByText('Plain row').closest('[data-slot=list-item]')!;
    const media = (element: Element) => element.querySelector<HTMLElement>('[data-testid=iconList]')!;
    await waitFor(() => expect(media(row).querySelector('[data-slot=icon] svg')).toBeInTheDocument());

    const read = () => {
      const rowStyle = getComputedStyle(row);
      const tileElement = media(row);
      const tile = getComputedStyle(tileElement);
      const label = getComputedStyle(text);
      const { width, height } = tileElement.getBoundingClientRect();
      return {
        row: [row.getBoundingClientRect().height, rowStyle.padding, rowStyle.borderTopWidth, rowStyle.borderRadius, rowStyle.marginBottom],
        tile: [width, height, tile.borderTopWidth, tile.borderRadius, tile.marginRight, tile.backgroundColor],
        label: [label.fontSize, label.lineHeight, label.fontWeight],
      };
    };
    const previousShape = {
      row: [24, '0px', '0px', '0px', '8px'],
      tile: [24, 24, '0px', '50%', '8px', 'rgba(0, 0, 0, 0)'],
      label: ['16px', '24px', '400'],
    };
    const newShape = (fill: string) => ({
      row: [58, '12px 16px', '1px', '8px', '0px'],
      tile: [32, 32, '1px', '6px', '10px', fill],
      label: ['14px', '19.25px', '500'],
    });
    const paints = readPresetStyles(read);
    expect(paints.designLanguageLight).toEqual(previousShape);
    expect(paints.designLanguageDark).toEqual(previousShape);
    expect.soft(paints.defaultLookLight).toEqual(newShape('oklch(0.97 0 0)'));
    expect.soft(paints.defaultLookDark).toEqual(newShape('oklch(0.269 0 0)'));

    // The icon component returns null while its SVG loads. Removing its subtree
    // reproduces that DOM and checks that inserting it cannot resize the row.
    const icon = media(row).querySelector('[data-slot=icon]')!;
    icon.remove();
    try {
      const unloaded = readPresetStyles(read);
      expect(unloaded.defaultLookLight).toEqual(paints.defaultLookLight);
      expect(unloaded.defaultLookDark).toEqual(paints.defaultLookDark);
    } finally {
      media(row).append(icon);
    }

    const custom = readPresetStyles(() => ({
      tile: getComputedStyle(media(customRow)).backgroundColor,
      caller: getComputedStyle(canvas.getByText('Caller content')).fontSize,
      plain: [getComputedStyle(plainRow).padding, getComputedStyle(plainRow).marginBottom],
    }));
    expect(custom.defaultLookDark).toEqual({ tile: 'rgb(18, 52, 86)', caller: '20px', plain: ['0px', '8px'] });

    host.style.setProperty('--fn-bg-var', '#345678');
    host.style.setProperty('--fn-divider-gl', '#56789a');
    try {
      const hosted = readPresetStyles(() => {
        const { backgroundColor, borderTopColor } = getComputedStyle(media(row));
        return [backgroundColor, borderTopColor];
      });
      expect(hosted.defaultLookDark).toEqual(['rgb(52, 86, 120)', 'rgb(86, 120, 154)']);
    } finally {
      host.style.removeProperty('--fn-bg-var');
      host.style.removeProperty('--fn-divider-gl');
    }
    const restore = {
      '--vgk-list-item-row-padding': '0px',
      '--vgk-list-item-row-border-width': '0px',
      '--vgk-list-item-row-radius': '0px',
      '--vgk-list-item-row-margin-bottom': '8px',
      '--vgk-list-item-media-min-size': '0px',
      '--vgk-list-item-media-border-width': '0px',
      '--vgk-list-item-media-radius': '50%',
      '--vgk-list-item-media-gap': '8px',
      '--vgk-list-item-media-fill': 'transparent',
      '--vgk-list-item-label-size': 'initial',
      '--vgk-list-item-label-line-height': 'initial',
      '--vgk-list-item-label-weight': 'initial',
    };
    for (const [name, value] of Object.entries(restore)) host.style.setProperty(name, value);
    try {
      expect(readPresetStyles(read).defaultLookLight).toEqual(previousShape);
    } finally {
      for (const name of Object.keys(restore)) host.style.removeProperty(name);
    }
  },
};

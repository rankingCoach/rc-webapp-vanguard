import '../Select/Select.module.scss';

import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent as browser } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { IconNames } from '../Icon/IconNames';
import { Menu } from './Menu';

const meta = { title: 'Vanguard/Menu/Hostless selection', component: Menu } satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof Menu>;

const Example = () => {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button onClick={(event) => setAnchor(event.currentTarget)}>Open menu</button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onOpenChange={(open) => { if (!open) setAnchor(null); }}
        items={[
          { key: 'edit', icon: IconNames.edit, children: 'Edit' },
          { key: 'document', icon: IconNames.document, selected: true, children: 'Document' },
        ]}
      />
    </>
  );
};

export const SelectedAndIdleGlyphs: Story = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const look = document.body.getAttribute('data-design-language');
    document.body.removeAttribute('data-design-language');
    return () => {
      if (look !== null) document.body.setAttribute('data-design-language', look);
      restoreTheme();
    };
  },
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open menu' }));
    const popup = await within(document.body).findByRole('menu');
    const choices = within(popup);
    const idle = choices.getByRole('menuitem', { name: 'Edit' });
    const selection = choices.getByRole('menuitem', { name: 'Document' });
    const paths = () => [idle, selection].map((element) => element.querySelector('svg path')!);
    await waitFor(() => expect(paths().every(Boolean)).toBe(true));
    await expect(selection).toHaveClass('Mui-selected');
    const readSelection = () => ({
      fill: getComputedStyle(selection).backgroundColor,
      glyphs: paths().map((glyph) => getComputedStyle(glyph).fill),
    });
    const legacy = { fill: 'rgba(0, 0, 0, 0)', glyphs: ['none', 'none'] };
    const styles = {
      designLanguageLight: legacy,
      designLanguageDark: legacy,
      defaultLookLight: { fill: 'oklch(0.97 0 0)', glyphs: ['oklch(0.145 0 0)', 'oklch(0.205 0 0)'] },
      defaultLookDark: { fill: 'oklch(0.269 0 0)', glyphs: ['oklch(0.985 0 0)', 'oklch(0.985 0 0)'] },
    };
    expect(readSelection()).toEqual(legacy);
    expect.soft(readPresetStyles(readSelection)).toEqual(styles);

    await browser.hover(selection);
    expect(selection.matches(':hover')).toBe(true);
    expect(readSelection()).toEqual(legacy);
    expect.soft(readPresetStyles(readSelection)).toEqual(styles);
    await browser.unhover(selection);

    await userEvent.keyboard('{Home}');
    await expect(idle).toHaveFocus();
    const activeFill = () => getComputedStyle(idle).backgroundColor;
    expect(activeFill()).toBe('rgba(0, 0, 0, 0.12)');
    expect(readPresetStyles(activeFill)).toEqual({
      designLanguageLight: 'rgba(0, 0, 0, 0.12)',
      designLanguageDark: 'rgba(0, 0, 0, 0.12)',
      defaultLookLight: styles.defaultLookLight.fill,
      defaultLookDark: styles.defaultLookDark.fill,
    });

    popup.style.setProperty('--fn-bg', '#394d61');
    try {
      const branded = readPresetStyles(() => getComputedStyle(selection).backgroundColor);
      expect(branded.defaultLookLight).toBe('rgb(57, 77, 97)');
      expect(branded.defaultLookDark).toBe('rgb(57, 77, 97)');
    } finally {
      popup.style.removeProperty('--fn-bg');
    }
  },
};

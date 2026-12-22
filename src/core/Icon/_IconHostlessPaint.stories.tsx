import { InfoIcon } from '@common/InfoIcon/InfoIcon';
import type { StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import { ModalHeader } from '@vanguard/Modal/Modalheader/ModalHeader';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Icon } from './Icon';
import { IconNames } from './IconNames';

export default { title: 'Vanguard/Icon/Hostless paint' };

const defaultLookWithoutTheme = () => {
  const restoreTheme = withoutStorybookTheme();
  const previousLook = document.body.getAttribute('data-design-language');
  document.body.setAttribute('data-design-language', 'default');
  return () => {
    restoreTheme();
    if (previousLook === null) document.body.removeAttribute('data-design-language');
    else document.body.setAttribute('data-design-language', previousLook);
  };
};

export const InheritedInk: StoryObj = {
  beforeEach: defaultLookWithoutTheme,
  render: () => (
    <div data-testid="ink" style={{ color: 'var(--vgk-role-fg)' }}>
      <Icon testId="default">{IconNames.calendar}</Icon>
      <Icon testId="legacy" color="--n500">{IconNames.calendar}</Icon>
      <Icon testId="hover" color="--n500" hoverColor="--fn-fg-cta">{IconNames.calendar}</Icon>
      <Icon testId="circle" color="--n500" hasCircle>{IconNames.calendar}</Icon>
      <Icon testId="fill-circle" color="--n500" fillColor="--s500" hasCircle>{IconNames.calendar}</Icon>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const names = ['default', 'legacy', 'hover', 'circle', 'fill-circle'];
    const glyphs = await waitFor(() => names.map(name => {
      const icon = canvas.getByTestId(name);
      const path = icon.querySelector('svg path');
      expect(path).toBeTruthy();
      return { icon, path: path! };
    }));
    const read = () => ({
      inks: glyphs.map(({ path }) => getComputedStyle(path).fill),
      filledBackground: getComputedStyle(glyphs[4].icon).backgroundColor,
      circles: glyphs.slice(3).map(({ icon }) => {
        const { borderTopWidth, borderTopColor } = getComputedStyle(icon);
        return [borderTopWidth, borderTopColor];
      }),
    });
    const rest = readPresetStyles(read);
    const circle = canvas.getByTestId('circle');
    const fillCircle = canvas.getByTestId('fill-circle');
    const defaultBorder = circle.style.border;
    const legacy = [];
    for (const look of [null, '']) {
      if (look === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', look);
      await waitFor(() => {
        expect(circle.style.border).toBe('2px solid var(--n500)');
        expect(fillCircle.style.border).toBe('2px solid var(--s500)');
        expect(fillCircle.style.backgroundColor).toBe('var(--s500)');
      });
      const { inks, circles } = read();
      legacy.push({ inks, circleWidths: circles.map(([width]) => width) });
    }
    document.body.setAttribute('data-design-language', 'default');
    await waitFor(() => expect(circle.style.border).toBe(defaultBorder));

    const hoverSvg = canvas.getByTestId('hover-svg');
    await userEvent.hover(hoverSvg);
    expect(hoverSvg.matches(':hover')).toBe(true);
    const hovered = readPresetStyles(() => getComputedStyle(glyphs[2].path).fill);

    const host = canvas.getByTestId('ink');
    host.style.setProperty('--n500', '#123456');
    host.style.setProperty('--fn-fg-cta', '#345678');
    host.style.setProperty('--s500', '#56789a');
    const hosted = readPresetStyles(read);
    expect({
      rest: [rest.defaultLookLight, rest.defaultLookDark],
      legacy,
      hovered: [hovered.defaultLookLight, hovered.defaultLookDark],
      hosted: [hosted.defaultLookLight, hosted.defaultLookDark],
    }).toEqual({
      rest: [
        ['oklch(0.145 0 0)', 'oklch(0.97 0 0)'],
        ['oklch(0.985 0 0)', 'oklch(0.269 0 0)'],
      ].map(([ink, tint]) => ({
        inks: names.map(() => ink),
        filledBackground: tint,
        circles: [['2px', ink], ['2px', tint]],
      })),
      legacy: [1, 2].map(() => ({ inks: names.map(() => 'none'), circleWidths: ['0px', '0px'] })),
      hovered: ['oklch(0.145 0 0)', 'oklch(0.985 0 0)'],
      hosted: ['oklch(0.145 0 0)', 'oklch(0.985 0 0)'].map(ink => ({
        inks: [ink, 'rgb(18, 52, 86)', 'rgb(52, 86, 120)', 'rgb(18, 52, 86)', 'rgb(18, 52, 86)'],
        filledBackground: 'rgb(86, 120, 154)',
        circles: [['2px', 'rgb(18, 52, 86)'], ['2px', 'rgb(86, 120, 154)']],
      })),
    });
  },
};

export const ScopedPaint: StoryObj = {
  beforeEach: defaultLookWithoutTheme,
  render: () => (
    <>
      <InfoIcon message="Help" />
      <MenuItem testId="menu" selected icon={IconNames.calendar} iconProps={{ hoverColor: '--n500' }}>Menu</MenuItem>
      <div style={{ '--e500': '#123456', '--vgk-modal-header-glyph-fill': '#345678' } as CSSProperties}>
        <ModalHeader type="danger" title="Danger" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const info = canvas.getByTestId('info-icon');
    const menu = canvas.getByTestId('menu');
    const [infoPath, menuPath, headerPath] = await waitFor(() => {
      const nodes = [info, menu, canvasElement.querySelector('[data-slot="modal-header-icon"]')];
      const paths = nodes.map(node => node?.querySelector('svg path'));
      expect(paths.every(Boolean)).toBe(true);
      return paths as [Element, Element, Element];
    });
    const read = () => ({
      info: getComputedStyle(infoPath).fill,
      infoBorder: getComputedStyle(info.querySelector('[data-slot="icon"]')!).borderTopWidth,
      menu: getComputedStyle(menuPath).fill === getComputedStyle(menu).color,
      header: getComputedStyle(headerPath).fill,
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect([defaultLookLight, defaultLookDark]).toEqual(['oklch(0.556 0 0)', 'oklch(0.708 0 0)'].map(info => ({
      info, infoBorder: '0px', menu: true, header: 'rgb(52, 86, 120)',
    })));
  },
};

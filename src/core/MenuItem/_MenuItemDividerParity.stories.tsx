import { MenuItem as MuiMenuItem, MenuList as MuiMenuList } from '@mui/material';
import type { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { VanguardReferenceThemeProvider } from '@test-utils/vanguard-reference-theme';
import React from 'react';
import { expect, within } from 'storybook/test';

import { MenuList } from '../../primitives/react/Menu/MenuList';
import { MenuItem } from './MenuItem';

/**
 * MUI out follow-up (decided-by-watchdog 2026-11-29): `divider` on the exported MenuItem is modelled, not ignored.
 * MUI MenuItem's divider rule: `border-bottom: 1px solid theme.palette.divider; background-clip: padding-box`.
 * Left: the own MenuItem in its real host (own MenuList). Right: MUI's MenuItem (test-only reference, Vanguard theme).
 */
export default {
  ...SbDecorator({ title: 'Vanguard/MenuItem/Divider Parity', component: MenuItem }),
};

const PROPS = ['borderBottomWidth', 'borderBottomStyle', 'borderBottomColor', 'backgroundClip', 'paddingTop'] as const;
const pick = (el: HTMLElement) => {
  const cs = getComputedStyle(el);
  return Object.fromEntries(PROPS.map((p) => [p, cs[p]]));
};

export const DividerMatchesMui: StoryObj<typeof MenuItem> = {
  render: () => (
    <div style={{ display: 'flex', gap: 24 }}>
      <MenuList>
        <MenuItem testId="own-divider" divider>
          {'Own'}
        </MenuItem>
        <MenuItem testId="own-plain">{'Plain'}</MenuItem>
      </MenuList>
      <VanguardReferenceThemeProvider>
        <MuiMenuList>
          <MuiMenuItem data-testid="mui-divider" divider>
            {'MUI'}
          </MuiMenuItem>
        </MuiMenuList>
      </VanguardReferenceThemeProvider>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const own = pick(canvas.getByTestId('own-divider'));
    const mui = pick(canvas.getByTestId('mui-divider'));
    await expect(own.borderBottomWidth).toBe('1px');
    await expect(own.borderBottomStyle).toBe('solid');
    await expect({ ...own, paddingTop: undefined }).toEqual({ ...mui, paddingTop: undefined });
    await expect(getComputedStyle(canvas.getByTestId('own-plain')).borderBottomStyle).toBe('none');
  },
};

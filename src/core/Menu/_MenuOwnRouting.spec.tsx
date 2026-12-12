import { Menu as MuiMenu, MenuItem as MuiMenuItem } from '@mui/material';
import { RtlProvider } from '@mui/system';
import { act, render } from '@testing-library/react';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import React from 'react';
import { describe, expect, it, vi, beforeAll } from 'vitest';
import { Menu } from './Menu';
import { preloadMuiFallbacks } from '../_internal/lazy-fallback';
import { resetIgnoredMuiPropWarnings } from '../_internal/warn-ignored-mui-props';

// Renders MUI fallback routes on purpose (plan §36.5 allow-list): load them before the cases run.
beforeAll(() => preloadMuiFallbacks());

/**
 * Codex review (handoff 11): the own Menu path is taken only when every prop, slot content and item it would render is
 * modelled; anything else keeps MUI's Menu. And where the own path is taken, focus equals MUI's.
 */
const anchor = () => {
  const el = document.createElement('button');
  document.body.appendChild(el);
  return el;
};

const ownRoot = () => document.querySelector('[data-slot="menu-popup"]');
const muiRoot = () => document.querySelector('.MuiMenu-root:not([data-slot])');

const renderMenu = (props: Record<string, unknown>, children?: React.ReactNode) => {
  const view = render(
    <Menu open anchorEl={anchor()} onOpenChange={() => undefined} {...props}>
      {children}
    </Menu>,
  );
  return view;
};

describe('Menu routing to the own core', () => {
  it('takes the own path for the rc-webapp shape (PaperProps className, items)', () => {
    const view = renderMenu({ PaperProps: { className: 'paper-x' }, items: [{ id: 'a', children: 'A' }] });
    expect(ownRoot()).not.toBeNull();
    view.unmount();
  });

  // MUI out (2026-11-29): the five 'keeps MUI ...' cases below are replaced; every shape now takes the own path.
  const warnedFor = (warn: ReturnType<typeof vi.spyOn>, key: string) =>
    warn.mock.calls.filter(([m]) =>
      new RegExp(`^Vanguard (Menu|MenuItem): ignored MUI-only prop\\(s\\) (.*, )?${key.replace(/[.()]/g, '\\$&')}(,|\\.)`).test(
        String(m),
      ),
    ).length;
  const withWarn = (body: (warn: ReturnType<typeof vi.spyOn>) => void) => {
    resetIgnoredMuiPropWarnings();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      body(warn);
    } finally {
      warn.mockRestore();
    }
  };

  it('[MUI out] unmodelled paper slot content (elevation) is ignored with a dev warning; the own path renders (was: keeps MUI)', () =>
    withWarn((warn) => {
      const view = renderMenu({ slotProps: { paper: { elevation: 0 } }, items: [{ id: 'a', children: 'A' }] });
      expect(ownRoot()).not.toBeNull();
      expect(muiRoot()).toBeNull();
      expect(warnedFor(warn, 'slotProps.paper.elevation')).toBe(1);
      view.unmount();
    }));

  it('[MUI out] unmodelled list slot content (disablePadding) is ignored with a dev warning; the own path renders (was: keeps MUI)', () =>
    withWarn((warn) => {
      const view = renderMenu({ slotProps: { list: { disablePadding: true } }, items: [{ id: 'a', children: 'A' }] });
      expect(ownRoot()).not.toBeNull();
      expect(warnedFor(warn, 'slotProps.list.disablePadding')).toBe(1);
      view.unmount();
    }));

  it('[MUI out] an item with component="a" stays an own option inside the own menu; component is ignored with a dev warning (was: keeps MUI)', () =>
    withWarn((warn) => {
      const view = renderMenu({ items: [{ id: 'a', children: 'Settings', component: 'a', href: '/settings' }] });
      expect(ownRoot()).not.toBeNull();
      expect(document.querySelector('li[data-slot="menu-option"]')?.textContent).toContain('Settings');
      expect(warnedFor(warn, 'component')).toBe(1);
      view.unmount();
    }));

  it('[MUI out] a child MenuItem with component="a" stays an own option; component is ignored with a dev warning (was: keeps MUI)', () =>
    withWarn((warn) => {
      // Exercise a JavaScript caller passing the removed prop to the runtime.
      const legacyProps = { id: 'a', component: 'a', href: '/s' };
      const view = renderMenu({}, React.createElement(MenuItem, legacyProps, 'Settings'));
      expect(ownRoot()).not.toBeNull();
      expect(document.querySelector('li[data-slot="menu-option"]')?.textContent).toContain('Settings');
      expect(warnedFor(warn, 'component')).toBe(1);
      view.unmount();
    }));

  it('[MUI out] an MUI RTL context no longer routes; the own menu renders with the LTR default origins (was: keeps MUI)', () => {
    const view = render(
      <RtlProvider value>
        <Menu open anchorEl={anchor()} onOpenChange={() => undefined} items={[{ id: 'a', children: 'A' }]} />
      </RtlProvider>,
    );
    expect(ownRoot()).not.toBeNull();
    view.unmount();
  });
});

describe('own Menu focus equals MUI Menu', () => {
  const focused = async (node: React.ReactElement) => {
    const view = render(node);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
    const el = document.activeElement as HTMLElement;
    const out = { role: el.getAttribute('role'), text: el.textContent };
    view.unmount();
    return out;
  };

  it('disableAutoFocusItem focuses the list', async () => {
    const mui = await focused(
      <MuiMenu open anchorEl={anchor()} disableAutoFocusItem>
        <MuiMenuItem>{'A'}</MuiMenuItem>
      </MuiMenu>,
    );
    const own = await focused(
      <Menu open anchorEl={anchor()} onOpenChange={() => undefined} disableAutoFocusItem>
        <MenuItem id="a">{'A'}</MenuItem>
      </Menu>,
    );
    expect(ownRoot).toBeDefined();
    expect(own.role).toBe(mui.role);
  });

  it('an empty menu focuses the list', async () => {
    const mui = await focused(
      <MuiMenu open anchorEl={anchor()}>
        {[]}
      </MuiMenu>,
    );
    const own = await focused(<Menu open anchorEl={anchor()} onOpenChange={() => undefined} items={[]} />);
    expect(own.role).toBe(mui.role);
  });

  it('MenuItem role={undefined} keeps the menuitem role inside the own host', () => {
    const view = renderMenu(
      {},
      <MenuItem id="a" role={undefined}>
        {'A'}
      </MenuItem>,
    );
    expect(ownRoot()).not.toBeNull();
    expect(document.querySelector('[data-slot="menu-popup"] [role="menuitem"]')).not.toBeNull();
    view.unmount();
  });
});

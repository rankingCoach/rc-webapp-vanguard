import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { MenuItem as MuiMenuItem } from '@mui/material';
import { Menu, MenuItemConfig, MenuProps } from '@vanguard/Menu/Menu';
import { Select } from '@vanguard/Select/Select';
import { OVERLAY_BASE_Z_INDEX } from '@vanguard/OverlayStacking/OverlayStackingService';
import { Menu as MuiMenu } from '@mui/material'; // test-only MUI reference (the fallback module is gone, MUI out 2026-11-29)
import React, { useEffect, useState } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';

/**
 * MUI contract (real browser) for Menu / MenuItem over MUI v5 `Menu` (Popover + Modal + MenuList).
 *
 * Pins paper placement relative to the anchor, computed styles on `.MuiMenu-paper/-list` and
 * `.MuiMenuItem-root` (Menu.module.scss targets `.MuiMenu-list`; SearchableSelect/Select SCSS target
 * `.MuiMenuItem-root`), real focus movement/return and the stacking z-index.
 * The menu portals to <body>, so queries go through `document.body`.
 * Production deps of the MUI classes used: `.MuiMenu-paper` (SearchableSelect.scss:45), `.MuiMenu-list`
 * (Menu.module.scss:2), `.MuiMenuItem-root` (Select.module.scss:4). `.MuiBackdrop-root` is a locator only.
 * Story names tagged `[bug-lock]` / `[v5-quirk]` = baseline characterization, not a promised contract.
 */
export default {
  ...SbDecorator({
    title: 'Vanguard/Menu/MUI Contract',
    component: Menu,
  }),
};

type Story = StoryObj<typeof Menu>;

const body = () => within(document.body);

// Settle waits (Grow transition, focus moves, unmount) get headroom for loaded full-suite runs.
const SETTLE = { timeout: 5000 };

const items: MenuItemConfig[] = [
  { key: 'a', children: 'Alpha' },
  { key: 'b', children: 'Beta', disabled: true },
  { key: 'c', children: 'Gamma', selected: true },
  { key: 'd', children: 'Delta' },
];

const onCloseSpy = fn();

const Harness = (props: Partial<MenuProps>) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  return (
    <div style={{ padding: 80 }}>
      <button data-testid={'anchor'} style={{ width: 140, height: 36 }} onClick={(e) => setAnchorEl(e.currentTarget)}>
        {'Open menu'}
      </button>
      <Menu
        testId={'contract-menu'}
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onOpenChange={(open, details) => {
          if (open) return;
          onCloseSpy(details.reason);
          setAnchorEl(null);
        }}
        items={items}
        {...props}
      />
    </div>
  );
};

const openMenu = async (canvasElement: HTMLElement) => {
  const anchor = within(canvasElement).getByTestId('anchor');
  await userEvent.click(anchor);
  const list = await body().findByRole('menu', {}, SETTLE);
  const paper = list.closest('.MuiMenu-paper') as HTMLElement;
  // wait for the Grow enter transition to settle so rects are final
  await waitFor(() => expect(getComputedStyle(paper).opacity).toBe('1'), SETTLE);
  await waitFor(() => expect(getComputedStyle(paper).transform).toBe('none'), SETTLE);
  return { anchor, list, paper, root: body().getByTestId('contract-menu') };
};

// DOM query (not role): during the exit transition MUI aria-hides the root, which hides it from role queries
const waitClosed = () =>
  waitFor(() => expect(document.querySelector('[data-testid="contract-menu"]')).toBeNull(), SETTLE);

export const PaperPlacementAndStyles: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const { anchor, list, paper, root } = await openMenu(canvasElement);
    const a = anchor.getBoundingClientRect();
    const p = paper.getBoundingClientRect();

    // anchorOrigin bottom/left, transformOrigin top/left: paper hangs from the anchor's bottom-left corner
    await expect(Math.abs(p.top - a.bottom)).toBeLessThanOrEqual(1);
    await expect(Math.abs(p.left - a.left)).toBeLessThanOrEqual(1);

    // root is fixed full-viewport, stacked by OverlayStackingService
    const rootStyle = getComputedStyle(root);
    await expect(rootStyle.position).toBe('fixed');
    await expect(Number(rootStyle.zIndex)).toBe(OVERLAY_BASE_Z_INDEX + 1);

    // Menu.module.scss: `.menu .MuiMenu-list { max-height: 100% !important }`
    await expect(getComputedStyle(list).maxHeight).toBe('100%');
    await expect(getComputedStyle(list).paddingTop).toBe('8px');
    await expect(getComputedStyle(list).outlineStyle).toBe('none');
    // MUI Menu paper caps its height relative to the viewport
    await expect(getComputedStyle(paper).maxHeight).toBe('calc(100% - 96px)');
    await expect(getComputedStyle(paper).overflowY).toBe('auto');
    // elevated surface: the paper paints a drop shadow
    await expect(getComputedStyle(paper).boxShadow).not.toBe('none');

    await userEvent.keyboard('{Escape}');
    await waitClosed();
  },
};

export const MenuItemComputedStyles: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    await openMenu(canvasElement);
    const [alpha, beta, gamma] = body().getAllByRole('menuitem');
    const alphaStyle = getComputedStyle(alpha);

    await expect(alphaStyle.paddingTop).toBe('6px');
    await expect(alphaStyle.paddingBottom).toBe('6px');
    await expect(alphaStyle.paddingLeft).toBe('16px');
    await expect(alphaStyle.paddingRight).toBe('16px');
    await expect(alphaStyle.display).toBe('flex');
    await expect(alphaStyle.cursor).toBe('pointer');

    // disabled: MUI dims and blocks the pointer
    await expect(getComputedStyle(beta).opacity).toBe('0.38');
    await expect(getComputedStyle(beta).pointerEvents).toBe('none');

    // selected: tinted background (MUI primary @ selectedOpacity)
    await expect(getComputedStyle(gamma).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    await expect(getComputedStyle(alpha).backgroundColor).toBe('rgba(0, 0, 0, 0)');

    await userEvent.keyboard('{Escape}');
    await waitClosed();
  },
};

export const SizePropsOnPaper: Story = {
  render: () => <Harness width={300} maxHeight={90} />,
  play: async ({ canvasElement }) => {
    const { paper } = await openMenu(canvasElement);
    const p = paper.getBoundingClientRect();

    await expect(Math.round(p.width)).toBe(300);
    await expect(Math.round(p.height)).toBeLessThanOrEqual(90);
    await expect(paper.scrollHeight).toBeGreaterThan(paper.clientHeight);

    await userEvent.keyboard('{Escape}');
    await waitClosed();
  },
};

export const FocusMovesInAndReturnsToAnchor: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    onCloseSpy.mockClear();
    const { anchor } = await openMenu(canvasElement);

    // selected item (Gamma) gets focus on open (variant selectedMenu)
    await waitFor(() => expect(body().getByRole('menuitem', { name: 'Gamma' })).toHaveFocus(), SETTLE);

    await userEvent.keyboard('{ArrowDown}');
    await expect(body().getByRole('menuitem', { name: 'Delta' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect(body().getByRole('menuitem', { name: 'Alpha' })).toHaveFocus();
    // disabled Beta is skipped
    await userEvent.keyboard('{ArrowDown}');
    await expect(body().getByRole('menuitem', { name: 'Gamma' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    await waitClosed();
    await expect(onCloseSpy).toHaveBeenCalledWith('escape-key');
    await waitFor(() => expect(anchor).toHaveFocus(), SETTLE);
  },
};

// MUI v5 MenuList keeps tabindex 0 on the initially active item; v9 moves it with focus (roving tabindex).
export const TabIndexDoesNotFollowFocus: Story = {
  name: '[v5-quirk] tabindex follows focus while arrowing (v9)',
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    // Baseline characterization: not a promised contract.
    await openMenu(canvasElement);
    await waitFor(() => expect(body().getByRole('menuitem', { name: 'Gamma' })).toHaveFocus(), SETTLE);

    await userEvent.keyboard('{ArrowDown}');
    await expect(body().getByRole('menuitem', { name: 'Delta' })).toHaveFocus();
    await expect(
      body()
        .getAllByRole('menuitem')
        .map((el) => el.getAttribute('tabindex')),
    ).toEqual(['-1', '-1', '-1', '0']);

    await userEvent.keyboard('{Escape}');
    await waitClosed();
  },
};

export const TabClosesMenu: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    onCloseSpy.mockClear();
    const { anchor } = await openMenu(canvasElement);

    await userEvent.tab();
    await waitClosed();
    await expect(onCloseSpy).toHaveBeenCalledWith('focus-out');
    await waitFor(() => expect(anchor).toHaveFocus(), SETTLE);
  },
};

export const BackdropClickClosesMenu: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    onCloseSpy.mockClear();
    const { root } = await openMenu(canvasElement);
    const backdrop = root.querySelector('.MuiBackdrop-root') as HTMLElement;

    // invisible backdrop covers the viewport
    const b = backdrop.getBoundingClientRect();
    await expect(Math.round(b.width)).toBe(window.innerWidth);
    await expect(getComputedStyle(backdrop).backgroundColor).toBe('rgba(0, 0, 0, 0)');

    await userEvent.click(backdrop);
    // waitClosed also proves no leftover portal node
    await waitClosed();
    await expect(onCloseSpy).toHaveBeenCalledWith('outside-press');
  },
};

/**
 * The paper follows an anchor that moves AFTER open (V1, MediaLibrary tag filter: .472 paper at the anchor's left,
 * final3 16 px short). MUI Popover re-positions after every render while open (Popover.js `useEffect` without deps), so
 * a parent re-render after the anchor moved puts the paper back on the anchor; the shift here is 16 px, 50 ms after open.
 * Own Menu and Select (MenuPopup) are compared with MUI Menu and MUI Select (TextField select): same delta to the anchor.
 */
const SHIFT = 16;
// Module constants, as the tag filter passes them (MediaBrowserTagFilter.tsx MENU_ANCHOR_ORIGIN/MENU_TRANSFORM_ORIGIN):
// stable origins keep the own Menu's position callback stable, so only a per-render re-position can follow the anchor.
const ANCHOR_ORIGIN = { vertical: 'bottom', horizontal: 'left' } as const;
const TRANSFORM_ORIGIN = { vertical: 'top', horizontal: 'left' } as const;
const useShiftAfterOpen = (open: boolean) => {
  const [shift, setShift] = useState(0);
  useEffect(() => {
    if (!open) return undefined;
    // After the Grow enter has settled, as on the tag filter (.472 re-positions about 120-290 ms after open).
    const t = setTimeout(() => setShift(SHIFT), 400);
    return () => clearTimeout(t);
  }, [open]);
  return shift;
};
const ShiftingMenu = ({ impl }: { impl: 'own' | 'mui' }) => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const shift = useShiftAfterOpen(Boolean(anchorEl));
  const close = () => setAnchorEl(null);
  return (
    <div style={{ padding: '16px 80px', display: 'flex' }}>
      <span style={{ display: 'inline-block', width: shift }} />
      <button
        data-testid={`shift-anchor-${impl}`}
        style={{ width: 140, height: 36 }}
        onClick={(e) => setAnchorEl(e.currentTarget)}
      >
        {`Open ${impl}`}
      </button>
      {impl === 'own' ? (
        <Menu
          testId={'shift-menu-own'}
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onOpenChange={(open) => {
            if (!open) close();
          }}
          items={items}
          anchorOrigin={ANCHOR_ORIGIN}
          transformOrigin={TRANSFORM_ORIGIN}
        />
      ) : (
        <MuiMenu
          data-testid={'shift-menu-mui'}
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={close}
          anchorOrigin={ANCHOR_ORIGIN}
          transformOrigin={TRANSFORM_ORIGIN}
        >
          {items.map((item) => (
            <MuiMenuItem key={item.key}>{item.children}</MuiMenuItem>
          ))}
        </MuiMenu>
      )}
    </div>
  );
};
const paperLeftMinusAnchor = async (anchor: HTMLElement) => {
  const paper = await waitFor(() => {
    const p = document.querySelector<HTMLElement>('.MuiMenu-paper, .MuiPopover-paper');
    if (!p) throw new Error('no paper');
    return p;
  }, SETTLE);
  await waitFor(() => expect(getComputedStyle(paper).transform).toBe('none'), SETTLE);
  await new Promise((r) => setTimeout(r, 700));
  return Math.round(paper.getBoundingClientRect().left - anchor.getBoundingClientRect().left);
};

export const FollowsAnchorMovedAfterOpen: Story = {
  render: () => (
    <>
      <ShiftingMenu impl="mui" />
      <ShiftingMenu impl="own" />
    </>
  ),
  play: async ({ canvasElement }) => {
    const deltas: Record<string, number> = {};
    for (const impl of ['mui', 'own'] as const) {
      const anchor = within(canvasElement).getByTestId(`shift-anchor-${impl}`);
      await userEvent.click(anchor);
      deltas[impl] = await paperLeftMinusAnchor(anchor);
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(document.querySelector('.MuiMenu-paper, .MuiPopover-paper')).toBeNull(), SETTLE);
    }
    await expect({ own: deltas.own }).toEqual({ own: deltas.mui });
  },
};

/**
 * Re-positioning after every render must not write the paper's style when nothing moved, and must never send the paper
 * back to the hidden Grow state (opacity 0) while open. On HEAD the default (inline) origins restarted the Grow enter on
 * every parent re-render: Menu (Menu.tsx default origins) and Select (SelectTextField.tsx:587-588 default origins).
 */
const useTicks = (active: boolean) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setTick((n) => n + 1), 40);
    return () => clearInterval(t);
  }, [active]);
};
const TickingMenu = () => {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  useTicks(Boolean(anchorEl));
  return (
    <div style={{ padding: 80 }}>
      <button
        data-testid={'tick-anchor'}
        style={{ width: 140, height: 36 }}
        onClick={(e) => setAnchorEl(e.currentTarget)}
      >
        {'Open'}
      </button>
      <Menu
        testId={'tick-menu'}
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onOpenChange={(open) => {
          if (!open) {
            setAnchorEl(null);
          }
        }}
        items={items}
      />
    </div>
  );
};
const selectOptions = items.map((item, i) => ({
  key: String(item.key),
  value: String(i),
  title: String(item.children),
}));
const TickingSelect = () => {
  const [ticking, setTicking] = useState(false);
  useTicks(ticking);
  return (
    <div style={{ padding: 80, width: 320 }} data-testid={'tick-select'} onClickCapture={() => setTicking(true)}>
      <Select options={selectOptions} value={'0'} onValueChange={() => undefined} />
    </div>
  );
};
const watchIdlePaper = async () => {
  const paper = await waitFor(() => {
    const p = document.querySelector<HTMLElement>('.MuiMenu-paper, .MuiPopover-paper');
    if (!p) throw new Error('no paper');
    return p;
  }, SETTLE);
  await waitFor(() => expect(getComputedStyle(paper).transform).toBe('none'), SETTLE);
  let writes = 0;
  let hidden = 0;
  // Each record's oldValue is the style before that write, so a hidden Grow state shows up even when the same task
  // restores opacity 1 before the observer runs.
  const observer = new MutationObserver((records) => {
    writes += records.length;
    hidden += records.filter((record) => /opacity:\s*0(;|$)/.test(record.oldValue ?? '')).length;
  });
  observer.observe(paper, { attributes: true, attributeFilter: ['style'], attributeOldValue: true });
  // About 10 parent re-renders while open, nothing moves.
  await new Promise((r) => setTimeout(r, 450));
  observer.disconnect();
  return { writes, hidden };
};

export const NoPaperStyleWritesOnIdleRerender: Story = {
  render: () => <TickingMenu />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByTestId('tick-anchor'));
    await expect(await watchIdlePaper()).toEqual({ writes: 0, hidden: 0 });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.MuiMenu-paper')).toBeNull(), SETTLE);
  },
};

export const SelectNoPaperStyleWritesOnIdleRerender: Story = {
  render: () => <TickingSelect />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(within(canvasElement).getByTestId('tick-select')).getByRole('combobox'));
    await expect(await watchIdlePaper()).toEqual({ writes: 0, hidden: 0 });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.MuiMenu-paper, .MuiPopover-paper')).toBeNull(), SETTLE);
  },
};

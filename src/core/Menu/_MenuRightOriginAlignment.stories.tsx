import { Menu as MuiMenu } from '@mui/material'; // test-only MUI 9.5 reference (MUI out 2026-11-29: never from product code)
import { StoryObj } from '@storybook/react';
import { SbDecorator } from '@test-utils/get-storybook-decorator';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Menu, MenuItemConfig } from '@vanguard/Menu/Menu';
import { MenuItem } from '@vanguard/MenuItem/MenuItem';
import React, { useRef, useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';

/**
 * rc-webapp shape (GoogleAdsResponsiveSearchAdSummary.tsx:508-529 and 9 more right-origin Menus with icon items, rc-webapp
 * 3018e8d): the anchor is a wrapper div around an "Actions" button (the Menu renders inside that div too),
 * anchorOrigin bottom/right, transformOrigin top/right, items with icons (inline SVGs that load asynchronously).
 */
export default {
  ...SbDecorator({ title: 'Vanguard/Menu/Right-Origin Alignment', component: Menu }),
};

type Story = StoryObj<typeof Menu>;

const ANCHOR_ORIGIN = { vertical: 'bottom', horizontal: 'right' } as const;
const TRANSFORM_ORIGIN = { vertical: 'top', horizontal: 'right' } as const;
const ITEM_ICON_PROPS = { color: 'var(--fn-fg)' };

const items: MenuItemConfig[] = [
  { key: 'refresh', children: 'Refresh from Google', icon: IconNames.refresh, iconProps: ITEM_ICON_PROPS },
  { key: 'discard', children: 'Discard local ad draft', icon: IconNames.trash, iconProps: ITEM_ICON_PROPS },
  { key: 'remove', children: 'Remove ad', icon: IconNames.trash, iconProps: ITEM_ICON_PROPS },
];

const ActionsRow = ({ impl }: { impl: 'own' | 'mui' }) => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const shared = {
    anchorEl: anchorRef.current,
    open,
    onClose: () => setOpen(false),
    anchorOrigin: ANCHOR_ORIGIN,
    transformOrigin: TRANSFORM_ORIGIN,
  };
  return (
    <div style={{ width: 640, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 8, padding: 40 }}>
      <Button type={ButtonTypes.muted} size={ButtonSizes.small}>
        {'Edit ad'}
      </Button>
      <div ref={anchorRef} data-testid={`${impl}-anchor`}>
        <Button
          type={ButtonTypes.muted}
          size={ButtonSizes.small}
          icon={IconNames.meatballsMenu}
          testId={`${impl}-actions`}
          onClick={() => setOpen(true)}
        >
          {'Actions'}
        </Button>
        {impl === 'own' ? (
          <Menu testId={'own-menu'} {...shared} items={items} />
        ) : (
          <MuiMenu {...shared} slotProps={{ paper: { 'data-testid': 'mui-paper' } as never }}>
            {items.map(({ key, ...item }) => (
              <MenuItem key={key} {...item} />
            ))}
          </MuiMenu>
        )}
      </div>
    </div>
  );
};

type Rect = { left: number; right: number; width: number };
const rect = (el: Element): Rect => {
  const r = el.getBoundingClientRect();
  return {
    left: Math.round(r.left * 100) / 100,
    right: Math.round(r.right * 100) / 100,
    width: Math.round(r.width * 100) / 100,
  };
};

const measure = async (canvasElement: HTMLElement, impl: 'own' | 'mui') => {
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByTestId(`${impl}-actions`));
  const item = (await within(document.body).findAllByText('Refresh from Google', {}, { timeout: 5000 })).at(
    -1,
  ) as HTMLElement;
  const paper = item.closest('.MuiPaper-root') as HTMLElement;
  // Every item icon has loaded (inline SVGs arrive asynchronously), then the paper settles.
  await waitFor(() => expect(paper.querySelectorAll('svg').length).toBeGreaterThanOrEqual(items.length), {
    timeout: 5000,
  });
  await new Promise((resolve) => setTimeout(resolve, 500));
  const anchor = canvas.getByTestId(`${impl}-anchor`);
  const button = anchor.querySelector('button') as HTMLElement;
  const out = {
    impl,
    viewport: window.innerWidth,
    paper: rect(paper),
    anchorDiv: rect(anchor),
    button: rect(button),
    delta: Math.round((paper.getBoundingClientRect().right - anchor.getBoundingClientRect().right) * 100) / 100,
  };
  console.log(`RIGHT-ORIGIN ${JSON.stringify(out)}`);
  await userEvent.keyboard('{Escape}');
  await waitFor(() => expect(paper.isConnected && getComputedStyle(paper).opacity !== '0').toBe(false), {
    timeout: 5000,
  });
  return out;
};

const Panes = () => (
  <div>
    <ActionsRow impl={'own'} />
    <ActionsRow impl={'mui'} />
  </div>
);

// Pin: the own paper sits where MUI 9.5 puts it for the same anchor and props, on a COLD first open (item icons load
// while the paper is open, so it widens after the first positioning) and on a warm re-open. Red on 67a490fe: cold own
// paper 494-714.33 vs MUI 476-696.33 (+18 px, not re-positioned after the icons widen it); warm both 476-696.33.
export const PaperMatchesMuiReferenceColdAndWarm: Story = {
  render: () => <Panes />,
  play: async ({ canvasElement }) => {
    const ownCold = await measure(canvasElement, 'own');
    const mui = await measure(canvasElement, 'mui');
    const ownWarm = await measure(canvasElement, 'own');
    const record = JSON.stringify({ ownCold, mui, ownWarm });
    for (const own of [ownCold, ownWarm]) {
      expect(Math.abs(own.paper.left - mui.paper.left), record).toBeLessThanOrEqual(1);
      expect(Math.abs(own.paper.right - mui.paper.right), record).toBeLessThanOrEqual(1);
    }
  },
};

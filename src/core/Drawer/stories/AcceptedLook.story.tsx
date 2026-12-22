import { expect, waitFor } from 'storybook/test';
import { AnchorTypes, Drawer } from '../Drawer';
import type { Story } from './_Drawer.default';

const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};
const keepLook = () => {
  const previous = document.body.getAttribute('data-design-language');
  return () => setLook(previous);
};
const paperOf = (anchor: AnchorTypes) =>
  document.querySelector<HTMLElement>(`[data-slot="drawer-paper"][data-anchor="${anchor}"]`)!;

/** Classic and the design language paint the same drawer: rounded inner corners, soft veil and shadow, X at the right. */
export const AcceptedLook: Story = {
  beforeEach: keepLook,
  render: () => (
    <>
      <Drawer open variant="temporary" showCloseButton title="A drawer title long enough to reach the X">
        <div style={{ width: 320 }}>Drawer content</div>
      </Drawer>
      <Drawer open anchor={AnchorTypes.left}>
        No header
      </Drawer>
    </>
  ),
  play: async () => {
    const paper = await waitFor(() => {
      const element = paperOf(AnchorTypes.right);
      expect(element.querySelector('button svg')).not.toBeNull();
      return element;
    });
    const left = paperOf(AnchorTypes.left);
    const close = paper.querySelector('button')!;
    const title = paper.querySelector<HTMLElement>('[data-slot="header"]')!;
    const veil = paper.parentElement!.querySelector('.MuiBackdrop-root')!;

    for (const look of [null, '']) {
      setLook(look);
      await expect(getComputedStyle(paper).borderRadius).toBe('24px 0px 0px 24px');
      await expect(getComputedStyle(left).borderRadius).toBe('0px 24px 24px 0px');
      await expect(getComputedStyle(paper).boxShadow).toContain('0px 12px 40px 0px');
      await expect(getComputedStyle(veil).backgroundColor).toContain('/ 0.38)');
      await waitFor(() => expect([close.offsetWidth, close.offsetHeight]).toEqual([32, 32]));
      await expect(getComputedStyle(close.querySelector('svg')!).width).toBe('18px');

      await waitFor(() => {
        const [box, x] = [paper.getBoundingClientRect(), close.getBoundingClientRect()];
        expect([Math.round(x.top - box.top), Math.round(box.right - x.right)]).toEqual([16, 16]);
        expect(title.getBoundingClientRect().right).toBeLessThanOrEqual(x.left);
      });
      // no empty row above the content of a drawer without a header
      await expect(left.firstElementChild!.firstElementChild!.getBoundingClientRect().height).toBe(0);
    }
  },
};

/** Below 768px the drawer takes the whole screen, without rounded corners. */
export const AcceptedLookOnPhone: Story = {
  beforeEach: keepLook,
  args: { open: true, variant: 'temporary', children: 'Drawer content' },
  play: async () => {
    const { page } = await import('vitest/browser');
    const before = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(390, 844);
      for (const look of [null, '']) {
        setLook(look);
        const paper = paperOf(AnchorTypes.right);
        await waitFor(() => expect(paper.offsetWidth).toBe(390));
        await expect(getComputedStyle(paper).borderRadius).toBe('0px');
      }
    } finally {
      await page.viewport(before.width, before.height);
    }
  },
};

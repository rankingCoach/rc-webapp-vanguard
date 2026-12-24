import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withoutStorybookTheme } from '../../test-utils/storybook-preset-styles';

import { page } from '../../test-utils/storybook-browser-events';
import { Drawer as DrawerBase } from '../../primitives/react/Drawer/Drawer';
import { AnchorTypes, Drawer } from '../Drawer/Drawer';
import { Modal } from '../Modal/Modal';
import { ModalProvider } from '../Modal/ModalContext';
import { ModalRoot } from '../Modal/ModalRoot/ModalRoot';
import { ModalService } from '../Modal/ModalService';
import { ConfirmModal } from '../StandardModals/ConfirmModal/ConfirmModal';
import { LoadingModal } from '../StandardModals/LoadingModal/LoadingModal';

const meta = {
  title: 'Vanguard/Design language/Hostless dialog surfaces',
  render: () => (
    <ModalProvider>
      <ModalRoot />
      <Modal testId="standalone-dialog" fullscreen={false}>Dialog content</Modal>
      <ConfirmModal title="Confirm" message="Confirm this action?" close={() => undefined} />
      <LoadingModal title="Loading" fullscreen={false} close={() => undefined} />
      <Drawer open anchor={AnchorTypes.left} title="Left sheet" isHeaderSticky>
        <span data-testid="left-sheet">Left sheet content</span>
      </Drawer>
      <Drawer open anchor={AnchorTypes.right} title="Right sheet">
        <span data-testid="right-sheet">Right sheet content</span>
      </Drawer>
      <DrawerBase open variant="persistent" anchor="right">
        <span data-testid="bare-drawer">Bare drawer</span>
      </DrawerBase>
    </ModalProvider>
  ),
  beforeEach: ({ parameters }) => {
    const { body } = document;
    const previousLook = body.getAttribute('data-design-language');
    const hostTheme = [...document.styleSheets].find((sheet) =>
      sheet.ownerNode instanceof HTMLStyleElement &&
      sheet.ownerNode.dataset.viteDevId?.endsWith('/.storybook/theming.css'),
    );
    if (!hostTheme) throw new Error('Storybook host theme stylesheet is missing');
    const restoreTheme = withoutStorybookTheme();
    body.setAttribute('data-design-language', parameters.designLanguage ? '' : 'default');
    return () => {
      restoreTheme();
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
    };
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;
type Scheme = 'light' | 'dark';

const checkSurfaces = (scheme: Scheme, designLanguage = false): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const scope = within(document.body);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    expect(getComputedStyle(document.body).getPropertyValue('--fn-bg-surface')).toBe('');
    const standalone = canvas.getByTestId('standalone-dialog').querySelector('.modal-content')!;
    const confirm = canvas.getByText('Confirm this action?').closest('.modal-content')!;
    const loading = canvas.getByText('Loading...').closest('.modal-content')!;
    const left = scope.getByTestId('left-sheet').closest('.MuiDrawer-paper')!;
    const right = scope.getByTestId('right-sheet').closest('.MuiDrawer-paper')!;
    const panels = { standalone, confirm, loading, left, right };
    const bare = scope.getByTestId('bare-drawer').closest<HTMLElement>('.MuiDrawer-paper')!;
    const header = scope.getByText('Left sheet').parentElement!.parentElement!;
    const sticky = header.parentElement!;
    const compute = (panel: Element) => {
      const { backgroundColor, color, maxWidth, borderRadius, borderLeftWidth, borderRightWidth, boxShadow } =
        getComputedStyle(panel);
      return { backgroundColor, color, maxWidth, borderRadius, borderLeftWidth, borderRightWidth, boxShadow };
    };

    if (designLanguage) {
      const shadowRgb = scheme === 'dark' ? '1 1 1' : '0.00392157 0.0156863 0.0431373';
      const common = {
        backgroundColor: 'rgba(0, 0, 0, 0)',
        boxShadow: `color(srgb ${shadowRgb} / 0.16) 0px 12px 40px 0px, color(srgb ${shadowRgb} / 0.07) 0px 2px 6px 0px`,
      };
      const dialog = {
        ...common,
        color: scheme === 'dark' ? 'rgb(255, 255, 255)' : 'rgb(0, 0, 0)',
        borderRadius: '24px',
        borderLeftWidth: '0px',
        borderRightWidth: '0px',
      };
      const drawerFill = scheme === 'dark' ? 'rgb(9, 13, 23)' : 'rgb(255, 255, 255)';
      expect(getComputedStyle(bare).backgroundColor).toBe(drawerFill);
      expect(getComputedStyle(sticky).backgroundColor).toBe(drawerFill);
      const sheet = { ...common, backgroundColor: drawerFill, color: 'rgba(0, 0, 0, 0.87)', maxWidth: 'none' };
      expect(compute(standalone)).toEqual({ ...dialog, maxWidth: `${window.innerWidth}px` });
      expect(compute(confirm)).toEqual({ ...dialog, maxWidth: '480px' });
      // the loading dialog keeps classic's full width outside the default look
      expect(compute(loading)).toEqual({ ...dialog, maxWidth: `${window.innerWidth}px` });
      expect(compute(left)).toEqual({
        ...sheet, borderRadius: '0px 24px 24px 0px', borderLeftWidth: '0px', borderRightWidth: '1px',
      });
      expect(compute(right)).toEqual({
        ...sheet, borderRadius: '24px 0px 0px 24px', borderLeftWidth: '1px', borderRightWidth: '0px',
      });
      return;
    }

    const fill = scheme === 'dark' ? 'oklch(0.145 0 0)' : 'oklch(1 0 0)';
    const ink = scheme === 'dark' ? 'oklch(0.985 0 0)' : 'oklch(0.145 0 0)';
    const shadow = 'rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.1) 0px 4px 6px -4px';
    for (const [name, panel] of Object.entries(panels)) {
      expect(compute(panel), name).toEqual(expect.objectContaining({
        backgroundColor: fill,
        color: ink,
        boxShadow: shadow,
      }));
    }
    expect(compute(standalone)).toEqual(expect.objectContaining({ maxWidth: '512px', borderRadius: '10px' }));
    for (const dialog of [standalone, confirm, loading]) {
      expect(getComputedStyle(dialog).borderTopWidth).toBe('1px');
    }
    for (const [paper, edge] of [[left, 'borderRightWidth'], [right, 'borderLeftWidth']] as const) {
      expect(compute(paper)).toEqual(expect.objectContaining({
        maxWidth: '384px',
        borderRadius: '0px',
        [edge]: '1px',
      }));
      expect(paper.getBoundingClientRect().width).toBe(384);
    }
    expect(getComputedStyle(bare).backgroundColor).toBe(fill);
    const previousPaperShadow = bare.style.getPropertyValue('--Paper-shadow');
    bare.style.removeProperty('--Paper-shadow');
    try {
      await waitFor(() => expect(getComputedStyle(bare).boxShadow).toBe(shadow));
    } finally {
      bare.style.setProperty('--Paper-shadow', previousPaperShadow);
    }
    expect(getComputedStyle(sticky).padding).toBe('16px');
    expect(getComputedStyle(header).padding).toBe('0px');
    expect(getComputedStyle(left).borderLeftWidth).toBe('0px');
    expect(getComputedStyle(right).borderRightWidth).toBe('0px');

    const id = ModalService.open(<Modal testId="managed-veil-dialog" fullscreen={false}>Managed dialog</Modal>);
    try {
      const veil = (await scope.findByTestId('managed-veil-dialog')).closest<HTMLElement>('.modalRoot')!;
      expect(getComputedStyle(veil).backgroundColor).toBe('color(srgb 0 0 0 / 0.5)');
      veil.style.setProperty('--fn-shadow', '#123456');
      expect(getComputedStyle(veil).backgroundColor).toBe('color(srgb 0.0705882 0.203922 0.337255 / 0.5)');
    } finally {
      await ModalService.closeEv(id);
    }

    const viewport = { width: window.innerWidth, height: window.innerHeight };
    try {
      await page.viewport(600, viewport.height);
      expect(getComputedStyle(right).maxWidth).toBe('none');
      expect(right.getBoundingClientRect().width).toBe(450);
      await page.viewport(640, viewport.height);
      expect(getComputedStyle(right).maxWidth).toBe('384px');
      expect(right.getBoundingClientRect().width).toBe(384);
    } finally {
      await page.viewport(viewport.width, viewport.height);
    }
  };

export const ShadcnLight: Story = { globals: { theme: 'light' }, play: checkSurfaces('light') };
export const ShadcnDark: Story = { globals: { theme: 'dark' }, play: checkSurfaces('dark') };
export const DesignLanguageLight: Story = {
  globals: { theme: 'light' },
  parameters: { designLanguage: true },
  play: checkSurfaces('light', true),
};
export const DesignLanguageDark: Story = {
  globals: { theme: 'dark' },
  parameters: { designLanguage: true },
  play: checkSurfaces('dark', true),
};

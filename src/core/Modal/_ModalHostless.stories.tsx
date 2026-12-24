import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { userEvent } from '@test-utils/storybook-browser-events';
import { expect, within } from 'storybook/test';
import { Modal } from './Modal';
import { defaultModalPresentation, ModalPresentationContext } from './ModalPresentationContext';
import './ModalRoot/ModalRoot.scss';
import './ModalSplitView/ModalSplitView.scss';
import './ModalSplitView/SplitViewResizeHandle.scss';
import './ModalFooter/ModalFooter.scss';
import stepStyles from './ModalStepper/ModalStepperSteps/ModalStepperStep/ModalStepperStep.module.scss';
import navStyles from './NavigationModal/NavigationModal.module.scss';

/**
 * Hostless Modal family (stack tabs, split view, compact window, stepper, footer): with no host theme, the default look
 * paints from Vanguard's roles (host variable first, role fallback); the design-language look keeps reading the host.
 */
const meta = { title: 'Vanguard/Modal/Hostless family' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const TRANSPARENT = 'rgba(0, 0, 0, 0)';
// shadcn column values of the roles, as the browser serialises them (light, dark)
const ROLE = {
  surfaceVariant: ['oklch(0.97 0 0)', 'oklch(0.269 0 0)'],
  surface: ['oklch(1 0 0)', 'oklch(0.205 0 0)'],
  background: ['oklch(1 0 0)', 'oklch(0.145 0 0)'],
  fg: ['oklch(0.145 0 0)', 'oklch(0.985 0 0)'],
  line: ['oklch(0.922 0 0)', 'oklch(1 0 0 / 0.1)'],
  accent: ['oklch(0.205 0 0)', 'oklch(0.922 0 0)'],
} as const;

export const Family: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ position: 'relative', height: 400 }}>
      <div className="modalRoot modalRoot-stacked modalRoot-window-controls" style={{ position: 'relative' }}>
        <div className="modal-stack-tabs" data-testid="tabs">
          <button type="button" data-testid="tab">
            A
          </button>
          <button type="button" aria-selected="true" data-testid="tab-selected">
            B
          </button>
        </div>
        <button type="button" className="modal-stack-activate" data-testid="activate">
          C
        </button>
        <button type="button" className="compact-window-move" data-testid="move">
          M
        </button>
      </div>
      <div className="SplitView-right-component" data-testid="split-right" />
      <button type="button" className="SplitView-collapse-fab" data-testid="fab">
        F
      </button>
      <div className="SplitView-resize-handle">
        <span className="SplitView-resize-handle__circle" data-testid="circle" />
      </div>
      <div className="modal-fullscreen">
        <div className="modal-footer" data-testid="footer" />
      </div>
      <div className={stepStyles.step} data-testid="step" />
      <div className={`${stepStyles.step} ${stepStyles.active}`} data-testid="step-active" />
      <div className={navStyles.counter} data-testid="counter" />
    </div>
  ),
  play: ({ canvasElement }) => {
    const el = (id: string) => canvasElement.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    for (const node of canvasElement.querySelectorAll<HTMLElement>('*')) {
      node.style.transition = 'none';
      node.style.animation = 'none';
    }
    const exact = () => {
      const css = (id: string) => getComputedStyle(el(id));
      return {
        tabs: css('tabs').backgroundColor,
        tabInk: css('tab').color,
        tabSelected: css('tab-selected').backgroundColor,
        activate: css('activate').backgroundColor,
        activateInk: css('activate').color,
        moveInk: css('move').color,
        splitRight: css('split-right').backgroundColor,
        fab: css('fab').backgroundColor,
        fabBorder: css('fab').borderTopColor,
        fabInk: css('fab').color,
        circle: css('circle').backgroundColor,
        step: css('step').backgroundColor,
        stepActive: css('step-active').backgroundColor,
      };
    };
    const want = (scheme: 0 | 1) => ({
      tabs: ROLE.surfaceVariant[scheme],
      tabInk: ROLE.fg[scheme],
      tabSelected: ROLE.surface[scheme],
      activate: ROLE.surfaceVariant[scheme],
      activateInk: ROLE.fg[scheme],
      moveInk: ROLE.fg[scheme],
      splitRight: ROLE.surfaceVariant[scheme],
      fab: ROLE.surfaceVariant[scheme],
      fabBorder: ROLE.line[scheme],
      fabInk: ROLE.fg[scheme],
      circle: ROLE.background[scheme],
      step: ROLE.surfaceVariant[scheme],
      stepActive: ROLE.accent[scheme],
    });
    const styles = readPresetStyles(exact);
    expect.soft(styles.defaultLookLight).toEqual(want(0));
    expect.soft(styles.defaultLookDark).toEqual(want(1));
    // the design-language look still reads the host only: without a host theme its fills stay unpainted
    expect.soft(styles.designLanguageLight.tabs).toBe(TRANSPARENT);

    const mixes = readPresetStyles(() => [
      getComputedStyle(el('footer')).backgroundColor,
      getComputedStyle(el('counter')).backgroundColor,
    ]);
    for (const look of [mixes.defaultLookLight, mixes.defaultLookDark]) {
      expect.soft(look).not.toContain(TRANSPARENT);
    }
  },
};

export const ManagedAndImmersivePanels: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ModalPresentationContext.Provider value={{ ...defaultModalPresentation, stacked: true }}>
        <Modal fullscreen={false} testId="stacked-panel"><span>Stacked</span></Modal>
      </ModalPresentationContext.Provider>
      <ModalPresentationContext.Provider value={{ ...defaultModalPresentation, allowCompact: true, isCompact: true }}>
        <Modal fullscreen={false} modalPosition="bottom" testId="compact-panel"><span>Docked compact</span></Modal>
      </ModalPresentationContext.Provider>
      <Modal fullscreen={false} backdrop="immersive" modalPosition="bottom" testId="immersive-panel"><span>Immersive</span></Modal>
      <span data-testid="modal-roles" style={{ backgroundColor: 'var(--vgk-role-background)', boxShadow: 'var(--vgk-role-sh-pop)' }} />
    </>
  ),
  play: ({ canvasElement }) => {
    const panel = (id: string) => getComputedStyle(canvasElement.querySelector(`[data-testid="${id}"] .modal-content`)!);
    const roles = () => getComputedStyle(canvasElement.querySelector('[data-testid="modal-roles"]')!);
    const read = () => ({
      actual: ['stacked-panel', 'compact-panel', 'immersive-panel'].map((id) => {
        const { backgroundColor, boxShadow } = panel(id);
        return [backgroundColor, boxShadow];
      }),
      want: [[roles().backgroundColor, roles().boxShadow], [roles().backgroundColor, roles().boxShadow], [TRANSPARENT, 'none']],
    });
    const { defaultLookLight, defaultLookDark } = readPresetStyles(read);
    expect.soft(defaultLookLight.actual).toEqual(defaultLookLight.want);
    expect.soft(defaultLookDark.actual).toEqual(defaultLookDark.want);
  },
};

export const StandaloneClosePaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <button type="button">Before close</button>
      <Modal fullscreen={false} onClose={() => {}}>Modal body</Modal>
      <span data-testid="close-ring" style={{
        boxShadow: '0 0 0 2px var(--vgk-role-background), 0 0 0 4px oklch(from var(--vgk-role-ring-color) l c h / 1)',
      }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const close = canvas.getByTestId('modal-close-cta_button');
    close.style.transition = 'none';
    canvas.getByRole('button', { name: 'Before close' }).focus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    expect(close.matches(':focus-visible')).toBe(true);
    const result = readPresetStyles(() => {
      const { color, opacity, boxShadow, backgroundColor } = getComputedStyle(close);
      return {
        color, opacity, boxShadow, backgroundColor,
        expectedRing: getComputedStyle(canvas.getByTestId('close-ring')).boxShadow,
      };
    });
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      const { expectedRing, ...paint } = result[scheme];
      expect(paint).toEqual({
        color: scheme === 'defaultLookDark' ? 'oklch(0.708 0 0)' : 'oklch(0.556 0 0)',
        opacity: '0.7',
        boxShadow: expectedRing,
        backgroundColor: TRANSPARENT,
      });
    }

    const host = close.closest<HTMLElement>('.rc-modal')!;
    const hostTokens = {
      '--button-muted-text-color': '#123456',
      '--button-muted-focus-outline-color': '#234567',
      '--fn-bg-surface': '#345678',
    };
    for (const [name, value] of Object.entries(hostTokens)) host.style.setProperty(name, value);
    try {
      const hosted = readPresetStyles(() => {
        const { color, boxShadow } = getComputedStyle(close);
        return { color, boxShadow };
      });
      const expected = {
        color: 'rgb(18, 52, 86)',
        boxShadow: 'rgb(52, 86, 120) 0px 0px 0px 2px, rgb(35, 69, 103) 0px 0px 0px 4px',
      };
      expect(hosted.defaultLookLight).toEqual(expected);
      expect(hosted.defaultLookDark).toEqual(expected);
    } finally {
      for (const name of Object.keys(hostTokens)) host.style.removeProperty(name);
    }
  },
};

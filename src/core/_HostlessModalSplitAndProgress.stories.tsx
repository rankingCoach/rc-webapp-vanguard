import type { Meta, StoryObj } from '@storybook/react-vite';
import { withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor } from 'storybook/test';
import { ModalSplitView } from './Modal/ModalSplitView/ModalSplitView';
import { ProgressBar } from './ProgressBar/ProgressBar';

const meta = { title: 'Vanguard/Hostless/Split view and blurred progress' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const DefaultsAndHostOverrides: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      {[undefined, { '--n000': '#123456', '--n500': '#654321' } as CSSProperties].map((style, index) => (
        <div key={index} data-probe={style ? 'hosted' : 'hostless'} style={style}>
          <div style={{ position: 'relative', height: 24 }}>
            <ModalSplitView
              collapseMode="left-overlay"
              elements={[{ component: 'Left overlay', fullWidth: '100%' }, null]}
              isContracted={false}
            />
          </div>
          <div style={{ position: 'relative', height: 24 }}>
            <ModalSplitView
              collapseMode="right-overlay"
              elements={[{ component: 'Right overlay', fullWidth: '100%' }, null]}
              isContracted={false}
            />
          </div>
          <div style={{ position: 'relative', height: 24 }}>
            <ModalSplitView
              elements={[{ component: 'Explicit color', fullWidth: '100%', backgroundColor: '#112233' }, null]}
              isContracted={false}
            />
          </div>
          <ProgressBar progressValue={40} isBlurred />
          <ProgressBar variant="indeterminate" isBlurred />
        </div>
      ))}
      <span data-role="panel" style={{ backgroundColor: 'var(--vgk-role-surface)' }} />
      <span data-role="bar" style={{ backgroundColor: 'var(--vgk-role-fg-muted)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const { body, documentElement: root } = document;
    const previousLook = body.getAttribute('data-design-language');
    const previousScheme = root.getAttribute('data-color-scheme');
    const select = (mode: string, part: string) =>
      Array.from(canvasElement.querySelectorAll<HTMLElement>(`[data-probe="${mode}"] ${part}`));
    const panelSelector = '.SplitView-left-component';
    const barSelector = '.MuiLinearProgress-bar';
    const paint = (elements: HTMLElement[]) => elements.map((element) => getComputedStyle(element).backgroundColor);
    const role = (part: string) => getComputedStyle(canvasElement.querySelector(`[data-role="${part}"]`)!).backgroundColor;

    try {
      body.setAttribute('data-design-language', 'default');
      for (const scheme of ['light', 'dark']) {
        root.setAttribute('data-color-scheme', scheme);
        await waitFor(() => {
          expect({
            panels: paint(select('hostless', panelSelector)),
            bars: paint(select('hostless', barSelector)),
            hostedPanels: paint(select('hosted', panelSelector)),
            hostedBars: paint(select('hosted', barSelector)),
          }).toEqual({
            panels: [role('panel'), role('panel'), 'rgb(17, 34, 51)'],
            bars: Array(3).fill(role('bar')),
            hostedPanels: ['rgb(18, 52, 86)', 'rgb(18, 52, 86)', 'rgb(17, 34, 51)'],
            hostedBars: Array(3).fill('rgb(101, 67, 33)'),
          });
        });
      }
      for (const look of [null, '']) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await waitFor(() => {
          expect(select('hosted', panelSelector).slice(0, 2).map((el) => el.style.backgroundColor)).toEqual([
            'var(--n000)', 'var(--n000)',
          ]);
          expect(select('hosted', barSelector).map((el) => el.style.backgroundColor)).toEqual(Array(3).fill('var(--n500)'));
        });
      }
    } finally {
      if (previousLook === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previousLook);
      if (previousScheme === null) root.removeAttribute('data-color-scheme');
      else root.setAttribute('data-color-scheme', previousScheme);
    }
  },
};

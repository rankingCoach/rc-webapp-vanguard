import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { ProgressBar } from './ProgressBar';
import type { StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';

export default {
  ...SbDecorator({
    title: 'Vanguard/ProgressBar',
    component: ProgressBar,
    extra: {
      ...disableControls(['']),
    },
  }),
};

/**
 * We create the story type referencing its component
 */
type Story = StoryObj<typeof ProgressBar>;

export const ProgressBarWithValue: Story = {
  args: {
    progressValue: 50,
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
  },
};

export const ProgressBarIndeterminate: Story = {
  args: {
    // progressValue: 50,
    variant: 'buffer',
  },
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);
  },
};

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};

/** The accepted bar: a pill, at most 6px high, filled with the theme's accent, in classic and under the empty attribute. */
export const AcceptedLook: Story = {
  beforeEach: () => {
    const previous = document.body.getAttribute(attribute);
    setLook(null);
    return () => setLook(previous);
  },
  render: () => (
    <div style={{ display: 'grid', gap: 16, maxWidth: 400 }}>
      <div data-testid="stock-theme">
        <ProgressBar progressValue={40} />
      </div>
      <div
        data-testid="brand-theme"
        style={{ '--n200': '#112233', '--i500': '#445566', '--p500': '#990099' } as React.CSSProperties}
      >
        <ProgressBar progressValue={40} height="20px" />
      </div>
      <div data-testid="explicit">
        <ProgressBar progressValue={40} height="3px" bgColor="#ff0000" color="#0000ff" />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = (id: string) => {
      const track = within(canvas.getByTestId(id)).getByRole('progressbar');
      const fill = track.querySelector<HTMLElement>('[data-slot="progress-bar-indicator"]')!;
      return {
        height: track.offsetHeight,
        radius: [getComputedStyle(track).borderRadius, getComputedStyle(fill).borderRadius],
        track: getComputedStyle(track).backgroundColor,
        fill: getComputedStyle(fill).backgroundColor,
      };
    };
    const pill = ['999px', '999px'];

    for (const look of [null, '']) {
      setLook(look);
      await waitFor(() => expect(read('stock-theme')).toMatchObject({ height: 6, radius: pill }));
      // the theme's accent fills the bar, not its info colour; the track keeps the theme's neutral
      await expect(read('brand-theme')).toEqual({
        height: 6,
        radius: pill,
        track: 'rgb(17, 34, 51)',
        fill: 'rgb(153, 0, 153)',
      });
      // a thinner bar and the caller's own colours stay
      await expect(read('explicit')).toEqual({
        height: 3,
        radius: pill,
        track: 'rgb(255, 0, 0)',
        fill: 'rgb(0, 0, 255)',
      });
    }

    // the default look keeps its 8px bar and the theme's --i500
    setLook('default');
    await waitFor(() => expect(read('brand-theme')).toMatchObject({ height: 8, fill: 'rgb(68, 85, 102)' }));
    setLook(null);
  },
};

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div data-testid="default-palette" style={{ '--n200': 'initial', '--p500': 'initial' } as React.CSSProperties}>
        <ProgressBar progressValue={40} height="12px" />
        <span data-testid="track-reference" style={{ backgroundColor: 'var(--vgk-role-line)' }} />
        <span data-testid="indicator-reference" style={{ backgroundColor: 'var(--vgk-role-accent)' }} />
      </div>
      <div data-testid="themed-palette" style={{ '--n200': '#112233', '--p500': '#445566' } as React.CSSProperties}>
        <ProgressBar progressValue={40} />
      </div>
      <div data-testid="explicit-palette">
        <ProgressBar progressValue={40} height="3px" bgColor="#ff0000" color="#0000ff" />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const track = (id: string) => within(canvas.getByTestId(id)).getByRole('progressbar');
    const indicator = (element: HTMLElement) =>
      element.querySelector<HTMLElement>('[data-slot="progress-bar-indicator"]')!;
    const defaults = track('default-palette');

    await expect(defaults).toHaveStyle({ height: '6px' });
    await expect(getComputedStyle(defaults).backgroundColor).toBe(
      getComputedStyle(canvas.getByTestId('track-reference')).backgroundColor,
    );
    await expect(getComputedStyle(indicator(defaults)).backgroundColor).toBe(
      getComputedStyle(canvas.getByTestId('indicator-reference')).backgroundColor,
    );
    const themed = track('themed-palette');
    await expect(themed).toHaveStyle({ backgroundColor: '#112233' });
    await expect(indicator(themed)).toHaveStyle({ backgroundColor: '#445566' });
    const explicit = track('explicit-palette');
    await expect(explicit).toHaveStyle({ height: '3px', backgroundColor: '#ff0000' });
    await expect(indicator(explicit)).toHaveStyle({ backgroundColor: '#0000ff' });
  },
};

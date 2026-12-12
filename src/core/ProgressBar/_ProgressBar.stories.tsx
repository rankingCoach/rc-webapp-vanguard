import { disableControls, SbDecorator } from '@test-utils/get-storybook-decorator';
import { ProgressBar } from './ProgressBar';
import type { StoryObj } from '@storybook/react';
import { fn, userEvent, within, expect, screen } from 'storybook/test';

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
export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <>
      <div data-testid="default-palette" style={{ '--n200': 'initial', '--i500': 'initial' } as React.CSSProperties}>
        <ProgressBar progressValue={40} height="12px" />
        <span data-testid="track-reference" style={{ backgroundColor: 'var(--dl-line)' }} />
        <span data-testid="indicator-reference" style={{ backgroundColor: 'var(--dl-accent)' }} />
      </div>
      <div data-testid="themed-palette" style={{ '--n200': '#112233', '--i500': '#445566' } as React.CSSProperties}>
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

import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { Slider } from './Slider';

const meta = {
  title: 'Vanguard/Slider/Design Language',
  component: Slider,
  args: { value: 30, min: 0, max: 100 },
} satisfies Meta<typeof Slider>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TrackThumbAndFocus: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: (args) => (
    <>
      <div data-testid="default-range" style={{
        width: 250,
        '--fn-bg-cta': 'initial',
        '--fn-bg-cta-hov': 'initial',
        '--fn-bg-var': 'initial',
      } as CSSProperties}>
        <Slider {...args} />
      </div>
      <div data-testid="small-range" style={{ width: 250 }}>
        <Slider {...args} type="simple" size="small" />
      </div>
      <span data-testid="accent" style={{ color: 'var(--dl-accent)', boxShadow: 'var(--dl-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const range = canvas.getByTestId('default-range');
    const small = canvas.getByTestId('small-range');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    const part = (scope: HTMLElement, name: string) => scope.querySelector<HTMLElement>(`[data-slot="slider-${name}"]`)!;
    const thumb = part(range, 'thumb');
    await expect(part(range, 'track')).toHaveStyle({ height: '6px', borderWidth: '0px', backgroundColor: accent.color });
    await expect(part(range, 'rail')).toHaveStyle({ height: '6px', opacity: '1' });
    await expect(thumb).toHaveStyle({ width: '20px', height: '20px', backgroundImage: 'none' });
    await expect(part(small, 'track')).toHaveStyle({ height: '6px' });
    await expect(part(small, 'thumb')).toHaveStyle({ width: '20px', backgroundImage: 'none' });

    await userEvent.tab();
    await expect(within(range).getByRole('slider')).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(thumb).boxShadow).toBe(accent.boxShadow);
      expect(getComputedStyle(thumb).outlineStyle).toBe('solid');
    });
  },
};

export const PrimaryRailProjectFill: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: (args) => (
    <div style={{ width: 250, '--fn-bg-hov-n-gl': '#14283c', '--fn-bg-var': '#79848f' } as CSSProperties}>
      <div data-testid="original-primary-rail"><Slider {...args} type="primary" /></div>
      <div data-testid="configured-primary-rail" style={{ '--vgk-slider-primary-rail-fill': 'var(--fn-bg-var)' } as CSSProperties}>
        <Slider {...args} type="primary" />
      </div>
      <div data-testid="primary-rail-without-tint" style={{ '--fn-bg-hov-n-gl': 'initial' } as CSSProperties}>
        <Slider {...args} type="primary" />
        <span data-testid="primary-line-fill" style={{ backgroundColor: 'var(--dl-line, transparent)' }} />
      </div>
      <span data-testid="original-primary-fill" style={{ backgroundColor: 'color-mix(in srgb, var(--fn-bg-hov-n-gl) 15%, transparent)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rail = (testId: string) => canvas.getByTestId(testId).querySelector<HTMLElement>('[data-slot="slider-rail"]')!;
    const original = getComputedStyle(canvas.getByTestId('original-primary-fill')).backgroundColor;
    const line = getComputedStyle(canvas.getByTestId('primary-line-fill')).backgroundColor;
    await expect(rail('original-primary-rail')).toHaveStyle({ backgroundColor: original });
    await expect(rail('configured-primary-rail')).toHaveStyle({ backgroundColor: 'rgb(121, 132, 143)' });
    await expect(rail('primary-rail-without-tint')).toHaveStyle({ backgroundColor: line });
  },
};

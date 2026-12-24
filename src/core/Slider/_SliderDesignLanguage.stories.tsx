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

const attribute = 'data-design-language';
const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute(attribute);
  else document.body.setAttribute(attribute, look);
};
const useLook = (look: string) => () => {
  const previous = document.body.getAttribute(attribute);
  setLook(look);
  return () => setLook(previous);
};
const part = (scope: HTMLElement, name: string) => scope.querySelector<HTMLElement>(`[data-slot="slider-${name}"]`)!;

const types = ['default', 'simple', 'primary'] as const;
const sizes = ['default', 'small'] as const;
const marks = [{ value: 20, label: '20' }, { value: 80, label: '80' }];

/** The empty attribute keeps the classic slider: every part, at rest, hovered, focused and disabled. */
export const ClassicSlider: Story = {
  beforeEach: useLook(''),
  render: (args) => (
    <div className="classic-slider-story" style={{ width: 250 }}>
      <style>{'.classic-slider-story * { transition: none !important; }'}</style>
      {types.flatMap((type) => sizes.map((size) => (
        <div key={`${type} ${size}`} data-testid={`${type} ${size}`} style={{ marginBlock: 40 }}>
          <Slider {...args} type={type} size={size} marks={marks} valueLabelDisplay="on" />
        </div>
      )))}
      <div data-testid="disabled"><Slider {...args} disabled /></div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = (scope: HTMLElement) =>
      [...scope.querySelectorAll<HTMLElement>('.vng-slider-container, [data-slot^="slider"]')].map((element) => {
        const css = getComputedStyle(element);
        return Object.fromEntries([...css].filter((name) => !name.startsWith('--')).map((name) => [name, css.getPropertyValue(name)]));
      });
    const expectClassic = async (scope: HTMLElement, state: string) => {
      const designLanguage = read(scope);
      setLook(null);
      const classic = read(scope);
      setLook('');
      await expect(designLanguage.length, state).toBeGreaterThan(3);
      await expect(designLanguage, state).toEqual(classic);
    };

    for (const type of types) {
      for (const size of sizes) {
        const name = `${type} ${size}`;
        const scope = canvas.getByTestId(name);
        const thumb = part(scope, 'thumb');
        const [track, knob] = size === 'small' ? ['4px', '24px'] : ['8px', '32px'];
        await expect(part(scope, 'rail'), name).toHaveStyle({ height: track });
        await expect(part(scope, 'track'), name).toHaveStyle({ height: track, borderRadius: '4px' });
        await expect(thumb, name).toHaveStyle({ width: knob, height: knob });
        await expectClassic(scope, `${name} at rest`);
        await userEvent.hover(thumb);
        await expect(thumb.matches(':hover'), name).toBe(true);
        await expectClassic(scope, `${name} hovered`);
        await userEvent.unhover(thumb);
        await userEvent.tab();
        await expect(within(scope).getByRole('slider'), name).toHaveFocus();
        await waitFor(() => expect(thumb, name).toHaveClass('Mui-focusVisible'));
        await expectClassic(scope, `${name} focused`);
      }
    }
    await expectClassic(canvas.getByTestId('disabled'), 'disabled');
  },
};

/** The default look has a thin track in the accent colour, a small outlined thumb and a focus ring. */
export const TrackThumbAndFocus: Story = {
  beforeEach: useLook('default'),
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
      <span data-testid="accent" style={{ color: 'var(--vgk-role-accent)', boxShadow: '0 0 0 4px var(--vgk-role-ring-color)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const range = canvas.getByTestId('default-range');
    const small = canvas.getByTestId('small-range');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    const thumb = part(range, 'thumb');
    await expect(part(range, 'track')).toHaveStyle({ height: '6px', borderWidth: '0px', backgroundColor: accent.color });
    await expect(part(range, 'rail')).toHaveStyle({ height: '6px', opacity: '1' });
    await expect(thumb).toHaveStyle({ width: '16px', height: '16px', backgroundImage: 'none' });
    await expect(part(small, 'track')).toHaveStyle({ height: '6px' });
    await expect(part(small, 'thumb')).toHaveStyle({ width: '16px', backgroundImage: 'none' });

    await userEvent.tab();
    await expect(within(range).getByRole('slider')).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(thumb).boxShadow).toBe(accent.boxShadow);
      expect(getComputedStyle(thumb).outlineStyle).toBe('solid');
    });
  },
};

export const PrimaryRailProjectFill: Story = {
  beforeEach: useLook('default'),
  render: (args) => (
    <div style={{ width: 250, '--fn-bg-hov-n-gl': '#14283c', '--fn-bg-var': '#79848f' } as CSSProperties}>
      <div data-testid="original-primary-rail"><Slider {...args} type="primary" /></div>
      <div data-testid="configured-primary-rail" style={{ '--vgk-slider-primary-rail-fill': 'var(--fn-bg-var)' } as CSSProperties}>
        <Slider {...args} type="primary" />
      </div>
      <div data-testid="primary-rail-without-tint" style={{ '--fn-bg-hov-n-gl': 'initial' } as CSSProperties}>
        <Slider {...args} type="primary" />
        <span data-testid="primary-tint-fill" style={{ backgroundColor: 'var(--vgk-role-tint)' }} />
      </div>
      <span data-testid="original-primary-fill" style={{ backgroundColor: 'color-mix(in srgb, var(--fn-bg-hov-n-gl) 15%, transparent)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const rail = (testId: string) => canvas.getByTestId(testId).querySelector<HTMLElement>('[data-slot="slider-rail"]')!;
    const original = getComputedStyle(canvas.getByTestId('original-primary-fill')).backgroundColor;
    const tint = getComputedStyle(canvas.getByTestId('primary-tint-fill')).backgroundColor;
    await expect(rail('original-primary-rail')).toHaveStyle({ backgroundColor: original });
    await expect(rail('configured-primary-rail')).toHaveStyle({ backgroundColor: 'rgb(121, 132, 143)' });
    await expect(rail('primary-rail-without-tint')).toHaveStyle({ backgroundColor: tint });
  },
};

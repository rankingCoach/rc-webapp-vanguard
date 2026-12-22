import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { CheckBox, type CheckBoxProps } from './CheckBox';

const meta = { title: 'Vanguard/CheckBox/Design Language', component: CheckBox } satisfies Meta<typeof CheckBox>;
export default meta;
type Story = StoryObj<typeof CheckBox>;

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

const states: Record<string, Partial<CheckBoxProps>> = {
  unchecked: {},
  checked: { defaultChecked: true },
  mixed: { defaultChecked: true, intermediate: true },
};
const variants = Object.entries(states).flatMap(([state, props]) =>
  (['large', 'small'] as const).flatMap((size) =>
    [false, true].map((disabled) => ({
      name: `${state} ${size}${disabled ? ' disabled' : ''}`,
      size,
      props: { ...props, _size: size, disabled },
    })),
  ),
);

const expectClassicCheckBox: Story['play'] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(canvasElement.querySelectorAll('.vanguard-checkbox path')).toHaveLength(variants.length));
  const read = (scope: HTMLElement) =>
    [scope, ...scope.querySelectorAll<HTMLElement>('*')].flatMap((element) => {
      const css = getComputedStyle(element);
      const part = element.getAttribute('class') ?? element.tagName;
      return [...css]
        .filter((name) => !name.startsWith('--'))
        .map((name) => `${part} ${name}: ${css.getPropertyValue(name)}`);
    });
  const expectClassic = async (scope: HTMLElement, state: string) => {
    const designLanguage = read(scope);
    setLook(null);
    const classic = read(scope);
    setLook('');
    await expect(designLanguage.length, state).toBeGreaterThan(0);
    // Only the differences reach `expect`: Storybook records every argument, and the full lists make the story slow.
    await expect(
      classic.filter((line, index) => line !== designLanguage[index]),
      state,
    ).toEqual([]);
  };

  for (const { name, size, props } of variants) {
    const scope = canvas.getByTestId(name);
    const square = scope.querySelector<HTMLElement>('.vanguard-checkbox')!;
    const side = size === 'small' ? '16px' : '20px';
    await expect(square, name).toHaveStyle({ width: side, height: side, borderRadius: '4px', borderWidth: '2px' });
    await expect(square.parentElement, name).toHaveStyle({ borderRadius: '6px' });
    await expectClassic(scope, `${name} at rest`);
    await userEvent.hover(square);
    await expect(scope.matches(':hover'), name).toBe(true);
    await expectClassic(scope, `${name} hovered`);
    await userEvent.unhover(square);
    if (props.disabled) continue;
    await userEvent.tab();
    const input = within(scope).getByRole('checkbox');
    await expect(input, name).toHaveFocus();
    await expect(input.matches(':focus-visible'), name).toBe(true);
    await expectClassic(scope, `${name} focused`);
  }
};

/** The empty attribute keeps the classic checkbox: every part, at rest, hovered, focused and disabled. */
export const ClassicCheckBox: Story = {
  beforeEach: useLook(''),
  render: () => (
    <div className="classic-checkbox-story">
      <style>{'.classic-checkbox-story * { transition: none !important; }'}</style>
      {variants.map(({ name, props }) => (
        <div key={name}>
          <CheckBox testId={name} label={name} {...props} />
        </div>
      ))}
    </div>
  ),
  play: expectClassicCheckBox,
};

export const ClassicCheckBoxDark: Story = { ...ClassicCheckBox, globals: { theme: 'dark' } };

/** The default look has a 16px box with a hairline border, the accent when checked and a focus ring. */
export const SizeAccentAndFocus: Story = {
  beforeEach: useLook('default'),
  render: () => (
    <>
      <div
        style={{ '--fn-bg-cta': 'initial', '--fn-bg-cta-hov': 'initial', '--fn-brd-gl': 'initial' } as CSSProperties}
      >
        <CheckBox testId="large" label="Large" defaultChecked />
        <CheckBox testId="small" label="Small" _size="small" />
        <span
          data-testid="unchecked-border"
          style={{
            color: 'color-mix(in oklab, var(--vgk-check-box-border-color), var(--fn-fg, var(--vgk-role-fg)) 55%)',
          }}
        />
      </div>
      <div style={{ '--fn-bg-cta': '#123456' } as CSSProperties}>
        <CheckBox testId="themed" label="Themed" defaultChecked />
      </div>
      <span data-testid="accent" style={{ color: 'var(--vgk-role-accent)', boxShadow: 'var(--vgk-role-ring)' }} />
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const square = (name: string) => canvas.getByTestId(name).querySelector<HTMLElement>('.vanguard-checkbox')!;
    const large = square('large');
    const accent = getComputedStyle(canvas.getByTestId('accent'));
    const border = getComputedStyle(canvas.getByTestId('unchecked-border')).color;
    await waitFor(() => {
      expect(large).toHaveStyle({ width: '16px', height: '16px', borderRadius: '4px', borderWidth: '1px' });
      expect(large).toHaveStyle({ backgroundColor: accent.color });
      expect(getComputedStyle(square('small')).borderTopColor).toBe(border);
    });
    await expect(large.parentElement).toHaveStyle({ borderRadius: '4px' });
    await expect(square('small')).toHaveStyle({ width: '16px', height: '16px' });
    await waitFor(() => expect(square('themed')).toHaveStyle({ backgroundColor: '#123456' }));

    await userEvent.tab();
    await expect(within(canvas.getByTestId('large')).getByRole('checkbox')).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(large).boxShadow).toBe(accent.boxShadow);
      expect(getComputedStyle(large).outlineStyle).toBe('solid');
    });
  },
};

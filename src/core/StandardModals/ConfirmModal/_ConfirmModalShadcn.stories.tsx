import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { ConfirmModal } from './ConfirmModal';

export default { title: 'Vanguard/Standard Modals/Shadcn Confirm Action', component: ConfirmModal };

const defaultLook = () => {
  const { body } = document;
  const previous = body.getAttribute('data-design-language');
  body.setAttribute('data-design-language', 'default');
  return () => {
    if (previous === null) body.removeAttribute('data-design-language');
    else body.setAttribute('data-design-language', previous);
  };
};

const render = () => (
  <div
    style={
      {
        '--e500': 'initial',
        '--e900': 'initial',
        '--fn-fg-on-dark': 'initial',
        '--button-primary-focus-outline-color': 'initial',
      } as CSSProperties
    }
  >
    <ConfirmModal close={() => {}} headerType="danger" title="Confirm" message="Confirm a destructive action" />
  </div>
);
const checkPaint = async (canvasElement: HTMLElement, dark: boolean) => {
  const action = within(canvasElement).getByRole('button', { name: 'Yes' });
  const label = action.querySelector<HTMLElement>('[data-slot="text"]')!;
  const fill = dark ? 'oklch(0.704 0.191 22.216 / 0.6)' : 'oklch(0.577 0.245 27.325)';
  await expect(getComputedStyle(action).backgroundColor).toBe(fill);
  await expect(getComputedStyle(label).color).toBe('oklch(1 0 0)');

  await userEvent.tab();
  action.focus();
  await expect(action.matches(':focus-visible')).toBe(true);
  await waitFor(() => {
    const style = getComputedStyle(action);
    expect(style.outlineWidth).toBe('3px');
    expect(style.borderTopColor).toBe(dark ? 'oklch(0.556 0 0)' : 'oklch(0.708 0 0)');
    expect(style.outlineColor).toBe(dark ? 'oklch(0.556 0 0 / 0.5)' : 'oklch(0.708 0 0 / 0.5)');
  });

  const probe = document.createElement('span');
  probe.style.color = `color-mix(in oklab, ${fill} 90%, transparent)`;
  action.append(probe);
  const hover = getComputedStyle(probe).color;
  probe.remove();
  await userEvent.hover(action);
  await waitFor(() => expect(getComputedStyle(action).backgroundColor).toBe(hover));
  await userEvent.unhover(action);
};

export const Light = {
  beforeEach: defaultLook,
  globals: { theme: 'light' },
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => checkPaint(canvasElement, false),
};
export const Dark = {
  beforeEach: defaultLook,
  globals: { theme: 'dark' },
  render,
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => checkPaint(canvasElement, true),
};

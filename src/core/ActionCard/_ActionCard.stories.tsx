import { userEvent } from '@test-utils/storybook-browser-events';
import { expectFocusOutlineInEveryLook, readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, fn, within } from 'storybook/test';
import { SbDecorator } from "@test-utils/get-storybook-decorator";
import { ActionCard } from "./ActionCard";
import { ActionCardInfo } from "./ActionCardInfo/ActionCardInfo";
import { Story } from "./stories/_ActionCard.default.tsx";
import { Default as _Default } from "./stories/Default.story";
import { WithActions as _WithActions } from "./stories/WithActions.story";
import { Transparent as _Transparent } from "./stories/Transparent.story";
import { WithTestId as _WithTestId } from "./stories/WithTestId.story";
import { WithId as _WithId } from "./stories/WithId.story";
import { WithCardBodyStyle as _WithCardBodyStyle } from "./stories/WithCardBodyStyle.story";
import { WithInnerRef as _WithInnerRef } from "./stories/WithInnerRef.story";

export const Default: Story = { ..._Default };
export const WithActions: Story = { ..._WithActions };
export const Transparent: Story = { ..._Transparent };
export const WithTestId: Story = { ..._WithTestId };
export const WithId: Story = { ..._WithId };
export const WithCardBodyStyle: Story = { ..._WithCardBodyStyle };
export const WithInnerRef: Story = { ..._WithInnerRef };

export default {
  ...SbDecorator({
    title: "vanguard/ActionCard",
    component: ActionCard,
  }),
};
export const HostlessPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <div style={{ width: 400 }}>
      <ActionCard actions={[
        { label: 'Enabled action', cta: fn() },
        { label: 'Disabled action', cta: fn(), disabled: true },
        { label: 'Loading action', cta: fn(), loading: true },
      ]}>Ordinary card</ActionCard>
      <ActionCard transparent>Translucent card</ActionCard>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [regular, translucent] = canvasElement.querySelectorAll('[data-slot="action-card"]');
    const actions = regular.querySelector('[data-slot="action-card-actions"]')!;
    const [enabled, disabled] = actions.querySelectorAll<HTMLElement>('[data-slot="action-card-action"]');
    const spinner = actions.querySelector('[data-slot="action-card-action-loader"]')!;
    enabled.style.transition = 'none';
    disabled.style.transition = 'none';
    await userEvent.unhover(enabled);
    const read = () => ({
      regular: getComputedStyle(regular).backgroundColor,
      translucent: getComputedStyle(translucent).backgroundColor,
      enabled: getComputedStyle(enabled).backgroundColor,
      disabled: getComputedStyle(disabled).backgroundColor,
      divider: getComputedStyle(actions).boxShadow,
      spinner: getComputedStyle(spinner, '::before').backgroundImage,
    });
    const rest = readPresetStyles(read);
    await userEvent.hover(enabled);
    const hover = readPresetStyles(read);
    for (const scheme of ['defaultLookLight', 'defaultLookDark'] as const) {
      expect(rest[scheme].regular).not.toBe('rgba(0, 0, 0, 0)');
      expect(rest[scheme].translucent).not.toBe('rgba(0, 0, 0, 0)');
      expect(rest[scheme].translucent).not.toBe(rest[scheme].regular);
      expect(rest[scheme].enabled).toBe(rest[scheme].regular);
      expect(rest[scheme].disabled).toBe(rest[scheme].regular);
      expect(rest[scheme].divider).not.toBe('none');
      expect(rest[scheme].spinner).toContain('conic-gradient(');
      expect(hover[scheme].enabled).not.toBe('rgba(0, 0, 0, 0)');
      expect(hover[scheme].enabled).not.toBe(rest[scheme].enabled);
    }
    expect(rest.defaultLookLight.regular).not.toBe(rest.defaultLookDark.regular);
  },
};

export const HostlessStatusInk: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ActionCardInfo text="Review this ad" />
      <ActionCardInfo adGroupNotRunning />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const warning = canvas.getByText('Review this ad');
    const active = canvas.getByText('This ad is active but not running while the campaign is paused.');
    const ink = readPresetStyles(() => [getComputedStyle(warning).color, getComputedStyle(active).color]);
    expect(ink.defaultLookLight).toEqual(['oklch(0.577 0.245 27.325)', 'rgb(19, 122, 42)']);
    expect(ink.defaultLookDark).toEqual(['oklch(0.704 0.191 22.216)', 'rgb(54, 195, 79)']);
  },
};

const inspect = fn();
const unavailable = fn();

export const KeyboardCardActions: Story = {
  beforeEach: () => {
    inspect.mockClear();
    unavailable.mockClear();
    return withoutStorybookTheme();
  },
  render: () => (
    <>
      <button type="button">Before card</button>
      <ActionCard actions={[
        { label: 'Unavailable action', cta: unavailable, disabled: true },
        { label: 'Inspect', cta: inspect },
      ]}>Ordinary card</ActionCard>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const action = canvas.getByText('Inspect').closest<HTMLElement>('[data-slot="action-card-action"]')!;
    canvas.getByRole('button', { name: 'Before card' }).focus();
    await userEvent.tab();
    expectFocusOutlineInEveryLook(action);
    expect(canvas.getByRole('button', { name: 'Inspect' })).toBe(action);
    expect(canvas.getByRole('button', { name: 'Unavailable action' })).toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Enter}');
    expect(inspect).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(' ');
    expect(inspect).toHaveBeenCalledTimes(2);
    expect(unavailable).not.toHaveBeenCalled();
  },
};

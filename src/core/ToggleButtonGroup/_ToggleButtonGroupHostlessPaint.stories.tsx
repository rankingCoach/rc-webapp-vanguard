import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, waitFor, within } from 'storybook/test';
import { Icon } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { ToggleButton } from '../ToggleButton/ToggleButton';
import { ToggleButtonGroup } from './ToggleButtonGroup';

const meta = { title: 'Vanguard/ToggleButtonGroup/Hostless paint', component: ToggleButtonGroup } satisfies Meta<typeof ToggleButtonGroup>;
export default meta;
type Story = StoryObj<typeof ToggleButtonGroup>;

export const JoinedInkAndEdges: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ToggleButtonGroup aria-label="Alignment" exclusive value="left">
      <ToggleButton value="left" aria-label="Align left"><Icon>{IconNames.arrowLeft}</Icon></ToggleButton>
      <ToggleButton value="right" aria-label="Align right"><Icon hoverColor="#123456">{IconNames.arrowRight}</Icon></ToggleButton>
      <ToggleButton value="justify" disabled>Justify</ToggleButton>
    </ToggleButtonGroup>
  ),
  play: async ({ canvasElement }) => {
    const view = within(canvasElement);
    const active = view.getByRole('button', { name: 'Align left' });
    const inactive = view.getByRole('button', { name: 'Align right' });
    const disabled = view.getByRole('button', { name: 'Justify' });
    const glyphs = () => [active, inactive].map((button) => button.querySelector('svg path'));
    await waitFor(() => expect(glyphs().every(Boolean)).toBe(true));
    await expect(disabled).toBeDisabled();
    const styles = readPresetStyles(() => ({
      active: getComputedStyle(glyphs()[0]!).fill,
      inactive: getComputedStyle(glyphs()[1]!).fill,
      disabled: getComputedStyle(disabled).color,
      edge: getComputedStyle(active).borderTopColor,
    }));
    expect(styles.designLanguageLight).toEqual(styles.designLanguageDark);
    expect(styles.defaultLookLight).toEqual({
      active: 'oklch(0.205 0 0)',
      inactive: 'oklch(0.145 0 0)',
      disabled: 'oklch(0.556 0 0)',
      edge: 'oklch(0.922 0 0)',
    });
    expect(styles.defaultLookDark).toEqual({
      active: 'oklch(0.985 0 0)',
      inactive: 'oklch(0.985 0 0)',
      disabled: 'oklch(0.708 0 0)',
      edge: 'oklch(1 0 0 / 0.15)',
    });

    await userEvent.hover(inactive.querySelector('svg')!);
    const hoverInk = readPresetStyles(() => getComputedStyle(glyphs()[1]!).fill);
    expect(hoverInk.defaultLookLight).toBe('rgb(18, 52, 86)');
    expect(hoverInk.defaultLookDark).toBe('rgb(18, 52, 86)');
  },
};

export const CompactSegmentedItems: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ToggleButtonGroup aria-label="Period" exclusive variant="segmented" value="days">
        <ToggleButton value="days">Days</ToggleButton>
        <ToggleButton value="weeks">Weeks</ToggleButton>
      </ToggleButtonGroup>
      <ToggleButtonGroup aria-label="Large period" exclusive variant="segmented" segmentedSize="large" value="months">
        <ToggleButton value="months">Months</ToggleButton>
      </ToggleButtonGroup>
    </>
  ),
  play: ({ canvasElement }) => {
    const view = within(canvasElement);
    const compact = view.getByRole('button', { name: 'Days' });
    const large = view.getByRole('button', { name: 'Months' });
    const styles = readPresetStyles(() => [compact, large].map((button) => {
      const css = getComputedStyle(button);
      return [css.height, css.fontSize, css.lineHeight];
    }));
    const baseline = [['28px', '12px', '16px'], ['44px', '16px', '20px']];
    expect(styles.designLanguageLight).toEqual(baseline);
    expect(styles.designLanguageDark).toEqual(baseline);
    const defaults = [['36px', '14px', '20px'], baseline[1]];
    expect(styles.defaultLookLight).toEqual(defaults);
    expect(styles.defaultLookDark).toEqual(defaults);
  },
};

export const SegmentedVariantDebtPaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <ToggleButtonGroup aria-label="Saved format" exclusive variant="segmented" value="saved">
        <ToggleButton value="available">Available</ToggleButton>
        <ToggleButton value="locked" disabled>Locked</ToggleButton>
        <ToggleButton value="saved" disabled>Saved</ToggleButton>
      </ToggleButtonGroup>
      <ToggleButtonGroup aria-label="Active format" exclusive variant="segmented" value="active">
        <ToggleButton value="active">Active</ToggleButton>
      </ToggleButtonGroup>
    </>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const item of canvas.getAllByRole('button')) item.style.transition = 'none';
    const button = (name: string) => canvas.getByRole('button', { name });
    const available = button('Available');
    await userEvent.tab();
    await expect(available).toHaveFocus();
    await expect(available).toHaveClass('Mui-focusVisible');
    await expect(button('Saved')).toBeDisabled();
    await expect(button('Saved')).toHaveAttribute('aria-pressed', 'true');
    const paint = readPresetStyles(() => {
      const focused = getComputedStyle(available);
      const saved = getComputedStyle(button('Saved'));
      const active = getComputedStyle(button('Active'));
      return {
        focus: [focused.outlineWidth, focused.outlineStyle, focused.boxShadow !== 'none'],
        available: focused.color,
        locked: getComputedStyle(button('Locked')).color,
        saved: [saved.color, saved.backgroundColor, saved.backgroundImage],
        active: [active.color, active.backgroundColor],
      };
    });

    expect({ light: paint.defaultLookLight, dark: paint.defaultLookDark }).toEqual({
      light: {
        focus: ['2px', 'solid', true],
        available: 'oklch(0.145 0 0)',
        locked: 'oklch(0.556 0 0)',
        saved: ['oklch(0.556 0 0)', 'oklch(1 0 0)', 'linear-gradient(oklch(0.97 0 0), oklch(0.97 0 0)), none'],
        active: ['oklch(0.205 0 0)', 'oklch(0.97 0 0)'],
      },
      dark: {
        focus: ['2px', 'solid', true],
        available: 'oklch(0.985 0 0)',
        locked: 'oklch(0.708 0 0)',
        saved: ['oklch(0.708 0 0)', 'oklch(0.205 0 0)', 'linear-gradient(oklch(0.269 0 0), oklch(0.269 0 0)), none'],
        active: ['oklch(0.985 0 0)', 'oklch(0.269 0 0)'],
      },
    });
  },
};

export const OutlineStatePaint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ToggleButtonGroup aria-label="Outline formatting" value={['pressed']}>
      <ToggleButton value="plain">Plain</ToggleButton>
      <ToggleButton value="invalid" aria-invalid="true">Invalid</ToggleButton>
      <ToggleButton value="blocked" disabled>Blocked</ToggleButton>
      <ToggleButton value="pressed" disabled>Pressed and blocked</ToggleButton>
    </ToggleButtonGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const group = canvas.getByRole('group');
    const [plain, invalid, blocked, pressed] = within(group).getAllByRole('button');
    for (const button of [plain, invalid, blocked, pressed]) button.style.transition = 'none';
    const computed = readPresetStyles(() => {
      const start = getComputedStyle(plain);
      const end = getComputedStyle(pressed);
      return {
        corners: [start.borderTopLeftRadius, start.borderTopRightRadius, end.borderTopLeftRadius, end.borderTopRightRadius],
        shadow: getComputedStyle(group).boxShadow,
        edge: start.borderTopColor,
        invalid: getComputedStyle(invalid).borderTopColor,
        disabled: [getComputedStyle(blocked).opacity, end.opacity],
        pressed: end.backgroundColor,
      };
    });
    expect.soft(computed.defaultLookLight).toEqual({
      corners: ['8px', '0px', '0px', '8px'], shadow: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px',
      edge: 'oklch(0.922 0 0)', invalid: 'oklch(0.577 0.245 27.325)', disabled: ['0.5', '0.5'],
      pressed: 'oklch(0.97 0 0)',
    });
    expect.soft(computed.defaultLookDark).toEqual({
      corners: ['8px', '0px', '0px', '8px'], shadow: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px',
      edge: 'oklch(1 0 0 / 0.15)', invalid: 'oklch(0.704 0.191 22.216)', disabled: ['0.5', '0.5'],
      pressed: 'oklch(0.269 0 0)',
    });

    await userEvent.hover(plain);
    const hover = readPresetStyles(() => getComputedStyle(plain).backgroundColor);
    expect.soft(hover.defaultLookLight).toBe('oklch(0.97 0 0)');
    expect.soft(hover.defaultLookDark).toBe('oklch(0.269 0 0)');
    await userEvent.unhover(plain);
    await userEvent.tab();
    expect(plain).toHaveFocus();
    const focus = readPresetStyles(() => {
      const css = getComputedStyle(plain);
      return [css.borderTopColor, css.boxShadow, css.outlineStyle];
    });
    expect.soft(focus.defaultLookLight).toEqual(['oklch(0.708 0 0)', 'oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px', 'solid']);
    expect.soft(focus.defaultLookDark).toEqual(['oklch(0.556 0 0)', 'oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px', 'solid']);

    await userEvent.keyboard('[ArrowRight]');
    expect(invalid).toHaveFocus();
    expect(invalid.matches(':focus-visible')).toBe(true);
    const invalidFocus = readPresetStyles(() => {
      const css = getComputedStyle(invalid);
      return [css.borderTopColor, css.boxShadow, css.outlineStyle];
    });
    expect.soft(invalidFocus.defaultLookLight).toEqual(['oklch(0.577 0.245 27.325)', 'oklch(0.577 0.245 27.325 / 0.2) 0px 0px 0px 3px', 'solid']);
    expect.soft(invalidFocus.defaultLookDark).toEqual(['oklch(0.704 0.191 22.216)', 'oklch(0.704 0.191 22.216 / 0.4) 0px 0px 0px 3px', 'solid']);

    group.style.setProperty('--fn-brd-gl', 'rgb(81, 92, 103)');
    group.style.setProperty('--buttons-border-radius', '11px');
    group.style.setProperty('--button-default-hover-background-color', 'rgb(128, 139, 150)');
    try {
      await userEvent.hover(plain);
      const brand = readPresetStyles(() => {
        const css = getComputedStyle(plain);
        return [css.borderTopColor, css.borderTopLeftRadius, css.backgroundColor];
      });
      const expected = ['rgb(81, 92, 103)', '11px', 'rgb(128, 139, 150)'];
      expect.soft(brand.defaultLookLight).toEqual(expected);
      expect(brand.defaultLookDark).toEqual(expected);
    } finally {
      group.style.removeProperty('--fn-brd-gl');
      group.style.removeProperty('--buttons-border-radius');
      group.style.removeProperty('--button-default-hover-background-color');
    }
  },
};

export const SegmentedInvalidAndDisabled: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ToggleButtonGroup aria-label="Segmented formatting" variant="segmented" value={['pressed']}>
      <ToggleButton value="invalid" aria-invalid="true">Invalid</ToggleButton>
      <ToggleButton value="blocked" disabled>Blocked</ToggleButton>
      <ToggleButton value="pressed" disabled>Pressed and blocked</ToggleButton>
    </ToggleButtonGroup>
  ),
  play: async ({ canvasElement }) => {
    const [invalid, blocked, pressed] = within(canvasElement).getAllByRole('button');
    for (const button of [invalid, blocked, pressed]) button.style.transition = 'none';
    await userEvent.tab();
    expect(invalid).toHaveFocus();
    expect(invalid.matches(':focus-visible')).toBe(true);
    const paint = readPresetStyles(() => {
      const focused = getComputedStyle(invalid);
      const selected = getComputedStyle(pressed);
      return {
        ring: [focused.boxShadow, focused.outlineStyle],
        disabled: [getComputedStyle(blocked).opacity, selected.opacity],
        pressed: selected.backgroundImage,
      };
    });
    expect.soft(paint.defaultLookLight).toEqual({
      ring: ['oklch(0.577 0.245 27.325 / 0.2) 0px 0px 0px 3px', 'solid'],
      disabled: ['0.5', '0.5'], pressed: 'linear-gradient(oklch(0.97 0 0), oklch(0.97 0 0)), none',
    });
    expect(paint.defaultLookDark).toEqual({
      ring: ['oklch(0.704 0.191 22.216 / 0.4) 0px 0px 0px 3px', 'solid'],
      disabled: ['0.5', '0.5'], pressed: 'linear-gradient(oklch(0.269 0 0), oklch(0.269 0 0)), none',
    });
  },
};

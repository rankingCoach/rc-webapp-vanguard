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
    expect(styles.shadcnLight).toEqual({
      active: 'oklch(0.205 0 0)',
      inactive: 'oklch(0.145 0 0)',
      disabled: 'oklch(0.556 0 0)',
      edge: 'oklch(0.922 0 0)',
    });
    expect(styles.shadcnDark).toEqual({
      active: 'oklch(0.985 0 0)',
      inactive: 'oklch(0.985 0 0)',
      disabled: 'oklch(0.708 0 0)',
      edge: 'oklch(1 0 0 / 0.1)',
    });

    await userEvent.hover(inactive.querySelector('svg')!);
    const hoverInk = readPresetStyles(() => getComputedStyle(glyphs()[1]!).fill);
    expect(hoverInk.shadcnLight).toBe('rgb(18, 52, 86)');
    expect(hoverInk.shadcnDark).toBe('rgb(18, 52, 86)');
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
    expect(styles.shadcnLight).toEqual(defaults);
    expect(styles.shadcnDark).toEqual(defaults);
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

    expect({ light: paint.shadcnLight, dark: paint.shadcnDark }).toEqual({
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

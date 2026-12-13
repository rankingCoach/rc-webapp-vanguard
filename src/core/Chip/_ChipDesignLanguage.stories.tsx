import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Chip } from './Chip';

const meta = { title: 'Vanguard/Chip/Design Language', component: Chip, args: { label: 'Chip' } } satisfies Meta<typeof Chip>;
export default meta;
type Story = StoryObj<typeof meta>;

export const DisplayAndClickable: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => (
    <div style={{
      '--fn-bg-var': 'initial',
      '--fn-brd-gl': 'initial',
      '--button-muted-background-color': 'initial',
      '--button-muted-hover-background-color': 'initial',
    } as CSSProperties}>
      <Chip testId="display" label="Display" variant="outlined" />
      <Chip testId="action" label="Action" onClick={() => undefined} />
      <span data-testid="display-fill" style={{ backgroundColor: 'var(--dl-tint)' }} />
      <span data-testid="control-fill" style={{ backgroundColor: 'var(--dl-control-fill)' }} />
      <span data-testid="hover-fill" style={{ backgroundColor: 'var(--dl-control-fill-hov)' }} />
      <span data-testid="ring" style={{ boxShadow: 'var(--dl-ring)' }} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const color = (id: string) => getComputedStyle(canvas.getByTestId(id)).backgroundColor;
    const action = canvas.getByRole('button', { name: 'Action' });
    const display = getComputedStyle(canvas.getByTestId('display'));
    await expect(display.borderRadius).toBe('999px');
    await expect(display.borderTopColor).toBe('rgba(0, 0, 0, 0)');
    await expect(color('display')).toBe(color('display-fill'));
    await expect(color('action')).toBe(color('control-fill'));
    await userEvent.hover(action);
    await waitFor(() => expect(color('action')).toBe(color('hover-fill')));
    await userEvent.tab();
    await expect(action).toHaveFocus();
    await waitFor(() => {
      expect(getComputedStyle(action).boxShadow).toBe(getComputedStyle(canvas.getByTestId('ring')).boxShadow);
      expect(getComputedStyle(action).outlineStyle).toBe('solid');
    });
  },
};

export const PresetBadgeMetrics: Story = {
  render: () => (
    <>
      <div style={{ '--fn-brd-gl': 'initial' } as CSSProperties}>
        <Chip testId="preset-display" label="Display" variant="outlined" />
        <Chip testId="preset-small" label="Small" size="small" />
      </div>
      <div style={{ '--fn-brd-gl': '#123456' } as CSSProperties}>
        <Chip testId="preset-themed" label="Themed" variant="outlined" />
      </div>
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const medium = canvas.getByTestId('preset-display');
    const label = canvas.getByText('Display');
    const small = canvas.getByTestId('preset-small');
    const themed = canvas.getByTestId('preset-themed');
    const metrics = () => {
      const chip = getComputedStyle(medium);
      const text = getComputedStyle(label);
      return {
        sizes: [chip.height, getComputedStyle(small).height],
        label: [text.fontSize, text.lineHeight, text.fontWeight],
        outline: [chip.borderTopWidth, chip.borderTopColor],
        themedOutline: getComputedStyle(themed).borderTopColor,
      };
    };
    const designLanguage = {
      sizes: ['32px', '24px'],
      label: ['13px', '19.5px', '400'],
      outline: ['1px', 'rgba(0, 0, 0, 0)'],
      themedOutline: 'rgb(18, 52, 86)',
    };
    const defaultLook = {
      sizes: ['22px', '20px'],
      label: ['12px', '16px', '500'],
      themedOutline: 'rgb(18, 52, 86)',
    };
    expect(readPresetStyles(metrics)).toEqual({
      designLanguageLight: designLanguage,
      designLanguageDark: designLanguage,
      defaultLookLight: { ...defaultLook, outline: ['1px', 'oklch(0.922 0 0)'] },
      defaultLookDark: { ...defaultLook, outline: ['1px', 'oklch(1 0 0 / 0.1)'] },
    });
  },
};

export const HostlessBadgeEdges: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <>
      <Chip label="Filled" variant="filled" />
      <Chip label="Outlined" variant="outlined" />
      <Chip label="Small filled" variant="filled" size="small" />
    </>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const read = () => ['Filled', 'Outlined', 'Small filled'].map((title) => {
      const label = canvas.getByText(title);
      const chip = getComputedStyle(label.closest('[data-slot="chip"]')!);
      return [getComputedStyle(label).padding, chip.borderTopWidth, chip.borderTopStyle];
    });
    const legacy = [['0px 12px', '0px', 'none'], ['0px 11px', '1px', 'solid'], ['0px 8px', '0px', 'none']];
    const defaultLook = Array(3).fill(['0px 8px', '1px', 'solid']);
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: legacy, designLanguageDark: legacy,
      defaultLookLight: defaultLook, defaultLookDark: defaultLook,
    });
  },
};

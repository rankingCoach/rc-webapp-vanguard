import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent } from '@test-utils/storybook-browser-events';
import {
  expectClassicPaint,
  readPresetStyles,
  useLook,
  withoutStorybookTheme,
} from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { Icon } from '../Icon/Icon';
import { IconNames } from '../Icon/IconNames';
import { ToggleButton } from '../ToggleButton/ToggleButton';
import { ToggleButtonGroup } from './ToggleButtonGroup';

const meta = { title: 'Vanguard/ToggleButtonGroup/Design Language', component: ToggleButtonGroup } satisfies Meta<
  typeof ToggleButtonGroup
>;
export default meta;
type Story = StoryObj<typeof ToggleButtonGroup>;

const shapes = {
  Default: {},
  Rounded: { rounded: true },
  Large: { segmentedSize: 'large' },
  'Rounded and large': { rounded: true, segmentedSize: 'large' },
} as const;
const shapeNames = Object.keys(shapes);

// Nothing reads these knobs under the empty attribute any more, but a host can: each one is the classic value there.
const trackKnobs: CSSProperties = {
  padding: 'var(--vgk-toggle-button-group-track-padding, 2px)',
  backgroundColor: 'var(--vgk-toggle-button-group-track-fill, transparent)',
  boxShadow: 'var(--vgk-toggle-button-group-track-shadow, none)',
  backdropFilter: 'var(--vgk-toggle-button-group-track-blur, none)',
  borderRadius: 'var(--vgk-toggle-button-group-track-radius, 6px)',
};
const itemKnobs: CSSProperties = {
  backgroundColor: 'var(--vgk-toggle-button-group-selected-fill, transparent)',
  borderRadius: 'var(--vgk-toggle-button-group-item-radius, 4px)',
  boxShadow: 'var(--vgk-toggle-button-group-focus-ring, none)',
  color: 'var(--vgk-toggle-button-group-selected-ink, light-dark(#263349, #f6f9fc))',
  fontWeight: 'var(--vgk-toggle-button-group-selected-weight, 500)',
  outline: '1px solid var(--vgk-toggle-button-group-hover-fill, transparent)',
};

/** The empty attribute keeps the classic segmented control: track and items, at rest, hovered, pressed, disabled and focused. */
export const DesignLanguage: Story = {
  beforeEach: useLook(''),
  globals: { theme: 'light' },
  render: () => (
    <div className="classic-segmented-story" style={{ display: 'grid', gap: 12, justifyItems: 'start' }}>
      <style>{'.classic-segmented-story * { transition: none !important; animation: none !important; }'}</style>
      {Object.entries(shapes).map(([name, props]) => (
        <ToggleButtonGroup key={name} variant="segmented" exclusive value="days" aria-label={name} {...props}>
          <ToggleButton value="days">Days</ToggleButton>
          <ToggleButton value="weeks">Weeks</ToggleButton>
          <ToggleButton value="info" aria-label="Info">
            <Icon>{IconNames.info}</Icon>
          </ToggleButton>
          <ToggleButton value="years" disabled>
            Years
          </ToggleButton>
        </ToggleButtonGroup>
      ))}
      <ToggleButtonGroup variant="segmented" exclusive value="locked" aria-label="Locked">
        <ToggleButton value="free">Free</ToggleButton>
        <ToggleButton value="locked" disabled>
          Locked
        </ToggleButton>
      </ToggleButtonGroup>
      <div data-testid="knobs">
        <span style={trackKnobs}>Track</span>
        <span style={itemKnobs}>Item</span>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const story = canvasElement.querySelector<HTMLElement>('.classic-segmented-story')!;
    const group = (name: string) => canvas.getByRole('group', { name });
    // The icons load on demand, slowly on a busy machine.
    await waitFor(() => expect(story.querySelectorAll('svg')).toHaveLength(shapeNames.length), { timeout: 10_000 });

    for (const name of shapeNames) {
      const large = name.includes('arge');
      const rounded = name.includes('ounded');
      const days = within(group(name)).getByRole('button', { name: 'Days' });
      await expect(group(name), name).toHaveStyle({
        padding: '2px',
        borderRadius: rounded ? '999px' : '6px',
        boxShadow: 'none',
      });
      await expect(group(name).getBoundingClientRect().height, name).toBe(large ? 48 : 32);
      await expect(days, name).toHaveStyle({ borderRadius: rounded ? '999px' : '4px', fontWeight: '500' });
    }
    await expectClassicPaint(story, 'at rest');

    for (const name of shapeNames) {
      for (const item of ['Days', 'Weeks', 'Info']) {
        const button = within(group(name)).getByRole('button', { name: item });
        await userEvent.hover(button);
        await expect(button.matches(':hover'), `${name}, ${item}`).toBe(true);
        await expectClassicPaint(group(name), `${name}, ${item} hovered`);
        await userEvent.unhover(button);
      }
    }

    // The focus ripple stays in the focused item, but leaves the previous one on a timer, so only the focused item is compared.
    for (const name of shapeNames) {
      for (const item of ['Days', 'Weeks', 'Info']) {
        const button = within(group(name)).getByRole('button', { name: item });
        await userEvent.tab();
        await expect(button).toHaveFocus();
        await expect(button).toHaveClass('Mui-focusVisible');
        await waitFor(() => expect(button.querySelector('.MuiTouchRipple-root > *')).not.toBeNull());
        await expectClassicPaint(button, `${name}, ${item} focused`);
      }
    }
  },
};

export const DesignLanguageDark: Story = { ...DesignLanguage, globals: { theme: 'dark' } };

/** Without a host theme Classic has no colours of its own; the design language used to add its glass and tints there. */
export const DesignLanguageHostless: Story = {
  ...DesignLanguage,
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const restoreLook = useLook('')();
    return () => {
      restoreLook();
      restoreTheme();
    };
  },
};

export const DesignLanguageHostlessDark: Story = { ...DesignLanguageHostless, globals: { theme: 'dark' } };

/** Only the default look restyles the track, the pressed item, the hover and the focus ring. */
export const SegmentedDefaultLook: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ToggleButtonGroup variant="segmented" exclusive value="days" aria-label="Period">
      <ToggleButton value="days">Days</ToggleButton>
      <ToggleButton value="weeks">Weeks</ToggleButton>
    </ToggleButtonGroup>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const track = canvas.getByRole('group');
    const [days, weeks] = canvas.getAllByRole('button');
    for (const button of [days, weeks]) button.style.transition = 'none';
    const inDefaultLook = <T,>(read: () => T) => {
      const { defaultLookLight: light, defaultLookDark: dark } = readPresetStyles(read);
      return { light, dark };
    };

    const rest = inDefaultLook(() => {
      const [box, pressed] = [getComputedStyle(track), getComputedStyle(days)];
      return {
        track: [box.padding, box.borderRadius, box.backgroundColor, box.boxShadow, box.backdropFilter],
        pressed: [pressed.borderRadius, pressed.backgroundColor, pressed.color, pressed.fontWeight],
        label: getComputedStyle(weeks).color,
      };
    });
    const box = ['0px', '8px', 'rgba(0, 0, 0, 0)', 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px', 'none'];
    await expect(rest).toEqual({
      light: { track: box, pressed: ['8px', 'oklch(0.97 0 0)', 'oklch(0.205 0 0)', '500'], label: 'oklch(0.145 0 0)' },
      dark: { track: box, pressed: ['8px', 'oklch(0.269 0 0)', 'oklch(0.985 0 0)', '500'], label: 'oklch(0.985 0 0)' },
    });

    await userEvent.hover(weeks);
    const hover = inDefaultLook(() => [getComputedStyle(weeks).backgroundColor, getComputedStyle(weeks).color]);
    await expect(hover).toEqual({
      light: ['oklch(0.97 0 0)', 'oklch(0.556 0 0)'],
      dark: ['oklch(0.269 0 0)', 'oklch(0.708 0 0)'],
    });
    await userEvent.unhover(weeks);

    await userEvent.tab();
    await expect(days).toHaveFocus();
    await expect(days).toHaveClass('Mui-focusVisible');
    const focus = inDefaultLook(() => [getComputedStyle(days).boxShadow, getComputedStyle(days).outlineStyle]);
    await expect(focus).toEqual({
      light: ['oklch(0.708 0 0 / 0.5) 0px 0px 0px 3px', 'solid'],
      dark: ['oklch(0.556 0 0 / 0.5) 0px 0px 0px 3px', 'solid'],
    });
  },
};

export const HostlessDefaultFootprint: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <ToggleButtonGroup aria-label="Footprint" value="days" exclusive>
      <ToggleButton value="days">Days</ToggleButton>
      <ToggleButton value="weeks">Weeks</ToggleButton>
    </ToggleButtonGroup>
  ),
  play: ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const [active, inactive] = canvas.getAllByRole('button');
    const read = () =>
      [active, inactive].map((button) => {
        const css = getComputedStyle(button);
        return [css.height, css.lineHeight, css.backgroundColor];
      });
    const original = [
      ['48.5px', '24.5px', 'rgba(0, 0, 0, 0.08)'],
      ['48.5px', '24.5px', 'rgba(0, 0, 0, 0)'],
    ];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: original,
      designLanguageDark: original,
      defaultLookLight: [
        ['36px', '20px', 'oklch(0.97 0 0)'],
        ['36px', '20px', 'rgba(0, 0, 0, 0)'],
      ],
      defaultLookDark: [
        ['36px', '20px', 'oklch(0.269 0 0)'],
        ['36px', '20px', 'rgba(0, 0, 0, 0)'],
      ],
    });
  },
};

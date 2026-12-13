import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import type { CSSProperties } from 'react';
import { expect, within } from 'storybook/test';
import { ToggleButton } from './ToggleButton';

export default { title: 'Vanguard/ToggleButton/Standalone', beforeEach: withoutStorybookTheme };

export const PresetPaint = {
  render: () => (
    <div style={{ display: 'flex', gap: 12 }}>
      <ToggleButton value="regular">Regular</ToggleButton>
      <ToggleButton value="pressed" pressed>
        Pressed
      </ToggleButton>
      <ToggleButton value="invalid" aria-invalid="true">
        Invalid
      </ToggleButton>
      <ToggleButton value="disabled" disabled>
        Disabled
      </ToggleButton>
      <div
        style={
          {
            '--buttons-border-radius': '5px',
            '--button-default-hover-background-color': '#123456',
            '--button-muted-inverted-on-dark-background-color': '#abcdef',
            '--e500': '#aa3300',
          } as CSSProperties
        }
      >
        <ToggleButton value="hosted" aria-invalid="true">
          Hosted
        </ToggleButton>
        <ToggleButton value="hosted-pressed" pressed>
          Hosted pressed
        </ToggleButton>
      </div>
    </div>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const regular = canvas.getByRole('button', { name: 'Regular' });
    const pressed = canvas.getByRole('button', { name: 'Pressed' });
    const invalid = canvas.getByRole('button', { name: 'Invalid' });
    const disabled = canvas.getByRole('button', { name: 'Disabled' });
    const hosted = canvas.getByRole('button', { name: 'Hosted' });
    const hostedPressed = canvas.getByRole('button', { name: 'Hosted pressed' });
    await userEvent.hover(regular);

    const states = readPresetStyles(() => {
      const style = getComputedStyle(regular);
      const disabledStyle = getComputedStyle(disabled);
      return {
        height: regular.getBoundingClientRect().height,
        radius: style.borderRadius,
        hover: style.backgroundColor,
        pressed: getComputedStyle(pressed).backgroundColor,
        invalid: getComputedStyle(invalid).borderTopColor,
        disabled: [disabledStyle.opacity, disabledStyle.pointerEvents],
      };
    });
    expect.soft(states.defaultLookLight).toEqual({
      height: 36,
      radius: '8px',
      hover: 'oklch(0.97 0 0)',
      pressed: 'oklch(0.97 0 0)',
      invalid: 'oklch(0.577 0.245 27.325)',
      disabled: ['0.5', 'auto'],
    });
    expect.soft(states.defaultLookDark).toEqual({
      height: 36,
      radius: '8px',
      hover: 'oklch(0.269 0 0)',
      pressed: 'oklch(0.269 0 0)',
      invalid: 'oklch(0.704 0.191 22.216)',
      disabled: ['0.5', 'auto'],
    });
    expect(states.designLanguageLight).toEqual(states.designLanguageDark);
    await expect(disabled).toBeDisabled();

    await userEvent.hover(hosted);
    const host = readPresetStyles(() => ({
      radius: getComputedStyle(hosted).borderRadius,
      hover: getComputedStyle(hosted).backgroundColor,
      pressed: getComputedStyle(hostedPressed).backgroundColor,
      invalid: getComputedStyle(hosted).borderTopColor,
    }));
    expect(host.defaultLookLight).toEqual({
      radius: '5px',
      hover: 'rgb(18, 52, 86)',
      pressed: 'rgb(171, 205, 239)',
      invalid: 'rgb(170, 51, 0)',
    });
    expect(host.defaultLookDark).toEqual(host.defaultLookLight);
  },
};

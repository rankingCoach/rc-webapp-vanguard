import { userEvent } from '@test-utils/storybook-browser-events';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { VanguardThemeProvider } from '@vanguard/VanguardThemeProvider/VanguardThemeProvider';
import { expect, within } from 'storybook/test';
import { ToggleButtonGroup } from './ToggleButtonGroup';

export default { title: 'Vanguard/ToggleButtonGroup/Default density' };

export const LargePillDensity = {
  beforeEach: withoutStorybookTheme,
  render: () => (
    <VanguardThemeProvider config={{ preset: 'default', ownSwitch: true }}>
      <style>{`@layer vanguard.config {
        .toggle-pill-restore-config { --vgk-toggle-button-group-large-pill-item-height: 44px; }
      }`}</style>
      <div style={{ display: 'grid', rowGap: 16, justifyItems: 'start', padding: 8 }}>
        <ToggleButtonGroup variant="segmented" segmentedSize="large" rounded exclusive value="days" aria-label="Large pill">
          <ToggleButton value="days">Days</ToggleButton>
          <ToggleButton value="next" aria-label="Next period"><Icon>{IconNames.caretRight}</Icon></ToggleButton>
        </ToggleButtonGroup>
        <div className="toggle-pill-restore-config">
          <ToggleButtonGroup variant="segmented" segmentedSize="large" rounded exclusive value="days" aria-label="Restored pill">
            <ToggleButton value="days">Days</ToggleButton>
            <ToggleButton value="next" aria-label="Next period"><Icon>{IconNames.caretRight}</Icon></ToggleButton>
          </ToggleButtonGroup>
        </div>
        <ToggleButtonGroup variant="segmented" segmentedSize="large" exclusive value="days" aria-label="Large square">
          <ToggleButton value="days">Days</ToggleButton>
          <ToggleButton value="next">Next period</ToggleButton>
        </ToggleButtonGroup>
      </div>
    </VanguardThemeProvider>
  ),
  play: async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const group = (name: string) => canvas.getByRole('group', { name });
    const measure = (name: string) => {
      const track = group(name);
      const [text, icon] = within(track).getAllByRole('button');
      return {
        heights: [track, text, icon].map((node) => node.getBoundingClientRect().height),
        iconWidth: icon.getBoundingClientRect().width,
        radius: getComputedStyle(text).borderRadius,
        typeSize: getComputedStyle(text).fontSize,
      };
    };
    const pill = within(group('Large pill')).getByRole('button', { name: 'Days' });
    await userEvent.tab();
    pill.focus();
    expect(pill.matches(':focus-visible')).toBe(true);

    const measureRing = () => {
      const { outlineStyle, outlineWidth, outlineOffset, boxShadow } = getComputedStyle(pill);
      const overhang = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset);
      const pillBounds = pill.getBoundingClientRect();
      const clipped = (bounds: DOMRect, axes: { x: boolean; y: boolean }) =>
        (axes.x && (pillBounds.left - overhang < bounds.left || pillBounds.right + overhang > bounds.right)) ||
        (axes.y && (pillBounds.top - overhang < bounds.top || pillBounds.bottom + overhang > bounds.bottom));
      for (let parent = pill.parentElement; parent; parent = parent.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(parent);
        const axes = { x: overflowX !== 'visible', y: overflowY !== 'visible' };
        expect(clipped(parent.getBoundingClientRect(), axes)).toBe(false);
      }
      return { outlineStyle, outlineWidth, outlineOffset, shadow: boxShadow !== 'none' };
    };

    const results = readPresetStyles(() => ({
      compact: measure('Large pill'),
      restored: measure('Restored pill'),
      square: measure('Large square'),
      ring: measureRing(),
    }));
    for (const { compact, restored, square, ring } of [results.defaultLookLight, results.defaultLookDark]) {
      expect(compact).toEqual({ heights: [36, 36, 36], iconWidth: 36, radius: '999px', typeSize: '16px' });
      expect(restored).toEqual({ heights: [44, 44, 44], iconWidth: 44, radius: '999px', typeSize: '16px' });
      expect(square.heights).toEqual([44, 44, 44]);
      expect(ring).toEqual({ outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '2px', shadow: true });
    }
  },
};

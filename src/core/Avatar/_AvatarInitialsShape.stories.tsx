import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { expect, within } from 'storybook/test';
import { Avatar } from './Avatar';

export default { title: 'Vanguard/Avatar/Initials shape' };

export const StandaloneInitials = {
  beforeEach: () => {
    const restoreTheme = withoutStorybookTheme();
    const previous = document.body.getAttribute('data-design-language');
    document.body.setAttribute('data-design-language', 'shadcn');
    return () => {
      if (previous === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', previous);
      restoreTheme();
    };
  },
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <Avatar name="Rowan Chen" />
      <Avatar name="Tariq Evans" hasNotifications />
      <Avatar name="Dale Cooper" noHover />
      <Avatar name="Kim Tang" fullName="Kim" />
      <Avatar name="Quinn" />
    </div>
  ),
  play: ({ canvasElement }: { canvasElement: HTMLElement }) => {
    const canvas = within(canvasElement);
    const [standalone, notification, outlined, fullName, singleInitial] = canvas.getAllByTestId('avatar-name-test-id');
    const read = () => {
      const root = getComputedStyle(standalone);
      const label = getComputedStyle(canvas.getByText('RC'));
      return {
        size: [standalone.offsetWidth, standalone.offsetHeight],
        padding: root.padding,
        border: root.borderTopWidth,
        typography: [label.fontSize, label.lineHeight, label.fontWeight],
        retained: [notification, outlined, fullName].map((avatar) => getComputedStyle(avatar).borderTopWidth),
      };
    };
    const styles = readPresetStyles(read);
    const compact = { size: [32, 32], padding: '0px', border: '0px', typography: ['14px', '20px', '400'],
      retained: ['1px', '1px', '1px'] };
    expect(styles.shadcnLight).toEqual(compact);
    expect(styles.shadcnDark).toEqual(compact);

    const previous = {
      '--vgk-avatar-initials-border-width': '1px',
      '--vgk-avatar-initials-padding': '8px 7.5px',
      '--vgk-avatar-initials-size': 'initial',
      '--vgk-avatar-initials-weight': '600',
    };
    for (const [name, value] of Object.entries(previous)) standalone.style.setProperty(name, value);
    try {
      const restored = readPresetStyles(read);
      const old = { ...compact, padding: '8px 7.5px', border: '1px', typography: ['14.5638px', '20px', '600'] };
      expect(restored.shadcnLight).toEqual(old);
      expect(restored.shadcnDark).toEqual(old);
      const glyph = within(singleInitial).getByText('Q');
      singleInitial.style.setProperty('--vgk-avatar-initials-size', 'initial');
      const restoredSingle = readPresetStyles(() => getComputedStyle(glyph).fontSize);
      expect(parseFloat(restoredSingle.shadcnLight)).toBeCloseTo(32 / (2 * Math.log1p(1)), 4);
      expect(restoredSingle.shadcnDark).toBe(restoredSingle.shadcnLight);
    } finally {
      for (const name of Object.keys(previous)) standalone.style.removeProperty(name);
      singleInitial.style.removeProperty('--vgk-avatar-initials-size');
    }
  },
};

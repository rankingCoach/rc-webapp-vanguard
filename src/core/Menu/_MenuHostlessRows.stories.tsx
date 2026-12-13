import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles, withoutStorybookTheme } from '@test-utils/storybook-preset-styles';
import { useRef, useState } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { DropdownMenu } from '../DropdownMenu/DropdownMenu';
import { Menu } from './Menu';

const meta = { title: 'Vanguard/Menu/Hostless rows' } satisfies Meta;
export default meta;
type Story = StoryObj;

const MenuExample = ({ dropdown, includeDisabled = false }: { dropdown: boolean; includeDisabled?: boolean }) => {
  const anchor = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button ref={anchor} onClick={() => setOpen(true)}>Open actions</button>
      {dropdown ? (
        <DropdownMenu anchorEl={anchor} open={open} onOpenChange={setOpen} items={[{ title: 'Settings' }]} />
      ) : (
        <Menu anchorEl={anchor.current} open={open} onOpenChange={setOpen} items={[
          { key: 'settings', children: 'Settings' },
          ...(includeDisabled ? [{ key: 'archive', children: 'Archive', disabled: true }] : []),
        ]} />
      )}
    </>
  );
};

const actionRow = (dropdown: boolean): Story => ({
  beforeEach: withoutStorybookTheme,
  render: () => <MenuExample dropdown={dropdown} />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open actions' }));
    const item = await within(document.body).findByRole('menuitem', { name: 'Settings' });
    const label = within(item).getByText('Settings');
    expect(getComputedStyle(item).getPropertyValue('--fn-bg').trim()).toBe('');
    const styles = readPresetStyles(() => {
      const row = getComputedStyle(item);
      const text = getComputedStyle(label);
      return [row.height, row.fontSize, row.lineHeight, text.fontSize, text.lineHeight];
    });
    const legacy = ['40px', '16px', '24px', '16px', '28px'];
    expect(styles.designLanguageLight).toEqual(legacy);
    expect(styles.designLanguageDark).toEqual(legacy);
    const compact = ['32px', '14px', '20px', '14px', '20px'];
    expect(styles.defaultLookLight).toEqual(compact);
    expect(styles.defaultLookDark).toEqual(compact);
  },
});

export const MenuActions = actionRow(false);
export const DropdownActions = actionRow(true);

export const DisabledOpacity: Story = {
  beforeEach: withoutStorybookTheme,
  render: () => <MenuExample dropdown={false} includeDisabled />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open actions' }));
    const item = await within(document.body).findByRole('menuitem', { name: 'Archive' });
    expect(item).toHaveAttribute('aria-disabled', 'true');
    const read = () => getComputedStyle(item).opacity;
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: '0.38',
      designLanguageDark: '0.38',
      defaultLookLight: '0.5',
      defaultLookDark: '0.5',
    });
  },
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import { readPresetStyles } from '@test-utils/storybook-preset-styles';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { Select } from '../Select/Select';
import { Menu } from './Menu';

const meta = { title: 'Vanguard/Menu/Design Language', component: Menu } satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof Menu>;

const Example = () => {
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  return (
    <>
      <button onClick={(event) => setAnchor(event.currentTarget)}>Open menu</button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onOpenChange={(open) => { if (!open) setAnchor(null); }}
        items={[{ key: 'settings', children: 'Settings' }]}
      />
      <Select label="Period" value="30" options={[{ key: '30', value: '30', title: 'Last 30 days' }]} />
      <span data-testid="paper-reference" style={{ boxShadow: 'var(--vgk-role-sh-pop)' }} />
    </>
  );
};

/**
 * Classic and the empty attribute lift a menu and a select list with the same pop shadow, and keep the 4px corners and the
 * page's controls inside. The default look has its own corners and tints the controls.
 */
export const CardPaper: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Open menu' }));
    const { body } = document;
    const { boxShadow } = getComputedStyle(canvas.getByTestId('paper-reference'));
    await expect(boxShadow).toContain('12px 40px');
    const controls = (element: HTMLElement) => {
      const css = getComputedStyle(element);
      return ['--vgk-ground-control-fill', '--vgk-ground-control-shadow', '--button-muted-background-color'].map((name) =>
        css.getPropertyValue(name));
    };
    const expectPanel = async (list: HTMLElement) => {
      const paper = list.closest<HTMLElement>('[data-slot="menu-paper"]')!;
      paper.style.transition = 'none';
      for (const look of ['', null]) {
        if (look === null) body.removeAttribute('data-design-language');
        else body.setAttribute('data-design-language', look);
        await expect(paper).toHaveStyle({ borderRadius: '4px', boxShadow });
        await expect(controls(list)).toEqual(controls(body));
      }
      body.setAttribute('data-design-language', 'default');
      await expect(getComputedStyle(paper).borderRadius).not.toBe('4px');
      await expect(getComputedStyle(paper).boxShadow).not.toBe(boxShadow);
      await expect(getComputedStyle(list).getPropertyValue('--vgk-ground-control-shadow').trim()).toBe('none');
      body.setAttribute('data-design-language', '');
    };

    await expectPanel(await within(body).findByRole('menu'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(body).queryByRole('menu')).toBeNull());

    await userEvent.click(canvas.getByRole('combobox'));
    await expectPanel(await within(body).findByRole('listbox'));
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(body).queryByRole('listbox')).toBeNull());
  },
};

export const PresetMenuItem: Story = {
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    await userEvent.click(within(canvasElement).getByRole('button', { name: 'Open menu' }));
    const item = await within(document.body).findByRole('menuitem', { name: 'Settings' });
    await userEvent.keyboard('{Home}');
    await expect(item).toHaveFocus();
    const read = () => {
      const css = getComputedStyle(item);
      return [css.paddingInlineStart, css.paddingBlockStart, css.borderRadius, css.backgroundColor];
    };
    const original = ['16px', '6px', '0px', 'rgba(0, 0, 0, 0.12)'];
    expect(readPresetStyles(read)).toEqual({
      designLanguageLight: original,
      designLanguageDark: original,
      defaultLookLight: ['8px', '6px', '6px', 'oklch(0.97 0 0)'],
      defaultLookDark: ['8px', '6px', '6px', 'oklch(0.269 0 0)'],
    });
  },
};

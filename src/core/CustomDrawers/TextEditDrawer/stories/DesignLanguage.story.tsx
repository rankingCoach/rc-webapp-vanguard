import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { DrawerService } from '@vanguard/Drawer/DrawerService';
import { Textarea } from '@vanguard/Textarea/Textarea';
import { useEffect } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { TextEditDrawer } from '../TextEditDrawer';
import type { Story } from './_TextEditDrawer.default';

const OpenTextEditor = () => {
  useEffect(() => {
    const id = DrawerService.open(
      <TextEditDrawer title="Edit text" description="Keep the description concise." value="Draft" defaultValue="Default" onClose={() => undefined} onSave={() => undefined} />,
      { showCloseButton: true },
    );
    return () => DrawerService.close(id);
  }, []);

  return (
    <>
      <div data-testid="plain-input">
        <Textarea value="Draft" onValueChange={() => undefined} allowBreakLines />
      </div>
      <DrawerRoot />
    </>
  );
};

const setLook = (look: string | null) => {
  if (look === null) document.body.removeAttribute('data-design-language');
  else document.body.setAttribute('data-design-language', look);
};

const INPUT_STYLE = ['padding', 'border', 'borderRadius', 'backgroundColor', 'boxShadow', 'fontSize', 'lineHeight'] as const;
const inputStyle = (root: HTMLElement) => {
  const computed = getComputedStyle(root.querySelector('textarea')!);
  return INPUT_STYLE.map((name) => computed[name]);
};

/** One layout with and without the attribute: head, body, a footer at the bottom. The input keeps `Textarea`'s look. */
export const DesignLanguage: Story = {
  beforeEach: () => {
    const previous = document.body.getAttribute('data-design-language');
    return () => setLook(previous);
  },
  render: () => <OpenTextEditor />,
  play: async ({ canvasElement }) => {
    const editor = await waitFor(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="text-edit-drawer"]');
      expect(root).not.toBeNull();
      return root!;
    });
    const panel = editor.closest<HTMLElement>('[data-slot="drawer-paper"]')!;
    const close = Array.from(panel.querySelectorAll('button')).find((button) => !editor.contains(button));
    const canvas = within(editor);
    const save = canvas.getByRole('button', { name: 'Save' });
    const cancel = canvas.getByRole('button', { name: 'Cancel' });
    const footer = save.parentElement?.parentElement;
    const plainInput = within(canvasElement).getByTestId('plain-input');

    for (const look of ['', null]) {
      setLook(look);
      await expect(editor.parentElement).toHaveStyle({ padding: '0px' });
      await expect(editor).toHaveStyle({ display: 'flex', flexDirection: 'column' });
      await expect(canvas.getByText('Edit text')).toHaveStyle({ fontSize: '20px', lineHeight: '28px' });
      await expect(canvas.getByText('Keep the description concise.')).toHaveStyle({ fontSize: '14px', lineHeight: '24px' });
      await expect(canvas.getByRole('button', { name: 'Restore to default' })).toHaveStyle({ minHeight: '32px' });
      await expect(footer).toHaveStyle({ position: 'sticky', flexDirection: 'row-reverse', borderTopWidth: '1px' });
      await expect(save).toHaveStyle({ minHeight: '40px' });
      await expect(cancel.getBoundingClientRect().right).toBeLessThan(save.getBoundingClientRect().left);
      await waitFor(() => expect(close).toHaveStyle({ width: '32px', height: '32px' }));
      await expect(close?.parentElement?.parentElement).toHaveStyle({ top: '16px', right: '16px' });
      await waitFor(() => expect(inputStyle(editor)).toEqual(inputStyle(plainInput)));
    }
  },
};

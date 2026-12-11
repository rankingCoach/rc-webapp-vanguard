import { DrawerRoot } from '@vanguard/Drawer/DrawerRoot/DrawerRoot';
import { DrawerService } from '@vanguard/Drawer/DrawerService';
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

  return <DrawerRoot />;
};

export const DesignLanguage: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <OpenTextEditor />,
  play: async () => {
    const editor = await waitFor(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="text-edit-drawer"]');
      expect(root).not.toBeNull();
      return root!;
    });
    const panel = editor.closest<HTMLElement>('[data-slot="drawer-paper"]')!;
    const close = Array.from(panel.querySelectorAll('button')).find((button) => !editor.contains(button));
    const canvas = within(editor);
    const footer = canvas.getByRole('button', { name: 'Save' }).parentElement?.parentElement;

    await expect(editor.parentElement).toHaveStyle({ padding: '0px' });
    await expect(editor).toHaveStyle({ display: 'flex', flexDirection: 'column' });
    await expect(canvas.getByText('Edit text')).toHaveStyle({ fontSize: '20px', lineHeight: '28px' });
    await expect(canvas.getByText('Keep the description concise.')).toHaveStyle({ fontSize: '14px', lineHeight: '21px' });
    await expect(canvas.getByRole('button', { name: 'Restore to default' })).toHaveStyle({ minHeight: '32px' });
    await expect(footer).toHaveStyle({ position: 'sticky', flexDirection: 'row-reverse' });
    await expect(close).toHaveStyle({ width: '32px', height: '32px' });
    await expect(close?.parentElement?.parentElement).toHaveStyle({ top: '16px', right: '16px' });
  },
};

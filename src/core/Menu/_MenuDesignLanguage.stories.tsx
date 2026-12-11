import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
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
      <span data-testid="paper-reference" style={{ borderRadius: 'var(--dl-r-lg)', boxShadow: 'var(--dl-sh-pop)' }} />
    </>
  );
};

export const CardPaper: Story = {
  beforeEach: () => {
    document.body.setAttribute('data-design-language', '');
    return () => document.body.removeAttribute('data-design-language');
  },
  render: () => <Example />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Open menu' }));
    const menu = await within(document.body).findByRole('menu');
    const paper = menu.closest('[data-slot="menu-paper"]') as HTMLElement;
    const reference = getComputedStyle(canvas.getByTestId('paper-reference'));
    await expect(paper).toHaveStyle({ borderRadius: reference.borderRadius, boxShadow: reference.boxShadow });
    await expect(getComputedStyle(menu).getPropertyValue('--dl-control-shadow').trim()).toBe('none');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(within(document.body).queryByRole('menu')).toBeNull());
  },
};

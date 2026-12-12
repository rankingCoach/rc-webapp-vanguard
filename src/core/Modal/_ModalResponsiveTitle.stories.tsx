import { page } from '@test-utils/storybook-browser-events';
import type { StoryObj } from '@storybook/react';
import { expect, waitFor, within } from 'storybook/test';

import { Modal } from './Modal';

export default { title: 'Vanguard/Modal/Responsive title', component: Modal };

export const ResponsiveDialogName: StoryObj<typeof Modal> = {
  render: () => (
    <Modal fullscreen={false}>
      <style>{`
        [data-responsive-title='mobile'] { display: none; }
        @media (max-width: 600px) {
          [data-responsive-title='mobile'] { display: block; }
          [data-responsive-title='desktop'] { display: none; }
        }
      `}</style>
      <div data-responsive-title="mobile"><h2>Mobile editor</h2></div>
      <div data-responsive-title="desktop"><h2>Desktop editor</h2></div>
    </Modal>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const { innerWidth, innerHeight } = window;

    try {
      await page.viewport(900, 600);
      const dialog = await canvas.findByRole('dialog', { name: 'Desktop editor' });
      await page.viewport(480, 600);
      await waitFor(() => expect(dialog).toHaveAccessibleName('Mobile editor'));
      await page.viewport(900, 600);
      await waitFor(() => expect(dialog).toHaveAccessibleName('Desktop editor'));
    } finally {
      await page.viewport(innerWidth, innerHeight);
    }
  },
};

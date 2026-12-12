import type { Meta, StoryObj } from '@storybook/react-vite';
import { TextEditDrawer } from '@vanguard/CustomDrawers/TextEditDrawer/TextEditDrawer';
import { expect, waitFor, within } from 'storybook/test';
import { userEvent } from '@test-utils/storybook-browser-events';
import { ModalFooter } from './ModalFooter/ModalFooter';
import { ModalHeader } from './Modalheader/ModalHeader';

const meta = {
  title: 'Vanguard/Modal/Modal and drawer text fallbacks',
  component: ModalHeader,
  render: () => (
    <div className="react-container" data-testid="text-fallbacks">
      <ModalHeader title="Publish changes" />
      <ModalFooter negative={{ text: 'Keep editing', cta: () => undefined }} />
      <TextEditDrawer
        title="Edit description"
        description="This appears on your profile."
        value="Draft"
        onClose={() => undefined}
        onSave={() => undefined}
      />
    </div>
  ),
  beforeEach: () => {
    const { body } = document;
    const previous = body.getAttribute('data-design-language');
    body.setAttribute('data-design-language', '');
    return () => {
      if (previous === null) body.removeAttribute('data-design-language');
      else body.setAttribute('data-design-language', previous);
    };
  },
} satisfies Meta<typeof ModalHeader>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkText = (scheme: 'light' | 'dark', foreground: string, muted: string): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('text-fallbacks');
    const secondary = canvas.getByRole('button', { name: 'Keep editing' });
    const cancel = canvas.getByRole('button', { name: 'Cancel' });
    const colorOf = (text: string) => getComputedStyle(canvas.getByText(text)).color;
    const readColours = () => ({
      modalTitle: colorOf('Publish changes'),
      drawerTitle: colorOf('Edit description'),
      drawerDescription: colorOf('This appears on your profile.'),
      secondary: colorOf('Keep editing'),
      cancel: colorOf('Cancel'),
    });

    const theme = {
      '--heading-color': '#123456',
      '--fn-fg': '#234567',
      '--fn-fg-light': '#345678',
      '--button-default-text-color': '#456789',
      '--button-default-hover-text-color': '#56789a',
    };
    const checkHover = async (color: string) => {
      await userEvent.hover(secondary);
      await waitFor(() => expect(colorOf('Keep editing')).toBe(color));
      await userEvent.hover(cancel);
      await waitFor(() => expect(colorOf('Cancel')).toBe(color));
      await userEvent.unhover(cancel);
    };

    try {
      Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
      await waitFor(() => expect(readColours()).toEqual({
        modalTitle: foreground,
        drawerTitle: foreground,
        drawerDescription: muted,
        secondary: foreground,
        cancel: foreground,
      }));

      // Give each hover knob a distinct value to verify the hover selector
      // actually reads it even when the preset's resting and hover colors match.
      root.style.setProperty('--vgk-modal-footer-secondary-hover-color', '#789abc');
      root.style.setProperty('--vgk-text-edit-drawer-cancel-hover-color', '#789abc');
      await checkHover('rgb(120, 154, 188)');
      root.style.removeProperty('--vgk-modal-footer-secondary-hover-color');
      root.style.removeProperty('--vgk-text-edit-drawer-cancel-hover-color');
      await checkHover(foreground);

      Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
      await waitFor(() => expect(readColours()).toEqual({
        modalTitle: 'rgb(18, 52, 86)',
        drawerTitle: 'rgb(18, 52, 86)',
        drawerDescription: 'rgb(52, 86, 120)',
        secondary: 'rgb(69, 103, 137)',
        cancel: 'rgb(69, 103, 137)',
      }));
      await checkHover('rgb(86, 120, 154)');
    } finally {
      root.style.removeProperty('--vgk-modal-footer-secondary-hover-color');
      root.style.removeProperty('--vgk-text-edit-drawer-cancel-hover-color');
      Object.keys(theme).forEach((name) => root.style.removeProperty(name));
    }
  };

export const Light: Story = {
  globals: { theme: 'light' },
  play: checkText('light', 'rgb(38, 51, 73)', 'rgb(80, 101, 134)'),
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  play: checkText('dark', 'rgb(246, 249, 252)', 'rgb(185, 197, 216)'),
};

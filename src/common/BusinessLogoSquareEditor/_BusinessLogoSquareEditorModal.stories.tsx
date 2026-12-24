import controls from './BusinessLogoSquareControls/BusinessLogoSquareControls.module.scss';
import styles from './BusinessLogoSquareEditorModal.module.scss';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { expectClassicPaint } from '@test-utils/storybook-preset-styles';
import { expect, fn, within } from 'storybook/test';
import { BusinessLogoSquareEditorModal } from './BusinessLogoSquareEditorModal';
import { squareSource, wideWordmarkSource } from './stories/_BusinessLogoSquareEditor.default';

const meta = {
  title: 'common/BusinessLogoSquareEditorModal',
  component: BusinessLogoSquareEditorModal,
  parameters: { layout: 'fullscreen' },
  args: {
    ...wideWordmarkSource,
    hasExistingBusinessLogo: true,
    onGenerateSquareVersion: fn(),
    onConfirm: fn(async () => {}),
    close: fn(),
  },
} satisfies Meta<typeof BusinessLogoSquareEditorModal>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The title in sentence case, the notice as a borderless strip, and 24 px below the last row. */
export const Dialog: Story = {
  play: async ({ canvasElement }) => {
    const dialog = canvasElement.ownerDocument.querySelector<HTMLElement>('.modal-content')!;
    await within(dialog).findByText('Generate a square version');
    await expect(dialog.querySelector('[data-type="text-caption"]')).toHaveStyle({
      textTransform: 'none',
      letterSpacing: 'normal',
    });
    await expect(dialog.querySelector(`.${styles.modalBody}`)).toHaveStyle({ paddingBottom: '24px' });
    await expect(dialog.querySelector(`.${controls.notice} > *`)).toHaveStyle({ borderLeftWidth: '0px' });
    // Button fades its colours for 0.3 s: compare the end state.
    for (const part of dialog.querySelectorAll<HTMLElement>('*')) part.style.transition = 'none';
    await expectClassicPaint(dialog, 'dialog');
  },
};

export const Dark: Story = { ...Dialog, globals: { theme: 'dark' } };

/** A square source gets no notice and no offer. */
export const SquareSource: Story = {
  args: { ...squareSource, hasExistingBusinessLogo: false, onGenerateSquareVersion: undefined },
};

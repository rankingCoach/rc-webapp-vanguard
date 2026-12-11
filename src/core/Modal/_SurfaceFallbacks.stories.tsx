import type { Meta, StoryObj } from '@storybook/react-vite';
import { ActionBar } from '@vanguard/ActionBar/ActionBar';
import { TextEditDrawer } from '@vanguard/CustomDrawers/TextEditDrawer/TextEditDrawer';
import { Loader } from '@vanguard/Loader/Loader';
import { expect, waitFor, within } from 'storybook/test';
import { Modal } from './Modal';
import { ModalFooter } from './ModalFooter/ModalFooter';

const meta = {
  title: 'Vanguard/Modal/Surface fallbacks',
  args: { children: null },
  component: Modal,
  render: () => (
    <div className="react-container" data-testid="surfaces">
      <Modal fullscreen testId="surface-modal">
        <p>Fullscreen content</p>
        <ModalFooter positive={{ text: 'Save', cta: () => undefined }} />
      </Modal>
      <ActionBar show />
      <Loader loading testId="surface-loader" />
      <TextEditDrawer title="Edit text" value="Draft" onClose={() => undefined} onSave={() => undefined} />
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
} satisfies Meta<typeof Modal>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkSurfaces = (scheme: 'light' | 'dark', expected: string): Story['play'] => async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
  const root = canvas.getByTestId('surfaces');
  const modal = canvas.getByTestId('surface-modal');
  const loader = canvas.getByTestId('surface-loader');
  const surfaces = {
    modal: modal.querySelector('.modal-content')!,
    modalFooter: modal.querySelector('.modal-footer')!,
    actionBar: canvas.getByTestId('ActionBar_Container'),
    loader: loader.querySelector('.uil-ring-css')!,
    editorFooter: root.querySelector('[data-slot="text-edit-drawer"]')!.lastElementChild!,
  };
  const fills = () => Object.fromEntries(
    Object.entries(surfaces).map(([name, element]) => [name, getComputedStyle(element).backgroundColor]),
  );
  const all = (fill: string) => Object.fromEntries(Object.keys(surfaces).map((name) => [name, fill]));

  root.style.setProperty('--fn-bg-surface', 'initial');
  try {
    await expect(fills()).toEqual(all(expected));
    root.style.setProperty('--fn-bg-surface', '#123456');
    await expect(fills()).toEqual(all('rgb(18, 52, 86)'));
  } finally {
    root.style.removeProperty('--fn-bg-surface');
  }
};

export const Light: Story = { globals: { theme: 'light' }, play: checkSurfaces('light', 'rgb(255, 255, 255)') };
export const Dark: Story = { globals: { theme: 'dark' }, play: checkSurfaces('dark', 'rgb(24, 33, 47)') };

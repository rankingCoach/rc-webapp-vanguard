import type { Meta, StoryObj } from '@storybook/react-vite';
import { Loader } from '@vanguard/Loader/Loader';
import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { expect, waitFor, within } from 'storybook/test';
import { Modal } from './Modal';
import { ModalProvider } from './ModalContext';
import { ModalRoot } from './ModalRoot/ModalRoot';
import { ModalService } from './ModalService';

const meta: Meta<typeof Loader> = {
  title: 'Vanguard/Modal/Veil and shimmer fallbacks',
  component: Loader,
  args: { loading: true },
  render: ({ loading }) => (
    <div className="react-container" data-testid="veil-and-shimmer">
      <ModalProvider>
        <ModalRoot />
        <Loader loading={loading} testId="veil-loader" />
        <Skeleton width={160} height={24} testId="veil-skeleton" />
      </ModalProvider>
      <span data-testid="expected-paint" />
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
};
export default meta;
type Story = StoryObj<typeof meta>;

const checkPaint = (scheme: 'light' | 'dark', modal: string, loader: string, highlight: string, defaultLoader: string): Story['play'] =>
  async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
    const root = canvas.getByTestId('veil-and-shimmer');
    const probe = canvas.getByTestId('expected-paint');
    const loaderVeil = canvas.getByTestId('veil-loader').querySelector('[data-slot="loader"]')!;
    const skeleton = canvas.getByTestId('veil-skeleton');
    const shimmer = skeleton.querySelector('[data-slot="skeleton-shimmer"]')!;
    const id = ModalService.open(<Modal testId="veil-modal"><p>Modal content</p></Modal>);

    try {
      const dialog = await canvas.findByTestId('veil-modal');
      const modalVeil = dialog.closest('.modalRoot')!;
      const mixedVeil = (color: string, opacity: number) => {
        probe.style.backgroundColor = `color-mix(in srgb, ${color} ${opacity}%, transparent)`;
        return getComputedStyle(probe).backgroundColor;
      };
      const gradient = (base: string) => {
        const mixed = `color-mix(in srgb, ${base}, ${highlight} 24%)`;
        probe.style.backgroundImage = `linear-gradient(45deg, ${base} 45%, ${mixed} 55%, ${base} 65%)`;
        return getComputedStyle(probe).backgroundImage;
      };
      // The expected paint is measured before the wait: `waitFor` retries on every DOM change, so a probe that changes
      // inside it would keep a failing check running forever.
      const check = (modalBase: string, loaderBase: string, skeletonBase: string) => {
        const expected = [mixedVeil(modalBase, 38), mixedVeil(loaderBase, 45), gradient(skeletonBase)];
        return waitFor(() => {
          expect(getComputedStyle(modalVeil).backgroundColor).toBe(expected[0]);
          expect(getComputedStyle(loaderVeil).backgroundColor).toBe(expected[1]);
          expect(getComputedStyle(shimmer).backgroundImage).toBe(expected[2]);
        });
      };
      const checkLoader = (loaderBase: string) => {
        const expected = mixedVeil(loaderBase, 45);
        return waitFor(() => expect(getComputedStyle(loaderVeil).backgroundColor).toBe(expected));
      };

      root.style.setProperty('--fn-shadow', 'initial');
      root.style.setProperty('--fn-bg-hov-n-gl', '#506586');
      await check(modal, loader, '#506586');

      root.style.setProperty('--fn-shadow', '#123456');
      root.style.setProperty('--fn-bg-hov-n-gl', '#789abc');
      // The loader's veil keeps its own colour: only the default look tints it with the theme's shadow.
      await check('#123456', loader, '#789abc');

      document.body.setAttribute('data-design-language', 'default');
      await checkLoader('#123456');
      root.style.setProperty('--fn-shadow', 'initial');
      await checkLoader(defaultLoader);
    } finally {
      document.body.setAttribute('data-design-language', '');
      root.style.removeProperty('--fn-shadow');
      root.style.removeProperty('--fn-bg-hov-n-gl');
      probe.removeAttribute('style');
      await ModalService.closeEv(id);
    }
  };

export const Light: Story = {
  globals: { theme: 'light' },
  play: checkPaint('light', '#263349', '#ffffff', '#ffffff', 'oklch(0 0 0)'),
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  // The skeleton keeps the classic shimmer under the empty attribute: white over the grey in both schemes.
  play: checkPaint('dark', '#090d17', '#18212f', '#ffffff', 'oklch(0.145 0 0)'),
};

import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { ConfirmModal } from './ConfirmModal/ConfirmModal';
import { ErrorModal } from './ErrorModal/ErrorModal';
import { LoadingModal } from './LoadingModal/LoadingModal';

const meta = {
  title: 'Vanguard/Standard modals/Colour fallbacks',
  component: ConfirmModal,
  args: { close: () => undefined },
  render: ({ close }) => (
    <div className="react-container" data-testid="modal-colours">
      <LoadingModal close={close} title="Preparing report" message="Loading report data" />
      <ErrorModal
        close={close}
        title="Report unavailable"
        message="Could not load the report"
        errorCodes={['REPORT_FAILED']}
        source="storybook"
      />
      <ConfirmModal close={close} headerType="danger" title="Delete report" message="Delete this report?" />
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
} satisfies Meta<typeof ConfirmModal>;
export default meta;
type Story = StoryObj<typeof meta>;

const checkColours = (
  scheme: 'light' | 'dark',
  expected: {
    errorMessage: string;
    errorCode: string;
    standardMessage: string;
  },
): Story['play'] => async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
  const root = canvas.getByTestId('modal-colours');
  const confirm = canvas.getByRole('button', { name: 'Yes' });
  const readColours = () => ({
    errorMessage: getComputedStyle(canvas.getByText('Could not load the report')).color,
    errorCode: getComputedStyle(canvas.getByText('REPORT_FAILED')).color,
    standardMessage: getComputedStyle(canvas.getByText('Delete this report?')).color,
  });
  // the ring dialog and the solid red confirm button belong to the default look
  const readDefaultLook = () => ({
    loadingTitle: getComputedStyle(canvas.getByText('Preparing report')).color,
    loadingMessage: getComputedStyle(canvas.getByText('Loading report data')).color,
    confirmFill: getComputedStyle(confirm).backgroundColor,
    confirmLabel: getComputedStyle(within(confirm).getByText('Yes')).color,
  });
  const theme = {
    '--fn-fg': '#123456',
    '--fn-fg-light': '#234567',
    '--fn-fg-lightest': '#345678',
    '--e500': '#456789',
    '--fn-fg-on-dark': '#56789a',
  };

  try {
    Object.keys(theme).forEach((name) => root.style.setProperty(name, 'initial'));
    for (const look of [null, '']) {
      if (look === null) document.body.removeAttribute('data-design-language');
      else document.body.setAttribute('data-design-language', look);
      await waitFor(() => expect(readColours()).toEqual(expected));
    }
    document.body.setAttribute('data-design-language', 'default');
    const role = (value: string) => {
      const probe = document.createElement('span');
      probe.style.color = value;
      root.append(probe);
      const { color } = getComputedStyle(probe);
      probe.remove();
      return color;
    };
    const defaultLook = {
      loadingTitle: role('var(--vgk-role-fg)'),
      loadingMessage: role('var(--vgk-role-fg-muted)'),
      confirmFill: role('var(--vgk-confirm-modal-danger-fill)'),
      confirmLabel: role('var(--vgk-confirm-modal-danger-label)'),
    };
    await waitFor(() => expect(readDefaultLook()).toEqual(defaultLook));

    Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
    await waitFor(() => expect(readDefaultLook()).toEqual({
      loadingTitle: 'rgb(18, 52, 86)',
      loadingMessage: 'rgb(35, 69, 103)',
      confirmFill: 'rgb(69, 103, 137)',
      confirmLabel: 'rgb(86, 120, 154)',
    }));
    document.body.setAttribute('data-design-language', '');
    await waitFor(() => expect(readColours()).toEqual({
      errorMessage: 'rgb(18, 52, 86)',
      errorCode: 'rgb(52, 86, 120)',
      standardMessage: 'rgb(18, 52, 86)',
    }));
  } finally {
    Object.keys(theme).forEach((name) => root.style.removeProperty(name));
  }
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: checkColours('light', {
    errorMessage: 'rgb(38, 51, 73)',
    errorCode: 'rgb(134, 156, 192)',
    standardMessage: 'rgb(38, 51, 73)',
  }),
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  play: checkColours('dark', {
    errorMessage: 'rgb(246, 249, 252)',
    errorCode: 'rgb(185, 197, 216)',
    standardMessage: 'rgb(246, 249, 252)',
  }),
};

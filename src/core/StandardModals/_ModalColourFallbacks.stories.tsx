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
    loadingTitle: string;
    loadingMessage: string;
    errorMessage: string;
    errorCode: string;
    standardMessage: string;
    confirmFill: string;
    confirmLabel: string;
  },
): Story['play'] => async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  await waitFor(() => expect(document.documentElement).toHaveAttribute('data-color-scheme', scheme));
  const root = canvas.getByTestId('modal-colours');
  const confirm = canvas.getByRole('button', { name: 'Yes' });
  const readColours = () => ({
    loadingTitle: getComputedStyle(canvas.getByText('Preparing report')).color,
    loadingMessage: getComputedStyle(canvas.getByText('Loading report data')).color,
    errorMessage: getComputedStyle(canvas.getByText('Could not load the report')).color,
    errorCode: getComputedStyle(canvas.getByText('REPORT_FAILED')).color,
    standardMessage: getComputedStyle(canvas.getByText('Delete this report?')).color,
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
    await waitFor(() => expect(readColours()).toEqual(expected));

    Object.entries(theme).forEach(([name, value]) => root.style.setProperty(name, value));
    await waitFor(() => expect(readColours()).toEqual({
      loadingTitle: 'rgb(18, 52, 86)',
      loadingMessage: 'rgb(35, 69, 103)',
      errorMessage: 'rgb(18, 52, 86)',
      errorCode: 'rgb(52, 86, 120)',
      standardMessage: 'rgb(18, 52, 86)',
      confirmFill: 'rgb(69, 103, 137)',
      confirmLabel: 'rgb(86, 120, 154)',
    }));
  } finally {
    Object.keys(theme).forEach((name) => root.style.removeProperty(name));
  }
};

export const Light: Story = {
  globals: { theme: 'light' },
  play: checkColours('light', {
    loadingTitle: 'rgb(38, 51, 73)',
    loadingMessage: 'rgb(80, 101, 134)',
    errorMessage: 'rgb(38, 51, 73)',
    errorCode: 'rgb(134, 156, 192)',
    standardMessage: 'rgb(38, 51, 73)',
    confirmFill: 'rgb(244, 64, 52)',
    confirmLabel: 'rgb(255, 255, 255)',
  }),
};

export const Dark: Story = {
  globals: { theme: 'dark' },
  play: checkColours('dark', {
    loadingTitle: 'rgb(246, 249, 252)',
    loadingMessage: 'rgb(185, 197, 216)',
    errorMessage: 'rgb(246, 249, 252)',
    errorCode: 'rgb(185, 197, 216)',
    standardMessage: 'rgb(246, 249, 252)',
    confirmFill: 'rgb(255, 82, 66)',
    confirmLabel: 'rgb(9, 13, 23)',
  }),
};

import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from 'storybook/test';
import { MobileLoginQrWithSignInSteps } from './MobileLoginQrWithSignInSteps';

const meta = {
  title: 'Vanguard/Common/MobileLoginQrWithSignInSteps',
  component: MobileLoginQrWithSignInSteps,
  args: {
    renderQrPanel: (className) => <div className={className}>Login code</div>,
    steps: ['Scan the code', 'Open %appName%'],
    appName: 'Ado',
  },
} satisfies Meta<typeof MobileLoginQrWithSignInSteps>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Wide: Story = {
  decorators: [(Story) => <div style={{ width: 600 }}><Story /></div>],
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('[data-slot="mobile-login-qr-scan-row"]')!;
    const canvas = within(canvasElement);
    await expect(getComputedStyle(row).flexDirection).toBe('row');
    await expect(getComputedStyle(canvas.getByText('Login code')).maxWidth).toBe('160px');
    await expect(canvas.getByText('Open Ado')).toBeInTheDocument();
  },
};

export const NarrowDark: Story = {
  globals: { theme: 'dark' },
  decorators: [(Story) => <div style={{ width: 350 }}><Story /></div>],
  play: async ({ canvasElement }) => {
    const row = canvasElement.querySelector('[data-slot="mobile-login-qr-scan-row"]')!;
    const canvas = within(canvasElement);
    await expect(getComputedStyle(row).flexDirection).toBe('column');
    await expect(getComputedStyle(row).alignItems).toBe('center');
    await expect(getComputedStyle(canvas.getByTestId('mobileLoginQrSignInSteps')).alignSelf).toBe('stretch');
    await expect(canvas.getByText('Open Ado')).toBeInTheDocument();
  },
};

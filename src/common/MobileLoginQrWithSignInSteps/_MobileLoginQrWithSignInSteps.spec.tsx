import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { MobileLoginQrWithSignInSteps } from './MobileLoginQrWithSignInSteps';

const steps = ['Scan the code', 'Open %appName%'];

describe('MobileLoginQrWithSignInSteps', () => {
  it('passes the QR layout class to the slot and substitutes the app name in the steps', () => {
    const renderQrPanel = vi.fn((className: string) => <div className={className}>Login code</div>);
    render(<MobileLoginQrWithSignInSteps renderQrPanel={renderQrPanel} steps={steps} appName="Ado" />);

    const [panelClass] = renderQrPanel.mock.calls[0];
    expect(panelClass).toBeTruthy();
    expect(screen.getByText('Login code')).toHaveClass(panelClass);
    const list = within(screen.getByTestId('mobileLoginQrSignInSteps'));
    expect(list.getAllByRole('listitem')).toHaveLength(2);
    expect(list.getByText('Open Ado')).toBeInTheDocument();
  });

  it('keeps the steps when the host panel returns nothing', () => {
    const { container } = render(<MobileLoginQrWithSignInSteps renderQrPanel={() => null} steps={steps} />);
    const row = container.querySelector('[data-slot="mobile-login-qr-scan-row"]');

    expect(row?.children).toHaveLength(1);
    expect(row?.firstElementChild).toBe(screen.getByTestId('mobileLoginQrSignInSteps'));
  });
});

import type { ReactNode } from 'react';
import { MobileAppStepList } from '../MobileAppStepList/MobileAppStepList';
import styles from './MobileLoginQrWithSignInSteps.module.scss';

export interface MobileLoginQrWithSignInStepsProps {
  /** Render the host QR panel with the given class on its root element. */
  renderQrPanel: (className: string) => ReactNode;
  steps: string[];
  appName?: string;
}

export const MobileLoginQrWithSignInSteps = ({ renderQrPanel, steps, appName }: MobileLoginQrWithSignInStepsProps) => (
  <div className={styles.container}>
    <div className={styles.scanRow} data-slot="mobile-login-qr-scan-row">
      {renderQrPanel(styles.qrPanel)}
      <MobileAppStepList className={styles.steps} steps={steps} appName={appName} testId="mobileLoginQrSignInSteps" />
    </div>
  </div>
);

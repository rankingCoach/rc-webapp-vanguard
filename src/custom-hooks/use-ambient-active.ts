import {
  isAmbientActive,
  reportAmbientRunningTurn,
  subscribeAmbientActivity,
} from '@services/ambient-activity.service';
import { useEffect, useSyncExternalStore } from 'react';

export const useAmbientActive = (): boolean =>
  useSyncExternalStore(subscribeAmbientActivity, isAmbientActive, () => true);

export const useReportAmbientRunningTurn = (isRunning: boolean): void => {
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    return reportAmbientRunningTurn();
  }, [isRunning]);
};

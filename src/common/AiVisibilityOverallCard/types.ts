export interface AuditDisplayTime {
  text: string;
  absoluteTitle: string;
}

export type AuditScheduleState =
  | {
      kind: 'one-time';
      hasUpgrades: boolean;
      upgradePlanName: string;
      onUpsell: () => void;
    }
  | { kind: 'automatic'; automaticAuditFrequency: string }
  | { kind: 'available' }
  | {
      kind: 'cooldown';
      nextAvailableAt: string;
      nextAnalysis?: AuditDisplayTime | null;
    };

import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';

import styles from './MobileAppBuildToggle.module.scss';

export type MobileAppBuild = 'production' | 'dev' | 'preview';

export interface MobileAppBuildToggleProps {
  build: MobileAppBuild;
  canChooseBuild: boolean;
  onBuildChange: (build: MobileAppBuild) => void;
}

const buildOptions = [
  { build: 'production', label: 'Prod' },
  { build: 'dev', label: 'Dev' },
  { build: 'preview', label: 'Preview' },
] as const;

export const MobileAppBuildToggle = ({ build, canChooseBuild, onBuildChange }: MobileAppBuildToggleProps) => {
  if (!canChooseBuild) return null;

  return (
    <ToggleButtonGroup
      exclusive
      size="small"
      value={build}
      onValueChange={(next: unknown) => {
        const option = buildOptions.find(({ build }) => build === next);
        if (option) onBuildChange(option.build);
      }}
      className={styles.toggle}
      data-testid="mobileAppBuildToggle"
    >
      {buildOptions.map((option) => (
        <ToggleButton key={option.build} value={option.build} testId={`mobileAppBuildToggle-${option.build}`}>
          <Text type={TextTypes.textCaption} fontWeight={option.build === build ? FontWeights.bold : undefined} translate={false}>
            {option.label}
          </Text>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
};

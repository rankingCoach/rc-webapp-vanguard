import styles from './ScreenSizeSelector.module.scss';
import { Icon } from '@vanguard/Icon/Icon';
import { IconNames } from '@vanguard/Icon/IconNames';
import { Text } from '@vanguard/Text/Text';
import { ToggleButton } from '@vanguard/ToggleButton/ToggleButton';
import { ToggleButtonGroup } from '@vanguard/ToggleButtonGroup/ToggleButtonGroup';
import React from 'react';
import { PreviewScreenSize } from '../website-preview.types';

interface ScreenSizeOption {
  value: PreviewScreenSize;
  label: string;
  icon: IconNames;
}

const SCREEN_SIZES: Record<PreviewScreenSize, ScreenSizeOption> = {
  desktop: { value: 'desktop', label: 'Desktop', icon: IconNames.desktop },
  tablet: { value: 'tablet', label: 'Tablet', icon: IconNames.tablet },
  mobile: { value: 'mobile', label: 'Mobile', icon: IconNames.mobile },
};

export interface ScreenSizeSelectorProps {
  /** The size currently on screen (the desired size clamped to what fits). */
  value: PreviewScreenSize;
  /** Sizes the panel is wide enough to offer, largest→smallest. */
  availableSizes: PreviewScreenSize[];
  onChange: (size: PreviewScreenSize) => void;
}

/** Switches the preview between the device widths the panel is wide enough to show. */
export const ScreenSizeSelector = (props: ScreenSizeSelectorProps) => {
  const { value, availableSizes, onChange } = props;

  const handleChange = (_event: React.MouseEvent<HTMLElement>, next: PreviewScreenSize | null) => {
    // Exclusive groups emit null when the active button is re-clicked — keep the current size.
    if (next) onChange(next);
  };

  return (
    <ToggleButtonGroup exclusive value={value} onChange={handleChange} className={styles.screenSizeSelector}>
      {availableSizes.map((size) => (
        <ToggleButton key={size} value={size}>
          <Icon color={value === size ? 'var(--fn-fg-cta)' : 'var(--fn-fg-light)'}>{SCREEN_SIZES[size].icon}</Icon>
          <Text>{SCREEN_SIZES[size].label}</Text>
        </ToggleButton>
      ))}
    </ToggleButtonGroup>
  );
};

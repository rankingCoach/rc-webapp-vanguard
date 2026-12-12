import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { IconNames } from '@vanguard/Icon/IconNames';
import { CtaWithIcon, CtaWithIconProps } from '@vanguard/Table/common/CtaWithIcon/CtaWithIcon';
import { FontWeights, Text } from '@vanguard/Text/Text';
import React from 'react';

export interface FooterActionProps {
  label: string;
  icon: IconNames;
  position: CtaWithIconProps['position'];
  disabled?: boolean;
  onClick: () => void;
  /** The caller's own module classes, so every control keeps its existing class names. */
  className?: string;
}

/** Internal: the one renderer behind FooterPagination (Back / Next), FooterShowMore and FooterShowLess. */
export const FooterAction = ({ label, icon, position, disabled, onClick, className }: FooterActionProps) => {
  const color = useIsDefaultVanguardLook()
    ? (disabled ? 'var(--n300, var(--dl-fg-muted))' : 'var(--brand-color, var(--dl-accent))')
    : (disabled ? 'var(--n300)' : 'var(--brand-color)');

  return (
    <CtaWithIcon disabled={disabled} onClick={onClick} className={className} icon={icon} iconColor={color} position={position}>
      <Text fontWeight={FontWeights.medium} color={color}>
        {label}
      </Text>
    </CtaWithIcon>
  );
};

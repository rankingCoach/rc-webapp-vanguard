import styles from './IconBadge.module.scss';
import { ComponentContainer } from '@vanguard/ComponentContainer';
import { Icon, type IconNames, IconSize } from '@vanguard/Icon';

export interface IconBadgeProps {
  iconName: IconNames;
  color?: string;
  backgroundColor?: string;
  borderRadius?: string;
  iconSize?: IconSize;
}

export const IconBadge = (props: IconBadgeProps) => {
  const { iconName, color = 'white', backgroundColor = 'red', iconSize = IconSize.small, borderRadius = 8 } = props;

  return (
    <ComponentContainer
      style={{ backgroundColor: backgroundColor, borderRadius: `${borderRadius}px` }}
      className={styles.iconBadge}
    >
      <Icon type={iconSize} color={color}>
        {iconName}
      </Icon>
    </ComponentContainer>
  );
};

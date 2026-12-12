import { classNames } from '@helpers/classNames';
import { useIsDefaultVanguardLook } from '@helpers/is-design-language';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import React from 'react';
import { useVanguardBehaviour } from '../../vanguard-config/vanguard-config-context';

import styles from './AvatarStack.module.scss';

export type AvatarStackItem = {
  image: string;
  borderColor?: string;
};

export type AvatarStackProps = {
  items: readonly AvatarStackItem[];
  stackWidth?: string;
  defaultBorderColor?: string;
  className?: string;
};

export const AvatarStack = (props: AvatarStackProps) => {
  const defaultLook = useIsDefaultVanguardLook();
  const layout = useVanguardBehaviour('avatarStack.layout');
  const compact = defaultLook && layout === 'compact' && props.stackWidth === undefined;
  const { items = [], stackWidth = compact ? 'max-content' : '180px', defaultBorderColor = 'var(--n000)', className } = props;
  const avatarSize = 32;

  // @todo Use Avatar Component instead of the IMG here (After solving Avatar issues)

  return (
    <ComponentContainer
      data-slot={'avatar-stack'}
      className={classNames(className, styles.container, compact && styles.compact)}
      style={{ width: stackWidth }}
    >
      {items.map((item, index) => {
        return (
          <div data-slot={'avatar-stack-item'} key={index} className={classNames(styles.dot)} style={{ height: avatarSize }}>
            <div
              data-slot={'avatar-stack-avatar'}
              className={classNames(styles.avatar)}
              style={{
                width: avatarSize,
                height: avatarSize,
                left: compact ? undefined : -1 * (avatarSize / 2),
                border: `2px solid ${item.borderColor ?? defaultBorderColor}`,
              }}
            >
              <img data-slot={'avatar-stack-image'} src={item.image} className={classNames(styles.img)} alt={''} />
            </div>
          </div>
        );
      })}
    </ComponentContainer>
  );
};

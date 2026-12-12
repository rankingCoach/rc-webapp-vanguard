import { Avatar } from '@vanguard/Avatar/Avatar';
import { Text, FontWeights, TextTypes } from '@vanguard/Text/Text';
import styles from './BusinessDirectoriesCard.module.scss';

import type { DirectoriesListCardProps } from './types';

export const BusinessDirectoriesCardTitle = (props: DirectoriesListCardProps) => {
  const { icon, name } = props;

  return (
    <div className={styles.titleContainer}>
      <Avatar noHover={true} size={'large'} icon={icon} name={name} />
      <Text type={TextTypes.textIntro} textTight={true} fontWeight={FontWeights.bold} translate={false}>
        {name}
      </Text>
    </div>
  );
};

import styles from './DirectoryPhoneNetwork.module.scss';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import type { NetworkPartners } from '@common/BusinessDirectoriesCard/types';

export interface DirectoryPhoneNetworkProps {
  partners: readonly NetworkPartners[];
  onOpen?: () => void;
}

const SHOWN_LOGOS = 3;

/**
 * The partners of an open directory on the phone (SWP-58 note 3, item 9): up to three overlapping 22 px logos, then
 * "+N", and "View extended network" as a text link that opens the network dialog (no pill, no popover on touch).
 */
export const DirectoryPhoneNetwork = (props: DirectoryPhoneNetworkProps) => {
  const { partners, onOpen } = props;
  const shownPartners = partners.slice(0, SHOWN_LOGOS);
  const morePartners = partners.length - shownPartners.length;

  return (
    <button type={'button'} className={styles.network} onClick={onOpen} data-testid={'directory-row-network'}>
      <span className={styles.logos} aria-hidden={true}>
        {shownPartners.map((partner) => (
          <span key={partner.alias} className={styles.logo}>
            <Avatar noHover={true} size={'xs'} icon={partner.icon} name={partner.name} />
          </span>
        ))}
        {morePartners > 0 && (
          <span className={styles.logo}>
            <Avatar noHover={true} size={'xs'} fullName={`+${morePartners}`} bgColor={'--n400'} translate={false} />
          </span>
        )}
      </span>
      <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit">
        {'View extended network'}
      </Text>
    </button>
  );
};

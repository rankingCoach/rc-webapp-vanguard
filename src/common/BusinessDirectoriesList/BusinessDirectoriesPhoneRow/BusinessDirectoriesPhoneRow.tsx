import styles from './BusinessDirectoriesPhoneRow.module.scss';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useId, useState } from 'react';
import { Avatar } from '@vanguard/Avatar/Avatar';
import { FontWeights, Text } from '@vanguard/Text/Text';
import { Render } from '@vanguard/Render/Render';
import { StatusBadge } from '@vanguard/StatusBadge/StatusBadge';
import type { DirectoryListEntry } from '../BusinessDirectoriesList';
import { BusinessDirectoriesPhoneRowDetails } from './BusinessDirectoriesPhoneRowDetails/BusinessDirectoriesPhoneRowDetails';

export type BusinessDirectoriesPhoneRowProps = DirectoryListEntry;

/**
 * One directory on the phone (SWP-22, GST-82): logo, name, status tag and caret in a row of at least 52 px; the whole row
 * opens the directory in place, as the card does on larger widths. Open: what the card shows (SWP-58 A to E).
 */
export const BusinessDirectoriesPhoneRow = (props: BusinessDirectoriesPhoneRowProps) => {
  const { alias, name, icon, statusDetails } = props;
  const [isOpen, setIsOpen] = useState(false);
  const CaretIcon = isOpen ? ChevronUp : ChevronDown;
  const detailsId = useId();

  return (
    <div className={styles.row} data-testid={`directory-row-${alias}`}>
      <button
        type={'button'}
        className={styles.head}
        aria-expanded={isOpen}
        aria-controls={detailsId}
        data-testid={'directory-row-toggle'}
        onClick={() => setIsOpen((previous) => !previous)}
      >
        <Avatar noHover={true} size={'small'} icon={icon} name={name} />
        <Text className={styles.name} fontWeight={FontWeights.bold} translate={false} ellipsis={true}>
          {name}
        </Text>
        <StatusBadge status={statusDetails.statusBadgeStatus} text={statusDetails.readableStatus} />
        <CaretIcon className={styles.caret} size={16} aria-hidden={true} />
      </button>
      <Render if={isOpen}>
        <BusinessDirectoriesPhoneRowDetails {...props} detailsId={detailsId} />
      </Render>
    </div>
  );
};

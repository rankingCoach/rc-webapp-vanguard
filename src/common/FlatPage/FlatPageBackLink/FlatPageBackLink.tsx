import styles from './FlatPageBackLink.module.scss';
import { Text } from '@vanguard/Text/Text';
import { ChevronLeft } from 'lucide-react';

export interface FlatPageBackLinkProps {
  /** A translation key: the name of the page it leads back to. */
  label: string;
  /** Leads back: rc-webapp passes `navigationService.goTo(<route>)` here (routes stay in the app). */
  onClick?: () => void;
  testId?: string;
}

/**
 * The back button of a sub-page (P21, SWP-24, 25; question S13): a quiet text button with a chevron above the page
 * title, on the title's left edge. Rendered by FlatPage only under the design language.
 */
export const FlatPageBackLink = (props: FlatPageBackLinkProps) => {
  const { label, onClick, testId } = props;

  return (
    // FlatPage's title rule finds the title after this row by the data attribute
    <div className={styles.row} data-flat-page-back={''}>
      <button type="button" data-testid={testId} className={styles.button} onClick={onClick}>
        <ChevronLeft className={styles.icon} size={16} strokeWidth={2} aria-hidden={true} />
        <Text className={styles.label}>{label}</Text>
      </button>
    </div>
  );
};

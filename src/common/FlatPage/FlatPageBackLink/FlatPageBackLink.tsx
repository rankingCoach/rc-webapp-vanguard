import styles from './FlatPageBackLink.module.scss';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { ChevronLeft } from 'lucide-react';

export interface FlatPageBackLinkProps {
  /** A translation key: the name of the page it leads back to. */
  label: string;
  /** The page it leads back to; Vanguard has no router, so `onNavigate` performs the navigation. */
  to?: string;
  /** Called with `to` on click (rc-webapp: `navigationService.goTo`). */
  onNavigate?: (to: string) => void;
  /** Instead of `to`: a sub-view of the same route (the boost campaign page clears its query parameter). */
  onClick?: () => void;
  testId?: string;
}

/**
 * The back button of a sub-page (P21, SWP-24, 25; question S13): a quiet text button with a chevron above the page
 * title, on the title's left edge.
 */
export const FlatPageBackLink = (props: FlatPageBackLinkProps) => {
  const { label, to, onNavigate, onClick, testId } = props;
  const goBack = () => {
    if (onClick) {
      onClick();
    } else if (to) {
      onNavigate?.(to);
    }
  };

  return (
    // FlatPage's title rule finds the title after this row by the data attribute
    <div className={styles.row} data-flat-page-back={''}>
      <button type="button" data-testid={testId} className={styles.button} onClick={goBack}>
        <ChevronLeft className={styles.icon} size={16} strokeWidth={2} aria-hidden={true} />
        <Text type={TextTypes.textCaption} fontWeight={FontWeights.bold} color="inherit">
          {label}
        </Text>
      </button>
    </div>
  );
};

import styles from './DirectoryPhoneLine.module.scss';
import { classNames } from '@helpers/classNames';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

export type DirectoryPhoneLineTone = 'ok' | 'warn' | 'err' | 'neutral';

export interface DirectoryPhoneLineProps {
  icon: LucideIcon;
  tone: DirectoryPhoneLineTone;
  /** The lead words (600, the text colour) above the text, a translated node. */
  lead?: ReactNode;
  /** The text (13 / 18 light), a translated node. */
  children?: ReactNode;
  /** `warn`: the text in the warning text colour (an overdue directory). */
  testId?: string;
}

/**
 * One line of an open directory on the phone (SWP-58 note 3): a 28 px round icon in its tone's 12 % fill under the logo,
 * the text under the name. The caller sets the type of its Texts: a light caption, the lead words bold in the text colour.
 */
export const DirectoryPhoneLine = (props: DirectoryPhoneLineProps) => {
  const { icon: IconComponent, tone, lead, children, testId } = props;

  return (
    <div className={styles.line} data-testid={testId}>
      <span className={classNames(styles.icon, styles[tone])} aria-hidden={true}>
        <IconComponent size={14} strokeWidth={2.25} />
      </span>
      <div className={styles.text}>
        {lead && <div>{lead}</div>}
        {children}
      </div>
    </div>
  );
};

import styles from './GoogleLogo.module.scss';
import { classNames } from '@helpers/classNames';
import type { ReactNode } from 'react';

export interface GoogleLogoProps {
  mark: ReactNode;
  /** Width and height of the mark in px. */
  size?: number;
  /** The mark on a white tile with a hairline (the row's 44 px tile, board con-01); its edge is `tileSize`. */
  tileSize?: number;
  /** A round tile (the head of the manage drawer and of the connect dialog) instead of the rounded square. */
  isRound?: boolean;
  testId?: string;
}

/**
 * Google's multi-colour "G" (board con-09 note 3), the agent package's mark: the mark of a connection as a whole — a
 * Google account with Files, Mail, Calendar and Contacts. Google's brand colours, never recoloured; on a tile it stays
 * readable on every surface. Decorative: the account's name always sits beside it.
 */
export const GoogleLogo = (props: GoogleLogoProps) => {
  const { mark, size = 20, tileSize, isRound = false, testId = 'google-logo' } = props;
  const artwork = (
    <span className={styles.mark} style={{ width: size, height: size }}>
      {mark}
    </span>
  );
  if (!tileSize) {
    return (
      <span className={styles.logo} data-testid={testId} aria-hidden="true">
        {artwork}
      </span>
    );
  }
  return (
    <span
      className={classNames(styles.logo, styles.tile, isRound && styles.round)}
      style={{ width: tileSize, height: tileSize }}
      data-testid={testId}
      aria-hidden="true"
    >
      {artwork}
    </span>
  );
};

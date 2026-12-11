import styles from './AccentThemeFrames.module.scss';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';
import { ACCENT_STORY_THEMES } from './accent-story-themes';

export interface AccentThemeFramesProps {
  /** The width of the story's page: "1440px" (desktop) or "390px" (phone). */
  width: '1440px' | '390px';
  /** The samples, shown once per theme on a white card. */
  children: ReactNode;
}

/**
 * Stories only: the accent parts on the cloud, in a white card per theme: RC and two partner themes with another
 * `--ado-highlight` (IONOS cyan, united-domains red, the weakest contrast). Desktop puts the three side by side, the
 * phone stacks them.
 */
export const AccentThemeFrames = (props: AccentThemeFramesProps) => {
  const { width, children } = props;

  return (
    <div className={styles.page} style={{ width }} data-width={width}>
      {ACCENT_STORY_THEMES.map((theme) => (
        <section
          key={theme.id}
          className={styles.card}
          style={theme.roleStyle}
          data-testid={`accent-theme-${theme.id}`}
        >
          <Text type={TextTypes.textCaption} translate={false} className={styles.themeName}>
            {theme.name}
          </Text>
          <div className={styles.samples}>{children}</div>
        </section>
      ))}
    </div>
  );
};

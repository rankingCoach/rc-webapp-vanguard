import styles from './DrawerLayout.module.scss';
import { classNames } from '@helpers/classNames';
import { TEXT_INK_LIGHT } from '@helpers/text-ink';
import { translationService } from '@services/translation.service';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { IconNames } from '@vanguard/Icon/IconNames';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import { type ReactNode, useId, useLayoutEffect, useRef } from 'react';

export type DrawerLayoutWidth = 'small' | 'medium' | 'large';

export interface DrawerLayoutProps {
  /** The head's title (a `h2`, the drawer's accessible name); a string is translated. */
  title?: string;
  /** False for a title that is data (a name), not copy. */
  translateTitle?: boolean;
  /** One sentence under the title: a string is translated, a node is the caller's. */
  description?: ReactNode;
  /** The drawer's accessible name when the head shows no title (already translated or data). */
  accessibleName?: string;
  /** Shows the round X at the top right. `DrawerService.open` hands every root component an `onClose`. */
  onClose?: () => void;
  /** The pinned footer's buttons, in reading order: the way out first, the main action last. No footer without it. */
  footer?: ReactNode;
  /** small 448 px (read-only details), medium 576 px (a choice or a text), large 720 px (reading). Phones: the screen. */
  width?: DrawerLayoutWidth;
  testId?: string;
  children: ReactNode;
}

/**
 * The drawer shell (sweep P25, SWP-52): head (title 20 / 28 / 700, a light sentence, the round muted X), a body that
 * scrolls, and a footer pinned to the bottom with a hairline above, the actions at the right. Render it as the root of a
 * `DrawerService.open` component; Vanguard's `Drawer` gives the paper its radius and shadow and drops its own close row
 * and inset around it. Focus enters the drawer and returns to the opener through MUI's modal; Esc and the scrim close it.
 */
export const DrawerLayout = (props: DrawerLayoutProps) => {
  const {
    title,
    translateTitle = true,
    description,
    accessibleName,
    onClose,
    footer,
    width = 'medium',
    testId,
    children,
  } = props;
  const titleId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  // MUI gives the drawer paper `role="dialog"` but no name: name it after the head's title (or the caller's name)
  useLayoutEffect(() => {
    const paper = rootRef.current?.closest('[role="dialog"]');
    if (!paper) {
      return;
    }
    if (title) {
      paper.setAttribute('aria-labelledby', titleId);
      paper.removeAttribute('aria-label');
    } else if (accessibleName) {
      paper.setAttribute('aria-label', accessibleName);
      paper.removeAttribute('aria-labelledby');
    }
  }, [title, accessibleName, titleId]);

  return (
    <div
      ref={rootRef}
      data-slot="drawer-layout"
      data-testid={testId}
      className={classNames('design-language-drawer-layout', styles.drawer, styles[width])}
    >
      <div className={classNames(styles.head, onClose && styles.headWithClose)}>
        {title && (
          <h2 id={titleId} className={styles.title}>
            <Text
              type={TextTypes.textIntro}
              fontWeight={FontWeights.bold}
              color="var(--heading-color, var(--fn-fg, #263349))"
              translate={translateTitle}
            >
              {title}
            </Text>
          </h2>
        )}
        {description && (
          <div>
            {typeof description === 'string' ? (
              <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT}>
                {description}
              </Text>
            ) : (
              description
            )}
          </div>
        )}
        {onClose && (
          <div className={styles.close}>
            <Button
              testId={'drawer-close'}
              type={ButtonTypes.muted}
              size={ButtonSizes.medium}
              rounded
              icon={IconNames.close}
              htmlType={'button'}
              ariaLabel={translationService.get('Close').value}
              onClick={onClose}
            />
          </div>
        )}
      </div>
      <div className={styles.body}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
};

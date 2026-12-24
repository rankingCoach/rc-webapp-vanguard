import styles from './AdPreviewTitle.module.scss';
import { classNames } from '@helpers/classNames';
import { Fragment } from 'react';
import { Text, TextTypes } from '@vanguard/Text/Text';

export interface AdPreviewTitleHeadline {
  /** The headline's field on the ad (headline1 …); stable across renders. */
  slot: string;
  text?: string | null;
  isHighlighted: boolean;
}

export interface AdPreviewTitleProps {
  headlines: AdPreviewTitleHeadline[];
  className?: string;
  highlightClassName?: string;
}

/**
 * The ad's title line: the headlines that have text, joined by " | ". Without any headline (an ad whose texts are
 * not written yet) a neutral placeholder bar keeps the line instead of a lone separator.
 */
export const AdPreviewTitle = (props: AdPreviewTitleProps) => {
  const { headlines, className, highlightClassName } = props;
  const headlinesWithText = headlines.filter((headline) => (headline.text ?? '').trim() !== '');

  return (
    <div className={classNames(styles.root, className)} data-testid="ad-preview-title">
      {headlinesWithText.length === 0 ? (
        <span className={styles.placeholder} aria-hidden="true" data-testid="ad-preview-title-placeholder" />
      ) : (
        headlinesWithText.map((headline, index) => (
          <Fragment key={headline.slot}>
            {index > 0 && (
              <Text
                type={TextTypes.textIntro}
                color="inherit"
                display="inline"
                translate={false}
                className={styles.separator}
              >
                {'|'}
              </Text>
            )}
            <Text
              type={TextTypes.textIntro}
              color="inherit"
              display="inline"
              translate={false}
              className={headline.isHighlighted ? highlightClassName : undefined}
            >
              {headline.text ?? ''}
            </Text>
          </Fragment>
        ))
      )}
    </div>
  );
};

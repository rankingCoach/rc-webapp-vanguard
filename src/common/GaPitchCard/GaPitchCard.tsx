import styles from './GaPitchCard.module.scss';
import { TEXT_INK, TEXT_INK_LIGHT } from '@helpers/text-ink';
import { SurfaceCard } from '@common/SurfaceCard/SurfaceCard';
import { Target } from 'lucide-react';
import React from 'react';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';

export interface GaPitchCardProps {
  /** The light sentence under the headline. */
  sentence: React.ReactNode;
  /** The action row: the main action and the Google Partner badge beside it (wraps under it). */
  actions?: React.ReactNode;
  /** A notice above the action row: the permission notice in place of the action, or the kill switch's warning tile. */
  notice?: React.ReactNode;
  /** The ad in its browser frame at the right (hidden below 1025 px); none without a website. */
  demo?: React.ReactNode;
  testId?: string;
}

/**
 * The Google Ads pitch under the design language (SWP-55 note 11): one white card, padding 32, a row with gap 32: at
 * the left the 40 px icon tile, the headline 20 / 700 with the two phrases plain, the light sentence and the action; at
 * the right the ad in its browser frame. Used by the page without a campaign and the page without a website.
 */
export const GaPitchCard = (props: GaPitchCardProps) => {
  const { sentence, actions, notice, demo, testId } = props;

  return (
    <SurfaceCard padded className={styles.card} testId={testId}>
      <div className={styles.row}>
        <div className={styles.text}>
          <span className={styles.iconTile} aria-hidden={true}>
            <Target size={20} strokeWidth={2} />
          </span>
          <Text type={TextTypes.textIntro} fontWeight={FontWeights.bold} color={TEXT_INK} className={styles.headline}>
            {'Instantly <em>boost</em> your <em>customer inflow</em>'}
          </Text>
          {typeof sentence === 'string' ? (
            <Text type={TextTypes.textHelp} color={TEXT_INK_LIGHT} translate={false}>
              {sentence}
            </Text>
          ) : (
            sentence
          )}
          {notice}
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
        {demo && <div className={styles.demo}>{demo}</div>}
      </div>
    </SurfaceCard>
  );
};

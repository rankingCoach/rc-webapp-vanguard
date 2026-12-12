import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes, type ButtonProps } from '@vanguard/Button/Button';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { Render } from '@vanguard/Render/Render';
import styles from './PublishingBoardCTA.module.scss';

export type PublishingBoardCTAProps = ButtonProps & {
  containerClassName?: string;
  hideCTA?: boolean;
  inCard?: boolean;
  onSyncSettings?: () => void;
};

export const PublishingBoardCTA = ({
  containerClassName,
  hideCTA,
  inCard = false,
  onSyncSettings,
  ...button
}: PublishingBoardCTAProps) => (
  <ComponentContainer
    className={classNames(styles.container, inCard && styles.inCard, containerClassName)}
    testId="PublishingBoard_CTA"
  >
    <Render if={!hideCTA}>
      <div className={styles.button}>
        <Button
          {...button}
          size={ButtonSizes.extraLarge}
          textWrap="no-wrap"
          testId="PublishingBoard_CTABTN"
          w100={!inCard}
          rounded={inCard}
        />
      </div>
    </Render>
    <Render if={Boolean(onSyncSettings)} className={styles.button}>
      <Button
        type={ButtonTypes.muted}
        size={ButtonSizes.extraLarge}
        textWrap="no-wrap"
        testId="PublishingBoard_CTA_SyncSettings"
        w100={!inCard}
        rounded={inCard}
        onClick={onSyncSettings}
      >
        Sync settings
      </Button>
    </Render>
  </ComponentContainer>
);

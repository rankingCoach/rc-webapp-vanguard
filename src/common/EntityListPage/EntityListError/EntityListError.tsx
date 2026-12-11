import styles from './EntityListError.module.scss';
import { useDynamicImport } from '@custom-hooks/use-dynamic-import/use-dynamic-import';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { StyledSVG } from '@vanguard/StyledSVG/StyledSVG';
import { FontWeights, Text, TextTypes } from '@vanguard/Text/Text';
import React from 'react';

type EntityListErrorProps = {
  onRetry?: () => void;
};

export const EntityListError = (props: EntityListErrorProps) => {
  const { onRetry } = props;
  const { SvgIcon } = useDynamicImport('placeholders/no-connection.svg');

  return (
    <div data-testid={'entity-list-error'} className={styles.root}>
      <StyledSVG className={styles.illustration} src={SvgIcon} />

      <Text className={styles.title} type={TextTypes.text} fontWeight={FontWeights.bold}>
        Something went wrong. Please try again.
      </Text>
      <Text className={styles.description} type={TextTypes.textHelp}>
        {'We’re sorry, something went wrong. Please refresh the page or try again later.'}
      </Text>

      <Render if={!!onRetry}>
        <div className={styles.actions}>
          <Button
            testId={'entity-list-error-retry'}
            type={ButtonTypes.muted}
            size={ButtonSizes.extraLarge}
            onClick={onRetry}
          >
            Try again
          </Button>
        </div>
      </Render>
    </div>
  );
};

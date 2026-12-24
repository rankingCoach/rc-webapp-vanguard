import { EmptyStateBlock } from '@common/EmptyStateBlock/EmptyStateBlock';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { CloudOff } from 'lucide-react';
import React from 'react';

type EntityListErrorProps = {
  onRetry?: () => void;
};

export const EntityListError = ({ onRetry }: EntityListErrorProps) => (
  <EmptyStateBlock
    testId={'entity-list-error'}
    icon={CloudOff}
    tone={'danger'}
    title={'Something went wrong. Please try again.'}
    text={'We’re sorry, something went wrong. Please refresh the page or try again later.'}
    actions={
      onRetry && (
        <Button testId={'entity-list-error-retry'} type={ButtonTypes.muted} size={ButtonSizes.large} onClick={onRetry}>
          Try again
        </Button>
      )
    }
  />
);

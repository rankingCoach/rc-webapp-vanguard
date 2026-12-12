import { dFlex } from '@globalStyles';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';

export interface ViewInsightsBtnProps {
  onViewInsights: () => void;
}

export const ViewInsightsBtn = ({ onViewInsights }: ViewInsightsBtnProps) => (
  <div className={dFlex}>
    <Button type={ButtonTypes.muted} size={ButtonSizes.medium} onClick={onViewInsights}>
      View insights
    </Button>
  </div>
);

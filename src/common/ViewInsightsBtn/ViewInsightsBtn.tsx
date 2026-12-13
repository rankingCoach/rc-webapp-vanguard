import layoutStyles from "./ViewInsightsBtn.module.scss";
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';

export interface ViewInsightsBtnProps {
  onViewInsights: () => void;
}

export const ViewInsightsBtn = ({ onViewInsights }: ViewInsightsBtnProps) => (
  <div className={layoutStyles.actionRow}>
    <Button type={ButtonTypes.muted} size={ButtonSizes.medium} onClick={onViewInsights}>
      View insights
    </Button>
  </div>
);

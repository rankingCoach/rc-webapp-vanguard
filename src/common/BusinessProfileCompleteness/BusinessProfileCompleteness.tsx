import { DashboardCard } from '@common/DashboardCard/DashboardCard';
import { PulsingScore } from '@common/PulsingScore/PulsingScore';
import { classNames } from '@helpers/classNames';
import { Button, ButtonSizes, ButtonTypes } from '@vanguard/Button/Button';
import { Render } from '@vanguard/Render/Render';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { Text, TextTypes } from '@vanguard/Text/Text';
import type { ReactNode } from 'react';
import styles from './BusinessProfileCompleteness.module.scss';

export interface ProfileCompletenessView {
  completionPercentage?: number | null;
  band?: string | null;
  topRecommendedAction?: string | null;
}

export type BusinessProfileCompletenessDumbProps = {
  isLoading: boolean;
  onCtaClick?: () => void;
  profileCompleteness?: ProfileCompletenessView | null;
  canManageOnlinePresence?: boolean;
  /** Render inside an existing dashboard card. */
  contentOnly?: boolean;
  showActions?: boolean;
};

const bandToColor = (band?: string | null, completionPercentage?: number): "red" | "yellow" | "green" => {
  if (band === "red") return "red";
  if (band === "yellow") return "yellow";
  if (band === "green") return "green";
  // Fallback: derive from percentage if band is missing
  const pct = completionPercentage ?? 0;
  if (pct < 66) return "red";
  if (pct < 76) return "yellow";
  return "green";
};

export const BusinessProfileCompletenessDumb = (props: BusinessProfileCompletenessDumbProps) => {
  const {
    isLoading, onCtaClick, profileCompleteness, contentOnly = false, showActions = true, canManageOnlinePresence,
  } = props;
  const completionPercentage = profileCompleteness?.completionPercentage ?? 0;
  const color = bandToColor(profileCompleteness?.band, completionPercentage);
  const recommendedAction = profileCompleteness?.topRecommendedAction;

  if (isLoading) {
    return <LoadingState />;
  }

  const content = (
    <>
      <div className={styles.container}>
        <div className={styles.score}>
          <PulsingScore score={Math.round(completionPercentage)} color={color} />
        </div>
        {recommendedAction && <Text type={TextTypes.textHelp}>{recommendedAction}</Text>}
        {!recommendedAction && <Text type={TextTypes.textHelp}>{"Your profile is complete"}</Text>}
        <Render if={Boolean(showActions && canManageOnlinePresence && onCtaClick)}>
          <Button type={ButtonTypes.primary} onClick={onCtaClick} size={ButtonSizes.medium}>
            {recommendedAction ? 'Complete business profile' : 'Manage business profile'}
          </Button>
        </Render>
      </div>
    </>
  );
  if (contentOnly) return content;
  return (
    <Wrapper
      cardClassName={classNames(color === "red" ? styles.bgRed : color === "yellow" ? styles.bgYellow : styles.bgGreen)}
    >
      {content}
    </Wrapper>
  );
};

const Wrapper = (props: { children: ReactNode; cardClassName?: string }) => {
  return (
    <DashboardCard
      title={"Business Profile Completeness"}
      infoIconProps={{
        message:
          "Your profile score is calculated from required and optional profile details. Profiles with only required info score above 60%, making them visible but not standout. For better visibility and higher success rates, aim above 80% by adding a descriptions, business attributes, and business services.",
      }}
      className={classNames(props.cardClassName)}
    >
      <div className={styles.container}>{props.children}</div>
    </DashboardCard>
  );
};

const LoadingState = () => {
  return (
    <Wrapper>
      <Skeleton height={112} width={112} type={SkeletonTypes.circle} color={"dark"} />
      <Skeleton height={28} width={"80%"} style={{ borderRadius: 4, maxWidth: 350 }} />
      <Skeleton height={48} width={150} style={{ borderRadius: 4 }} />
    </Wrapper>
  );
};

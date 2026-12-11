import styles from "./PublishingBoardStatus.module.scss";
import React from "react";
import { DonutChartDirectories } from '@vanguard/Charts/DonutChart/Custom/DonutChartDirectories/DonutChartDirectories';
import { ComponentContainer } from '@vanguard/ComponentContainer/ComponentContainer';
import { StatusBadge, type StatusBadgeStatus } from '@vanguard/StatusBadge/StatusBadge';
import { classNames } from "@helpers/classNames";

export type PublishingBoardStatusDonutProps = {
  isConnected: boolean;
  isInCard?: boolean;
  statistics: Record<string, number>;
};

export const PublishingBoardStatusDonut = (props: PublishingBoardStatusDonutProps) => {
  const { isConnected, statistics, isInCard = false } = props;

  const series = isConnected
    ? [statistics.published ?? 0, statistics.publishing ?? 0, statistics.noAccess ?? 0, statistics.actionRequired ?? 0]
    : [statistics.listed ?? 0, statistics.notListed ?? 0, statistics.incomplete ?? 0];
  const colors = isConnected
    ? ["var(--s500)", "var(--n300)", "var(--e500)", "var(--e500)", "var(--w500)"]
    : ["var(--s500)", "var(--e500)", "var(--w500)"];
  const labels = isConnected
    ? ["Published", "Publishing", "No access", "Action required"]
    : ["Found", "Not found", "Incomplete"];
  const badgeStatuses: StatusBadgeStatus[] = isConnected
    ? ["success", "publishing", "danger", "warning"]
    : ["success", "danger", "warning"];

  return (
    <ComponentContainer
      className={classNames(styles.statusDonut, isInCard && styles.statusDonutInCard)}
      testId={isConnected ? "PublishingBoard_StatusDonutConnected" : "PublishingBoard_StatusDonutNotConnected"}
    >
      <DonutChartDirectories
        series={series}
        colors={colors}
        labels={labels}
        badgeStatuses={isInCard ? [] : badgeStatuses}
        testId={"PublishingBoard_DonutChart"}
      />
      {isInCard && (
        <div className={styles.donutLegend} data-testid={"PublishingBoard_DonutChart_Badges"}>
          {/* The same badges DonutChartDirectories renders: "publishing" as its static icon, the count after the label. */}
          {badgeStatuses.map((status, index) => (
            <StatusBadge
              key={labels[index]}
              status={status === "publishing" ? "publishingStatic" : status}
              text={labels[index]}
              numberValue={series[index]}
            />
          ))}
        </div>
      )}
    </ComponentContainer>
  );
};

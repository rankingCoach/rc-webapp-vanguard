import React from "react";
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';
import { SurfaceCard } from "@common/SurfaceCard/SurfaceCard";
import styles from "./ListPageCardsLoader.module.scss";

// Widths of the text lines under the avatar row, like Vanguard's ListLoader.
const TEXT_LINE_WIDTHS = ["88%", "62%", "77%", "48%", "77%"];

export interface ListPageCardsLoaderProps {
  loadersCount?: number;
}

/** Cards layout loader of a ListPage: Vanguard ListLoader's shapes, each item in its own rounded SurfaceCard. */
export const ListPageCardsLoader = (props: ListPageCardsLoaderProps) => {
  const { loadersCount = 2 } = props;

  return (
    <div className={styles.list} data-testid={"ListPageCardsLoader"}>
      {Array.from({ length: loadersCount }, (_, index) => (
        <SurfaceCard padded key={index}>
          <div className={styles.item}>
            <div className={styles.avatarRow}>
              <Skeleton type={SkeletonTypes.circle} width={"40px"} height={"40px"} />
              <div className={styles.avatarTexts}>
                <Skeleton type={SkeletonTypes.rectangle} width={"208px"} height={"8px"} />
                <Skeleton type={SkeletonTypes.rectangle} width={"248px"} height={"8px"} />
              </div>
            </div>
            <div className={styles.textLines}>
              {TEXT_LINE_WIDTHS.map((width, lineIndex) => (
                <Skeleton key={lineIndex} type={SkeletonTypes.rectangle} width={width} height={"8px"} />
              ))}
            </div>
          </div>
        </SurfaceCard>
      ))}
    </div>
  );
};

import React from 'react';
import styles from './EngagementPlannerCalendarLoader.module.scss';
import { Skeleton, SkeletonTypes } from '@vanguard/Skeleton/Skeleton';

export type EngagementPlannerCalendarLoaderProps = {
  loading: boolean;
};
export const EngagementPlannerCalendarLoader = (props: EngagementPlannerCalendarLoaderProps) => {
  const { loading } = props;
  if (!loading) return null;

  return (
    <div className={styles.calendar}>
      {/* Simulate columns for each day */}
      {Array.from({ length: 7 }).map((_, dayIndex) => (
        <div key={dayIndex} className={styles.dayColumn}>
          {/* Simulate header */}
          <Skeleton
            type={SkeletonTypes.rectangle}
            width="90%"
            height="40px"
            borderRadius={4}
            className={styles.dayHeaderSkeleton}
          />

          {/* Simulate multiple skeletons for events */}
          {dayIndex === 0 && (
            <Skeleton
              type={SkeletonTypes.rectangle}
              width="90%"
              height="120px"
              borderRadius={4}
              className={styles.multipleDayEventSkeleton}
              style={{ marginTop: '40px' }}
            />
          )}

          {dayIndex === 2 && (
            <>
              <Skeleton
                type={SkeletonTypes.rectangle}
                width="70%"
                height="30px"
                borderRadius={4}
                className={styles.eventSkeleton}
                style={{ marginTop: '100px' }}
              />
              <Skeleton
                type={SkeletonTypes.rectangle}
                width="30%"
                height="20px"
                borderRadius={4}
                className={styles.eventSkeleton}
                style={{ marginTop: '10px' }}
              />
            </>
          )}

          {dayIndex === 4 && (
            <>
              <Skeleton
                type={SkeletonTypes.rectangle}
                width="80%"
                height="20px"
                borderRadius={4}
                className={styles.eventSkeleton}
                style={{ marginTop: '20px' }}
              />
              <Skeleton
                type={SkeletonTypes.rectangle}
                width="50%"
                height="20px"
                borderRadius={4}
                className={styles.eventSkeleton}
                style={{ marginTop: '10px' }}
              />
              <Skeleton
                type={SkeletonTypes.rectangle}
                width="90%"
                height="50px"
                borderRadius={4}
                className={styles.eventSkeleton}
                style={{ marginTop: '50px' }}
              />
            </>
          )}

          {/* Default empty slots */}
          {Array.from({ length: 2 }).map((_, hourIndex) => (
            <Skeleton
              key={hourIndex}
              type={SkeletonTypes.rectangle}
              width="80%"
              height="40px"
              borderRadius={4}
              className={styles.hourSkeleton}
              style={{ marginTop: '10px' }}
            />
          ))}
        </div>
      ))}
    </div>
  );
};

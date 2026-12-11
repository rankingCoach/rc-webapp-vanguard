import styles from './InsightsPhoneRowsSkeleton.module.scss';

export interface InsightsPhoneRowsSkeletonProps {
  testId: string;
}

const SKELETON_ROWS = [0, 1, 2];

/** While the rows load: three rows in their shape (a name bar over three figure bars). */
export const InsightsPhoneRowsSkeleton = (props: InsightsPhoneRowsSkeletonProps) => {
  const { testId } = props;

  return (
    <div className={styles.skeleton} data-testid={testId} aria-busy={true}>
      {SKELETON_ROWS.map((row) => (
        <div key={row} className={styles.row}>
          <span className={styles.name} />
          <span className={styles.figures}>
            <span className={styles.figure} />
            <span className={styles.figure} />
            <span className={styles.figure} />
          </span>
        </div>
      ))}
    </div>
  );
};

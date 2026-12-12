import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { FlatPage } from '../FlatPage/FlatPage';
import styles from './AiVisibilityLoading.module.scss';

export interface AiVisibilityLoadingProps {
  title: string;
  description: string;
}

export const AiVisibilityLoading = ({ title, description }: AiVisibilityLoadingProps) => (
  <FlatPage title={title} description={description}>
    <div className={styles.aiVisibilityLoading}>
      <Skeleton style={{ height: 180, width: '100%', borderRadius: 16 }} />

      <div className={styles.section}>
        <Skeleton style={{ height: 20, width: 200, borderRadius: 5 }} />
        <div className={styles.categoriesGrid}>
          <Skeleton style={{ height: 160, borderRadius: 12 }} />
          <Skeleton style={{ height: 160, borderRadius: 12 }} />
          <Skeleton style={{ height: 160, borderRadius: 12 }} />
          <Skeleton style={{ height: 160, borderRadius: 12 }} />
        </div>
      </div>

      <div className={styles.section}>
        <Skeleton style={{ height: 20, width: 180, borderRadius: 5 }} />
        <div className={styles.modelsGrid}>
          <Skeleton style={{ height: 120, borderRadius: 12 }} />
          <Skeleton style={{ height: 120, borderRadius: 12 }} />
          <Skeleton style={{ height: 120, borderRadius: 12 }} />
          <Skeleton style={{ height: 120, borderRadius: 12 }} />
        </div>
      </div>

      <div className={styles.section}>
        <Skeleton style={{ height: 20, width: 160, borderRadius: 5 }} />
        <Skeleton style={{ height: 300, width: '100%', borderRadius: 12 }} />
      </div>
    </div>
  </FlatPage>
);

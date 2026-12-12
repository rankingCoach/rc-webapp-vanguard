import { Skeleton } from '@vanguard/Skeleton/Skeleton';
import { FlatPage } from '../FlatPage/FlatPage';
import { SurfaceCard } from '../SurfaceCard/SurfaceCard';
import styles from './AssistantSettingsPagePlaceholder.module.scss';

export interface AssistantSettingsPagePlaceholderProps {
  title: string;
  centeredTitle?: boolean;
}

const lineStyle = { height: 20, borderRadius: 5 };

export const AssistantSettingsPagePlaceholder = ({ title, centeredTitle }: AssistantSettingsPagePlaceholderProps) => (
  <FlatPage title={title} centeredTitle={centeredTitle}>
    <div className={styles.layout}>
      <SurfaceCard className={styles.tabBar}>
        <Skeleton style={{ ...lineStyle, width: '50%' }} />
      </SurfaceCard>
      <div className={styles.grid} data-slot="assistant-settings-placeholder-grid">
        {Array.from({ length: 4 }, (_, index) => (
          <SurfaceCard key={index} padded>
            <div className={styles.item}>
              <Skeleton style={{ ...lineStyle, width: '60%' }} className={styles.itemTitle} />
              <div className={styles.itemLines}>
                <Skeleton style={{ ...lineStyle, width: '100%' }} />
                <Skeleton style={{ ...lineStyle, width: '100%' }} />
                <Skeleton style={{ ...lineStyle, width: '100%' }} />
                <Skeleton style={{ ...lineStyle, width: '50%' }} />
              </div>
            </div>
          </SurfaceCard>
        ))}
      </div>
    </div>
  </FlatPage>
);

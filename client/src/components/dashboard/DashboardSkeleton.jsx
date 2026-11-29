import { Card } from '../common/Card/Card';
import { Skeleton } from '../common/Skeleton/Skeleton';
import styles from './DashboardSkeleton.module.css';

/**
 * Structured loading skeleton matching the Dashboard layout.
 */
export function DashboardSkeleton() {
  return (
    <div className={styles.skeletonWrapper} aria-label="Loading your live progress metrics">
      <div className={styles.metricsGrid}>
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <Card key={idx} bordered padding="md">
            <div className={styles.statSkeleton}>
              <Skeleton width="55%" height={14} />
              <Skeleton width="40%" height={28} />
              <Skeleton width="100%" height={6} />
              <Skeleton width="70%" height={12} />
            </div>
          </Card>
        ))}
      </div>

      <div className={styles.twoColGrid}>
        <Card bordered padding="md">
          <div className={styles.panelSkeleton}>
            <Skeleton width="45%" height={18} />
            <Skeleton width="100%" height={170} />
          </div>
        </Card>
        <Card bordered padding="md">
          <div className={styles.panelSkeleton}>
            <Skeleton width="40%" height={18} />
            <Skeleton width="100%" height={20} />
            <Skeleton width="100%" height={20} />
            <Skeleton width="100%" height={20} />
            <Skeleton width="100%" height={20} />
          </div>
        </Card>
      </div>

      <Card bordered padding="md">
        <div className={styles.panelSkeleton}>
          <Skeleton width="35%" height={18} />
          <Skeleton width="100%" height={40} />
          <Skeleton width="100%" height={40} />
          <Skeleton width="100%" height={40} />
        </div>
      </Card>
    </div>
  );
}

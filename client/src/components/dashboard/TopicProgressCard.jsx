import { TrendingUp } from 'lucide-react';
import { Card } from '../common/Card/Card';
import styles from './TopicProgressCard.module.css';

/**
 * Displays per-topic mastery counts and percentages from MongoDB aggregations.
 */
export function TopicProgressCard({ topicProgress = [] }) {
  return (
    <Card bordered padding="md" className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <TrendingUp size={16} className={styles.headerIcon} />
          <h3 className={styles.title}>Topic-Wise Progress</h3>
        </div>
        <span className={styles.countMeta}>
          {topicProgress.length} {topicProgress.length === 1 ? 'topic' : 'topics'}
        </span>
      </div>

      {topicProgress.length === 0 ? (
        <div className={styles.emptyNotice}>
          <TrendingUp size={28} className={styles.emptyIcon} />
          <div className={styles.emptyTitle}>No Topic Data</div>
          <div className={styles.emptyText}>
            Solve problems across arrays, trees, and dynamic programming to measure topic mastery.
          </div>
        </div>
      ) : (
        <div className={styles.topicList}>
          {topicProgress.map((item) => (
            <div key={item.topic} className={styles.topicRow}>
              <div className={styles.topicRowHeader}>
                <span className={styles.topicName}>{item.topic}</span>
                <span className={styles.topicScore}>
                  {item.solved} / {item.total} ({item.percentage}%)
                </span>
              </div>
              <div className={styles.progressBar}>
                <div
                  className={styles.progressFill}
                  style={{
                    width: `${item.percentage}%`,
                    backgroundColor:
                      item.percentage >= 70
                        ? 'var(--color-easy)'
                        : item.percentage >= 30
                        ? 'var(--color-medium)'
                        : 'var(--color-accent)'
                  }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

import { Link } from 'react-router-dom';
import { History, ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import { Card } from '../common/Card/Card';
import { Badge } from '../common/Badge/Badge';
import { formatDateTime, formatExecutionTime } from '../../utils/formatters';
import styles from './RecentSubmissionsCard.module.css';

/**
 * Recent Submissions feed on the Dashboard Overview tab.
 */
export function RecentSubmissionsCard({ recentSubmissions = [], onViewAll }) {
  return (
    <Card bordered padding="md" className={styles.panel}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <History size={16} className={styles.headerIcon} />
          <h3 className={styles.title}>Recent Submissions</h3>
        </div>
        {onViewAll && (
          <button type="button" onClick={onViewAll} className={styles.viewAllBtn}>
            <span>View all submissions</span>
            <ArrowRight size={13} />
          </button>
        )}
      </div>

      {recentSubmissions.length === 0 ? (
        <div className={styles.emptyNotice}>
          <History size={28} className={styles.emptyIcon} />
          <div className={styles.emptyTitle}>No Submissions Yet</div>
          <div className={styles.emptyText}>
            When you submit solutions in the workspace, your submission verdicts will appear here.
          </div>
        </div>
      ) : (
        <div className={styles.submissionsList}>
          {recentSubmissions.map((sub) => {
            const prob = sub.problemId || {};
            const isAccepted = sub.status === 'Accepted';

            return (
              <div key={sub._id} className={styles.submissionItem}>
                <div className={styles.itemLeft}>
                  {prob.slug ? (
                    <Link to={`/problems/${prob.slug}`} className={styles.submissionTitle}>
                      {prob.title || 'Unknown Problem'}
                    </Link>
                  ) : (
                    <span className={styles.submissionTitle}>
                      {prob.title || 'Unavailable Problem'}
                    </span>
                  )}
                  <div className={styles.itemMeta}>
                    {sub.language} · {formatDateTime(sub.createdAt)}
                  </div>
                </div>

                <div className={styles.submissionMeta}>
                  {isAccepted ? (
                    <Badge variant="easy" icon={<CheckCircle2 size={12} />}>
                      Accepted
                    </Badge>
                  ) : (
                    <Badge variant="hard" icon={<XCircle size={12} />}>
                      {sub.status}
                    </Badge>
                  )}
                  <span className={styles.runtime}>
                    {formatExecutionTime(sub.executionTimeMs)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}

import { RefreshCw, CheckCircle2, XCircle } from 'lucide-react';
import { Button } from '../common/Button/Button';
import { formatDateTime, formatExecutionTime } from '../../utils/formatters';
import styles from './ProblemSubmissionsTab.module.css';

/**
 * Displays authenticated user's previous submissions for the current problem.
 */
export function ProblemSubmissionsTab({
  user,
  submissions = [],
  loading = false,
  onRefresh
}) {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h3 className={styles.heading}>Submission History</h3>
        {user && (
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={12} />}
            loading={loading}
            onClick={onRefresh}
          >
            Refresh
          </Button>
        )}
      </div>

      {!user ? (
        <p className={styles.helperText}>
          Sign in to view your submission logs and track problem solve history.
        </p>
      ) : loading ? (
        <p className={styles.mutedText}>Loading submission history...</p>
      ) : submissions.length === 0 ? (
        <p className={styles.helperText}>
          No submissions recorded yet for this problem. Use the Submit button on the right to test
          your solution!
        </p>
      ) : (
        <div className={styles.list}>
          {submissions.map((sub) => {
            const isAccepted = sub.status === 'Accepted';
            return (
              <div key={sub._id || sub.id} className={styles.item}>
                <div className={styles.statusGroup}>
                  {isAccepted ? (
                    <CheckCircle2 size={16} color="var(--color-easy)" />
                  ) : (
                    <XCircle size={16} color="var(--color-hard)" />
                  )}
                  <span className={isAccepted ? styles.statusAccepted : styles.statusRejected}>
                    {sub.status}
                  </span>
                </div>

                <span className={styles.runtime}>{formatExecutionTime(sub.executionTimeMs)}</span>

                <span className={styles.language}>{sub.language}</span>

                <span className={styles.timestamp}>{formatDateTime(sub.createdAt)}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

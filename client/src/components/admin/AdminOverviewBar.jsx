import { Users, Code2, Send, Activity } from 'lucide-react';
import { Card } from '../common';
import styles from './AdminTab.module.css';

/**
 * Top-level Admin Overview KPI strip showing live platform statistics.
 */
export function AdminOverviewBar({ overview, loading = false }) {
  if (!overview && !loading) return null;

  const users = overview?.users || { total: 0, admins: 0, activeInWindow: 0 };
  const problems = overview?.problems || { total: 0, published: 0, draft: 0, archived: 0 };
  const submissions = overview?.submissions || { total: 0, accepted: 0, acceptanceRate: 0, last24Hours: 0 };
  const engagement = overview?.engagement || { totalBookmarks: 0, totalSolvedRecords: 0 };

  return (
    <div className={styles.overviewGrid} aria-label="Admin Platform Overview">
      <Card bordered padding="md" className={styles.kpiCard}>
        <div className={styles.kpiHeader}>
          <span>Registered Users</span>
          <Users size={15} color="var(--color-accent)" />
        </div>
        <div className={styles.kpiValue}>{loading ? '...' : users.total}</div>
        <div className={styles.kpiSub}>
          {users.admins} admin{users.admins === 1 ? '' : 's'} · {users.activeInWindow} active (30d)
        </div>
      </Card>

      <Card bordered padding="md" className={styles.kpiCard}>
        <div className={styles.kpiHeader}>
          <span>Problem Catalogue</span>
          <Code2 size={15} color="var(--color-info)" />
        </div>
        <div className={styles.kpiValue}>{loading ? '...' : problems.total}</div>
        <div className={styles.kpiSub}>
          {problems.published} published · {problems.draft} draft · {problems.archived} archived
        </div>
      </Card>

      <Card bordered padding="md" className={styles.kpiCard}>
        <div className={styles.kpiHeader}>
          <span>Submissions</span>
          <Send size={15} color="var(--color-easy)" />
        </div>
        <div className={styles.kpiValue}>{loading ? '...' : submissions.total}</div>
        <div className={styles.kpiSub}>
          {submissions.acceptanceRate}% acceptance · {submissions.last24Hours} in last 24h
        </div>
      </Card>

      <Card bordered padding="md" className={styles.kpiCard}>
        <div className={styles.kpiHeader}>
          <span>Platform Engagement</span>
          <Activity size={15} color="var(--color-warning)" />
        </div>
        <div className={styles.kpiValue}>{loading ? '...' : engagement.totalSolvedRecords}</div>
        <div className={styles.kpiSub}>
          Solved records · {engagement.totalBookmarks} saved bookmarks
        </div>
      </Card>
    </div>
  );
}

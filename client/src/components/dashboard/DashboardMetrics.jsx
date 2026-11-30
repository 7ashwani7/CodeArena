import { Target, TrendingUp, Send } from 'lucide-react';
import { Card } from '../common/Card/Card';
import styles from './DashboardMetrics.module.css';

/**
 * Reusable Dashboard KPI metrics & Easy/Medium/Hard difficulty breakdown.
 */
export function DashboardMetrics({ overview, showBookmarks = true, codingActivity = null }) {
  const easyStats = overview.difficultyStats?.easy || overview.difficultyBreakdown?.easy || { solved: 0, total: 0 };
  const mediumStats = overview.difficultyStats?.medium || overview.difficultyBreakdown?.medium || { solved: 0, total: 0 };
  const hardStats = overview.difficultyStats?.hard || overview.difficultyBreakdown?.hard || { solved: 0, total: 0 };

  const easyPct = easyStats.total > 0 ? Math.round((easyStats.solved / easyStats.total) * 100) : 0;
  const mediumPct = mediumStats.total > 0 ? Math.round((mediumStats.solved / mediumStats.total) * 100) : 0;
  const hardPct = hardStats.total > 0 ? Math.round((hardStats.solved / hardStats.total) * 100) : 0;

  return (
    <div className={styles.metricsSection}>
      <div className={styles.metricsGrid}>
        {/* 1. Total Unique Solved */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Unique Solved</span>
            <Target size={14} className={styles.accentIcon} />
          </div>
          <div className={styles.statValue}>
            {overview.totalSolved}
            <span className={styles.statTotal}> / {overview.totalProblems}</span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${Math.min(100, overview.solvedPercentage)}%`,
                backgroundColor: 'var(--color-accent)'
              }}
            />
          </div>
          <div className={styles.statSubtext}>
            {overview.solvedPercentage}% of catalogue solved
          </div>
        </Card>

        {/* 2. Easy Breakdown */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Easy Questions</span>
            <span className={styles.easyLabel}>Easy</span>
          </div>
          <div className={styles.statValue} style={{ color: 'var(--color-easy)' }}>
            {easyStats.solved}
            <span className={styles.statTotal}> / {easyStats.total}</span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${easyPct}%`,
                backgroundColor: 'var(--color-easy)'
              }}
            />
          </div>
          <div className={styles.statSubtext}>{easyPct}% mastered</div>
        </Card>

        {/* 3. Medium Breakdown */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Medium Questions</span>
            <span className={styles.mediumLabel}>Medium</span>
          </div>
          <div className={styles.statValue} style={{ color: 'var(--color-medium)' }}>
            {mediumStats.solved}
            <span className={styles.statTotal}> / {mediumStats.total}</span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${mediumPct}%`,
                backgroundColor: 'var(--color-medium)'
              }}
            />
          </div>
          <div className={styles.statSubtext}>{mediumPct}% mastered</div>
        </Card>

        {/* 4. Hard Breakdown */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Hard Questions</span>
            <span className={styles.hardLabel}>Hard</span>
          </div>
          <div className={styles.statValue} style={{ color: 'var(--color-hard)' }}>
            {hardStats.solved}
            <span className={styles.statTotal}> / {hardStats.total}</span>
          </div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${hardPct}%`,
                backgroundColor: 'var(--color-hard)'
              }}
            />
          </div>
          <div className={styles.statSubtext}>{hardPct}% mastered</div>
        </Card>

        {/* 5. Acceptance Rate */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Acceptance Rate</span>
            <TrendingUp size={14} className={styles.successIcon} />
          </div>
          <div className={styles.statValue}>{overview.submissions.acceptanceRate}%</div>
          <div className={styles.progressBar}>
            <div
              className={styles.progressFill}
              style={{
                width: `${Math.min(100, overview.submissions.acceptanceRate)}%`,
                backgroundColor: 'var(--color-easy)'
              }}
            />
          </div>
          <div className={styles.statSubtext}>
            {overview.submissions.accepted} accepted of {overview.submissions.total} total
            <div className={styles.formulaNote}>
              Formula: (Accepted / Total) × 100
            </div>
          </div>
        </Card>

        {/* 6. Total Submissions */}
        <Card bordered padding="md" className={styles.statCard}>
          <div className={styles.statLabel}>
            <span>Total Submissions</span>
            <Send size={14} className={styles.mutedIcon} />
          </div>
          <div className={styles.statValue}>{overview.submissions.total}</div>
          <div className={styles.submissionSplits}>
            <span className={styles.acceptedSplit}>
              {overview.submissions.accepted} Accepted
            </span>
            <span className={styles.splitDivider}>·</span>
            <span className={styles.otherSplit}>
              {Math.max(0, overview.submissions.total - overview.submissions.accepted)} Other
            </span>
          </div>
          <div className={styles.statSubtext}>
            {showBookmarks
              ? `${overview.bookmarkedCount || 0} bookmarked problems`
              : codingActivity
                ? `${codingActivity.activeDays || 0} active coding day${codingActivity.activeDays === 1 ? '' : 's'}`
                : 'Workspace submission runs'}
          </div>
        </Card>
      </div>
    </div>
  );
}

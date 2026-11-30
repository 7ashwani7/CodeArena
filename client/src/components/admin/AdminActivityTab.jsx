import { BarChart3, RefreshCw } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip
} from 'recharts';
import { Link } from 'react-router-dom';
import { Button, Badge, Card, EmptyState } from '../common';
import styles from './AdminTab.module.css';

export function AdminActivityTab({
  overview,
  days = 30,
  onDaysChange,
  loading = false,
  onRefresh
}) {
  const timeline = overview?.activityTimeline || [];
  const verdictBreakdown = overview?.submissions?.verdictBreakdown || [];
  const languageBreakdown = overview?.submissions?.languageBreakdown || [];
  const topicsBreakdown = overview?.problems?.topicsBreakdown || [];
  const topProblems = overview?.topProblems || [];
  const totalSubmissions = overview?.submissions?.total || 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className={styles.panel}>
        <div className={styles.panelHeader}>
          <div className={styles.panelTitleGroup}>
            <h2 className={styles.panelTitle}>
              <BarChart3 size={18} color="var(--color-accent)" />
              Platform Activity Timeline
            </h2>
            <span className={styles.countChip}>Past {days} days</span>
          </div>

          <div className={styles.toolbar}>
            <select
              className={styles.filterSelect}
              value={days}
              onChange={(e) => onDaysChange?.(Number(e.target.value))}
              aria-label="Select activity timeframe"
            >
              <option value={7}>Last 7 Days</option>
              <option value={30}>Last 30 Days</option>
              <option value={90}>Last 90 Days</option>
            </select>
            <Button
              variant="outline"
              size="sm"
              icon={<RefreshCw size={13} />}
              loading={loading}
              onClick={onRefresh}
            >
              Refresh
            </Button>
          </div>
        </div>

        {timeline.length === 0 ? (
          <EmptyState
            icon={<BarChart3 size={28} />}
            title="No Platform Activity Data"
            description="Platform submission and signup activity will populate here."
          />
        ) : (
          <div className={styles.chartBox} aria-label="Platform activity timeline chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeline} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.6} />
                <XAxis dataKey="date" stroke="var(--color-text-muted)" fontSize={11} />
                <YAxis stroke="var(--color-text-muted)" fontSize={11} allowDecimals={false} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="submissions"
                  name="Submissions"
                  stroke="var(--color-accent)"
                  fill="var(--color-accent-subtle)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="accepted"
                  name="Accepted"
                  stroke="var(--color-easy)"
                  fill="var(--color-easy-bg)"
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="newUsers"
                  name="New Users"
                  stroke="var(--color-info)"
                  fill="var(--color-info-bg)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className={styles.analyticsSplit}>
        <Card bordered padding="md">
          <h3 className={styles.panelTitle} style={{ marginBottom: '0.85rem' }}>
            Verdict Distribution
          </h3>
          {verdictBreakdown.length === 0 ? (
            <div className={styles.subLabel}>No evaluated submissions yet.</div>
          ) : (
            <div className={styles.breakdownList}>
              {verdictBreakdown.map((item) => {
                const pct =
                  totalSubmissions > 0 ? Math.round((item.count / totalSubmissions) * 100) : 0;
                return (
                  <div key={item.verdict} className={styles.breakdownItem}>
                    <div className={styles.breakdownHead}>
                      <span>{item.verdict}</span>
                      <span className={styles.monoText}>
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className={styles.barTrack}>
                      <div
                        className={styles.barFill}
                        style={{
                          width: `${pct}%`,
                          backgroundColor:
                            item.verdict === 'Accepted'
                              ? 'var(--color-easy)'
                              : item.verdict === 'Internal Error' ||
                                  item.verdict === 'Time Limit Exceeded'
                                ? 'var(--color-warning)'
                                : 'var(--color-hard)'
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <Card bordered padding="md">
          <h3 className={styles.panelTitle} style={{ marginBottom: '0.85rem' }}>
            Languages &amp; Topic Coverage
          </h3>
          <div className={styles.breakdownList}>
            {languageBreakdown.map((item) => {
              const pct =
                totalSubmissions > 0 ? Math.round((item.count / totalSubmissions) * 100) : 0;
              return (
                <div key={item.language} className={styles.breakdownItem}>
                  <div className={styles.breakdownHead}>
                    <span style={{ textTransform: 'uppercase' }}>{item.language}</span>
                    <span className={styles.monoText}>
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className={styles.barTrack}>
                    <div className={styles.barFill} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {topicsBreakdown.length > 0 && (
            <div style={{ marginTop: '1rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
              {topicsBreakdown.slice(0, 8).map((t) => (
                <Badge key={t.topic} variant="tag">
                  {t.topic} ({t.count})
                </Badge>
              ))}
            </div>
          )}
        </Card>

        <Card bordered padding="md">
          <h3 className={styles.panelTitle} style={{ marginBottom: '0.85rem' }}>
            Most Active Problems
          </h3>
          {topProblems.length === 0 ? (
            <div className={styles.subLabel}>No problem submission activity recorded yet.</div>
          ) : (
            <div className={styles.breakdownList}>
              {topProblems.map((prob) => (
                <div
                  key={prob._id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Link to={`/problems/${prob.slug}`} className={styles.problemLink}>
                    {prob.title}
                  </Link>
                  <span className={styles.monoText}>{prob.totalSubmissions} runs</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

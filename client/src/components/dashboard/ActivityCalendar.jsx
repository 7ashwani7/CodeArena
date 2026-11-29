import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, BarChart2 } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid
} from 'recharts';
import { Card } from '../common/Card/Card';
import { Button } from '../common/Button/Button';
import { Tabs } from '../common/Tabs/Tabs';
import styles from './ActivityCalendar.module.css';

function CustomChartTooltip({ active, payload, label }) {
  if (active && payload && payload.length) {
    const total = payload[0]?.value || 0;
    const accepted = payload[1]?.value || 0;
    return (
      <div className={styles.chartTooltip}>
        <div className={styles.tooltipDate}>{label}</div>
        <div className={styles.tooltipTotal}>Total Submissions: {total}</div>
        <div className={styles.tooltipAccepted}>Accepted: {accepted}</div>
      </div>
    );
  }
  return null;
}

/**
 * Coding Activity Calendar (90-day heatmap) + Trend Chart toggle.
 */
export function ActivityCalendar({ activityData = [] }) {
  const [viewMode, setViewMode] = useState('calendar'); // 'calendar' | 'chart'
  const [todayMs] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  });

  // Build exact past 91 days (13 weeks x 7 days) calendar matrix from real DB activity
  const { daysGrid, totalInWindow, activeDaysCount } = useMemo(() => {
    const activityMap = new Map(
      (activityData || []).map((item) => [item.date, item])
    );

    const days = [];
    const today = new Date(todayMs);

    let total = 0;
    let activeCount = 0;

    for (let i = 90; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const entry = activityMap.get(iso);
      const count = entry?.count || 0;
      const accepted = entry?.accepted || 0;

      if (count > 0) {
        total += count;
        activeCount += 1;
      }

      days.push({
        date: iso,
        count,
        accepted,
        level:
          count === 0
            ? 0
            : count <= 1
            ? 1
            : count <= 3
            ? 2
            : count <= 5
            ? 3
            : 4
      });
    }

    return { daysGrid: days, totalInWindow: total, activeDaysCount: activeCount };
  }, [activityData, todayMs]);

  const hasActivity = activityData && activityData.length > 0;

  return (
    <Card bordered padding="md" className={styles.panel}>
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <Calendar size={16} className={styles.headerIcon} />
            <h3 className={styles.title}>Coding Activity Calendar (Past 90 Days)</h3>
          </div>
          <p className={styles.subtitle}>
            {hasActivity
              ? `${totalInWindow} submissions across ${activeDaysCount} active day${activeDaysCount === 1 ? '' : 's'}`
              : 'Empty activity calendar — solve problems to build daily momentum'}
          </p>
        </div>

        <Tabs
          tabs={[
            { id: 'calendar', label: 'Calendar', icon: <Calendar size={13} /> },
            { id: 'chart', label: 'Trend Chart', icon: <BarChart2 size={13} /> }
          ]}
          activeTab={viewMode}
          onChange={setViewMode}
          variant="boxed"
          size="sm"
          className={styles.viewTabs}
        />
      </div>

      {viewMode === 'calendar' ? (
        <div className={styles.calendarWrapper}>
          <div
            className={styles.heatmapGrid}
            role="grid"
            aria-label="90-day coding activity heatmap"
          >
            {daysGrid.map((day) => (
              <div
                key={day.date}
                role="gridcell"
                className={`${styles.cell} ${styles[`level${day.level}`]}`}
                title={`${day.date}: ${day.count} submission${day.count === 1 ? '' : 's'} (${day.accepted} accepted)`}
                aria-label={`${day.date}: ${day.count} submissions`}
              />
            ))}
          </div>

          <div className={styles.legendRow}>
            <span>Less</span>
            <div className={styles.legendCells}>
              <span className={`${styles.cell} ${styles.level0}`} />
              <span className={`${styles.cell} ${styles.level1}`} />
              <span className={`${styles.cell} ${styles.level2}`} />
              <span className={`${styles.cell} ${styles.level3}`} />
              <span className={`${styles.cell} ${styles.level4}`} />
            </div>
            <span>More</span>
          </div>

          {!hasActivity && (
            <div className={styles.emptyCalendarOverlay}>
              <div className={styles.emptyNoticeTitle}>No Submission Activity Yet</div>
              <p className={styles.emptyNoticeText}>
                Your submission timeline and daily heatmap cells will fill in automatically as you run and submit solutions.
              </p>
              <Link to="/problems">
                <Button variant="primary" size="sm">
                  Browse Catalogue
                </Button>
              </Link>
            </div>
          )}
        </div>
      ) : !hasActivity ? (
        <div className={styles.emptyNotice}>
          <Calendar size={32} className={styles.emptyIcon} />
          <div className={styles.emptyNoticeTitle}>No Submission Activity Yet</div>
          <div className={styles.emptyNoticeText}>
            Your submission timeline will dynamically chart here as you solve problems.
          </div>
          <Link to="/problems">
            <Button variant="primary" size="sm">
              Browse Catalogue
            </Button>
          </Link>
        </div>
      ) : (
        <div className={styles.chartContainer} aria-label="Submission activity timeline chart">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={activityData}
              margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorAccepted" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.6} />
              <XAxis
                dataKey="date"
                stroke="var(--color-text-muted)"
                fontSize={11}
                tickLine={false}
              />
              <YAxis
                stroke="var(--color-text-muted)"
                fontSize={11}
                tickLine={false}
                allowDecimals={false}
              />
              <RechartsTooltip content={<CustomChartTooltip />} />
              <Area
                type="monotone"
                dataKey="count"
                name="Total Submissions"
                stroke="var(--color-accent)"
                fillOpacity={1}
                fill="url(#colorTotal)"
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="accepted"
                name="Accepted"
                stroke="var(--color-success)"
                fillOpacity={1}
                fill="url(#colorAccepted)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Card>
  );
}

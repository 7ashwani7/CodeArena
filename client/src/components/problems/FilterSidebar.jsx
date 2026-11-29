import {
  CheckCircle2,
  Clock,
  Circle,
  Bookmark,
  RotateCcw,
  SlidersHorizontal,
  X
} from 'lucide-react';
import { Button } from '../common/Button/Button';
import styles from './FilterSidebar.module.css';

const STATUS_OPTIONS = [
  { value: 'All', label: 'All Problems', icon: null },
  { value: 'Solved', label: 'Solved', icon: CheckCircle2, color: 'var(--color-easy)' },
  { value: 'Attempted', label: 'Attempted', icon: Clock, color: 'var(--color-medium)' },
  { value: 'Unsolved', label: 'Unsolved', icon: Circle, color: 'var(--color-text-muted)' }
];

const DIFFICULTY_OPTIONS = [
  { value: 'All', label: 'All Difficulties', dotColor: null },
  { value: 'Easy', label: 'Easy', dotColor: 'var(--color-easy)' },
  { value: 'Medium', label: 'Medium', dotColor: 'var(--color-medium)' },
  { value: 'Hard', label: 'Hard', dotColor: 'var(--color-hard)' }
];

/**
 * Filter Sidebar for narrowing problems by completion status, bookmarks, difficulty, and topic.
 */
export function FilterSidebar({
  status = 'All',
  onStatusChange,
  difficulty = 'All',
  onDifficultyChange,
  topic = 'All',
  onTopicChange,
  bookmarkedOnly = false,
  onBookmarkedChange,
  availableTopics = [],
  difficultyCounts = null,
  isAuthenticated = false,
  hasActiveFilters = false,
  onReset,
  mobileOpen = false,
  onMobileClose
}) {
  const normalizedTopics = [...availableTopics];
  if (
    topic &&
    topic !== 'All' &&
    !normalizedTopics.some((t) => t.name === topic)
  ) {
    normalizedTopics.unshift({ name: topic, count: null });
  }

  return (
    <aside
      className={`${styles.sidebar} ${mobileOpen ? styles.mobileOpen : ''}`}
      aria-label="Problem filters"
    >
      <div className={styles.header}>
        <div className={styles.headerTitle}>
          <SlidersHorizontal size={15} />
          <span>Filters</span>
        </div>
        <div className={styles.headerActions}>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw size={12} />}
              onClick={onReset}
              aria-label="Reset sidebar filters"
            >
              Reset
            </Button>
          )}
          {onMobileClose && (
            <button
              type="button"
              className={styles.mobileCloseBtn}
              onClick={onMobileClose}
              aria-label="Close filters panel"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Completion Status */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Completion Status</span>
        </div>
        <div className={styles.optionList} role="group" aria-label="Completion status filters">
          {STATUS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isSelected = status.toLowerCase() === opt.value.toLowerCase();
            return (
              <button
                key={opt.value}
                type="button"
                className={`${styles.optionBtn} ${isSelected ? styles.optionBtnActive : ''}`}
                onClick={() => onStatusChange(opt.value)}
                aria-pressed={isSelected}
              >
                <span className={styles.optionLeft}>
                  {Icon && <Icon size={14} style={{ color: opt.color }} />}
                  <span>{opt.label}</span>
                </span>
              </button>
            );
          })}
        </div>
        {!isAuthenticated && (
          <p className={styles.helperText}>Sign in to track personal solved and bookmarked items.</p>
        )}
      </div>

      {/* Bookmarks */}
      <div className={styles.section}>
        <button
          type="button"
          className={`${styles.optionBtn} ${bookmarkedOnly ? styles.optionBtnActive : ''}`}
          onClick={() => onBookmarkedChange(!bookmarkedOnly)}
          aria-pressed={bookmarkedOnly}
        >
          <span className={styles.optionLeft}>
            <Bookmark
              size={14}
              fill={bookmarkedOnly ? 'currentColor' : 'none'}
              style={{ color: bookmarkedOnly ? 'var(--color-accent)' : 'var(--color-text-muted)' }}
            />
            <span>Bookmarked only</span>
          </span>
          <span className={styles.toggleIndicator}>{bookmarkedOnly ? 'On' : 'Off'}</span>
        </button>
      </div>

      {/* Difficulty */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Difficulty</span>
        </div>
        <div className={styles.optionList} role="group" aria-label="Difficulty level filters">
          {DIFFICULTY_OPTIONS.map((opt) => {
            const isSelected = difficulty.toLowerCase() === opt.value.toLowerCase();
            const count =
              opt.value === 'All'
                ? difficultyCounts
                  ? (difficultyCounts.Easy || 0) +
                    (difficultyCounts.Medium || 0) +
                    (difficultyCounts.Hard || 0)
                  : null
                : difficultyCounts?.[opt.value] ?? null;

            return (
              <button
                key={opt.value}
                type="button"
                className={`${styles.optionBtn} ${isSelected ? styles.optionBtnActive : ''}`}
                onClick={() => onDifficultyChange(opt.value)}
                aria-pressed={isSelected}
              >
                <span className={styles.optionLeft}>
                  {opt.dotColor && (
                    <span
                      className={styles.difficultyDot}
                      style={{ backgroundColor: opt.dotColor }}
                      aria-hidden="true"
                    />
                  )}
                  <span>{opt.label}</span>
                </span>
                {count !== null && <span className={styles.countBadge}>{count}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Topics from MongoDB */}
      <div className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.sectionTitle}>Topics</span>
        </div>
        <div className={styles.topicList} role="group" aria-label="Topic filters">
          <button
            type="button"
            className={`${styles.optionBtn} ${topic === 'All' ? styles.optionBtnActive : ''}`}
            onClick={() => onTopicChange('All')}
            aria-pressed={topic === 'All'}
          >
            <span className={styles.optionLeft}>
              <span>All Topics</span>
            </span>
          </button>

          {normalizedTopics.map((item) => {
            const isSelected = topic === item.name;
            return (
              <button
                key={item.name}
                type="button"
                className={`${styles.optionBtn} ${isSelected ? styles.optionBtnActive : ''}`}
                onClick={() => onTopicChange(item.name)}
                aria-pressed={isSelected}
              >
                <span className={styles.optionLeft}>
                  <span className={styles.topicName}>{item.name}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span className={styles.countBadge}>{item.count}</span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

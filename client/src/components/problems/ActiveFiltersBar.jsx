import { X } from 'lucide-react';
import styles from './ActiveFiltersBar.module.css';

/**
 * Displays active catalogue filter chips with single-click removal.
 */
export function ActiveFiltersBar({
  search = '',
  difficulty = 'All',
  status = 'All',
  topic = 'All',
  bookmarkedOnly = false,
  onClearSearch,
  onClearDifficulty,
  onClearStatus,
  onClearTopic,
  onClearBookmarked,
  onClearAll
}) {
  const chips = [];

  if (search && search.trim()) {
    chips.push({ key: 'search', label: `Search: "${search.trim()}"`, onRemove: onClearSearch });
  }
  if (difficulty && difficulty !== 'All') {
    chips.push({ key: 'difficulty', label: `Difficulty: ${difficulty}`, onRemove: onClearDifficulty });
  }
  if (status && status !== 'All') {
    chips.push({ key: 'status', label: `Status: ${status}`, onRemove: onClearStatus });
  }
  if (topic && topic !== 'All') {
    chips.push({ key: 'topic', label: `Topic: ${topic}`, onRemove: onClearTopic });
  }
  if (bookmarkedOnly) {
    chips.push({ key: 'bookmarked', label: 'Bookmarked only', onRemove: onClearBookmarked });
  }

  if (chips.length === 0) return null;

  return (
    <div className={styles.bar} aria-label="Active filters">
      {chips.map((chip) => (
        <span key={chip.key} className={styles.chip}>
          <span>{chip.label}</span>
          <button
            type="button"
            className={styles.removeBtn}
            onClick={chip.onRemove}
            aria-label={`Remove ${chip.label} filter`}
          >
            <X size={12} />
          </button>
        </span>
      ))}

      <button type="button" className={styles.clearAllBtn} onClick={onClearAll}>
        Clear all
      </button>
    </div>
  );
}

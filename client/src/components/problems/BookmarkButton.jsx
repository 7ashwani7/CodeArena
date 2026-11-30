import { Bookmark } from 'lucide-react';
import styles from './BookmarkButton.module.css';

/**
 * Reusable Bookmark toggle button supporting icon-only table cells and labeled toolbar actions.
 */
export function BookmarkButton({
  isBookmarked = false,
  onToggle,
  disabled = false,
  loading = false,
  variant = 'icon',
  size = 15,
  title,
  ariaLabel,
  className = ''
}) {
  const defaultLabel = isBookmarked ? 'Remove bookmark' : 'Bookmark problem';
  const resolvedAriaLabel = ariaLabel || defaultLabel;
  const resolvedTitle = title || defaultLabel;
  const variantClass = variant === 'pill' ? styles.pillBtn : styles.iconBtn;

  return (
    <button
      type="button"
      className={`${variantClass} ${isBookmarked ? styles.active : ''} ${className}`}
      aria-label={resolvedAriaLabel}
      aria-pressed={Boolean(isBookmarked)}
      title={resolvedTitle}
      disabled={disabled || loading}
      onClick={onToggle}
    >
      <Bookmark size={size} fill={isBookmarked ? 'currentColor' : 'none'} />
      {variant === 'pill' && <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>}
    </button>
  );
}

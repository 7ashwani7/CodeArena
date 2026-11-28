/**
 * General helper utilities for client.
 */

export function classNames(...classes) {
  return classes.filter(Boolean).join(' ');
}

export function truncateText(text, maxLength = 100) {
  if (!text || text.length <= maxLength) return text;
  return `${text.slice(0, maxLength)}...`;
}

export function getDifficultyColor(difficulty) {
  switch ((difficulty || '').toLowerCase()) {
    case 'easy':
      return 'var(--color-success, #10b981)';
    case 'medium':
      return 'var(--color-warning, #f59e0b)';
    case 'hard':
      return 'var(--color-error, #ef4444)';
    default:
      return 'var(--color-text-secondary, #94a3b8)';
  }
}

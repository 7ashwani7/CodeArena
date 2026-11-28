/**
 * Client-side formatting utility functions.
 */

export function formatDate(isoString, options = {}) {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    return d.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      ...options
    });
  } catch {
    return '—';
  }
}

export function formatDateTime(isoString) {
  return formatDate(isoString, {
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatExecutionTime(ms) {
  if (ms === null || ms === undefined || Number.isNaN(ms)) return '—';
  if (ms < 1) return '< 1 ms';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function formatMemory(kb) {
  if (kb === null || kb === undefined || Number.isNaN(kb)) return '—';
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function formatAcceptanceRate(rate) {
  if (rate === null || rate === undefined || Number.isNaN(rate)) return '0.0%';
  return `${Number(rate).toFixed(1)}%`;
}

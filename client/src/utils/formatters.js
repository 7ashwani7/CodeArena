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

/**
 * Returns a reliable numeric acceptance rate for a problem when backed by real submissions,
 * or null when no reliable submission history exists yet.
 * @param {object} problem
 * @returns {number|null}
 */
export function getReliableAcceptanceRate(problem) {
  if (!problem) return null;
  if (problem.hasReliableAcceptance === false) return null;

  if (typeof problem.submissionCount === 'number') {
    if (problem.submissionCount <= 0) return null;
    if (typeof problem.acceptanceRate === 'number' && !Number.isNaN(problem.acceptanceRate)) {
      return problem.acceptanceRate;
    }
    if (typeof problem.acceptedCount === 'number' && !Number.isNaN(problem.acceptedCount)) {
      return (problem.acceptedCount / problem.submissionCount) * 100;
    }
    return null;
  }

  if (
    typeof problem.acceptanceRate === 'number' &&
    !Number.isNaN(problem.acceptanceRate) &&
    problem.acceptanceRate > 0
  ) {
    return problem.acceptanceRate;
  }

  return null;
}

/**
 * Formats a problem's acceptance rate for UI display, showing an em dash when unreliable.
 * @param {object} problem
 * @returns {string}
 */
export function formatProblemAcceptance(problem) {
  const rate = getReliableAcceptanceRate(problem);
  if (rate === null) return '—';
  return `${Number(rate).toFixed(1)}%`;
}

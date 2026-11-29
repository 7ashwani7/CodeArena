const ALLOWED_DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard']);
const VALID_COMPLETION_STATUSES = new Set(['solved', 'attempted', 'unsolved']);
const SIMPLE_SORT_MAP = {
  newest: { createdAt: -1, _id: -1 },
  oldest: { createdAt: 1, _id: 1 },
  title_asc: { title: 1, _id: 1 },
  title_desc: { title: -1, _id: -1 }
};

/**
 * Escapes special regex characters in a user search string to prevent regex injection.
 */
export function escapeRegex(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Safely constructs a Mongoose filter object from validated query parameters.
 * Strictly avoids arbitrary client object injection into MongoDB queries.
 */
export function buildProblemFilter(queryParams = {}, includeUnpublished = false) {
  const filter = {};

  // Restrict to published problems unless explicit admin override
  if (!includeUnpublished) {
    filter.publicationStatus = 'published';
  } else if (typeof queryParams.status === 'string' && ['published', 'draft', 'archived'].includes(queryParams.status.toLowerCase())) {
    filter.publicationStatus = queryParams.status.toLowerCase();
  }

  // Difficulty filter (strict whitelist)
  if (typeof queryParams.difficulty === 'string') {
    const capitalized = queryParams.difficulty.charAt(0).toUpperCase() + queryParams.difficulty.slice(1).toLowerCase();
    if (ALLOWED_DIFFICULTIES.has(capitalized)) {
      filter.difficulty = capitalized;
    }
  }

  // Topic filter (exact match in topics array)
  if (typeof queryParams.topic === 'string' && queryParams.topic.trim()) {
    filter.topics = queryParams.topic.trim();
  }

  // Search keyword (case-insensitive substring match on title)
  if (typeof queryParams.search === 'string' && queryParams.search.trim()) {
    const sanitizedSearch = escapeRegex(queryParams.search.trim());
    filter.title = { $regex: sanitizedSearch, $options: 'i' };
  }

  return filter;
}

/**
 * Resolves the requested catalog completion status filter ('solved' | 'attempted' | 'unsolved' | null).
 */
export function parseCatalogStatusFilter(queryParams = {}) {
  if (typeof queryParams.status !== 'string') return null;
  const normalized = queryParams.status.trim().toLowerCase();
  return VALID_COMPLETION_STATUSES.has(normalized) ? normalized : null;
}

/**
 * Resolves the catalog sort key and whether aggregation ranking is required.
 */
export function parseCatalogSortOption(queryParams = {}) {
  const rawSort = typeof queryParams.sort === 'string' ? queryParams.sort.trim().toLowerCase() : 'newest';
  if (rawSort in SIMPLE_SORT_MAP) {
    return { key: rawSort, mode: 'find', sortSpec: SIMPLE_SORT_MAP[rawSort] };
  }
  if (rawSort === 'difficulty_asc' || rawSort === 'difficulty_desc') {
    return { key: rawSort, mode: 'difficulty', direction: rawSort === 'difficulty_asc' ? 1 : -1 };
  }
  if (rawSort === 'acceptance_asc' || rawSort === 'acceptance_desc') {
    return { key: rawSort, mode: 'acceptance', direction: rawSort === 'acceptance_asc' ? 1 : -1 };
  }
  return { key: 'newest', mode: 'find', sortSpec: SIMPLE_SORT_MAP.newest };
}

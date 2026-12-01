import { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, AlertCircle } from 'lucide-react';
import { Input } from '../../components/common/Input/Input';
import { Select } from '../../components/common/Select/Select';
import { Button } from '../../components/common/Button/Button';
import { EmptyState } from '../../components/common/EmptyState/EmptyState';
import { Pagination } from '../../components/common/Pagination/Pagination';
import { ProblemTableSkeleton } from '../../components/common/Skeleton/Skeleton';
import {
  FilterSidebar,
  ProblemTable,
  ActiveFiltersBar
} from '../../components/problems';
import { problemService } from '../../services/problemService';
import { userService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import styles from './ProblemsPage.module.css';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Sort: Newest' },
  { value: 'oldest', label: 'Sort: Oldest' },
  { value: 'title_asc', label: 'Sort: Title (A–Z)' },
  { value: 'title_desc', label: 'Sort: Title (Z–A)' },
  { value: 'difficulty_asc', label: 'Sort: Difficulty (Easy → Hard)' },
  { value: 'difficulty_desc', label: 'Sort: Difficulty (Hard → Easy)' },
  { value: 'acceptance_desc', label: 'Sort: Acceptance (High → Low)' },
  { value: 'acceptance_asc', label: 'Sort: Acceptance (Low → High)' }
];

const VALID_DIFFICULTIES = new Set(['All', 'Easy', 'Medium', 'Hard']);
const VALID_STATUSES = new Set(['All', 'Solved', 'Attempted', 'Unsolved']);
const VALID_SORTS = new Set(SORT_OPTIONS.map((opt) => opt.value));

function normalizeEnumParam(value, validSet, fallback) {
  if (!value || typeof value !== 'string') return fallback;
  const normalized = value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
  return validSet.has(normalized) ? normalized : fallback;
}

export function ProblemsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  // Initialize filter, sort, and pagination state from URL query parameters
  const [search, setSearch] = useState(() => searchParams.get('search') || '');
  const [selectedTopic, setSelectedTopic] = useState(() => searchParams.get('topic') || 'All');
  const [selectedDifficulty, setSelectedDifficulty] = useState(() =>
    normalizeEnumParam(searchParams.get('difficulty'), VALID_DIFFICULTIES, 'All')
  );
  const [selectedStatus, setSelectedStatus] = useState(() =>
    normalizeEnumParam(searchParams.get('status'), VALID_STATUSES, 'All')
  );
  const [selectedSort, setSelectedSort] = useState(() => {
    const rawSort = searchParams.get('sort')?.toLowerCase();
    return rawSort && VALID_SORTS.has(rawSort) ? rawSort : 'newest';
  });
  const [bookmarkedOnly, setBookmarkedOnly] = useState(
    () => searchParams.get('bookmarked') === 'true'
  );
  const [currentPage, setCurrentPage] = useState(() => {
    const p = Number.parseInt(searchParams.get('page'), 10);
    return Number.isInteger(p) && p > 0 ? p : 1;
  });

  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Debounce search input by 300ms to avoid rapid API requests
  const debouncedSearch = useDebounce(search, 300);

  // Data fetching states
  const [problems, setProblems] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
    hasNextPage: false,
    hasPrevPage: false,
    facets: null
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Sync active filters, sort, and pagination back to URL search parameters
  const updateUrlParams = useCallback(
    (nextState) => {
      const params = new URLSearchParams();
      if (nextState.search && nextState.search.trim()) {
        params.set('search', nextState.search.trim());
      }
      if (nextState.topic && nextState.topic !== 'All') {
        params.set('topic', nextState.topic);
      }
      if (nextState.difficulty && nextState.difficulty !== 'All') {
        params.set('difficulty', nextState.difficulty);
      }
      if (nextState.status && nextState.status !== 'All') {
        params.set('status', nextState.status.toLowerCase());
      }
      if (nextState.sort && nextState.sort !== 'newest') {
        params.set('sort', nextState.sort);
      }
      if (nextState.bookmarked) {
        params.set('bookmarked', 'true');
      }
      if (nextState.page > 1) {
        params.set('page', nextState.page.toString());
      }
      setSearchParams(params, { replace: true });
    },
    [setSearchParams]
  );

  const fetchProblems = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await problemService.getProblems({
        search: debouncedSearch,
        topic: selectedTopic,
        difficulty: selectedDifficulty,
        status: selectedStatus,
        sort: selectedSort,
        bookmarked: bookmarkedOnly,
        page: currentPage,
        limit: 10
      });

      setProblems(result.problems || []);
      setMeta(
        result.meta || {
          page: currentPage,
          limit: 10,
          totalItems: result.problems?.length || 0,
          totalPages: 1,
          hasNextPage: false,
          hasPrevPage: false,
          facets: null
        }
      );
    } catch (err) {
      setError(err.message || 'Failed to load practice problems from server');
      setProblems([]);
      setMeta((prev) => ({
        ...prev,
        totalItems: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false
      }));
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    selectedTopic,
    selectedDifficulty,
    selectedStatus,
    selectedSort,
    bookmarkedOnly,
    currentPage
  ]);

  useEffect(() => {
    fetchProblems();
  }, [fetchProblems]);

  useEffect(() => {
    updateUrlParams({
      search: debouncedSearch,
      topic: selectedTopic,
      difficulty: selectedDifficulty,
      status: selectedStatus,
      sort: selectedSort,
      bookmarked: bookmarkedOnly,
      page: currentPage
    });
  }, [
    debouncedSearch,
    selectedTopic,
    selectedDifficulty,
    selectedStatus,
    selectedSort,
    bookmarkedOnly,
    currentPage,
    updateUrlParams
  ]);

  // Filter change handlers (all preserve other selected filters while resetting to page 1)
  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearch('');
    setCurrentPage(1);
  };

  const handleDifficultyChange = (nextDifficulty) => {
    setSelectedDifficulty(nextDifficulty);
    setCurrentPage(1);
  };

  const handleStatusChange = (nextStatus) => {
    setSelectedStatus(nextStatus);
    setCurrentPage(1);
  };

  const handleTopicChange = (nextTopic) => {
    setSelectedTopic(nextTopic);
    setCurrentPage(1);
    setMobileFiltersOpen(false);
  };

  const handleBookmarkedChange = (nextBookmarked) => {
    setBookmarkedOnly(nextBookmarked);
    setCurrentPage(1);
  };

  const handleSortChange = (nextSort) => {
    setSelectedSort(nextSort);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setSelectedTopic('All');
    setSelectedDifficulty('All');
    setSelectedStatus('All');
    setSelectedSort('newest');
    setBookmarkedOnly(false);
    setCurrentPage(1);
    setSearchParams({}, { replace: true });
    setMobileFiltersOpen(false);
  };

  const handleToggleBookmark = async (problemId) => {
    if (!user) {
      toast.info('Please sign in to bookmark problems');
      return;
    }

    setProblems((prev) =>
      prev.map((p) => (p._id === problemId ? { ...p, isBookmarked: !p.isBookmarked } : p))
    );

    try {
      const res = await userService.toggleBookmark(problemId);
      setProblems((prev) => {
        if (bookmarkedOnly && !res.bookmarked) {
          return prev.filter((p) => p._id !== problemId);
        }
        return prev.map((p) =>
          p._id === problemId ? { ...p, isBookmarked: res.bookmarked } : p
        );
      });
      if (res.bookmarked) {
        toast.success('Problem bookmarked');
      } else {
        toast.info('Bookmark removed');
      }
    } catch {
      setProblems((prev) =>
        prev.map((p) => (p._id === problemId ? { ...p, isBookmarked: !p.isBookmarked } : p))
      );
      toast.error('Failed to update bookmark');
    }
  };

  // Derive topic list strictly from MongoDB facets, falling back to loaded rows if facets omitted
  const availableTopics = useMemo(() => {
    if (Array.isArray(meta.facets?.topics) && meta.facets.topics.length > 0) {
      return meta.facets.topics;
    }
    const topicSet = new Set();
    for (const p of problems) {
      if (Array.isArray(p.topics)) {
        for (const t of p.topics) {
          topicSet.add(t);
        }
      }
    }
    return [...topicSet].sort().map((name) => ({ name, count: null }));
  }, [meta.facets, problems]);

  const activeFilterCount = [
    Boolean(search.trim()),
    selectedTopic !== 'All',
    selectedDifficulty !== 'All',
    selectedStatus !== 'All',
    bookmarkedOnly
  ].filter(Boolean).length;

  const hasActiveFilters = activeFilterCount > 0;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.headerTop}>
          <h1 className={styles.title}>Problem Catalogue</h1>
          {!loading && meta.totalItems > 0 && (
            <span className={styles.totalCountBadge}>{meta.totalItems} problems</span>
          )}
        </div>
        <p className={styles.subtitle}>
          Browse and practice algorithmic challenges across foundational data structures and
          patterns.
        </p>
      </div>

      <div className={styles.catalogLayout}>
        <FilterSidebar
          status={selectedStatus}
          onStatusChange={handleStatusChange}
          difficulty={selectedDifficulty}
          onDifficultyChange={handleDifficultyChange}
          topic={selectedTopic}
          onTopicChange={handleTopicChange}
          bookmarkedOnly={bookmarkedOnly}
          onBookmarkedChange={handleBookmarkedChange}
          availableTopics={availableTopics}
          difficultyCounts={meta.facets?.difficulties || null}
          isAuthenticated={Boolean(user)}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          mobileOpen={mobileFiltersOpen}
          onMobileClose={() => setMobileFiltersOpen(false)}
        />

        <div className={styles.mainContent}>
          {/* Search, Quick Difficulty, and Sort Toolbar */}
          <div className={styles.toolbar}>
            <div className={styles.searchBox}>
              <Input
                placeholder="Search problems by title..."
                value={search}
                onChange={handleSearchChange}
                clearable
                onClear={handleClearSearch}
                icon={<Search size={14} />}
                aria-label="Search problems by title"
              />
            </div>

            <div className={styles.toolbarSelects}>
              <Select
                options={['All', 'Easy', 'Medium', 'Hard']}
                value={selectedDifficulty}
                onChange={(e) => handleDifficultyChange(e.target.value)}
                aria-label="Filter by difficulty"
              />

              <Select
                options={SORT_OPTIONS}
                value={selectedSort}
                onChange={(e) => handleSortChange(e.target.value)}
                aria-label="Sort problems"
              />

              <Button
                variant="secondary"
                size="sm"
                className={styles.mobileFilterToggle}
                icon={<SlidersHorizontal size={14} />}
                onClick={() => setMobileFiltersOpen((prev) => !prev)}
                aria-expanded={mobileFiltersOpen}
              >
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </Button>
            </div>
          </div>

          <ActiveFiltersBar
            search={search}
            difficulty={selectedDifficulty}
            status={selectedStatus}
            topic={selectedTopic}
            bookmarkedOnly={bookmarkedOnly}
            onClearSearch={handleClearSearch}
            onClearDifficulty={() => handleDifficultyChange('All')}
            onClearStatus={() => handleStatusChange('All')}
            onClearTopic={() => handleTopicChange('All')}
            onClearBookmarked={() => handleBookmarkedChange(false)}
            onClearAll={handleResetFilters}
          />

          <div className={styles.metaRow}>
            <span>
              Showing <strong>{problems.length}</strong> of <strong>{meta.totalItems}</strong>{' '}
              problems
            </span>
            <span>
              Page {meta.page} of {Math.max(meta.totalPages || 1, 1)}
            </span>
          </div>

          {error && (
            <div className={styles.errorBanner} role="alert">
              <div className={styles.errorText}>
                <AlertCircle size={18} />
                <span>{error}</span>
              </div>
              <Button variant="secondary" size="sm" onClick={fetchProblems}>
                Retry
              </Button>
            </div>
          )}

          {loading ? (
            <ProblemTableSkeleton rows={8} />
          ) : error ? null : problems.length === 0 ? (
            <EmptyState
              title="No problems found"
              description={
                !user && (selectedStatus === 'Solved' || selectedStatus === 'Attempted' || bookmarkedOnly)
                  ? 'Sign in to view your solved, attempted, or bookmarked problems, or clear active filters.'
                  : 'No problems match your current search or filter criteria. Try adjusting or clearing your filters.'
              }
              actionLabel="Clear all filters"
              onAction={handleResetFilters}
            />
          ) : (
            <ProblemTable
              problems={problems}
              page={meta.page || 1}
              limit={meta.limit || 10}
              sort={selectedSort}
              onSortChange={handleSortChange}
              onTopicClick={(clickedTopic) => handleTopicChange(clickedTopic)}
              onToggleBookmark={handleToggleBookmark}
            />
          )}

          {!loading && !error && (meta.totalPages || 1) > 1 && (
            <div className={styles.paginationFooter}>
              <Pagination
                currentPage={meta.page || currentPage}
                totalPages={meta.totalPages || 1}
                onPageChange={(nextPage) => setCurrentPage(nextPage)}
                showFirstLast
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

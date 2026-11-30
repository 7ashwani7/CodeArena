import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  Search,
  CheckCircle2,
  Clock,
  Circle,
  AlertCircle,
  RefreshCw,
  Code2,
  X
} from 'lucide-react';
import {
  Button,
  Badge,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  ProblemTableSkeleton,
  EmptyState
} from '../../components/common';
import { BookmarkButton } from '../../components/problems';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { userService } from '../../services/userService';
import { formatDateTime, formatProblemAcceptance } from '../../utils/formatters';
import styles from './BookmarksPage.module.css';

const DIFFICULTY_OPTIONS = ['All', 'Easy', 'Medium', 'Hard'];
const STATUS_OPTIONS = ['All', 'Solved', 'Attempted', 'Unsolved'];

function renderStatusIcon(status) {
  if (status === 'Solved') {
    return (
      <span title="Solved" aria-label="Solved">
        <CheckCircle2 size={16} color="var(--color-easy)" />
      </span>
    );
  }
  if (status === 'Attempted') {
    return (
      <span title="Attempted" aria-label="Attempted">
        <Clock size={16} color="var(--color-medium)" />
      </span>
    );
  }
  return (
    <span title="Unsolved" aria-label="Unsolved">
      <Circle size={14} color="var(--color-text-muted)" />
    </span>
  );
}

export function BookmarksPage() {
  const toast = useToast();

  const [bookmarks, setBookmarks] = useState([]);
  const [meta, setMeta] = useState({
    page: 1,
    limit: 10,
    totalItems: 0,
    totalPages: 1,
    facets: {
      topics: [],
      difficulties: { Easy: 0, Medium: 0, Hard: 0 },
      statuses: { Solved: 0, Attempted: 0, Unsolved: 0 },
      totalSaved: 0
    }
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [topic, setTopic] = useState('All');
  const [status, setStatus] = useState('All');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 300);

  const loadBookmarks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await userService.getBookmarks({
        page,
        limit: 10,
        search: debouncedSearch.trim() || undefined,
        difficulty,
        topic,
        status
      });
      setBookmarks(response.bookmarks || []);
      if (response.meta) {
        setMeta(response.meta);
      }
    } catch (err) {
      setError(err?.message || 'Failed to load saved problems');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, difficulty, topic, status]);

  useEffect(() => {
    loadBookmarks();
  }, [loadBookmarks]);

  const handleSearchChange = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDifficultyChange = (e) => {
    setDifficulty(e.target.value);
    setPage(1);
  };

  const handleTopicChange = (e) => {
    setTopic(e.target.value);
    setPage(1);
  };

  const handleStatusChange = (e) => {
    setStatus(e.target.value);
    setPage(1);
  };

  const handleResetFilters = () => {
    setSearch('');
    setDifficulty('All');
    setTopic('All');
    setStatus('All');
    setPage(1);
  };

  const handleRemoveBookmark = async (problem) => {
    const problemId = problem?._id || problem?.id;
    if (!problemId) return;

    const previousBookmarks = bookmarks;
    const nextList = bookmarks.filter((b) => (b.problem?._id || b.problem?.id) !== problemId);
    setBookmarks(nextList);

    try {
      await userService.removeBookmark(problemId);
      toast.info(`Removed "${problem.title}" from saved problems`);
      if (nextList.length === 0 && page > 1) {
        setPage((p) => p - 1);
      } else {
        loadBookmarks();
      }
    } catch (err) {
      setBookmarks(previousBookmarks);
      toast.error(err?.message || 'Failed to remove bookmark');
    }
  };

  const hasActiveFilters =
    Boolean(search.trim()) || difficulty !== 'All' || topic !== 'All' || status !== 'All';
  const facetTopics = meta?.facets?.topics || [];
  const totalSaved = meta?.facets?.totalSaved ?? meta?.totalItems ?? bookmarks.length;
  const solvedSaved = meta?.facets?.statuses?.Solved ?? 0;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>
              <Bookmark size={22} color="var(--color-accent)" />
              <span>Saved Problems</span>
            </h1>
            <Badge variant="accent">{totalSaved} saved</Badge>
            <Badge variant="solved">{solvedSaved} solved</Badge>
          </div>
          <p className={styles.subtitle}>
            Manage your bookmarked challenges, filter by difficulty or topic, and track completion progress.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            variant="ghost"
            size="sm"
            icon={<RefreshCw size={14} />}
            loading={loading}
            onClick={loadBookmarks}
          >
            Refresh
          </Button>
          <Link to="/problems">
            <Button variant="primary" size="sm" icon={<Code2 size={14} />}>
              Browse Catalogue
            </Button>
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="search"
              className={styles.searchInput}
              value={search}
              onChange={handleSearchChange}
              placeholder="Search saved problems by title..."
              aria-label="Search bookmarked problems"
            />
          </div>

          <select
            className={styles.selectInput}
            value={difficulty}
            onChange={handleDifficultyChange}
            aria-label="Filter bookmarks by difficulty"
          >
            {DIFFICULTY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'All' ? 'All Difficulties' : opt}
              </option>
            ))}
          </select>

          <select
            className={styles.selectInput}
            value={topic}
            onChange={handleTopicChange}
            aria-label="Filter bookmarks by topic"
          >
            <option value="All">All Topics</option>
            {facetTopics.map((item) => (
              <option key={item.topic} value={item.topic}>
                {item.topic} ({item.count})
              </option>
            ))}
          </select>

          <select
            className={styles.selectInput}
            value={status}
            onChange={handleStatusChange}
            aria-label="Filter bookmarks by solved status"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'All' ? 'All Statuses' : opt}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              icon={<X size={14} />}
              onClick={handleResetFilters}
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Content States */}
      {loading ? (
        <ProblemTableSkeleton rows={6} />
      ) : error ? (
        <div className={styles.errorAlert} role="alert">
          <div className={styles.errorGroup}>
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadBookmarks}>
            Retry
          </Button>
        </div>
      ) : bookmarks.length === 0 ? (
        hasActiveFilters ? (
          <EmptyState
            icon={<Bookmark size={28} />}
            title="No Bookmarks Match Filters"
            description="No saved problems match your active search or filters. Clear filters to view all bookmarks."
            action={
              <Button variant="outline" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            }
          />
        ) : (
          <EmptyState
            icon={<Bookmark size={28} />}
            title="No Saved Problems Yet"
            description="Bookmark coding challenges from the catalogue or workspace to build your personalized revision list."
            action={
              <Link to="/problems">
                <Button variant="primary" size="sm" icon={<Code2 size={14} />}>
                  Browse Catalogue
                </Button>
              </Link>
            }
          />
        )
      ) : (
        <>
          <Table aria-label="Saved problems list">
            <TableHeader>
              <TableRow hover={false}>
                <TableHead width={64} align="center">
                  Status
                </TableHead>
                <TableHead>Title</TableHead>
                <TableHead width={110}>Difficulty</TableHead>
                <TableHead width={120}>Acceptance</TableHead>
                <TableHead>Topics</TableHead>
                <TableHead width={150}>Saved At</TableHead>
                <TableHead width={140} align="right">
                  Actions
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookmarks.map((item) => {
                const prob = item.problem || {};
                const probStatus = prob.status || 'Unsolved';
                const topicsList = Array.isArray(prob.topics) ? prob.topics : [];

                return (
                  <TableRow key={item.bookmarkId || prob._id}>
                    <TableCell align="center">{renderStatusIcon(probStatus)}</TableCell>

                    <TableCell>
                      <Link to={`/problems/${prob.slug}`} className={styles.problemTitleLink}>
                        {prob.title}
                      </Link>
                    </TableCell>

                    <TableCell>
                      <Badge variant={(prob.difficulty || 'Easy').toLowerCase()}>
                        {prob.difficulty}
                      </Badge>
                    </TableCell>

                    <TableCell className={styles.monoText}>
                      {formatProblemAcceptance(prob)}
                    </TableCell>

                    <TableCell>
                      <div className={styles.topicsCell}>
                        {topicsList.slice(0, 3).map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            className={styles.topicFilterBtn}
                            onClick={() => {
                              setTopic(tag);
                              setPage(1);
                            }}
                            title={`Filter by ${tag}`}
                          >
                            <Badge variant="tag">{tag}</Badge>
                          </button>
                        ))}
                      </div>
                    </TableCell>

                    <TableCell className={styles.monoText}>
                      {formatDateTime(item.bookmarkedAt)}
                    </TableCell>

                    <TableCell align="right">
                      <div className={styles.actionsCell}>
                        <Link to={`/problems/${prob.slug}`}>
                          <Button variant="secondary" size="sm">
                            Practice
                          </Button>
                        </Link>
                        <BookmarkButton
                          isBookmarked
                          ariaLabel={`Remove bookmark for ${prob.title}`}
                          title="Remove bookmark"
                          onToggle={() => handleRemoveBookmark(prob)}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {meta.totalPages > 1 && (
            <div className={styles.paginationRow}>
              <span className={styles.paginationSummary}>
                Page {meta.page} of {meta.totalPages} ({meta.totalItems} matching saved)
              </span>
              <Pagination
                currentPage={meta.page}
                totalPages={meta.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

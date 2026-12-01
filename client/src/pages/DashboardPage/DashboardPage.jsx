import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  Bookmark,
  History,
  LayoutDashboard,
  AlertCircle,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Filter,
  RefreshCw
} from 'lucide-react';
import {
  Button,
  Badge,
  Card,
  Tabs,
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
import {
  DashboardMetrics,
  ActivityCalendar,
  TopicProgressCard,
  ContinueSolvingCard,
  RecentSubmissionsCard,
  BookmarkedPreviewCard,
  DashboardSkeleton
} from '../../components/dashboard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { userService } from '../../services/userService';
import { submissionService } from '../../services/submissionService';
import { formatDateTime, formatExecutionTime, formatMemory } from '../../utils/formatters';
import styles from './DashboardPage.module.css';

export function DashboardPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'history' | 'bookmarks'

  // Progress overview data state
  const [progressData, setProgressData] = useState(null);
  const [loadingProgress, setLoadingProgress] = useState(true);
  const [progressError, setProgressError] = useState(null);

  // Submissions history state
  const [historySubmissions, setHistorySubmissions] = useState([]);
  const [historyMeta, setHistoryMeta] = useState({ page: 1, limit: 15, totalItems: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState(null);
  const [historyFilters, setHistoryFilters] = useState({
    status: '',
    language: '',
    startDate: '',
    endDate: '',
    page: 1
  });

  // Bookmarks state
  const [bookmarks, setBookmarks] = useState([]);
  const [bookmarksMeta, setBookmarksMeta] = useState({ page: 1, limit: 20, totalItems: 0, totalPages: 1 });
  const [bookmarksLoading, setBookmarksLoading] = useState(false);
  const [bookmarksError, setBookmarksError] = useState(null);

  // Fetch aggregate progress data
  const loadProgress = useCallback(async () => {
    setLoadingProgress(true);
    setProgressError(null);
    try {
      const data = await userService.getUserProgress();
      setProgressData(data);
    } catch (err) {
      setProgressError(err.message || 'Failed to load progress metrics');
    } finally {
      setLoadingProgress(false);
    }
  }, []);

  // Fetch paginated submission history with filters
  const loadHistory = useCallback(async (filters = historyFilters) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const { submissions, meta } = await submissionService.getMySubmissions({
        status: filters.status || undefined,
        language: filters.language || undefined,
        startDate: filters.startDate || undefined,
        endDate: filters.endDate || undefined,
        page: filters.page || 1,
        limit: 15
      });
      setHistorySubmissions(submissions);
      setHistoryMeta(meta);
    } catch (err) {
      const msg = err.message || 'Failed to load submissions history';
      setHistoryError(msg);
      toast.error(msg);
    } finally {
      setHistoryLoading(false);
    }
  }, [historyFilters, toast]);

  // Fetch bookmarks
  const loadBookmarks = useCallback(async (page = 1) => {
    setBookmarksLoading(true);
    setBookmarksError(null);
    try {
      const { bookmarks: items, meta } = await userService.getBookmarks({ page, limit: 20 });
      setBookmarks(items);
      setBookmarksMeta(meta);
    } catch (err) {
      const msg = err.message || 'Failed to load bookmarks';
      setBookmarksError(msg);
      toast.error(msg);
    } finally {
      setBookmarksLoading(false);
    }
  }, [toast]);

  // Initial progress load
  useEffect(() => {
    loadProgress();
  }, [loadProgress]);

  // Tab switch effect
  useEffect(() => {
    if (activeTab === 'history') {
      loadHistory();
    } else if (activeTab === 'bookmarks') {
      loadBookmarks();
    }
  }, [activeTab, loadHistory, loadBookmarks]);

  // Handle removing a bookmark
  const handleRemoveBookmark = async (problemId) => {
    try {
      await userService.removeBookmark(problemId);
      setBookmarks((prev) => prev.filter((b) => b.problem?._id !== problemId));
      toast.info('Bookmark removed');
      setProgressData((prev) =>
        prev
          ? {
              ...prev,
              overview: {
                ...prev.overview,
                bookmarkedCount: Math.max(0, (prev.overview?.bookmarkedCount || 1) - 1)
              },
              bookmarkedProblems: (prev.bookmarkedProblems || []).filter(
                (b) => b.problem?._id !== problemId
              )
            }
          : prev
      );
    } catch (err) {
      toast.error(err.message || 'Failed to remove bookmark');
    }
  };

  const handleFilterChange = (key, value) => {
    setHistoryFilters((prev) => ({ ...prev, [key]: value, page: 1 }));
  };

  const handleHistoryPageChange = (newPage) => {
    setHistoryFilters((prev) => ({ ...prev, page: newPage }));
  };

  const handleResetHistoryFilters = () => {
    setHistoryFilters({ status: '', language: '', startDate: '', endDate: '', page: 1 });
  };

  const overview = progressData?.overview || {
    totalSolved: 0,
    totalProblems: 0,
    solvedPercentage: 0.0,
    difficultyStats: {
      easy: { solved: 0, total: 0 },
      medium: { solved: 0, total: 0 },
      hard: { solved: 0, total: 0 }
    },
    submissions: {
      total: 0,
      accepted: 0,
      acceptanceRate: 0.0,
      formula: '(acceptedSubmissions / totalSubmissions) * 100'
    },
    bookmarkedCount: 0
  };

  const topicProgress = progressData?.topicProgress || [];
  const activityData = progressData?.activity || [];
  const recentSubmissions = progressData?.recentSubmissions || [];
  const continueSolving = progressData?.continueSolving || { attempted: [], recommended: [] };
  const bookmarkedProblems = progressData?.bookmarkedProblems || [];
  const isNewUser = overview.totalSolved === 0 && overview.submissions.total === 0;

  const dashboardTabs = [
    {
      id: 'overview',
      label: 'Progress & Analytics',
      icon: <LayoutDashboard size={15} />
    },
    {
      id: 'history',
      label: 'Submission History',
      icon: <History size={15} />,
      badge: overview.submissions.total > 0 ? overview.submissions.total : null
    },
    {
      id: 'bookmarks',
      label: 'Bookmarked Problems',
      icon: <Bookmark size={15} />,
      badge: overview.bookmarkedCount > 0 ? overview.bookmarkedCount : null
    }
  ];

  return (
    <div className={styles.container}>
      {/* 1. Welcome Card & Profile Summary */}
      <Card bordered padding="md" className={styles.welcomeCard}>
        <div className={styles.welcomeInner}>
          <div className={styles.welcomeInfo}>
            <h1>Developer Dashboard</h1>
            <p>
              Welcome back, <strong>{user?.name || user?.username || 'Engineer'}</strong> (@{user?.username}).
              Target Role: <strong>{user?.targetRole || 'Software Engineer'}</strong>.
            </p>
          </div>

          <div className={styles.welcomeActions}>
            <Link to="/problems">
              <Button variant="primary" icon={<Code2 size={15} />}>
                Solve Problems
              </Button>
            </Link>
            <Link to="/profile">
              <Button variant="outline" size="sm">
                View Profile
              </Button>
            </Link>
          </div>
        </div>
      </Card>

      {/* Navigation Tabs */}
      <Tabs
        tabs={dashboardTabs}
        activeTab={activeTab}
        onChange={setActiveTab}
        variant="underline"
        size="md"
      />

      {/* ============================================================ */}
      {/* TAB 1: OVERVIEW & ANALYTICS                                 */}
      {/* ============================================================ */}
      {activeTab === 'overview' && (
        <div className={styles.tabSection}>
          {loadingProgress ? (
            <DashboardSkeleton />
          ) : progressError ? (
            <Card bordered padding="md" className={styles.errorAlert} role="alert">
              <div className={styles.errorInner}>
                <div className={styles.errorMsgGroup}>
                  <AlertCircle size={18} />
                  <span>{progressError}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  onClick={loadProgress}
                >
                  Retry
                </Button>
              </div>
            </Card>
          ) : (
            <>
              {/* 2, 3, 4, 5: Unique Solved, Easy/Med/Hard Breakdown, Acceptance Rate, Total Submissions */}
              <DashboardMetrics overview={overview} />

              {/* 7 & 8: Coding Activity Calendar + Topic-Wise Progress */}
              <div className={styles.contentGrid}>
                <ActivityCalendar activityData={activityData} />
                <TopicProgressCard topicProgress={topicProgress} />
              </div>

              {/* 9 & 10: Continue Solving / Recommendations + Bookmarked Problems Preview */}
              <div className={styles.secondaryGrid}>
                <ContinueSolvingCard
                  continueSolving={continueSolving}
                  isNewUser={isNewUser}
                />
                <BookmarkedPreviewCard
                  bookmarkedProblems={bookmarkedProblems}
                  totalBookmarked={overview.bookmarkedCount}
                  onOpenBookmarksTab={() => setActiveTab('bookmarks')}
                />
              </div>

              {/* 6: Recent Submissions Feed */}
              <RecentSubmissionsCard
                recentSubmissions={recentSubmissions}
                onViewAll={() => setActiveTab('history')}
              />
            </>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 2: SUBMISSION HISTORY                                    */}
      {/* ============================================================ */}
      {activeTab === 'history' && (
        <div className={styles.tabSection}>
          {/* Filter Bar */}
          <Card bordered padding="sm" className={styles.filterBarCard}>
            <div className={styles.filterBar}>
              <div className={styles.filterLabelGroup}>
                <Filter size={15} />
                <span>Filter:</span>
              </div>

              <select
                className={styles.filterInput}
                value={historyFilters.status}
                onChange={(e) => handleFilterChange('status', e.target.value)}
                aria-label="Filter by submission status"
              >
                <option value="">All Statuses</option>
                <option value="Accepted">Accepted</option>
                <option value="Wrong Answer">Wrong Answer</option>
                <option value="Time Limit Exceeded">Time Limit Exceeded</option>
                <option value="Memory Limit Exceeded">Memory Limit Exceeded</option>
                <option value="Runtime Error">Runtime Error</option>
                <option value="Compilation Error">Compilation Error</option>
              </select>

              <select
                className={styles.filterInput}
                value={historyFilters.language}
                onChange={(e) => handleFilterChange('language', e.target.value)}
                aria-label="Filter by programming language"
              >
                <option value="">All Languages</option>
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
              </select>

              <input
                type="date"
                className={styles.filterInput}
                value={historyFilters.startDate}
                onChange={(e) => handleFilterChange('startDate', e.target.value)}
                aria-label="Filter by start date"
                title="Start Date"
              />

              <input
                type="date"
                className={styles.filterInput}
                value={historyFilters.endDate}
                onChange={(e) => handleFilterChange('endDate', e.target.value)}
                aria-label="Filter by end date"
                title="End Date"
              />

              {(historyFilters.status ||
                historyFilters.language ||
                historyFilters.startDate ||
                historyFilters.endDate) && (
                <Button variant="ghost" size="sm" onClick={handleResetHistoryFilters}>
                  Reset Filters
                </Button>
              )}
            </div>
          </Card>

          {historyLoading ? (
            <ProblemTableSkeleton rows={6} />
          ) : historyError ? (
            <Card bordered padding="md" className={styles.errorAlert} role="alert">
              <div className={styles.errorInner}>
                <div className={styles.errorMsgGroup}>
                  <AlertCircle size={18} />
                  <span>{historyError}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  onClick={() => loadHistory()}
                >
                  Retry
                </Button>
              </div>
            </Card>
          ) : historySubmissions.length === 0 ? (
            <EmptyState
              icon={<History size={28} />}
              title="No Submissions Match Filters"
              description="No evaluated submissions match your current filters. Try resetting the filters or submit a solution to view it here."
              actionLabel={
                historyFilters.status ||
                historyFilters.language ||
                historyFilters.startDate ||
                historyFilters.endDate
                  ? 'Reset Filters'
                  : undefined
              }
              onAction={handleResetHistoryFilters}
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow hover={false}>
                    <TableHead>Problem</TableHead>
                    <TableHead>Verdict</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Runtime</TableHead>
                    <TableHead>Memory</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {historySubmissions.map((sub) => {
                    const prob = sub.problemId || {};
                    const isAccepted = sub.status === 'Accepted';

                    return (
                      <TableRow key={sub._id}>
                        <TableCell>
                          <div className={styles.tableProblemCell}>
                            {prob.slug ? (
                              <Link to={`/problems/${prob.slug}`} className={styles.submissionTitle}>
                                {prob.title || 'Untitled Problem'}
                              </Link>
                            ) : (
                              <span className={styles.submissionTitle}>
                                {prob.title || 'Unavailable Problem'}
                              </span>
                            )}
                            {prob.difficulty && (
                              <Badge variant={prob.difficulty.toLowerCase()}>
                                {prob.difficulty}
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {isAccepted ? (
                            <Badge variant="easy" icon={<CheckCircle2 size={12} />}>
                              Accepted
                            </Badge>
                          ) : (
                            <Badge variant="hard" icon={<XCircle size={12} />}>
                              {sub.status}
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className={styles.monoCell}>{sub.language}</TableCell>
                        <TableCell className={styles.monoCell}>
                          {formatExecutionTime(sub.executionTimeMs)}
                        </TableCell>
                        <TableCell className={styles.monoCell}>
                          {formatMemory(sub.memoryUsageKb)}
                        </TableCell>
                        <TableCell className={styles.dateCell}>
                          {formatDateTime(sub.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              <div className={styles.paginationBar}>
                <span>
                  Page {historyMeta.page} of {historyMeta.totalPages} ({historyMeta.totalItems} total submissions)
                </span>
                <Pagination
                  currentPage={historyMeta.page}
                  totalPages={historyMeta.totalPages}
                  onPageChange={handleHistoryPageChange}
                />
              </div>
            </>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* TAB 3: BOOKMARKS                                             */}
      {/* ============================================================ */}
      {activeTab === 'bookmarks' && (
        <div className={styles.tabSection}>
          {bookmarksLoading ? (
            <ProblemTableSkeleton rows={5} />
          ) : bookmarksError ? (
            <Card bordered padding="md" className={styles.errorAlert} role="alert">
              <div className={styles.errorInner}>
                <div className={styles.errorMsgGroup}>
                  <AlertCircle size={18} />
                  <span>{bookmarksError}</span>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<RefreshCw size={14} />}
                  onClick={() => loadBookmarks()}
                >
                  Retry
                </Button>
              </div>
            </Card>
          ) : bookmarks.length === 0 ? (
            <EmptyState
              icon={<Bookmark size={28} />}
              title="No Bookmarked Problems"
              description="Bookmark problems from the Problem Catalogue or workspace to build your personalized revision list."
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow hover={false}>
                    <TableHead width={48}>Status</TableHead>
                    <TableHead>Problem Title</TableHead>
                    <TableHead>Difficulty</TableHead>
                    <TableHead>Topics</TableHead>
                    <TableHead>Bookmarked At</TableHead>
                    <TableHead align="right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {bookmarks.map((b) => {
                    const prob = b.problem || {};
                    const isSolved = prob.status === 'Solved';

                    return (
                      <TableRow key={b.bookmarkId || prob._id}>
                        <TableCell>
                          {isSolved ? (
                            <CheckCircle2 size={16} color="var(--color-easy)" title="Solved" />
                          ) : (
                            <Clock size={16} color="var(--color-text-muted)" title="Unsolved" />
                          )}
                        </TableCell>
                        <TableCell>
                          {prob.slug ? (
                            <Link to={`/problems/${prob.slug}`} className={styles.submissionTitle}>
                              {prob.title}
                            </Link>
                          ) : (
                            <span className={styles.submissionTitle}>{prob.title || 'Unavailable Problem'}</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant={prob.difficulty?.toLowerCase()}>{prob.difficulty}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className={styles.topicsWrap}>
                            {Array.isArray(prob.topics) &&
                              prob.topics.slice(0, 3).map((t) => (
                                <Badge key={t} variant="tag">
                                  {t}
                                </Badge>
                              ))}
                          </div>
                        </TableCell>
                        <TableCell className={styles.dateCell}>
                          {formatDateTime(b.bookmarkedAt)}
                        </TableCell>
                        <TableCell align="right">
                          <div className={styles.bookmarkActions}>
                            {prob.slug && (
                              <Link to={`/problems/${prob.slug}`}>
                                <Button variant="secondary" size="sm">
                                  Practice
                                </Button>
                              </Link>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              icon={<Trash2 size={14} color="var(--color-danger)" />}
                              onClick={() => handleRemoveBookmark(prob._id)}
                              title="Remove bookmark"
                              aria-label="Remove bookmark"
                            />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {bookmarksMeta.totalPages > 1 && (
                <div className={styles.paginationBar}>
                  <span>
                    Page {bookmarksMeta.page} of {bookmarksMeta.totalPages} ({bookmarksMeta.totalItems} bookmarks)
                  </span>
                  <Pagination
                    currentPage={bookmarksMeta.page}
                    totalPages={bookmarksMeta.totalPages}
                    onPageChange={(p) => loadBookmarks(p)}
                  />
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

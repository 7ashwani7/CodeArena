import { useState, useEffect, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calendar,
  Briefcase,
  Mail,
  Edit3,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  AlertCircle,
  RefreshCw,
  Code2,
  Flame,
  Share2,
  ExternalLink,
  History,
  LayoutDashboard,
  UserX
} from 'lucide-react';
import {
  Button,
  Badge,
  Card,
  Modal,
  Input,
  Tabs,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  EmptyState,
  UserAvatar
} from '../../components/common';
import {
  DashboardMetrics,
  ActivityCalendar,
  TopicProgressCard
} from '../../components/dashboard';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { userService } from '../../services/userService';
import { submissionService } from '../../services/submissionService';
import { formatDate, formatDateTime, formatExecutionTime, formatMemory } from '../../utils/formatters';
import styles from './ProfilePage.module.css';

const WARNING_VERDICTS = new Set([
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Internal Error'
]);

const VERDICT_FILTER_OPTIONS = [
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Runtime Error',
  'Compilation Error',
  'Internal Error'
];

function VerdictBadge({ status }) {
  const verdict = status || 'Pending';
  if (verdict === 'Accepted') {
    return (
      <Badge variant="easy" icon={<CheckCircle2 size={12} />}>
        Accepted
      </Badge>
    );
  }
  if (WARNING_VERDICTS.has(verdict)) {
    return (
      <Badge variant="medium" icon={<AlertTriangle size={12} />}>
        {verdict}
      </Badge>
    );
  }
  return (
    <Badge variant="hard" icon={<XCircle size={12} />}>
      {verdict}
    </Badge>
  );
}

function formatLanguageLabel(language) {
  switch ((language || '').toLowerCase()) {
    case 'javascript':
      return 'JavaScript';
    case 'python':
      return 'Python';
    case 'cpp':
      return 'C++';
    case 'java':
      return 'Java';
    default:
      return language || '—';
  }
}

export function ProfilePage({ publicMode = false }) {
  const { username: routeUsername } = useParams();
  const { user: authUser, updateProfile: updateAuthProfile } = useAuth();
  const toast = useToast();

  const isPublicView = Boolean(publicMode && routeUsername);

  const [profile, setProfile] = useState(isPublicView ? null : authUser);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notFound, setNotFound] = useState(false);

  // Records section tabs & pagination ('accepted' | 'history')
  const [activeRecordTab, setActiveRecordTab] = useState('accepted');
  const [acceptedSubmissions, setAcceptedSubmissions] = useState([]);
  const [acceptedMeta, setAcceptedMeta] = useState({ page: 1, limit: 10, totalItems: 0, totalPages: 1 });
  const [acceptedLoading, setAcceptedLoading] = useState(false);
  const [acceptedPage, setAcceptedPage] = useState(1);

  const [historySubmissions, setHistorySubmissions] = useState([]);
  const [historyMeta, setHistoryMeta] = useState({ page: 1, limit: 10, totalItems: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyFilters, setHistoryFilters] = useState({ status: '', language: '', page: 1 });

  // Edit profile state
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const loadProfileData = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNotFound(false);

    try {
      if (isPublicView) {
        const publicData = await userService.getPublicProfile(routeUsername);
        setProfile(publicData.profile);
        setProgress({
          overview: publicData.overview,
          codingActivity: publicData.codingActivity,
          topicProgress: publicData.topicProgress,
          activity: publicData.activity,
          recentAcceptedSubmissions: publicData.recentAcceptedSubmissions || []
        });
      } else {
        const [profileData, progressData] = await Promise.all([
          userService.getUserProfile(),
          userService.getUserProgress()
        ]);
        setProfile(profileData);
        setProgress(progressData);
      }
    } catch (err) {
      if (err?.status === 404 || err?.code === 'USER_NOT_FOUND') {
        setNotFound(true);
      } else {
        setError(err?.message || 'Failed to load profile details');
      }
    } finally {
      setLoading(false);
    }
  }, [isPublicView, routeUsername]);

  useEffect(() => {
    setAcceptedPage(1);
    setHistoryFilters({ status: '', language: '', page: 1 });
    loadProfileData();
  }, [loadProfileData]);

  // Load paginated accepted submissions
  const loadAcceptedSubmissions = useCallback(async () => {
    const targetUsername = profile?.username;
    const fallbackAccepted =
      progress?.recentAcceptedSubmissions ||
      (progress?.recentSubmissions || []).filter((s) => (s.verdict || s.status) === 'Accepted');

    const fetcher = isPublicView
      ? userService?.getPublicSubmissions
      : submissionService?.getMySubmissions;

    if (!targetUsername || typeof fetcher !== 'function') {
      setAcceptedSubmissions(fallbackAccepted);
      setAcceptedMeta({
        page: 1,
        limit: 10,
        totalItems: fallbackAccepted.length,
        totalPages: 1
      });
      return;
    }

    setAcceptedLoading(true);
    try {
      const response = isPublicView
        ? await userService.getPublicSubmissions(targetUsername, {
          type: 'accepted',
          page: acceptedPage,
          limit: 10
        })
        : await submissionService.getMySubmissions({
          status: 'Accepted',
          page: acceptedPage,
          limit: 10
        });
      if (response && Array.isArray(response.submissions)) {
        setAcceptedSubmissions(response.submissions);
        setAcceptedMeta(
          response.meta || {
            page: acceptedPage,
            limit: 10,
            totalItems: response.submissions.length,
            totalPages: 1
          }
        );
      } else {
        setAcceptedSubmissions(fallbackAccepted);
        setAcceptedMeta({
          page: 1,
          limit: 10,
          totalItems: fallbackAccepted.length,
          totalPages: 1
        });
      }
    } catch {
      setAcceptedSubmissions(fallbackAccepted);
      setAcceptedMeta({
        page: 1,
        limit: 10,
        totalItems: fallbackAccepted.length,
        totalPages: 1
      });
    } finally {
      setAcceptedLoading(false);
    }
  }, [isPublicView, profile?.username, progress, acceptedPage]);

  useEffect(() => {
    if (!loading && !error && !notFound && profile?.username) {
      loadAcceptedSubmissions();
    }
  }, [loading, error, notFound, profile?.username, loadAcceptedSubmissions]);

  // Load paginated full submission history (private uses /submissions/me, public uses sanitized feed)
  const loadSubmissionHistory = useCallback(async () => {
    const targetUsername = profile?.username;
    if (!targetUsername) return;

    const fallbackHistory = progress?.recentSubmissions || [];
    setHistoryLoading(true);

    try {
      if (!isPublicView && typeof submissionService?.getMySubmissions === 'function') {
        const res = await submissionService.getMySubmissions({
          page: historyFilters.page,
          limit: 10,
          status: historyFilters.status || undefined,
          language: historyFilters.language || undefined
        });
        if (res && Array.isArray(res.submissions)) {
          setHistorySubmissions(res.submissions);
          setHistoryMeta(
            res.meta || {
              page: historyFilters.page,
              limit: 10,
              totalItems: res.submissions.length,
              totalPages: 1
            }
          );
          return;
        }
      } else if (typeof userService?.getPublicSubmissions === 'function') {
        const res = await userService.getPublicSubmissions(targetUsername, {
          type: 'all',
          language: historyFilters.language || undefined,
          page: historyFilters.page,
          limit: 10
        });
        if (res && Array.isArray(res.submissions)) {
          setHistorySubmissions(res.submissions);
          setHistoryMeta(
            res.meta || {
              page: historyFilters.page,
              limit: 10,
              totalItems: res.submissions.length,
              totalPages: 1
            }
          );
          return;
        }
      }

      setHistorySubmissions(fallbackHistory);
      setHistoryMeta({
        page: 1,
        limit: 10,
        totalItems: fallbackHistory.length,
        totalPages: 1
      });
    } catch {
      setHistorySubmissions(fallbackHistory);
    } finally {
      setHistoryLoading(false);
    }
  }, [isPublicView, profile?.username, progress?.recentSubmissions, historyFilters]);

  useEffect(() => {
    if (activeRecordTab === 'history' && !loading && !error && !notFound && profile?.username) {
      loadSubmissionHistory();
    }
  }, [activeRecordTab, loading, error, notFound, profile?.username, loadSubmissionHistory]);

  const handleOpenEdit = () => {
    setName(profile?.name || '');
    setBio(profile?.bio || '');
    setTargetRole(profile?.targetRole || '');
    setAvatarUrl(profile?.avatarUrl || profile?.avatar || '');
    setIsEditModalOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const trimmedAvatar = avatarUrl.trim();
    if (trimmedAvatar && !/^(https?:\/\/|\/(?![/\\]))/i.test(trimmedAvatar)) {
      toast.error('Avatar URL must start with https://, http://, or /.');
      return;
    }

    setSaving(true);
    try {
      const payload = { name, bio, targetRole };
      const existingAvatar = (profile?.avatarUrl || profile?.avatar || '').trim();
      if (trimmedAvatar !== existingAvatar || trimmedAvatar.length > 0) {
        payload.avatarUrl = trimmedAvatar;
      }

      const updated = await userService.updateUserProfile(payload);
      setProfile(updated);
      updateAuthProfile(updated);
      setIsEditModalOpen(false);
      toast.success('Profile updated successfully');
    } catch (err) {
      toast.error(err.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleShareProfile = async () => {
    if (!profile?.username) return;
    const shareUrl = `${window.location.origin}/u/${profile.username}`;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast.success(`Copied public profile link: /u/${profile.username}`);
      } else {
        toast.info(`Share link: ${shareUrl}`);
      }
    } catch {
      toast.info(`Share link: ${shareUrl}`);
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.centerState}>
          <RefreshCw size={24} className={styles.spin} />
          <p style={{ marginTop: '0.75rem', fontSize: '0.875rem' }}>Loading user profile...</p>
        </div>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className={styles.container}>
        <EmptyState
          icon={<UserX size={32} />}
          title="User Profile Not Found"
          description={`We couldn't find an active CodeArena profile for @${routeUsername}.`}
          action={
            <div style={{ display: 'flex', gap: '0.75rem' }}>
              <Link to="/problems">
                <Button variant="primary" size="sm">
                  Browse Problems
                </Button>
              </Link>
              <Link to="/">
                <Button variant="outline" size="sm">
                  Go Home
                </Button>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorBanner} role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <AlertCircle size={20} />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadProfileData}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  const overview = progress?.overview || {
    totalSolved: 0,
    totalProblems: 0,
    solvedPercentage: 0,
    difficultyStats: {
      easy: { solved: 0, total: 0 },
      medium: { solved: 0, total: 0 },
      hard: { solved: 0, total: 0 }
    },
    submissions: { total: 0, accepted: 0, acceptanceRate: 0.0 }
  };
  const codingActivity = progress?.codingActivity || {
    activeDays: (progress?.activity || []).length,
    currentStreak: 0,
    longestStreak: 0,
    languagesBreakdown: []
  };
  const topicProgress = progress?.topicProgress || [];
  const activity = progress?.activity || [];
  const resolvedAvatar = profile?.avatar || profile?.avatarUrl || '';
  const isOwnerPreviewingPublic =
    isPublicView && authUser?.username && authUser.username === profile?.username;

  return (
    <div className={styles.container}>
      {/* Profile Header */}
      <div className={styles.profileHeader}>
        <div className={styles.userIdent}>
          <UserAvatar
            src={resolvedAvatar}
            name={profile?.name}
            username={profile?.username}
            className={styles.avatarLarge}
            iconSize={28}
          />

          <div className={styles.userNames}>
            <div className={styles.nameRow}>
              <h1>{profile?.name || profile?.username}</h1>
              {isPublicView && <Badge variant="accent">Public Profile</Badge>}
            </div>

            <div className={styles.usernameHandle}>@{profile?.username}</div>

            <p className={styles.userBio}>
              {profile?.bio ||
                (isPublicView
                  ? 'This developer has not added a bio yet.'
                  : 'No bio provided yet. Click "Edit Profile" to share your background.')}
            </p>

            <div className={styles.userMeta}>
              <span className={styles.metaItem}>
                <Briefcase size={14} />
                <span>{profile?.targetRole || 'Software Engineer'}</span>
              </span>
              <span className={styles.metaItem}>
                <Calendar size={14} />
                <span>Member since {formatDate(profile?.createdAt)}</span>
              </span>
              {!isPublicView && profile?.email && (
                <span className={styles.metaItem}>
                  <Mail size={14} />
                  <span>{profile.email}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className={styles.headerActions}>
          {profile?.username && (
            <Button
              variant="outline"
              size="sm"
              icon={<Share2 size={13} />}
              onClick={handleShareProfile}
            >
              Share Profile
            </Button>
          )}

          {!isPublicView ? (
            <>
              {profile?.username && (
                <Link to={`/u/${profile.username}`}>
                  <Button variant="ghost" size="sm" icon={<ExternalLink size={13} />}>
                    Public View
                  </Button>
                </Link>
              )}
              <Link to="/dashboard">
                <Button variant="ghost" size="sm" icon={<LayoutDashboard size={13} />}>
                  Dashboard
                </Button>
              </Link>
              <Button
                variant="primary"
                size="sm"
                icon={<Edit3 size={13} />}
                onClick={handleOpenEdit}
              >
                Edit Profile
              </Button>
            </>
          ) : (
            isOwnerPreviewingPublic && (
              <Link to="/profile">
                <Button variant="outline" size="sm" icon={<Edit3 size={13} />}>
                  Manage Profile
                </Button>
              </Link>
            )
          )}
        </div>
      </div>

      {/* Coding Activity Strip */}
      <Card bordered padding="md">
        <div className={styles.codingActivityBar}>
          <div className={styles.streakStats}>
            <div className={styles.streakItem}>
              <span className={styles.streakLabel}>Active Coding Days</span>
              <span className={styles.streakValue}>
                <Calendar size={15} color="var(--color-accent)" />
                {codingActivity.activeDays || 0}
              </span>
            </div>
            <div className={styles.streakItem}>
              <span className={styles.streakLabel}>Current Streak</span>
              <span className={styles.streakValue}>
                <Flame size={15} color="var(--color-warning)" />
                {codingActivity.currentStreak || 0} day
                {codingActivity.currentStreak === 1 ? '' : 's'}
              </span>
            </div>
            <div className={styles.streakItem}>
              <span className={styles.streakLabel}>Longest Streak</span>
              <span className={styles.streakValue}>
                {codingActivity.longestStreak || 0} day
                {codingActivity.longestStreak === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <div className={styles.languageChips}>
            {(codingActivity.languagesBreakdown || []).length === 0 ? (
              <span className={styles.languageChip}>No language submissions yet</span>
            ) : (
              codingActivity.languagesBreakdown.map((item) => (
                <span key={item.language} className={styles.languageChip}>
                  {formatLanguageLabel(item.language)}: {item.accepted}/{item.count} accepted
                </span>
              ))
            )}
          </div>
        </div>
      </Card>

      {/* Core Problem & Acceptance Analytics */}
      <DashboardMetrics
        overview={overview}
        showBookmarks={false}
        codingActivity={codingActivity}
      />

      {/* Activity Calendar & Topic-Wise Proficiency */}
      <div className={styles.analyticsGrid}>
        <div className={styles.activitySection}>
          <div className={styles.timelineCaptionRow}>
            <span className={styles.timelineTitle}>Submission Activity Timeline</span>
            <span className={styles.timelineTotal}>
              {overview.submissions?.total || 0} Submissions Evaluated
            </span>
          </div>
          <ActivityCalendar activityData={activity} />
        </div>

        <TopicProgressCard topicProgress={topicProgress} />
      </div>

      {/* Paginated Accepted Solutions & Submission History */}
      <div className={styles.sectionCard}>
        <div className={styles.recordsHeader}>
          <div>
            <h2 className={styles.sectionTitle}>
              Solved Challenges &amp; Submission Activity ({overview.totalSolved} unique)
            </h2>
            <p className={styles.sectionSubtext}>
              {activeRecordTab === 'accepted'
                ? 'Most recent verified accepted solutions across published problems'
                : isPublicView
                  ? 'Sanitized submission activity verdicts (source code remains private)'
                  : 'Complete submission log with verdict and language filters'}
            </p>
          </div>

          <Tabs
            tabs={[
              {
                id: 'accepted',
                label: 'Recent Accepted',
                icon: <CheckCircle2 size={13} />
              },
              {
                id: 'history',
                label: 'Submission History',
                icon: <History size={13} />
              }
            ]}
            activeTab={activeRecordTab}
            onChange={setActiveRecordTab}
            variant="boxed"
            size="sm"
          />
        </div>

        {activeRecordTab === 'accepted' ? (
          acceptedLoading ? (
            <div className={styles.centerState}>Loading accepted submissions...</div>
          ) : acceptedSubmissions.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 size={28} />}
              title="No Solved Problems Yet"
              description={
                isPublicView
                  ? 'This developer has not recorded any accepted solutions yet.'
                  : 'Submit accepted solutions in the coding workspace to build your coding practice archive.'
              }
              action={
                !isPublicView && (
                  <Link to="/problems">
                    <Button variant="primary" size="sm" icon={<Code2 size={13} />}>
                      Browse Problems
                    </Button>
                  </Link>
                )
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow hover={false}>
                    <TableHead>Problem</TableHead>
                    <TableHead>Topics</TableHead>
                    <TableHead>Language</TableHead>
                    <TableHead>Runtime</TableHead>
                    <TableHead>Solved At</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {acceptedSubmissions.map((sub) => {
                    const prob = sub.problemId || {};
                    const topics = prob.topics || [];
                    return (
                      <TableRow key={sub._id || sub.id}>
                        <TableCell>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                            <CheckCircle2 size={15} color="var(--color-easy)" />
                            {prob.slug ? (
                              <Link
                                to={`/problems/${prob.slug}`}
                                className={styles.problemTitleLink}
                              >
                                {prob.title || 'Algorithmic Problem'}
                              </Link>
                            ) : (
                              <span className={styles.problemTitleLink}>
                                {prob.title || 'Unavailable Problem'}
                              </span>
                            )}
                            {prob.difficulty && (
                              <Badge variant={prob.difficulty.toLowerCase()}>{prob.difficulty}</Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className={styles.topicPillRow}>
                            {topics.slice(0, 2).map((topic) => (
                              <Badge key={topic} variant="tag">
                                {topic}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className={styles.monoCell}>
                          {formatLanguageLabel(sub.language)}
                        </TableCell>
                        <TableCell className={styles.monoCell}>
                          {formatExecutionTime(sub.executionTimeMs)}
                        </TableCell>
                        <TableCell className={styles.monoCell}>
                          {formatDateTime(sub.submittedAt || sub.createdAt)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>

              {acceptedMeta.totalPages > 1 && (
                <div className={styles.paginationWrap}>
                  <span className={styles.paginationInfo}>
                    Page {acceptedMeta.page} of {acceptedMeta.totalPages} ({acceptedMeta.totalItems}{' '}
                    accepted)
                  </span>
                  <Pagination
                    currentPage={acceptedMeta.page}
                    totalPages={acceptedMeta.totalPages}
                    onPageChange={setAcceptedPage}
                  />
                </div>
              )}
            </>
          )
        ) : (
          <>
            <div className={styles.filterRow}>
              {!isPublicView && (
                <select
                  className={styles.filterSelect}
                  value={historyFilters.status}
                  onChange={(e) =>
                    setHistoryFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
                  }
                  aria-label="Filter submissions by verdict"
                >
                  <option value="">All Verdicts</option>
                  {VERDICT_FILTER_OPTIONS.map((verdictOption) => (
                    <option key={verdictOption} value={verdictOption}>
                      {verdictOption}
                    </option>
                  ))}
                </select>
              )}

              <select
                className={styles.filterSelect}
                value={historyFilters.language}
                onChange={(e) =>
                  setHistoryFilters((prev) => ({ ...prev, language: e.target.value, page: 1 }))
                }
                aria-label="Filter submissions by language"
              >
                <option value="">All Languages</option>
                <option value="javascript">JavaScript</option>
                <option value="python">Python</option>
                <option value="cpp">C++</option>
                <option value="java">Java</option>
              </select>

              {(historyFilters.status || historyFilters.language) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setHistoryFilters({ status: '', language: '', page: 1 })}
                >
                  Reset Filters
                </Button>
              )}
            </div>

            {historyLoading ? (
              <div className={styles.centerState}>Loading submission history...</div>
            ) : historySubmissions.length === 0 ? (
              <EmptyState
                icon={<History size={28} />}
                title="No Submission History Found"
                description={
                  historyFilters.status || historyFilters.language
                    ? 'No submissions match your active filters.'
                    : 'No evaluated submissions recorded yet.'
                }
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
                      <TableHead>Submitted At</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historySubmissions.map((sub) => {
                      const prob = sub.problemId || {};
                      const verdict = sub.verdict || sub.status;
                      return (
                        <TableRow key={sub._id || sub.id}>
                          <TableCell>
                            {prob.slug ? (
                              <Link
                                to={`/problems/${prob.slug}`}
                                className={styles.problemTitleLink}
                              >
                                {prob.title || 'Algorithmic Problem'}
                              </Link>
                            ) : (
                              <span className={styles.problemTitleLink}>
                                {prob.title || 'Unavailable Problem'}
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <VerdictBadge status={verdict} />
                          </TableCell>
                          <TableCell className={styles.monoCell}>
                            {formatLanguageLabel(sub.language)}
                          </TableCell>
                          <TableCell className={styles.monoCell}>
                            {formatExecutionTime(sub.executionTimeMs)}
                          </TableCell>
                          <TableCell className={styles.monoCell}>
                            {formatMemory(sub.memoryUsageKb)}
                          </TableCell>
                          <TableCell className={styles.monoCell}>
                            {formatDateTime(sub.submittedAt || sub.createdAt)}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>

                {historyMeta.totalPages > 1 && (
                  <div className={styles.paginationWrap}>
                    <span className={styles.paginationInfo}>
                      Page {historyMeta.page} of {historyMeta.totalPages} ({historyMeta.totalItems}{' '}
                      submissions)
                    </span>
                    <Pagination
                      currentPage={historyMeta.page}
                      totalPages={historyMeta.totalPages}
                      onPageChange={(nextPage) =>
                        setHistoryFilters((prev) => ({ ...prev, page: nextPage }))
                      }
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>

      {/* Edit Profile Modal (authenticated private owner only) */}
      {!isPublicView && (
        <Modal
          isOpen={isEditModalOpen}
          onClose={() => !saving && setIsEditModalOpen(false)}
          title="Edit Profile Information"
          footer={
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={saving}
                onClick={() => setIsEditModalOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={saving}
                onClick={handleSaveProfile}
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
            </>
          }
        >
          <form onSubmit={handleSaveProfile} className={styles.modalForm}>
            <Input
              label="Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="Ada Lovelace"
            />

            <Input
              label="Target Engineering Role"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              maxLength={100}
              placeholder="e.g. Full-Stack Software Engineer"
            />

            <div className={styles.avatarPreviewRow}>
              <div style={{ flex: 1 }}>
                <Input
                  label="Avatar URL"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  maxLength={500}
                  placeholder="https://example.com/avatar.png"
                />
              </div>
              <UserAvatar
                src={avatarUrl}
                name={name}
                username={profile?.username}
                className={styles.avatarPreviewBox}
                iconSize={18}
              />
            </div>

            <div className={styles.textareaField}>
              <div className={styles.textareaHeader}>
                <label htmlFor="profile-bio-input" className={styles.fieldLabel}>
                  Bio
                </label>
                <span className={styles.charCount}>{bio.length}/500</span>
              </div>
              <textarea
                id="profile-bio-input"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                maxLength={500}
                placeholder="Tell others about your engineering interests and target roles..."
                className={styles.textareaInput}
              />
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

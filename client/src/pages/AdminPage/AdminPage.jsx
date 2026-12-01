import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Users,
  Key,
  AlertCircle,
  Plus,
  RefreshCw,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Archive,
  Code2,
  CheckCircle2,
  History,
  AlertTriangle,
  FileText,
  Activity,
  BarChart3,
  Search,
  FlaskConical
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { problemService } from '../../services/problemService';
import { adminService } from '../../services/adminService';
import { Button } from '../../components/common/Button/Button';
import { Badge } from '../../components/common/Badge/Badge';
import { Modal } from '../../components/common/Modal/Modal';
import { Pagination } from '../../components/common/Pagination/Pagination';
import {
  AdminOverviewBar,
  AdminUsersTab,
  AdminSubmissionsTab,
  AdminActivityTab,
  AdminAuditTab,
  AdminProblemEditorModal,
  AdminTestCasesModal
} from '../../components/admin';
import { STARTER_CODE_LANGUAGES } from '../../components/admin/AdminProblemEditorModal';
import { useToast } from '../../context/ToastContext';
import styles from './AdminPage.module.css';

const COMMON_PROBLEM_TOPICS = [
  'Arrays & Hashing',
  'Two Pointers',
  'Sliding Window',
  'Stack',
  'Binary Search',
  'Linked Lists',
  'Trees',
  'Dynamic Programming',
  'Graphs',
  'Sorting'
];

const PROBLEMS_PER_PAGE = 10;

const INITIAL_FORM = {
  title: '',
  slug: '',
  difficulty: 'Easy',
  topics: 'Arrays & Hashing',
  publicationStatus: 'published',
  timeLimitMs: 2000,
  memoryLimitMb: 128,
  description: '',
  inputFormat: '',
  outputFormat: '',
  explanation: '',
  constraints: '1 <= nums.length <= 10^4\n-10^9 <= nums[i] <= 10^9',
  examples: [
    { input: 'nums = [2,7,11,15], target = 9', output: '[0,1]', explanation: 'Because nums[0] + nums[1] == 9' }
  ],
  starterCode: {
    javascript: 'function solution() {\n  \n}',
    python: 'class Solution:\n    def solution(self):\n        pass',
    cpp: 'class Solution {\npublic:\n    void solution() {\n        \n    }\n};',
    java: 'class Solution {\n    public void solution() {\n        \n    }\n}'
  },
  judgeTestCases: [
    { input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
    { input: '[-1,-2,-3,-4]\n-5', expectedOutput: '[1,2]', isHidden: true }
  ]
};

export function AdminPage() {
  const { user } = useAuth();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState('problems'); // 'problems' | 'users' | 'submissions' | 'activity' | 'audit'

  // Server authorization & overview state
  const [adminStatus, setAdminStatus] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [adminOverview, setAdminOverview] = useState(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');
  const [overviewDays, setOverviewDays] = useState(30);

  // Problems state + filters + pagination
  const [problems, setProblems] = useState([]);
  const [problemsLoading, setProblemsLoading] = useState(true);
  const [problemsError, setProblemsError] = useState('');
  const [problemSearch, setProblemSearch] = useState('');
  const [problemDifficultyFilter, setProblemDifficultyFilter] = useState('All');
  const [problemStatusFilter, setProblemStatusFilter] = useState('all');
  const [problemTopicFilter, setProblemTopicFilter] = useState('All');
  const [problemPage, setProblemPage] = useState(1);

  // Problem Edit / Create Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProblemId, setEditingProblemId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  // Dedicated Test Case Manager Modal state
  const [testCasesModalProblem, setTestCasesModalProblem] = useState(null);

  // Preview Modal state
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [previewCodeLang, setPreviewCodeLang] = useState('javascript');

  // Delete Confirmation Modal state
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [problemToDelete, setProblemToDelete] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);

  const verifyServerAuthorization = async () => {
    setAuthLoading(true);
    setAuthError('');
    try {
      const authorized = await authService.verifyAdminAccess();
      setAdminStatus(authorized ? 'Server-Verified Administrator' : 'Verification Failed');
    } catch (err) {
      setAuthError(err.message || 'Authorization check failed');
      setAdminStatus(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadAdminOverview = useCallback(async (daysWindow = 30) => {
    if (typeof adminService?.getOverview !== 'function') return;
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const data = await adminService.getOverview({ days: daysWindow });
      if (data) setAdminOverview(data);
    } catch (err) {
      setOverviewError(err?.message || 'Failed to load platform overview metrics');
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  const loadAdminProblems = useCallback(async () => {
    setProblemsLoading(true);
    setProblemsError('');
    try {
      const data = await problemService.getAdminProblems();
      setProblems(Array.isArray(data) ? data : []);
    } catch (err) {
      setProblemsError(err.message || 'Failed to load problems catalogue');
    } finally {
      setProblemsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    authService
      .verifyAdminAccess()
      .then((authorized) => {
        if (isMounted) {
          setAdminStatus(authorized ? 'Server-Verified Administrator' : 'Verification Failed');
        }
      })
      .catch((err) => {
        if (isMounted) {
          setAuthError(err.message || 'Authorization check failed');
          setAdminStatus(null);
        }
      });

    loadAdminProblems();
    loadAdminOverview(30);

    return () => {
      isMounted = false;
    };
  }, [loadAdminProblems, loadAdminOverview]);

  const handleOverviewDaysChange = (nextDays) => {
    setOverviewDays(nextDays);
    loadAdminOverview(nextDays);
  };

  const availableTopics = useMemo(() => {
    const topicSet = new Set(COMMON_PROBLEM_TOPICS);
    problems.forEach((p) => {
      (p.topics || []).forEach((t) => topicSet.add(t));
    });
    return Array.from(topicSet).sort();
  }, [problems]);

  const filteredProblems = useMemo(() => {
    const query = problemSearch.trim().toLowerCase();
    return problems.filter((p) => {
      if (query) {
        const matchesTitle = (p.title || '').toLowerCase().includes(query);
        const matchesSlug = (p.slug || '').toLowerCase().includes(query);
        if (!matchesTitle && !matchesSlug) return false;
      }
      if (problemDifficultyFilter !== 'All' && p.difficulty !== problemDifficultyFilter) {
        return false;
      }
      if (
        problemStatusFilter !== 'all' &&
        (p.publicationStatus || 'published') !== problemStatusFilter
      ) {
        return false;
      }
      if (problemTopicFilter !== 'All' && !(p.topics || []).includes(problemTopicFilter)) {
        return false;
      }
      return true;
    });
  }, [problems, problemSearch, problemDifficultyFilter, problemStatusFilter, problemTopicFilter]);

  const totalProblemPages = Math.max(1, Math.ceil(filteredProblems.length / PROBLEMS_PER_PAGE));
  const safeProblemPage = Math.min(problemPage, totalProblemPages);
  const paginatedProblems = useMemo(() => {
    const start = (safeProblemPage - 1) * PROBLEMS_PER_PAGE;
    return filteredProblems.slice(start, start + PROBLEMS_PER_PAGE);
  }, [filteredProblems, safeProblemPage]);

  // Open Create Modal
  const openCreateModal = () => {
    setEditingProblemId(null);
    setFormData(INITIAL_FORM);
    setFormError('');
    setIsModalOpen(true);
  };

  // Open Edit Modal with full test cases from backend
  const openEditModal = async (problem) => {
    setEditingProblemId(problem._id);
    setFormError('');

    try {
      // Fetch full details including judgeTestCases
      const fullProblem = await problemService.getAdminProblem(problem._id);

      setFormData({
        title: fullProblem.title || '',
        slug: fullProblem.slug || '',
        difficulty: fullProblem.difficulty || 'Easy',
        topics: (fullProblem.topics || []).join(', '),
        publicationStatus: fullProblem.publicationStatus || 'published',
        timeLimitMs: fullProblem.timeLimitMs ?? 2000,
        memoryLimitMb: fullProblem.memoryLimitMb ?? 128,
        description: fullProblem.description || '',
        inputFormat: fullProblem.inputFormat || '',
        outputFormat: fullProblem.outputFormat || '',
        explanation: fullProblem.explanation || '',
        constraints: (fullProblem.constraints || []).join('\n'),
        examples: fullProblem.examples && fullProblem.examples.length > 0
          ? fullProblem.examples
          : [{ input: '', output: '', explanation: '' }],
        starterCode: {
          javascript: fullProblem.starterCode?.javascript || '',
          python: fullProblem.starterCode?.python || '',
          cpp: fullProblem.starterCode?.cpp || '',
          java: fullProblem.starterCode?.java || ''
        },
        judgeTestCases: fullProblem.judgeTestCases && fullProblem.judgeTestCases.length > 0
          ? fullProblem.judgeTestCases
          : [{ input: '', expectedOutput: '', isHidden: true }]
      });
      setIsModalOpen(true);
    } catch (err) {
      toast.error(err.message || 'Failed to load problem details for editing');
    }
  };

  // Preview Problem (Public view verification)
  const openPreviewModal = (prob) => {
    setPreviewData(prob);
    setPreviewCodeLang('javascript');
    setIsPreviewOpen(true);
  };

  // Toggle Publication (Published <-> Draft)
  const handleTogglePublication = async (problem) => {
    const newStatus = problem.publicationStatus === 'published' ? 'draft' : 'published';
    try {
      await problemService.togglePublication(problem._id, newStatus);
      toast.success(`Problem marked as ${newStatus}`);
      setProblems((prev) =>
        prev.map((p) => (p._id === problem._id ? { ...p, publicationStatus: newStatus } : p))
      );
      loadAdminOverview(overviewDays);
    } catch (err) {
      toast.error(err.message || 'Failed to toggle publication status');
    }
  };

  // Direct Archive action
  const handleArchiveProblem = async (problem) => {
    if (problem.publicationStatus === 'archived') return;
    try {
      await problemService.togglePublication(problem._id, 'archived');
      toast.success(`Problem "${problem.title}" archived`);
      setProblems((prev) =>
        prev.map((p) => (p._id === problem._id ? { ...p, publicationStatus: 'archived' } : p))
      );
      loadAdminOverview(overviewDays);
    } catch (err) {
      toast.error(err.message || 'Failed to archive problem');
    }
  };

  // Open Delete Confirmation Modal
  const openDeleteModal = (problem) => {
    setProblemToDelete(problem);
    setIsDeleteModalOpen(true);
  };

  // Execute Deletion
  const executeDelete = async (force = false) => {
    if (!problemToDelete) return;
    setDeleteSubmitting(true);
    try {
      await problemService.deleteProblem(problemToDelete._id, force);
      toast.success(`Problem "${problemToDelete.title}" deleted successfully`);
      setProblems((prev) => prev.filter((p) => p._id !== problemToDelete._id));
      setIsDeleteModalOpen(false);
      setProblemToDelete(null);
      loadAdminOverview(overviewDays);
    } catch (err) {
      toast.error(err.message || 'Failed to delete problem');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Archive instead of delete
  const executeArchiveInstead = async () => {
    if (!problemToDelete) return;
    setDeleteSubmitting(true);
    try {
      await problemService.togglePublication(problemToDelete._id, 'archived');
      toast.success(`Problem "${problemToDelete.title}" marked as Archived`);
      setProblems((prev) =>
        prev.map((p) => (p._id === problemToDelete._id ? { ...p, publicationStatus: 'archived' } : p))
      );
      setIsDeleteModalOpen(false);
      setProblemToDelete(null);
      loadAdminOverview(overviewDays);
    } catch (err) {
      toast.error(err.message || 'Failed to archive problem');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  // Validate and Save Problem
  const handleSaveProblem = async (e) => {
    e.preventDefault();
    setFormSubmitting(true);
    setFormError('');

    // Pre-save validation
    if (!formData.title.trim()) {
      setFormError('Title is required');
      setFormSubmitting(false);
      return;
    }
    const normalizedSlug = formData.slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(normalizedSlug) || normalizedSlug.length < 2) {
      setFormError('Slug must be at least 2 characters using lowercase letters, digits, and single hyphens');
      setFormSubmitting(false);
      return;
    }
    if (!formData.description.trim()) {
      setFormError('Problem statement description is required');
      setFormSubmitting(false);
      return;
    }

    const parsedTimeLimit = Number(formData.timeLimitMs);
    if (!Number.isFinite(parsedTimeLimit) || parsedTimeLimit < 250 || parsedTimeLimit > 15000) {
      setFormError('Time limit must be between 250 and 15000 milliseconds');
      setFormSubmitting(false);
      return;
    }

    const parsedMemoryLimit = Number(formData.memoryLimitMb);
    if (!Number.isFinite(parsedMemoryLimit) || parsedMemoryLimit < 16 || parsedMemoryLimit > 512) {
      setFormError('Memory limit must be between 16 and 512 MB');
      setFormSubmitting(false);
      return;
    }

    const validExamples = formData.examples.filter((ex) => ex.input.trim() && ex.output.trim());
    if (validExamples.length === 0) {
      setFormError('At least one example with valid input and output is required');
      setFormSubmitting(false);
      return;
    }

    const validTestCases = formData.judgeTestCases.filter(
      (tc) => tc.input !== undefined && tc.input.trim() && tc.expectedOutput !== undefined && tc.expectedOutput.trim()
    );
    if (validTestCases.length === 0) {
      setFormError('At least one judge test case with input and expected output is required');
      setFormSubmitting(false);
      return;
    }

    const topicsArray = formData.topics
      ? formData.topics
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

    const constraintsArray = formData.constraints
      ? formData.constraints
          .split('\n')
          .map((c) => c.trim())
          .filter(Boolean)
      : [];

    const payload = {
      title: formData.title.trim(),
      slug: normalizedSlug,
      difficulty: formData.difficulty,
      publicationStatus: formData.publicationStatus,
      timeLimitMs: parsedTimeLimit,
      memoryLimitMb: parsedMemoryLimit,
      topics: topicsArray,
      description: formData.description.trim(),
      inputFormat: (formData.inputFormat || '').trim(),
      outputFormat: (formData.outputFormat || '').trim(),
      explanation: (formData.explanation || '').trim(),
      constraints: constraintsArray,
      examples: validExamples,
      starterCode: formData.starterCode,
      judgeTestCases: validTestCases
    };

    try {
      if (editingProblemId) {
        const updated = await problemService.updateProblem(editingProblemId, payload);
        toast.success('Problem updated successfully');
        const hiddenCount = validTestCases.filter((tc) => tc.isHidden !== false).length;
        setProblems((prev) =>
          prev.map((p) =>
            p._id === editingProblemId
              ? {
                  ...p,
                  ...updated,
                  totalTestCases: validTestCases.length,
                  hiddenTestCases: hiddenCount,
                  sampleTestCases: validTestCases.length - hiddenCount
                }
              : p
          )
        );
      } else {
        const created = await problemService.createProblem(payload);
        toast.success('Problem created successfully');
        const hiddenCount = validTestCases.filter((tc) => tc.isHidden !== false).length;
        setProblems((prev) => [
          {
            ...created,
            totalTestCases: validTestCases.length,
            hiddenTestCases: hiddenCount,
            sampleTestCases: validTestCases.length - hiddenCount
          },
          ...prev
        ]);
      }
      setIsModalOpen(false);
      loadAdminOverview(overviewDays);
    } catch (err) {
      setFormError(err.message || 'Failed to save problem');
    } finally {
      setFormSubmitting(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.header}>
        <h1 className={styles.title}>
          <ShieldCheck size={28} color="var(--accent-primary)" />
          Administration & Content Management
        </h1>
        <p className={styles.subtitle}>
          Restricted control plane verified via server-side role enforcement (HTTP-only cookie JWT).
        </p>
      </div>

      {/* Live Admin Overview Metrics */}
      {overviewError && (
        <div
          role="alert"
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--color-danger)',
            fontSize: '0.875rem',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            {overviewError}
          </span>
          <Button variant="secondary" size="sm" onClick={() => loadAdminOverview(overviewDays)}>
            Retry
          </Button>
        </div>
      )}
      <AdminOverviewBar overview={adminOverview} loading={overviewLoading} />

      {/* Grid: Server Auth & Session Info */}
      <div className={styles.grid}>
        <div className={styles.card}>
          <div className={styles.cardTitle}>
            <Key size={18} />
            Server Authorization Check
          </div>

          <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginBottom: '1.25rem' }}>
            Tests <code>GET /api/auth/admin-check</code> to prove server-side role validation without trusting frontend credentials.
          </p>

          <div style={{ marginBottom: '1.25rem' }}>
            {adminStatus && (
              <span className={styles.badge}>
                <ShieldCheck size={14} />
                {adminStatus}
              </span>
            )}
            {authError && (
              <div
                style={{
                  color: 'var(--color-danger)',
                  fontSize: '0.875rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.4rem'
                }}
              >
                <AlertCircle size={15} />
                {authError}
              </div>
            )}
          </div>

          <Button
            variant="secondary"
            loading={authLoading}
            onClick={verifyServerAuthorization}
          >
            Re-test Server Verification
          </Button>
        </div>

        <div className={styles.card}>
          <div className={styles.cardTitle}>
            <Users size={18} />
            Current Session Details
          </div>

          <div className={styles.kvRow}>
            <span className={styles.key}>Username</span>
            <span className={styles.val}>{user?.username}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.key}>Email</span>
            <span className={styles.val}>{user?.email}</span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.key}>Enforced Role</span>
            <span className={styles.val} style={{ color: 'var(--color-success)' }}>
              {user?.role}
            </span>
          </div>
          <div className={styles.kvRow}>
            <span className={styles.key}>Cookie Transport</span>
            <span className={styles.val}>HTTP-Only + SameSite</span>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className={styles.tabsNav} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'problems'}
          className={`${styles.tabBtn} ${activeTab === 'problems' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('problems')}
        >
          <Code2 size={16} />
          Problems Catalogue ({problems.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'users'}
          className={`${styles.tabBtn} ${activeTab === 'users' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('users')}
        >
          <Users size={16} />
          User Management
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'submissions'}
          className={`${styles.tabBtn} ${activeTab === 'submissions' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('submissions')}
        >
          <Activity size={16} />
          Submission Monitoring
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'activity'}
          className={`${styles.tabBtn} ${activeTab === 'activity' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('activity')}
        >
          <BarChart3 size={16} />
          Platform Activity
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'audit'}
          className={`${styles.tabBtn} ${activeTab === 'audit' ? styles.tabBtnActive : ''}`}
          onClick={() => setActiveTab('audit')}
        >
          <History size={16} />
          Audit & Activity Logs
        </button>
      </div>

      {/* TAB 1: Problem Management Section */}
      {activeTab === 'problems' && (
        <div className={styles.mgmtSection}>
          <div className={styles.mgmtHeader}>
            <div className={styles.mgmtTitleGroup}>
              <h2 className={styles.mgmtTitle}>
                <Code2 size={20} color="var(--accent-primary)" />
                Practice Problems
              </h2>
              <span className={styles.mgmtCount}>
                ({filteredProblems.length} of {problems.length} records)
              </span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <Button
                variant="outline"
                size="sm"
                icon={<RefreshCw size={13} />}
                loading={problemsLoading}
                onClick={loadAdminProblems}
              >
                Refresh
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Plus size={14} />}
                onClick={openCreateModal}
              >
                Create Problem
              </Button>
            </div>
          </div>

          <div className={styles.problemToolbar}>
            <div className={styles.searchWrap}>
              <Search size={14} className={styles.searchIcon} />
              <input
                type="search"
                className={styles.searchInput}
                value={problemSearch}
                onChange={(e) => {
                  setProblemSearch(e.target.value);
                  setProblemPage(1);
                }}
                placeholder="Search problems by title or slug..."
                aria-label="Search admin problems"
              />
            </div>

            <select
              className={styles.filterSelect}
              value={problemDifficultyFilter}
              onChange={(e) => {
                setProblemDifficultyFilter(e.target.value);
                setProblemPage(1);
              }}
              aria-label="Filter admin problems by difficulty"
            >
              <option value="All">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>

            <select
              className={styles.filterSelect}
              value={problemStatusFilter}
              onChange={(e) => {
                setProblemStatusFilter(e.target.value);
                setProblemPage(1);
              }}
              aria-label="Filter admin problems by publication status"
            >
              <option value="all">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>

            <select
              className={styles.filterSelect}
              value={problemTopicFilter}
              onChange={(e) => {
                setProblemTopicFilter(e.target.value);
                setProblemPage(1);
              }}
              aria-label="Filter admin problems by topic"
            >
              <option value="All">All Topics</option>
              {availableTopics.map((topicName) => (
                <option key={topicName} value={topicName}>
                  {topicName}
                </option>
              ))}
            </select>
          </div>

          {problemsError && (
            <div
              role="alert"
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--color-danger)',
                fontSize: '0.875rem',
                marginBottom: '1rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '0.75rem'
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={16} />
                <span>{problemsError}</span>
              </span>
              <Button variant="secondary" size="sm" onClick={loadAdminProblems}>
                Retry
              </Button>
            </div>
          )}

          <div className={styles.tableWrapper}>
            <table className={styles.adminTable} aria-label="Problems Management Table">
              <thead>
                <tr>
                  <th>Problem</th>
                  <th>Difficulty</th>
                  <th>Topics</th>
                  <th>Test Cases</th>
                  <th>Submissions</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {problemsLoading && problems.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Loading problems...</span>
                    </td>
                  </tr>
                ) : paginatedProblems.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '2rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {problems.length === 0
                          ? 'No problems found. Click "Create Problem" to add the first one.'
                          : 'No problems match the active search or filters.'}
                      </span>
                    </td>
                  </tr>
                ) : (
                  paginatedProblems.map((prob) => {
                    const isPublished = prob.publicationStatus === 'published';
                    const isArchived = prob.publicationStatus === 'archived';
                    const sampleCount = prob.sampleTestCases ?? 0;
                    const hiddenCount = prob.hiddenTestCases ?? 0;
                    return (
                      <tr key={prob._id}>
                        <td>
                          <div className={styles.problemCell}>
                            <Link to={`/problems/${prob.slug}`} className={styles.problemLink}>
                              {prob.title}
                            </Link>
                            <span className={styles.problemSlug}>{prob.slug}</span>
                          </div>
                        </td>
                        <td>
                          <Badge variant={prob.difficulty.toLowerCase()}>{prob.difficulty}</Badge>
                        </td>
                        <td>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.8125rem' }}>
                            {(prob.topics || []).slice(0, 3).join(', ') || '—'}
                            {(prob.topics?.length || 0) > 3 && ` +${prob.topics.length - 3}`}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className={styles.tcSummaryBtn}
                            onClick={() => setTestCasesModalProblem(prob)}
                            title="Manage sample & hidden test cases"
                          >
                            <FlaskConical size={12} />
                            <span>
                              {sampleCount}S / {hiddenCount}H
                            </span>
                          </button>
                        </td>
                        <td>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8125rem' }}>
                            {prob.totalSubmissions !== undefined ? prob.totalSubmissions : '—'}
                          </span>
                        </td>
                        <td>
                          <span
                            className={`${styles.statusPill} ${
                              isPublished
                                ? styles.statusPublished
                                : prob.publicationStatus === 'draft'
                                ? styles.statusDraft
                                : styles.statusArchived
                            }`}
                          >
                            {prob.publicationStatus || 'published'}
                          </span>
                        </td>
                        <td>
                          <div className={styles.actionsCell} style={{ justifyContent: 'flex-end' }}>
                            {/* Manage Test Cases */}
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => setTestCasesModalProblem(prob)}
                              title="Manage test cases"
                              aria-label="Manage test cases"
                            >
                              <FlaskConical size={14} />
                            </button>

                            {/* Preview Problem Details */}
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => openPreviewModal(prob)}
                              title="Preview public view"
                              aria-label="Preview problem"
                            >
                              <FileText size={14} />
                            </button>

                            {/* Toggle Publication Button (Published <-> Draft) */}
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => handleTogglePublication(prob)}
                              title={isPublished ? 'Unpublish (set to draft)' : 'Publish problem'}
                              aria-label={isPublished ? 'Unpublish' : 'Publish'}
                            >
                              {isPublished ? <EyeOff size={14} /> : <Eye size={14} />}
                            </button>

                            {/* Archive Problem Button */}
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              disabled={isArchived}
                              onClick={() => handleArchiveProblem(prob)}
                              title={isArchived ? 'Problem is archived' : 'Archive problem'}
                              aria-label="Archive problem"
                            >
                              <Archive size={14} />
                            </button>

                            {/* Edit Problem Button */}
                            <button
                              type="button"
                              className={styles.iconActionBtn}
                              onClick={() => openEditModal(prob)}
                              title="Edit problem"
                              aria-label="Edit problem"
                            >
                              <Edit2 size={14} />
                            </button>

                            {/* Delete Problem Button */}
                            <button
                              type="button"
                              className={`${styles.iconActionBtn} ${styles.danger}`}
                              onClick={() => openDeleteModal(prob)}
                              title="Delete problem"
                              aria-label="Delete problem"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {totalProblemPages > 1 && (
            <div className={styles.paginationFooter}>
              <span className={styles.paginationSummary}>
                Page {safeProblemPage} of {totalProblemPages} ({filteredProblems.length} problems)
              </span>
              <Pagination
                currentPage={safeProblemPage}
                totalPages={totalProblemPages}
                onPageChange={setProblemPage}
              />
            </div>
          )}
        </div>
      )}

      {/* TAB 2: User Management */}
      {activeTab === 'users' && (
        <AdminUsersTab
          currentAdminId={user?._id || user?.id}
          onRoleChanged={() => loadAdminOverview(overviewDays)}
        />
      )}

      {/* TAB 3: Submission Monitoring */}
      {activeTab === 'submissions' && <AdminSubmissionsTab />}

      {/* TAB 4: Platform Activity */}
      {activeTab === 'activity' && (
        <AdminActivityTab
          overview={adminOverview}
          days={overviewDays}
          onDaysChange={handleOverviewDaysChange}
          loading={overviewLoading}
          onRefresh={() => loadAdminOverview(overviewDays)}
        />
      )}

      {/* TAB 5: Audit Logs Section */}
      {activeTab === 'audit' && <AdminAuditTab />}

      {/* MODAL 1: Create or Edit Problem */}
      <AdminProblemEditorModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        editingProblemId={editingProblemId}
        formData={formData}
        setFormData={setFormData}
        availableTopics={availableTopics}
        formError={formError}
        formSubmitting={formSubmitting}
        onSubmit={handleSaveProblem}
        onNotifyError={(msg) => toast.error(msg)}
      />

      {/* MODAL 1B: Dedicated Test Case Manager */}
      <AdminTestCasesModal
        isOpen={Boolean(testCasesModalProblem)}
        onClose={() => setTestCasesModalProblem(null)}
        problem={testCasesModalProblem}
        onTestCasesUpdated={loadAdminProblems}
      />

      {/* MODAL 2: Public Preview Modal */}
      <Modal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title="Public Problem Preview"
        maxWidth="760px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', width: '100%' }}>
            <Button variant="secondary" onClick={() => setIsPreviewOpen(false)}>
              Close Preview
            </Button>
          </div>
        }
      >
        {previewData && (
          <div className={styles.previewContainer}>
            <div className={styles.previewSecurityNotice}>
              <CheckCircle2 size={16} />
              <span>
                Verified Public Security Check: Hidden judge test cases are stripped by design and inaccessible.
              </span>
            </div>

            <div className={styles.previewHeader}>
              <div className={styles.previewTitle}>
                <span>{previewData.title}</span>
                <Badge variant={previewData.difficulty.toLowerCase()}>{previewData.difficulty}</Badge>
              </div>

              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                {(previewData.topics || []).map((t, i) => (
                  <span
                    key={i}
                    style={{
                      fontSize: '0.75rem',
                      background: 'var(--bg-subtle)',
                      padding: '0.2rem 0.5rem',
                      borderRadius: 'var(--radius-xs)',
                      color: 'var(--text-secondary)'
                    }}
                  >
                    {t}
                  </span>
                ))}
                <span className={styles.hint} style={{ marginLeft: 'auto' }}>
                  Limits: {previewData.timeLimitMs ?? 2000} ms / {previewData.memoryLimitMb ?? 128} MB
                </span>
              </div>
            </div>

            <div className={styles.previewSection}>
              <div className={styles.previewSectionTitle}>Description</div>
              <div className={styles.previewDescription}>{previewData.description}</div>
            </div>

            {(previewData.inputFormat || previewData.outputFormat) && (
              <div className={styles.formRow2}>
                {previewData.inputFormat && (
                  <div className={styles.previewSection}>
                    <div className={styles.previewSectionTitle}>Input Format</div>
                    <div className={styles.previewDescription}>{previewData.inputFormat}</div>
                  </div>
                )}
                {previewData.outputFormat && (
                  <div className={styles.previewSection}>
                    <div className={styles.previewSectionTitle}>Output Format</div>
                    <div className={styles.previewDescription}>{previewData.outputFormat}</div>
                  </div>
                )}
              </div>
            )}

            {previewData.constraints && previewData.constraints.length > 0 && (
              <div className={styles.previewSection}>
                <div className={styles.previewSectionTitle}>Constraints</div>
                <ul style={{ paddingLeft: '1.25rem', margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                  {previewData.constraints.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
            )}

            {previewData.examples && previewData.examples.length > 0 && (
              <div className={styles.previewSection}>
                <div className={styles.previewSectionTitle}>Examples</div>
                {previewData.examples.map((ex, i) => (
                  <div key={i} className={styles.previewExampleBox}>
                    <div><strong>Input:</strong> {ex.input}</div>
                    <div><strong>Output:</strong> {ex.output}</div>
                    {ex.explanation && <div><strong>Explanation:</strong> {ex.explanation}</div>}
                  </div>
                ))}
              </div>
            )}

            {previewData.starterCode && (
              <div className={styles.previewSection}>
                <div className={styles.previewSectionTitle}>Starter Code</div>
                <div className={styles.codeLangTabs}>
                  {STARTER_CODE_LANGUAGES.map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      className={`${styles.codeLangBtn} ${
                        previewCodeLang === lang.id ? styles.codeLangBtnActive : ''
                      }`}
                      onClick={() => setPreviewCodeLang(lang.id)}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
                <pre
                  className={styles.codeArea}
                  style={{
                    background: 'var(--bg-canvas)',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border-subtle)',
                    overflowX: 'auto',
                    margin: 0
                  }}
                >
                  <code>{previewData.starterCode[previewCodeLang] || '// No starter code configured for this language'}</code>
                </pre>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* MODAL 3: Destructive Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => !deleteSubmitting && setIsDeleteModalOpen(false)}
        title="Confirm Problem Deletion"
        maxWidth="520px"
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', width: '100%' }}>
            <Button
              variant="outline"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={deleteSubmitting}
            >
              Cancel
            </Button>

            {problemToDelete && (problemToDelete.totalSubmissions || 0) > 0 ? (
              <>
                <Button
                  variant="secondary"
                  onClick={executeArchiveInstead}
                  loading={deleteSubmitting}
                >
                  Archive Instead
                </Button>
                <Button
                  variant="danger"
                  onClick={() => executeDelete(true)}
                  loading={deleteSubmitting}
                >
                  Force Delete
                </Button>
              </>
            ) : (
              <Button
                variant="danger"
                onClick={() => executeDelete(false)}
                loading={deleteSubmitting}
              >
                Delete Problem
              </Button>
            )}
          </div>
        }
      >
        {problemToDelete && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ margin: 0, fontSize: '0.9375rem', color: 'var(--text-primary)' }}>
              Target Problem: <strong>{problemToDelete.title}</strong> (<code>{problemToDelete.slug}</code>)
            </p>

            {(problemToDelete.totalSubmissions || 0) > 0 ? (
              <div className={styles.deleteWarningBox}>
                <div className={styles.deleteWarningTitle}>
                  <AlertTriangle size={18} />
                  <span>Submission History Safeguard Triggered</span>
                </div>
                <div className={styles.deleteWarningText}>
                  This problem has <strong>{problemToDelete.totalSubmissions}</strong> existing user submission records.
                  Deleting it will destroy student submission histories and progress metrics.
                  <br /><br />
                  <strong>Recommended:</strong> Select <strong>"Archive Instead"</strong> to unpublish the problem from the catalogue while keeping submission data intact for audit retention.
                </div>
              </div>
            ) : (
              <p style={{ margin: 0, fontSize: '0.875rem', color: 'var(--text-secondary)' }}>
                This problem has 0 user submissions. Deleting it will permanently remove the problem record and any starter templates. This action cannot be undone.
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

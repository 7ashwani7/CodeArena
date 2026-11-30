import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Search,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye
} from 'lucide-react';
import {
  Button,
  Badge,
  Modal,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  Pagination,
  EmptyState
} from '../common';
import { useDebounce } from '../../hooks/useDebounce';
import { adminService } from '../../services/adminService';
import { formatDateTime, formatExecutionTime, formatMemory } from '../../utils/formatters';
import styles from './AdminTab.module.css';

const VERDICT_OPTIONS = [
  'Accepted',
  'Wrong Answer',
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Runtime Error',
  'Compilation Error',
  'Internal Error'
];

const WARNING_VERDICTS = new Set([
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Internal Error'
]);

function VerdictBadge({ verdict }) {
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
      {verdict || 'Pending'}
    </Badge>
  );
}

export function AdminSubmissionsTab() {
  const [submissions, setSubmissions] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [languageFilter, setLanguageFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [inspecting, setInspecting] = useState(null);

  const debouncedSearch = useDebounce(search, 250);

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getSubmissions({
        search: debouncedSearch,
        status: statusFilter,
        language: languageFilter,
        page,
        limit: 15
      });
      setSubmissions(res.submissions || []);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err?.message || 'Failed to load submission monitoring feed');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, languageFilter, page]);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleGroup}>
          <h2 className={styles.panelTitle}>
            <Activity size={18} color="var(--color-accent)" />
            Submission Monitoring
          </h2>
          <span className={styles.countChip}>({meta.totalItems} submissions)</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={<RefreshCw size={13} />}
          loading={loading}
          onClick={loadSubmissions}
        >
          Refresh Feed
        </Button>
      </div>

      <div className={styles.toolbar}>
        <div className={styles.searchWrap}>
          <Search size={14} className={styles.searchIcon} />
          <input
            type="search"
            className={styles.searchInput}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search by username or problem title..."
            aria-label="Search monitored submissions"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter monitored submissions by verdict"
        >
          <option value="all">All Verdicts</option>
          {VERDICT_OPTIONS.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>

        <select
          className={styles.filterSelect}
          value={languageFilter}
          onChange={(e) => {
            setLanguageFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter monitored submissions by language"
        >
          <option value="all">All Languages</option>
          <option value="javascript">JavaScript</option>
          <option value="python">Python</option>
          <option value="cpp">C++</option>
          <option value="java">Java</option>
        </select>
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadSubmissions}>
            Retry
          </Button>
        </div>
      )}

      {loading && submissions.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
          Loading submission feed...
        </div>
      ) : submissions.length === 0 ? (
        <EmptyState
          icon={<Activity size={28} />}
          title="No Submissions Found"
          description="No submission records match your current monitoring filters."
        />
      ) : (
        <>
          <Table aria-label="Submission Monitoring Table">
            <TableHeader>
              <TableRow hover={false}>
                <TableHead>User</TableHead>
                <TableHead>Problem</TableHead>
                <TableHead>Verdict</TableHead>
                <TableHead>Passed</TableHead>
                <TableHead>Language</TableHead>
                <TableHead>Runtime</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead align="right">Details</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {submissions.map((sub) => {
                const verdict = sub.verdict || sub.status;
                const passed = sub.passedTestCases ?? 0;
                const total = sub.totalTestCases ?? 0;
                const userObj = sub.user || {};
                const probObj = sub.problem || {};

                return (
                  <TableRow key={sub._id}>
                    <TableCell>
                      <span className={styles.username}>@{userObj.username || 'unknown'}</span>
                    </TableCell>
                    <TableCell>
                      {probObj.slug ? (
                        <Link to={`/problems/${probObj.slug}`} className={styles.problemLink}>
                          {probObj.title}
                        </Link>
                      ) : (
                        <span>{probObj.title || 'Unknown Problem'}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <VerdictBadge verdict={verdict} />
                    </TableCell>
                    <TableCell className={styles.monoText}>
                      {passed}/{total}
                    </TableCell>
                    <TableCell className={styles.monoText}>{sub.language}</TableCell>
                    <TableCell className={styles.monoText}>
                      {formatExecutionTime(sub.executionTimeMs)}
                    </TableCell>
                    <TableCell className={styles.monoText}>
                      {formatDateTime(sub.submittedAt || sub.createdAt)}
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        variant="ghost"
                        size="sm"
                        icon={<Eye size={13} />}
                        onClick={() => setInspecting(sub)}
                      >
                        Inspect
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {meta.totalPages > 1 && (
            <div className={styles.paginationRow}>
              <span className={styles.paginationInfo}>
                Page {meta.page} of {meta.totalPages} ({meta.totalItems} submissions)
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

      <Modal
        isOpen={Boolean(inspecting)}
        onClose={() => setInspecting(null)}
        title="Submission Diagnostic Summary"
        maxWidth="560px"
        footer={
          <Button variant="secondary" size="sm" onClick={() => setInspecting(null)}>
            Close
          </Button>
        }
      >
        {inspecting && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            <div>
              <strong>User:</strong> @{inspecting.user?.username} ·{' '}
              <strong>Problem:</strong> {inspecting.problem?.title}
            </div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
              <VerdictBadge verdict={inspecting.verdict || inspecting.status} />
              <Badge variant="tag">
                {inspecting.passedTestCases ?? 0}/{inspecting.totalTestCases ?? 0} test cases
              </Badge>
              <Badge variant="tag">{formatExecutionTime(inspecting.executionTimeMs)}</Badge>
              <Badge variant="tag">{formatMemory(inspecting.memoryUsageKb)}</Badge>
            </div>
            <div>
              <div className={styles.subLabel} style={{ marginBottom: '0.35rem' }}>
                Sanitized Execution Notes
              </div>
              <pre className={styles.detailPre}>
                {inspecting.safeErrorDetails || 'No error diagnostics recorded.'}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

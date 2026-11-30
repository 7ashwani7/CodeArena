import { useState, useEffect, useCallback } from 'react';
import { History, Search, RefreshCw, AlertCircle } from 'lucide-react';
import {
  Button,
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
import { problemService } from '../../services/problemService';
import styles from './AdminTab.module.css';

const AUDIT_ACTION_OPTIONS = [
  { value: 'all', label: 'All Actions' },
  { value: 'CREATE_PROBLEM', label: 'Create Problem' },
  { value: 'UPDATE_PROBLEM', label: 'Update Problem' },
  { value: 'TOGGLE_PUBLICATION', label: 'Toggle Publication' },
  { value: 'DELETE_PROBLEM', label: 'Delete Problem' },
  { value: 'UPDATE_USER_ROLE', label: 'Update User Role' },
  { value: 'CREATE_ADMIN', label: 'Create Admin' }
];

export function AdminAuditTab() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(search, 250);

  const loadAuditLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await problemService.getAdminAuditLogs({
        page,
        limit: 15,
        action: actionFilter,
        search: debouncedSearch
      });
      setAuditLogs(res.items || []);
      if (res.meta) setPagination(res.meta);
    } catch (err) {
      setError(err?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  }, [page, actionFilter, debouncedSearch]);

  useEffect(() => {
    loadAuditLogs();
  }, [loadAuditLogs]);

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleGroup}>
          <h2 className={styles.panelTitle}>
            <History size={18} color="var(--color-accent)" />
            Administrative Activity Logs
          </h2>
          <span className={styles.countChip}>({pagination.totalItems} entries)</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={<RefreshCw size={13} />}
          loading={loading}
          onClick={loadAuditLogs}
        >
          Refresh Logs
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
            placeholder="Search by target resource or admin username..."
            aria-label="Search audit logs"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={actionFilter}
          onChange={(e) => {
            setActionFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter audit logs by action"
        >
          {AUDIT_ACTION_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadAuditLogs}>
            Retry
          </Button>
        </div>
      )}

      {loading && auditLogs.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
          Loading audit logs...
        </div>
      ) : auditLogs.length === 0 ? (
        <EmptyState
          icon={<History size={28} />}
          title="No Audit Entries Found"
          description="No administrative audit logs match your current filters."
        />
      ) : (
        <>
          <Table aria-label="Administrative Audit Logs Table">
            <TableHeader>
              <TableRow hover={false}>
                <TableHead>Action</TableHead>
                <TableHead>Target Resource</TableHead>
                <TableHead>Admin User</TableHead>
                <TableHead>Details</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {auditLogs.map((log) => (
                <TableRow key={log._id}>
                  <TableCell>
                    <span className={styles.actionTag}>{log.action}</span>
                  </TableCell>
                  <TableCell>{log.targetTitle || '—'}</TableCell>
                  <TableCell className={styles.monoText}>{log.adminUsername}</TableCell>
                  <TableCell className={styles.monoText}>
                    {JSON.stringify(log.details || {})}
                  </TableCell>
                  <TableCell className={styles.monoText}>
                    {new Date(log.createdAt).toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {pagination.totalPages > 1 && (
            <div className={styles.paginationRow}>
              <span className={styles.paginationInfo}>
                Page {pagination.page} of {pagination.totalPages} ({pagination.totalItems} entries)
              </span>
              <Pagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={setPage}
              />
            </div>
          )}
        </>
      )}
    </div>
  );
}

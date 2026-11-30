import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Users, Search, RefreshCw, Shield, UserCheck, AlertCircle } from 'lucide-react';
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
  ConfirmationDialog,
  EmptyState
} from '../common';
import { useDebounce } from '../../hooks/useDebounce';
import { useToast } from '../../context/ToastContext';
import { adminService } from '../../services/adminService';
import { formatDate } from '../../utils/formatters';
import styles from './AdminTab.module.css';

export function AdminUsersTab({ currentAdminId, onRoleChanged }) {
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, limit: 15, totalItems: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [roleDialogUser, setRoleDialogUser] = useState(null);
  const [roleUpdating, setRoleUpdating] = useState(false);

  const debouncedSearch = useDebounce(search, 250);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminService.getUsers({
        search: debouncedSearch,
        role: roleFilter,
        page,
        limit: 15
      });
      setUsers(res.users || []);
      if (res.meta) setMeta(res.meta);
    } catch (err) {
      setError(err?.message || 'Failed to load user records');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter, page]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleConfirmRoleChange = async () => {
    if (!roleDialogUser) return;
    const nextRole = roleDialogUser.role === 'admin' ? 'user' : 'admin';
    setRoleUpdating(true);
    try {
      const updated = await adminService.updateUserRole(roleDialogUser._id, nextRole);
      setUsers((prev) =>
        prev.map((u) => (u._id === roleDialogUser._id ? { ...u, role: updated.role } : u))
      );
      toast.success(`Updated @${roleDialogUser.username} role to ${updated.role}`);
      setRoleDialogUser(null);
      onRoleChanged?.();
    } catch (err) {
      toast.error(err?.message || 'Failed to update user role');
    } finally {
      setRoleUpdating(false);
    }
  };

  return (
    <div className={styles.panel}>
      <div className={styles.panelHeader}>
        <div className={styles.panelTitleGroup}>
          <h2 className={styles.panelTitle}>
            <Users size={18} color="var(--color-accent)" />
            User Management
          </h2>
          <span className={styles.countChip}>({meta.totalItems} accounts)</span>
        </div>

        <Button
          variant="outline"
          size="sm"
          icon={<RefreshCw size={13} />}
          loading={loading}
          onClick={loadUsers}
        >
          Refresh Users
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
            placeholder="Search by username, name, or email..."
            aria-label="Search admin users"
          />
        </div>

        <select
          className={styles.filterSelect}
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value);
            setPage(1);
          }}
          aria-label="Filter users by role"
        >
          <option value="all">All Roles</option>
          <option value="user">Regular Users</option>
          <option value="admin">Administrators</option>
        </select>
      </div>

      {error && (
        <div className={styles.errorBox} role="alert">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
          <Button variant="secondary" size="sm" onClick={loadUsers}>
            Retry
          </Button>
        </div>
      )}

      {loading && users.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-text-muted)' }}>
          Loading platform users...
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users size={28} />}
          title="No Users Found"
          description="No user accounts match the active search or role filter."
        />
      ) : (
        <>
          <Table aria-label="Admin Users Table">
            <TableHeader>
              <TableRow hover={false}>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Solved</TableHead>
                <TableHead>Submissions</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead align="right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((u) => {
                const isSelf = currentAdminId && u._id === currentAdminId;
                const isAdminRole = u.role === 'admin';

                return (
                  <TableRow key={u._id}>
                    <TableCell>
                      <div className={styles.userIdent}>
                        <Link to={`/u/${u.username}`} className={styles.problemLink}>
                          <span className={styles.username}>@{u.username}</span>
                        </Link>
                        {u.name && <span className={styles.subLabel}>{u.name}</span>}
                      </div>
                    </TableCell>
                    <TableCell className={styles.monoText}>{u.email}</TableCell>
                    <TableCell>
                      <Badge variant={isAdminRole ? 'accent' : 'tag'}>
                        {u.role}
                      </Badge>
                    </TableCell>
                    <TableCell className={styles.monoText}>{u.solvedCount ?? 0}</TableCell>
                    <TableCell className={styles.monoText}>{u.submissionCount ?? 0}</TableCell>
                    <TableCell className={styles.monoText}>{formatDate(u.createdAt)}</TableCell>
                    <TableCell align="right">
                      <Button
                        variant={isAdminRole ? 'outline' : 'secondary'}
                        size="sm"
                        icon={isAdminRole ? <UserCheck size={13} /> : <Shield size={13} />}
                        disabled={isSelf && isAdminRole}
                        title={
                          isSelf && isAdminRole
                            ? 'Cannot demote your own active admin account'
                            : isAdminRole
                              ? 'Demote to user'
                              : 'Promote to admin'
                        }
                        onClick={() => setRoleDialogUser(u)}
                      >
                        {isAdminRole ? 'Set User' : 'Promote Admin'}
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
                Page {meta.page} of {meta.totalPages} ({meta.totalItems} users)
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

      <ConfirmationDialog
        isOpen={Boolean(roleDialogUser)}
        onCancel={() => !roleUpdating && setRoleDialogUser(null)}
        onConfirm={handleConfirmRoleChange}
        loading={roleUpdating}
        variant={roleDialogUser?.role === 'admin' ? 'danger' : 'warning'}
        title={
          roleDialogUser?.role === 'admin' ? 'Revoke Admin Privileges' : 'Grant Administrator Role'
        }
        message={
          roleDialogUser
            ? `Are you sure you want to change @${roleDialogUser.username}'s role from "${roleDialogUser.role}" to "${
                roleDialogUser.role === 'admin' ? 'user' : 'admin'
              }"? This action is recorded in the audit log.`
            : ''
        }
        confirmText={roleDialogUser?.role === 'admin' ? 'Confirm Demotion' : 'Confirm Promotion'}
      />
    </div>
  );
}

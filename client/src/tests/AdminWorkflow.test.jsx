import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AdminPage } from '../pages/AdminPage/AdminPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { authService } from '../services/authService';
import { problemService } from '../services/problemService';
import { adminService } from '../services/adminService';

vi.mock('../services/authService', () => ({
  authService: {
    verifyAdminAccess: vi.fn().mockResolvedValue(true)
  }
}));

vi.mock('../services/problemService', () => ({
  problemService: {
    getAdminProblems: vi.fn(),
    getAdminProblem: vi.fn(),
    getAdminAuditLogs: vi.fn(),
    createProblem: vi.fn(),
    updateProblem: vi.fn(),
    togglePublication: vi.fn(),
    deleteProblem: vi.fn()
  }
}));

vi.mock('../services/adminService', () => ({
  adminService: {
    getOverview: vi.fn(),
    getUsers: vi.fn(),
    updateUserRole: vi.fn(),
    getSubmissions: vi.fn()
  }
}));

vi.mock('recharts', async () => {
  const actual = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }) => <div data-testid="recharts-container">{children}</div>
  };
});

const ADMIN_USER = {
  _id: 'admin-1',
  username: 'sysadmin',
  email: 'admin@codearena.dev',
  role: 'admin'
};

const MOCK_OVERVIEW = {
  users: { total: 14, admins: 2, regularUsers: 12, activeInWindow: 9 },
  problems: {
    total: 18,
    published: 15,
    draft: 2,
    archived: 1,
    topicCount: 6,
    topicsBreakdown: [{ topic: 'Arrays & Hashing', count: 5 }]
  },
  submissions: {
    total: 120,
    accepted: 72,
    acceptanceRate: 60.0,
    last24Hours: 8,
    verdictBreakdown: [{ verdict: 'Accepted', count: 72 }],
    languageBreakdown: [{ language: 'javascript', count: 80 }]
  },
  engagement: { totalBookmarks: 22, totalSolvedRecords: 64 },
  activityTimeline: [{ date: '2026-11-29', submissions: 8, accepted: 5, newUsers: 2 }],
  topProblems: [{ _id: 'p1', title: 'Two Sum', slug: 'two-sum', totalSubmissions: 40 }]
};

const MOCK_PROBLEMS = [
  {
    _id: 'p1',
    title: 'Two Sum',
    slug: 'two-sum',
    difficulty: 'Easy',
    topics: ['Arrays & Hashing'],
    publicationStatus: 'published',
    totalSubmissions: 15
  },
  {
    _id: 'p2',
    title: 'Merge Intervals',
    slug: 'merge-intervals',
    difficulty: 'Medium',
    topics: ['Sorting'],
    publicationStatus: 'draft',
    totalSubmissions: 0
  }
];

function renderAdmin() {
  return render(
    <AuthProvider initialUser={ADMIN_USER} autoRestore={false}>
      <ToastProvider>
        <MemoryRouter>
          <AdminPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

describe('Phase 13: Full Admin Dashboard Workflows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authService.verifyAdminAccess.mockResolvedValue(true);
    adminService.getOverview.mockResolvedValue(MOCK_OVERVIEW);
    problemService.getAdminProblems.mockResolvedValue(MOCK_PROBLEMS);
  });

  it('displays Overview KPIs and supports searchable, filterable Problem Management with Archive action', async () => {
    problemService.togglePublication.mockResolvedValueOnce({
      ...MOCK_PROBLEMS[0],
      publicationStatus: 'archived'
    });

    renderAdmin();

    // Overview KPI strip renders
    expect(await screen.findByLabelText('Admin Platform Overview')).toBeInTheDocument();
    expect(screen.getByText('Registered Users')).toBeInTheDocument();
    expect(screen.getByText('14')).toBeInTheDocument();
    expect(screen.getByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText('Merge Intervals')).toBeInTheDocument();

    // Search filter narrows problems
    fireEvent.change(screen.getByLabelText('Search admin problems'), {
      target: { value: 'Merge' }
    });
    expect(screen.queryByText('Two Sum')).not.toBeInTheDocument();
    expect(screen.getByText('Merge Intervals')).toBeInTheDocument();

    // Clear search and test direct Archive button
    fireEvent.change(screen.getByLabelText('Search admin problems'), { target: { value: '' } });
    const archiveButtons = screen.getAllByRole('button', { name: 'Archive problem' });
    fireEvent.click(archiveButtons[0]);

    await waitFor(() => {
      expect(problemService.togglePublication).toHaveBeenCalledWith('p1', 'archived');
    });
  });

  it('switches to User Management tab, filters users, and promotes a user role with confirmation dialog', async () => {
    adminService.getUsers.mockResolvedValue({
      users: [
        {
          _id: 'usr-2',
          username: 'alex_dev',
          name: 'Alex Dev',
          email: 'alex@codearena.dev',
          role: 'user',
          solvedCount: 5,
          submissionCount: 9,
          createdAt: '2026-10-01T10:00:00.000Z'
        }
      ],
      meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1 }
    });
    adminService.updateUserRole.mockResolvedValueOnce({ _id: 'usr-2', role: 'admin' });

    renderAdmin();
    await screen.findByText('Two Sum');

    fireEvent.click(screen.getByRole('tab', { name: /User Management/i }));
    expect(await screen.findByText('@alex_dev')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Promote Admin/i }));
    expect(screen.getByText('Grant Administrator Role')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Confirm Promotion' }));

    await waitFor(() => {
      expect(adminService.updateUserRole).toHaveBeenCalledWith('usr-2', 'admin');
    });
  });

  it('switches to Submission Monitoring, Platform Activity, and Audit Logs tabs', async () => {
    adminService.getSubmissions.mockResolvedValue({
      submissions: [
        {
          _id: 'sub-99',
          user: { _id: 'u1', username: 'alex_dev' },
          problem: { _id: 'p1', title: 'Two Sum', slug: 'two-sum' },
          verdict: 'Wrong Answer',
          status: 'Wrong Answer',
          passedTestCases: 1,
          totalTestCases: 4,
          language: 'python',
          executionTimeMs: 42,
          memoryUsageKb: 14000,
          safeErrorDetails: 'Failed on hidden test case #2',
          submittedAt: '2026-11-30T10:00:00.000Z'
        }
      ],
      meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1 }
    });

    problemService.getAdminAuditLogs.mockResolvedValue({
      items: [
        {
          _id: 'aud-1',
          action: 'UPDATE_USER_ROLE',
          targetTitle: 'alex_dev',
          adminUsername: 'sysadmin',
          details: { previousRole: 'user', newRole: 'admin' },
          createdAt: '2026-11-30T10:00:00.000Z'
        }
      ],
      meta: { page: 1, limit: 15, totalItems: 1, totalPages: 1 }
    });

    renderAdmin();
    await screen.findByText('Two Sum');

    // Submissions tab
    fireEvent.click(screen.getByRole('tab', { name: /Submission Monitoring/i }));
    expect(await screen.findByText('Wrong Answer')).toBeInTheDocument();
    expect(screen.getByText('1/4')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Inspect' }));
    expect(screen.getByText('Failed on hidden test case #2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Activity tab
    fireEvent.click(screen.getByRole('tab', { name: /Platform Activity/i }));
    expect(await screen.findByText('Platform Activity Timeline')).toBeInTheDocument();
    expect(screen.getByText('Verdict Distribution')).toBeInTheDocument();

    // Audit tab
    fireEvent.click(screen.getByRole('tab', { name: /Audit & Activity Logs/i }));
    expect(await screen.findByText('UPDATE_USER_ROLE')).toBeInTheDocument();
    expect(screen.getByText('alex_dev')).toBeInTheDocument();
  });
});

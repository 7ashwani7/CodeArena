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
    deleteProblem: vi.fn(),
    getAdminTestCases: vi.fn(),
    addAdminTestCase: vi.fn(),
    updateAdminTestCase: vi.fn(),
    deleteAdminTestCase: vi.fn()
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

describe('Phase 14: Problem Authoring, Test Case Management, Publishing & Deletion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authService.verifyAdminAccess.mockResolvedValue(true);
    adminService.getOverview.mockResolvedValue(MOCK_OVERVIEW);
    problemService.getAdminProblems.mockResolvedValue(MOCK_PROBLEMS);
  });

  it('creates a problem with input/output formats, execution limits, and previews sample test cases', async () => {
    problemService.createProblem.mockResolvedValueOnce({
      _id: 'p-new',
      title: 'Binary Matrix Search',
      slug: 'binary-matrix-search',
      difficulty: 'Medium',
      topics: ['Binary Search'],
      publicationStatus: 'draft',
      timeLimitMs: 3500,
      memoryLimitMb: 256,
      inputFormat: '2D matrix and integer target',
      outputFormat: 'Boolean true or false'
    });

    renderAdmin();
    await screen.findByText('Two Sum');

    fireEvent.click(screen.getByRole('button', { name: /Create Problem/i }));
    expect(screen.getByRole('heading', { name: /Create New Problem/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Title \*/i), {
      target: { value: 'Binary Matrix Search' }
    });
    fireEvent.change(screen.getByLabelText(/Time Limit \(ms\) \*/i), {
      target: { value: '3500' }
    });
    fireEvent.change(screen.getByLabelText(/Memory Limit \(MB\) \*/i), {
      target: { value: '256' }
    });
    fireEvent.change(screen.getByLabelText(/Problem Statement \/ Description \*/i), {
      target: { value: 'Determine if target exists in sorted matrix.' }
    });
    fireEvent.change(screen.getByLabelText(/^Input Format$/i), {
      target: { value: '2D matrix and integer target' }
    });
    fireEvent.change(screen.getByLabelText(/^Output Format$/i), {
      target: { value: 'Boolean true or false' }
    });
    fireEvent.change(screen.getByLabelText(/Publication Status \*/i), {
      target: { value: 'draft' }
    });

    // Preview sample cases inside editor without exposing hidden case values
    fireEvent.click(screen.getByRole('button', { name: /Preview Sample Cases/i }));
    const previewPanel = screen.getByLabelText('Sample test cases preview');
    expect(previewPanel).toHaveTextContent('Showing 1 sample test case(s)');
    expect(previewPanel).toHaveTextContent('[2,7,11,15]');
    expect(previewPanel).not.toHaveTextContent('[-1,-2,-3,-4]');

    fireEvent.click(screen.getByRole('button', { name: /Save Problem/i }));

    await waitFor(() => {
      expect(problemService.createProblem).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Binary Matrix Search',
          slug: 'binary-matrix-search',
          publicationStatus: 'draft',
          timeLimitMs: 3500,
          memoryLimitMb: 256,
          inputFormat: '2D matrix and integer target',
          outputFormat: 'Boolean true or false'
        })
      );
    });
  });

  it('opens Edit Problem modal with full test cases and saves updates', async () => {
    problemService.getAdminProblem.mockResolvedValueOnce({
      ...MOCK_PROBLEMS[1],
      timeLimitMs: 2500,
      memoryLimitMb: 128,
      description: 'Original description',
      inputFormat: 'Intervals array',
      outputFormat: 'Merged intervals array',
      constraints: ['1 <= intervals.length <= 10^4'],
      examples: [{ input: '[[1,3],[2,6]]', output: '[[1,6]]', explanation: '' }],
      starterCode: { javascript: 'function merge() {}', python: '', cpp: '', java: '' },
      judgeTestCases: [{ input: '[[1,3],[2,6]]', expectedOutput: '[[1,6]]', isHidden: false }]
    });
    problemService.updateProblem.mockResolvedValueOnce({
      ...MOCK_PROBLEMS[1],
      title: 'Merge Intervals V2',
      timeLimitMs: 4000
    });

    renderAdmin();
    await screen.findByText('Merge Intervals');

    const editBtns = screen.getAllByRole('button', { name: 'Edit problem' });
    fireEvent.click(editBtns[1]);

    expect(await screen.findByRole('heading', { name: /Edit Problem/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Title \*/i), {
      target: { value: 'Merge Intervals V2' }
    });
    fireEvent.change(screen.getByLabelText(/Time Limit \(ms\) \*/i), {
      target: { value: '4000' }
    });

    fireEvent.click(screen.getByRole('button', { name: /Update Problem/i }));

    await waitFor(() => {
      expect(problemService.updateProblem).toHaveBeenCalledWith(
        'p2',
        expect.objectContaining({
          title: 'Merge Intervals V2',
          timeLimitMs: 4000,
          inputFormat: 'Intervals array',
          outputFormat: 'Merged intervals array'
        })
      );
    });
  });

  it('manages test cases in dedicated modal: add, edit, mark sample/hidden, preview samples, and delete', async () => {
    problemService.getAdminTestCases.mockResolvedValueOnce({
      problemId: 'p1',
      title: 'Two Sum',
      slug: 'two-sum',
      publicationStatus: 'published',
      timeLimitMs: 2000,
      memoryLimitMb: 128,
      testCases: [
        { index: 0, input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { index: 1, input: '[-1,-2]\n-3', expectedOutput: '[0,1]', isHidden: true }
      ],
      summary: { total: 2, sample: 1, hidden: 1 }
    });

    problemService.addAdminTestCase.mockResolvedValueOnce({
      problemId: 'p1',
      title: 'Two Sum',
      slug: 'two-sum',
      timeLimitMs: 2000,
      memoryLimitMb: 128,
      testCases: [
        { index: 0, input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { index: 1, input: '[-1,-2]\n-3', expectedOutput: '[0,1]', isHidden: true },
        { index: 2, input: '[3,3]\n6', expectedOutput: '[0,1]', isHidden: true }
      ],
      summary: { total: 3, sample: 1, hidden: 2 }
    });

    problemService.updateAdminTestCase.mockResolvedValueOnce({
      problemId: 'p1',
      title: 'Two Sum',
      slug: 'two-sum',
      timeLimitMs: 2000,
      memoryLimitMb: 128,
      testCases: [
        { index: 0, input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { index: 1, input: '[-1,-2]\n-3', expectedOutput: '[0,1]', isHidden: true },
        { index: 2, input: '[3,3,1]\n6', expectedOutput: '[0,1]', isHidden: false }
      ],
      summary: { total: 3, sample: 2, hidden: 1 }
    });

    problemService.deleteAdminTestCase.mockResolvedValueOnce({
      problemId: 'p1',
      title: 'Two Sum',
      slug: 'two-sum',
      timeLimitMs: 2000,
      memoryLimitMb: 128,
      testCases: [
        { index: 0, input: '[2,7,11,15]\n9', expectedOutput: '[0,1]', isHidden: false },
        { index: 1, input: '[-1,-2]\n-3', expectedOutput: '[0,1]', isHidden: true }
      ],
      summary: { total: 2, sample: 1, hidden: 1 }
    });

    renderAdmin();
    await screen.findByText('Two Sum');

    const manageBtns = screen.getAllByRole('button', { name: 'Manage test cases' });
    fireEvent.click(manageBtns[0]);

    expect(await screen.findByText(/Test Case Manager — Two Sum/i)).toBeInTheDocument();

    // Validation blocks empty test case submission
    fireEvent.click(screen.getByRole('button', { name: /Add Test Case/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Input is required/i);

    // Add a valid hidden test case
    fireEvent.change(screen.getByLabelText(/Standard Input \*/i), {
      target: { value: '[3,3]\n6' }
    });
    fireEvent.change(screen.getByLabelText(/Expected Output \*/i), {
      target: { value: '[0,1]' }
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Test Case/i }));

    await waitFor(() => {
      expect(problemService.addAdminTestCase).toHaveBeenCalledWith('p1', {
        input: '[3,3]\n6',
        expectedOutput: '[0,1]',
        isHidden: true
      });
    });

    // Edit newly added test case #3 and uncheck hidden (mark Sample)
    fireEvent.click(screen.getByRole('button', { name: 'Edit test case 3' }));
    fireEvent.change(screen.getByLabelText('Edit input for test case 3'), {
      target: { value: '[3,3,1]\n6' }
    });
    const hiddenCheckbox = screen.getByLabelText(/Hidden from users/i);
    fireEvent.click(hiddenCheckbox);
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(problemService.updateAdminTestCase).toHaveBeenCalledWith('p1', 2, {
        input: '[3,3,1]\n6',
        expectedOutput: '[0,1]',
        isHidden: false
      });
    });

    // Switch to Preview Sample mode — hidden case must be excluded
    fireEvent.click(screen.getByRole('button', { name: /Preview Sample \(2\)/i }));
    const samplePreview = screen.getByLabelText('Sample test cases preview');
    expect(samplePreview).toHaveTextContent('[2,7,11,15]');
    expect(samplePreview).toHaveTextContent('[3,3,1]');
    expect(samplePreview).not.toHaveTextContent('[-1,-2]');

    // Switch back and delete test case #3
    fireEvent.click(screen.getByRole('button', { name: /Manage All/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete test case 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Confirm Delete' }));

    await waitFor(() => {
      expect(problemService.deleteAdminTestCase).toHaveBeenCalledWith('p1', 2);
    });
  });

  it('publishes a draft problem and deletes a problem cleanly', async () => {
    problemService.togglePublication.mockResolvedValueOnce({
      ...MOCK_PROBLEMS[1],
      publicationStatus: 'published'
    });
    problemService.deleteProblem.mockResolvedValueOnce({ deleted: true, id: 'p2' });

    renderAdmin();
    await screen.findByText('Merge Intervals');

    // Publish the draft problem (index 1 -> Publish)
    fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
    await waitFor(() => {
      expect(problemService.togglePublication).toHaveBeenCalledWith('p2', 'published');
    });

    // Delete the 0-submission problem via confirmation modal
    const deleteBtns = screen.getAllByRole('button', { name: 'Delete problem' });
    fireEvent.click(deleteBtns[1]);
    expect(screen.getByText('Confirm Problem Deletion')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Problem' }));
    await waitFor(() => {
      expect(problemService.deleteProblem).toHaveBeenCalledWith('p2', false);
    });
  });
});

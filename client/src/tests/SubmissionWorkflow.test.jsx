import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProblemDetailPage } from '../pages/ProblemDetailPage/ProblemDetailPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { ThemeProvider } from '../context/ThemeContext';
import { problemService } from '../services/problemService';
import { submissionService } from '../services/submissionService';

// Mock Monaco Editor
vi.mock('@monaco-editor/react', () => ({
  default: ({ value, onChange }) => (
    <textarea
      data-testid="mock-monaco-editor"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  )
}));

vi.mock('../services/problemService', () => ({
  problemService: {
    getProblemBySlug: vi.fn()
  }
}));

vi.mock('../services/submissionService', () => ({
  submissionService: {
    runCode: vi.fn(),
    submitCode: vi.fn(),
    getMySubmissions: vi.fn().mockResolvedValue({ submissions: [], meta: {} })
  }
}));

const MOCK_PROBLEM = {
  _id: 'p1',
  id: 'p1',
  title: 'Two Sum',
  slug: 'two-sum',
  difficulty: 'Easy',
  topics: ['Arrays & Hashing'],
  description: 'Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.',
  constraints: ['2 <= nums.length <= 10^4'],
  examples: [
    { input: '[2,7,11,15]\n9', output: '[0,1]', explanation: 'Because 2 + 7 == 9' }
  ],
  starterCode: {
    javascript: 'function twoSum(nums, target) {\n  return [];\n}',
    python: 'class Solution:\n    def twoSum(self, nums, target):\n        return []'
  }
};

const DEMO_AUTH_USER = {
  id: 'u1',
  username: 'alexchen',
  email: 'alex@codearena.dev',
  role: 'user'
};

function renderWorkspace({ user = DEMO_AUTH_USER } = {}) {
  return render(
    <ThemeProvider>
      <AuthProvider initialUser={user} autoRestore={false}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/problems/two-sum']}>
            <Routes>
              <Route path="/problems/:slug" element={<ProblemDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Coding Workspace & Submission Workflow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage?.clear?.();
    problemService.getProblemBySlug.mockResolvedValue(MOCK_PROBLEM);
  });

  it('renders Monaco editor side by side with problem specification', async () => {
    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    expect(screen.getByText(/Given an array of integers nums and an integer target/i)).toBeInTheDocument();
    expect(screen.getByTestId('mock-monaco-editor')).toBeInTheDocument();
    expect(screen.getByLabelText(/Select programming language/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Run Code/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Submit/i })).toBeInTheDocument();
  });

  it('switches programming language and updates starter code template', async () => {
    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();
    const editor = screen.getByTestId('mock-monaco-editor');
    expect(editor.value).toContain('function twoSum');

    // Switch to Python 3
    const langSelect = screen.getByLabelText(/Select programming language/i);
    fireEvent.change(langSelect, { target: { value: 'python' } });

    expect(editor.value).toContain('class Solution');
  });

  it('handles Run Code action and displays sample test results separately', async () => {
    submissionService.runCode.mockResolvedValueOnce({
      status: 'Accepted',
      executionTimeMs: 42,
      memoryUsageKb: 41200,
      testCases: [
        {
          testCaseIndex: 1,
          input: '[2,7,11,15]\n9',
          expectedOutput: '[0,1]',
          actualOutput: '[0,1]',
          status: 'Accepted',
          passed: true,
          timeMs: 42
        }
      ]
    });

    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const runBtn = screen.getByRole('button', { name: /Run Code/i });
    fireEvent.click(runBtn);

    await waitFor(() => {
      expect(submissionService.runCode).toHaveBeenCalledWith({
        problemId: 'p1',
        language: 'javascript',
        sourceCode: expect.stringContaining('function twoSum')
      });
    });

    // Check Run Result tab view
    expect(await screen.findByText('Run Result (Accepted)')).toBeInTheDocument();
    expect(screen.getByText('42 ms')).toBeInTheDocument();
    expect(screen.getAllByText('[0,1]').length).toBeGreaterThanOrEqual(1);
  });

  it('handles Submit Code action and displays final judged verdict and test case counts', async () => {
    submissionService.submitCode.mockResolvedValueOnce({
      id: 'sub-1',
      problemId: 'p1',
      problemSlug: 'two-sum',
      language: 'javascript',
      status: 'Accepted',
      testCaseCounts: { passed: 4, total: 4 },
      executionTimeMs: 48,
      memoryUsageKb: 42000,
      safeErrorDetails: null,
      createdAt: new Date().toISOString()
    });

    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Submit/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(submissionService.submitCode).toHaveBeenCalledWith({
        problemId: 'p1',
        language: 'javascript',
        sourceCode: expect.stringContaining('function twoSum')
      });
    });

    // Judged result view
    expect(await screen.findByText('Submission Result (Accepted)')).toBeInTheDocument();
    expect(screen.getByText(/4 \/ 4 test cases passed/i)).toBeInTheDocument();
    expect(screen.getByText('48 ms')).toBeInTheDocument();
  });

  it('prevents duplicate submissions while an operation is in progress', async () => {
    let resolveSubmit;
    submissionService.submitCode.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        })
    );

    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /Submit/i });
    const runBtn = screen.getByRole('button', { name: /Run Code/i });

    fireEvent.click(submitBtn);

    // Both buttons should be disabled during in-flight submission
    expect(submitBtn).toBeDisabled();
    expect(runBtn).toBeDisabled();

    // Resolve submission
    resolveSubmit({
      id: 'sub-1',
      problemId: 'p1',
      language: 'javascript',
      status: 'Accepted',
      testCaseCounts: { passed: 4, total: 4 },
      executionTimeMs: 40
    });

    await waitFor(() => {
      expect(submitBtn).not.toBeDisabled();
      expect(runBtn).not.toBeDisabled();
    });
  });

  it('displays clear configuration error when external judging service is unconfigured', async () => {
    const error = new Error('Judging service is not configured.');
    // @ts-ignore
    error.code = 'JUDGE_SERVICE_NOT_CONFIGURED';
    submissionService.runCode.mockRejectedValueOnce(error);

    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const runBtn = screen.getByRole('button', { name: /Run Code/i });
    fireEvent.click(runBtn);

    expect(await screen.findByText(/External Judging Service Not Configured/i)).toBeInTheDocument();
  });

  it('fetches and displays real user submission history in Submissions tab', async () => {
    submissionService.getMySubmissions.mockResolvedValueOnce({
      submissions: [
        {
          _id: 's1',
          status: 'Accepted',
          executionTimeMs: 45,
          language: 'javascript',
          createdAt: new Date().toISOString()
        },
        {
          _id: 's2',
          status: 'Wrong Answer',
          executionTimeMs: 50,
          language: 'python',
          createdAt: new Date().toISOString()
        }
      ],
      meta: { totalItems: 2 }
    });

    renderWorkspace();

    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    // Click Submissions tab
    const subTab = screen.getByRole('tab', { name: /Submissions/i });
    fireEvent.click(subTab);

    expect(await screen.findByText('Accepted')).toBeInTheDocument();
    expect(screen.getByText('Wrong Answer')).toBeInTheDocument();
    expect(screen.getByText('45 ms')).toBeInTheDocument();
  });
  describe('Regression Tests: Keyboard Shortcuts & Authentication Guards', () => {
    it('triggers solution submission when Ctrl + Enter shortcut is pressed', async () => {
      submissionService.submitCode.mockResolvedValueOnce({
        id: 'sub-shortcut',
        problemId: 'p1',
        language: 'javascript',
        status: 'Accepted',
        testCaseCounts: { passed: 4, total: 4 },
        executionTimeMs: 38
      });

      renderWorkspace();
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      // Trigger Ctrl + Enter on the window
      fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });

      await waitFor(() => {
        expect(submissionService.submitCode).toHaveBeenCalledWith(
          expect.objectContaining({
            problemId: 'p1',
            language: 'javascript'
          })
        );
      });
    });

    it('blocks unauthenticated user from running code and warns with auth toast', async () => {
      renderWorkspace({ user: null });
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      const runBtn = screen.getByRole('button', { name: /Run Code/i });
      fireEvent.click(runBtn);

      expect(submissionService.runCode).not.toHaveBeenCalled();
      expect(
        await screen.findByText(/Authentication is required to run solutions\. Please sign in\./i)
      ).toBeInTheDocument();
    });

    it('blocks unauthenticated user from submitting code via shortcut and warns with auth toast', async () => {
      renderWorkspace({ user: null });
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      fireEvent.keyDown(window, { key: 'Enter', ctrlKey: true });

      expect(submissionService.submitCode).not.toHaveBeenCalled();
      expect(
        await screen.findByText(/Authentication is required to submit solutions\. Please sign in\./i)
      ).toBeInTheDocument();
    });

    it('passes customInput to runCode and displays stdout when Custom Input mode is active', async () => {
      submissionService.runCode.mockResolvedValueOnce({
        status: 'Accepted',
        stdout: '[1, 2]',
        stderr: '',
        compileOutput: null,
        executionTimeMs: 31,
        memoryUsageKb: 24576,
        isCustomRun: true,
        testCases: [
          {
            testCaseIndex: 1,
            input: '[10, 20, 30]\n50',
            expectedOutput: null,
            actualOutput: '[1, 2]',
            status: 'Accepted',
            passed: true,
            timeMs: 31
          }
        ]
      });

      renderWorkspace();
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('tab', { name: /Custom Input/i }));
      const stdinTextarea = screen.getByLabelText(/Custom test input/i);
      fireEvent.change(stdinTextarea, { target: { value: '[10, 20, 30]\n50' } });

      fireEvent.click(screen.getByRole('button', { name: /Run Code/i }));

      await waitFor(() => {
        expect(submissionService.runCode).toHaveBeenCalledWith({
          problemId: 'p1',
          language: 'javascript',
          sourceCode: expect.stringContaining('function twoSum'),
          customInput: '[10, 20, 30]\n50'
        });
      });

      expect(await screen.findByText('Run Result (Accepted)')).toBeInTheDocument();
      expect(screen.getByText('Stdout:')).toBeInTheDocument();
      expect(screen.getByText('[1, 2]')).toBeInTheDocument();
    });

    it('displays Memory Limit Exceeded verdict metrics and refreshes submission history for non-Accepted verdicts', async () => {
      submissionService.submitCode.mockResolvedValueOnce({
        id: 'sub-mle',
        problemId: 'p1',
        language: 'python',
        verdict: 'Memory Limit Exceeded',
        status: 'Memory Limit Exceeded',
        passedTestCases: 1,
        totalTestCases: 4,
        testCaseCounts: { passed: 1, total: 4 },
        executionTimeMs: 120,
        memoryUsageKb: 131072,
        safeErrorDetails: 'Failed on hidden test case #2',
        submittedAt: new Date().toISOString()
      });

      submissionService.getMySubmissions
        .mockResolvedValueOnce({ submissions: [], meta: { totalItems: 0 } })
        .mockResolvedValueOnce({
          submissions: [
            {
              _id: 'sub-mle',
              verdict: 'Memory Limit Exceeded',
              status: 'Memory Limit Exceeded',
              passedTestCases: 1,
              totalTestCases: 4,
              language: 'python',
              executionTimeMs: 120,
              submittedAt: new Date().toISOString()
            }
          ],
          meta: { totalItems: 1 }
        });

      renderWorkspace();
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Submit/i }));

      expect(await screen.findByText('Memory Limit Exceeded')).toBeInTheDocument();
      expect(screen.getByText(/1 \/ 4 test cases passed/i)).toBeInTheDocument();
      expect(screen.getByText('128.0 MB')).toBeInTheDocument();
      expect(screen.getByText('Failed on hidden test case #2')).toBeInTheDocument();

      // History refreshes even on non-Accepted submissions
      await waitFor(() => {
        expect(submissionService.getMySubmissions).toHaveBeenCalledTimes(2);
      });
    });

    it('renders Internal Error verdict and safe message cleanly', async () => {
      submissionService.submitCode.mockResolvedValueOnce({
        id: 'sub-internal',
        problemId: 'p1',
        language: 'javascript',
        verdict: 'Internal Error',
        status: 'Internal Error',
        passedTestCases: 0,
        totalTestCases: 4,
        executionTimeMs: 0,
        memoryUsageKb: 512,
        safeErrorDetails:
          'An unexpected judging error occurred while evaluating your submission. Please try again.'
      });

      renderWorkspace();
      expect(await screen.findByText('Two Sum')).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Submit/i }));

      expect(await screen.findByText('Internal Error')).toBeInTheDocument();
      expect(screen.getByText('512 KB')).toBeInTheDocument();
      expect(
        screen.getByText(/An unexpected judging error occurred while evaluating your submission/i)
      ).toBeInTheDocument();
    });
  });
});

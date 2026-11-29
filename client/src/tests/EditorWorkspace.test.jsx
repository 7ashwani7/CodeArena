import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ProblemDetailPage } from '../pages/ProblemDetailPage/ProblemDetailPage';
import { MonacoCodeEditor } from '../components/editor/MonacoCodeEditor';
import { ThemeProvider, useTheme } from '../context/ThemeContext';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import { problemService } from '../services/problemService';
import {
  formatSourceCodeFallback,
  getStarterTemplate
} from '../utils/editorStorage';

let shouldThrowInEditor = false;
let shouldRenderLoadingInEditor = false;

vi.mock('@monaco-editor/react', () => ({
  default: ({ language, value, theme, options, loading, beforeMount, onMount, onChange }) => {
    if (shouldThrowInEditor) {
      throw new Error('Monaco CDN bundle failed');
    }
    if (shouldRenderLoadingInEditor) {
      return loading || <div>Loading editor...</div>;
    }
    return (
      <div
        data-testid="monaco-wrapper"
        data-language={language}
        data-theme={theme}
        data-fontsize={options?.fontSize}
      >
        <textarea
          data-testid="mock-monaco-editor"
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
        />
        <button
          type="button"
          data-testid="trigger-monaco-hooks"
          onClick={() => {
            beforeMount?.({
              editor: { defineTheme: vi.fn() }
            });
            onMount?.(
              {
                addCommand: vi.fn(),
                getAction: () => ({
                  isSupported: () => true,
                  run: vi.fn().mockResolvedValue(undefined)
                })
              },
              { KeyMod: { CtrlCmd: 2048 }, KeyCode: { Enter: 3 } }
            );
          }}
        >
          Trigger Mount
        </button>
      </div>
    );
  }
}));

vi.mock('../services/problemService', () => ({
  problemService: {
    getProblemBySlug: vi.fn()
  }
}));

vi.mock('../services/submissionService', () => ({
  submissionService: {
    getMySubmissions: vi.fn().mockResolvedValue({ submissions: [], meta: {} })
  }
}));

const MOCK_PROBLEM = {
  _id: 'p-editor-1',
  title: 'Two Sum',
  slug: 'two-sum',
  difficulty: 'Easy',
  topics: ['Arrays & Hashing'],
  description: 'Return indices adding up to target.',
  constraints: ['2 <= nums.length <= 10^4'],
  examples: [
    { input: '[2,7,11,15]\n9', output: '[0,1]' }
  ],
  starterCode: {
    javascript: 'function twoSum(nums, target) {\nreturn [0,1];\n}',
    python: 'class Solution:\n    def twoSum(self, nums, target):\n        pass',
    cpp: 'class Solution {\npublic:\n    vector<int> twoSum() {}\n};',
    java: 'class Solution {\n    public int[] twoSum() { return new int[0]; }\n}'
  }
};

function ThemeToggleHelper() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" data-testid="toggle-app-theme" onClick={toggleTheme}>
      Current theme: {theme}
    </button>
  );
}

function renderWorkspace() {
  return render(
    <ThemeProvider>
      <AuthProvider initialUser={{ id: 'u1', username: 'coder', role: 'user' }} autoRestore={false}>
        <ToastProvider>
          <MemoryRouter initialEntries={['/problems/two-sum']}>
            <ThemeToggleHelper />
            <Routes>
              <Route path="/problems/:slug" element={<ProblemDetailPage />} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

describe('Phase 08: Monaco Code Editor & Workspace Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    shouldThrowInEditor = false;
    shouldRenderLoadingInEditor = false;
    window.localStorage?.clear?.();
    problemService.getProblemBySlug.mockResolvedValue(MOCK_PROBLEM);
  });

  it('loads starter templates for JavaScript, Python, C++, and Java and preserves edits across language and tab switches', async () => {
    renderWorkspace();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const langSelect = screen.getByLabelText(/Select programming language/i);
    const editor = screen.getByTestId('mock-monaco-editor');

    // Edit JavaScript code
    expect(editor.value).toContain('function twoSum');
    fireEvent.change(editor, { target: { value: 'function twoSum() { return [1, 2]; }' } });
    expect(screen.getByText('Edited')).toBeInTheDocument();

    // Switch across Python, C++, Java and verify each template & Monaco language prop
    fireEvent.change(langSelect, { target: { value: 'python' } });
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-language', 'python');
    expect(editor.value).toContain('def twoSum');

    fireEvent.change(langSelect, { target: { value: 'cpp' } });
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-language', 'cpp');
    expect(editor.value).toContain('vector<int> twoSum');

    fireEvent.change(langSelect, { target: { value: 'java' } });
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-language', 'java');
    expect(editor.value).toContain('public int[] twoSum');

    // Switch left panel tabs and switch back to JavaScript -> code is preserved!
    fireEvent.click(screen.getByRole('tab', { name: /Submissions/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Description/i }));
    fireEvent.change(langSelect, { target: { value: 'javascript' } });
    expect(screen.getByTestId('mock-monaco-editor').value).toBe('function twoSum() { return [1, 2]; }');
  });

  it('restores saved drafts from localStorage and guards Reset Code with ConfirmationDialog', async () => {
    window.localStorage?.setItem(
      'codearena_editor_draft_p-editor-1_javascript',
      '// recovered local draft'
    );

    renderWorkspace();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    const editor = screen.getByTestId('mock-monaco-editor');
    expect(editor.value).toBe('// recovered local draft');

    // Click Reset -> asks for confirmation instead of silently wiping edits
    fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    expect(await screen.findByRole('heading', { name: /Reset Code Template\?/i })).toBeInTheDocument();

    // Cancel keeps edited code
    fireEvent.click(screen.getByRole('button', { name: /Keep Coding/i }));
    expect(screen.getByTestId('mock-monaco-editor').value).toBe('// recovered local draft');

    // Confirm restores starter template & removes draft
    fireEvent.click(screen.getByRole('button', { name: /Reset/i }));
    fireEvent.click(await screen.findByRole('button', { name: /Reset Code/i }));

    expect(screen.getByTestId('mock-monaco-editor').value).toBe(MOCK_PROBLEM.starterCode.javascript);
    expect(window.localStorage?.getItem('codearena_editor_draft_p-editor-1_javascript')).toBeNull();
  });

  it('synchronizes Monaco Editor theme with application theme and adjusts font size controls', async () => {
    renderWorkspace();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    // Simulate Monaco mounting custom themes
    fireEvent.click(screen.getByTestId('trigger-monaco-hooks'));
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-theme', 'codearena-dark');

    // Toggle application theme to light
    fireEvent.click(screen.getByTestId('toggle-app-theme'));
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-theme', 'codearena-light');

    // Adjust font size
    expect(screen.getByTestId('editor-font-size')).toHaveTextContent('13px');
    fireEvent.click(screen.getByRole('button', { name: /Increase font size/i }));
    expect(screen.getByTestId('editor-font-size')).toHaveTextContent('14px');
    expect(screen.getByTestId('monaco-wrapper')).toHaveAttribute('data-fontsize', '14');
    fireEvent.click(screen.getByRole('button', { name: /Decrease font size/i }));
    expect(screen.getByTestId('editor-font-size')).toHaveTextContent('13px');
  });

  it('supports copying source code, formatting code, and persisting Custom Input across tabs', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true
    });

    renderWorkspace();
    expect(await screen.findByText('Two Sum')).toBeInTheDocument();

    // Copy code
    fireEvent.click(screen.getByRole('button', { name: /Copy/i }));
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(MOCK_PROBLEM.starterCode.javascript);
    });
    expect(await screen.findByRole('button', { name: /Copied/i })).toBeInTheDocument();

    // Format fallback cleans unindented brace lines
    fireEvent.click(screen.getByRole('button', { name: /Format/i }));
    expect(screen.getByTestId('mock-monaco-editor').value).toContain('  return [0,1];');

    // Custom Input tab
    fireEvent.click(screen.getByRole('tab', { name: /Custom Input/i }));
    const customInputArea = screen.getByLabelText(/Custom test input/i);
    fireEvent.change(customInputArea, { target: { value: '[1,2,3]\n5' } });

    // Switch away to Sample Testcases and back -> Custom Input preserved
    fireEvent.click(screen.getByRole('tab', { name: /Sample Testcases/i }));
    fireEvent.click(screen.getByRole('tab', { name: /Custom Input/i }));
    expect(screen.getByLabelText(/Custom test input/i).value).toBe('[1,2,3]\n5');
  });

  it('falls back gracefully to editable textarea when Monaco throws or times out loading', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    shouldThrowInEditor = true;

    const handleChange = vi.fn();
    render(
      <MonacoCodeEditor
        language="javascript"
        value="function test() {}"
        theme="dark"
        onChange={handleChange}
      />
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/Monaco CDN bundle failed/i);
    const fallbackEditor = screen.getByLabelText(/Fallback code editor/i);
    expect(fallbackEditor.value).toBe('function test() {}');

    fireEvent.change(fallbackEditor, { target: { value: 'function test() { return 1; }' } });
    expect(handleChange).toHaveBeenCalledWith('function test() { return 1; }');

    // Retry recovers back to Monaco
    shouldThrowInEditor = false;
    fireEvent.click(screen.getByRole('button', { name: /Retry Editor/i }));
    expect(await screen.findByTestId('mock-monaco-editor')).toBeInTheDocument();

    consoleSpy.mockRestore();
  });

  it('switches to fallback editor when Monaco loading times out', async () => {
    vi.useFakeTimers();
    shouldRenderLoadingInEditor = true;

    render(
      <MonacoCodeEditor
        language="python"
        value="print(1)"
        loadTimeoutMs={200}
        onChange={vi.fn()}
      />
    );

    expect(screen.getByText(/Initializing Monaco editor \(python\)/i)).toBeInTheDocument();

    await act(async () => {
      vi.advanceTimersByTime(250);
    });

    expect(screen.getByRole('alert')).toHaveTextContent(/took too long to load/i);
    expect(screen.getByLabelText(/Fallback code editor/i)).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('provides clean helper defaults for missing language starter templates and fallback formatting', () => {
    expect(getStarterTemplate({ starterCode: {} }, 'cpp')).toContain('#include <bits/stdc++.h>');
    expect(formatSourceCodeFallback('int main() {\nreturn 0;\n}', 'cpp')).toBe(
      'int main() {\n  return 0;\n}'
    );
  });
});

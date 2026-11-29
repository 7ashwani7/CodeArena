export const SUPPORTED_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript (Node.js)', monacoLanguage: 'javascript', formatSupported: true },
  { value: 'python', label: 'Python 3', monacoLanguage: 'python', formatSupported: true },
  { value: 'cpp', label: 'C++ (g++)', monacoLanguage: 'cpp', formatSupported: true },
  { value: 'java', label: 'Java (OpenJDK)', monacoLanguage: 'java', formatSupported: true }
];

export const MONACO_LANGUAGE_MAP = {
  javascript: 'javascript',
  python: 'python',
  cpp: 'cpp',
  java: 'java'
};

export const EDITOR_FONT_MIN = 11;
export const EDITOR_FONT_MAX = 22;
export const EDITOR_FONT_DEFAULT = 13;

const FONT_SIZE_KEY = 'codearena_editor_font_size';
const DRAFT_PREFIX = 'codearena_editor_draft';
const CUSTOM_INPUT_PREFIX = 'codearena_custom_input';

export const DEFAULT_STARTER_TEMPLATES = {
  javascript: '// Write your JavaScript solution here\nfunction solve(input) {\n  return input;\n}\n',
  python: '# Write your Python 3 solution here\nclass Solution:\n    def solve(self):\n        pass\n',
  cpp: '#include <bits/stdc++.h>\nusing namespace std;\n\nclass Solution {\npublic:\n    // Write your C++ solution here\n};\n',
  java: 'import java.util.*;\n\nclass Solution {\n    // Write your Java solution here\n}\n'
};

function getSafeStorage() {
  if (typeof window === 'undefined') return null;
  try {
    const storage = window.localStorage || globalThis.localStorage;
    if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
      return storage;
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Returns the starter code template for a problem and language, falling back to a default scaffold.
 */
export function getStarterTemplate(problem, language) {
  const raw = problem?.starterCode?.[language];
  if (typeof raw === 'string' && raw.length > 0) {
    return raw;
  }
  return DEFAULT_STARTER_TEMPLATES[language] || '';
}

export function getSavedFontSize() {
  const storage = getSafeStorage();
  if (!storage) return EDITOR_FONT_DEFAULT;
  try {
    const raw = Number.parseInt(storage.getItem(FONT_SIZE_KEY), 10);
    if (Number.isInteger(raw) && raw >= EDITOR_FONT_MIN && raw <= EDITOR_FONT_MAX) {
      return raw;
    }
  } catch {
    return EDITOR_FONT_DEFAULT;
  }
  return EDITOR_FONT_DEFAULT;
}

export function saveFontSize(fontSize) {
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    const clamped = Math.min(EDITOR_FONT_MAX, Math.max(EDITOR_FONT_MIN, fontSize));
    storage.setItem(FONT_SIZE_KEY, String(clamped));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function getDraftKey(problemId, language) {
  return `${DRAFT_PREFIX}_${problemId}_${language}`;
}

export function getSavedCodeDraft(problemId, language) {
  if (!problemId || !language) return null;
  const storage = getSafeStorage();
  if (!storage) return null;
  try {
    const val = storage.getItem(getDraftKey(problemId, language));
    return typeof val === 'string' ? val : null;
  } catch {
    return null;
  }
}

export function saveCodeDraft(problemId, language, sourceCode) {
  if (!problemId || !language) return;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.setItem(getDraftKey(problemId, language), sourceCode);
  } catch {
    // Ignore quota errors
  }
}

export function clearCodeDraft(problemId, language) {
  if (!problemId || !language) return;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    storage.removeItem(getDraftKey(problemId, language));
  } catch {
    // Ignore storage errors
  }
}

export function getSavedCustomInput(problemId) {
  if (!problemId) return '';
  const storage = getSafeStorage();
  if (!storage) return '';
  try {
    return storage.getItem(`${CUSTOM_INPUT_PREFIX}_${problemId}`) || '';
  } catch {
    return '';
  }
}

export function saveCustomInput(problemId, customInput) {
  if (!problemId) return;
  const storage = getSafeStorage();
  if (!storage) return;
  try {
    if (!customInput) {
      storage.removeItem(`${CUSTOM_INPUT_PREFIX}_${problemId}`);
    } else {
      storage.setItem(`${CUSTOM_INPUT_PREFIX}_${problemId}`, customInput);
    }
  } catch {
    // Ignore quota errors
  }
}

/**
 * Registers custom Dark and Light CodeArena Monaco themes matching Phase 02 design tokens.
 */
export function defineCodeArenaMonacoThemes(monaco) {
  if (!monaco?.editor?.defineTheme) return false;

  monaco.editor.defineTheme('codearena-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#0D0D0D',
      'editor.foreground': '#F5F5F5',
      'editor.lineHighlightBackground': '#161616',
      'editorLineNumber.foreground': '#71717A',
      'editorLineNumber.activeForeground': '#F0A500',
      'editorCursor.foreground': '#F0A500',
      'editor.selectionBackground': '#262626',
      'editorGutter.background': '#0D0D0D'
    }
  });

  monaco.editor.defineTheme('codearena-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#111827',
      'editor.lineHighlightBackground': '#F8FAFC',
      'editorLineNumber.foreground': '#94A3B8',
      'editorLineNumber.activeForeground': '#D99000',
      'editorCursor.foreground': '#D99000',
      'editor.selectionBackground': '#E2E8F0',
      'editorGutter.background': '#FFFFFF'
    }
  });

  return true;
}

/**
 * Lightweight source code formatting helper used for languages without native Monaco providers
 * or when Monaco document formatting is unavailable.
 */
export function formatSourceCodeFallback(sourceCode, language) {
  if (typeof sourceCode !== 'string') return '';

  const lines = sourceCode.replace(/\r\n/g, '\n').split('\n').map((line) => line.replace(/[ \t]+$/g, ''));

  if (language === 'python') {
    return lines.join('\n').replace(/\n{3,}$/g, '\n');
  }

  // Re-indent brace-based languages (JavaScript, C++, Java) cleanly with 2 spaces
  let indentLevel = 0;
  const formatted = lines.map((rawLine) => {
    const trimmed = rawLine.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
      indentLevel = Math.max(0, indentLevel - 1);
    }

    const indented = `${'  '.repeat(indentLevel)}${trimmed}`;

    const openCount = (trimmed.match(/[{([]/g) || []).length;
    const closeCount = (trimmed.match(/[})\]]/g) || []).length;
    if (trimmed.startsWith('}') || trimmed.startsWith(']') || trimmed.startsWith(')')) {
      indentLevel = Math.max(0, indentLevel + (openCount - Math.max(0, closeCount - 1)));
    } else {
      indentLevel = Math.max(0, indentLevel + openCount - closeCount);
    }

    return indented;
  });

  return formatted.join('\n').replace(/\n{3,}$/g, '\n');
}

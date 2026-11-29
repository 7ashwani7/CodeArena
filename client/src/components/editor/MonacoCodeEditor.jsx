import { Component, useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { AlertTriangle, RefreshCw, Terminal } from 'lucide-react';
import { Button } from '../common/Button/Button';
import {
  MONACO_LANGUAGE_MAP,
  defineCodeArenaMonacoThemes
} from '../../utils/editorStorage';
import styles from './MonacoCodeEditor.module.css';

class EditorErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error while initializing Monaco Editor.'
    };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback?.(this.state.errorMessage) || null;
    }
    return this.props.children;
  }
}

function EditorLoadingTracker({ language, timeoutMs, onTimeout }) {
  useEffect(() => {
    if (!timeoutMs || timeoutMs <= 0) return undefined;
    const timer = setTimeout(() => {
      onTimeout?.();
    }, timeoutMs);
    return () => clearTimeout(timer);
  }, [timeoutMs, onTimeout]);

  return (
    <div className={styles.editorPlaceholder} role="status" aria-live="polite">
      <Terminal size={18} />
      <span>Initializing Monaco editor ({language})...</span>
    </div>
  );
}

/**
 * Reusable Monaco Code Editor wrapper with theme synchronization, font size controls,
 * and automatic timeout/error-boundary fallback editor to prevent workspace lockups.
 */
export function MonacoCodeEditor({
  language = 'javascript',
  value = '',
  theme = 'dark',
  fontSize = 13,
  onChange,
  onMount,
  loadTimeoutMs = 10000
}) {
  const [customThemesReady, setCustomThemesReady] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadErrorMessage, setLoadErrorMessage] = useState('');
  const [retryAttempt, setRetryAttempt] = useState(0);

  const handleBeforeMount = (monaco) => {
    try {
      const ok = defineCodeArenaMonacoThemes(monaco);
      if (ok) {
        setCustomThemesReady(true);
      }
    } catch {
      setCustomThemesReady(false);
    }
  };

  const handleMount = (editor, monaco) => {
    setLoadFailed(false);
    setLoadErrorMessage('');
    try {
      onMount?.(editor, monaco);
    } catch (err) {
      setLoadFailed(true);
      setLoadErrorMessage(err?.message || 'Failed to bind editor commands.');
    }
  };

  const handleTimeout = () => {
    setLoadFailed(true);
    setLoadErrorMessage(
      'Monaco Editor took too long to load. Using the built-in fallback code editor so your work can continue uninterrupted.'
    );
  };

  const handleRetryMonaco = () => {
    setLoadFailed(false);
    setLoadErrorMessage('');
    setRetryAttempt((prev) => prev + 1);
  };

  const handleFallbackTabKey = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const nextVal = `${value.slice(0, start)}  ${value.slice(end)}`;
      onChange?.(nextVal);
      requestAnimationFrame(() => {
        target.selectionStart = start + 2;
        target.selectionEnd = start + 2;
      });
    }
  };

  const resolvedTheme = customThemesReady
    ? theme === 'dark'
      ? 'codearena-dark'
      : 'codearena-light'
    : theme === 'dark'
      ? 'vs-dark'
      : 'light';

  const renderFallbackWorkspace = (errMsg) => (
    <div className={styles.fallbackWrapper} data-testid="fallback-code-editor">
      <div className={styles.fallbackBanner} role="alert">
        <div className={styles.fallbackInfo}>
          <AlertTriangle size={15} />
          <span>{errMsg || loadErrorMessage}</span>
        </div>
        <Button
          variant="ghost"
          size="sm"
          icon={<RefreshCw size={12} />}
          onClick={handleRetryMonaco}
        >
          Retry Editor
        </Button>
      </div>

      <textarea
        className={styles.fallbackTextarea}
        aria-label="Fallback code editor"
        spellCheck={false}
        style={{ fontSize: `${fontSize}px` }}
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        onKeyDown={handleFallbackTabKey}
      />
    </div>
  );

  if (loadFailed) {
    return renderFallbackWorkspace(loadErrorMessage);
  }

  return (
    <EditorErrorBoundary
      key={retryAttempt}
      fallback={(errMsg) => renderFallbackWorkspace(errMsg)}
    >
      <div className={styles.editorContainer} data-testid="code-editor-container">
        <Editor
          key={retryAttempt}
          height="100%"
          beforeMount={handleBeforeMount}
          onMount={handleMount}
          language={MONACO_LANGUAGE_MAP[language] || 'javascript'}
          value={value}
          theme={resolvedTheme}
          onChange={(val) => onChange?.(val || '')}
          loading={
            <EditorLoadingTracker
              language={language}
              timeoutMs={loadTimeoutMs}
              onTimeout={handleTimeout}
            />
          }
          options={{
            minimap: { enabled: false },
            fontSize,
            fontFamily: 'var(--font-mono)',
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            insertSpaces: true,
            wordWrap: 'off',
            cursorBlinking: 'smooth',
            padding: { top: 12, bottom: 12 },
            smoothScrolling: true,
            renderLineHighlight: 'all'
          }}
        />
      </div>
    </EditorErrorBoundary>
  );
}

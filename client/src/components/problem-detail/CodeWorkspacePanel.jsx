import Editor from '@monaco-editor/react';
import {
  RotateCcw,
  Play,
  Check,
  CheckCircle2,
  XCircle,
  Clock,
  Cpu,
  Terminal,
  ShieldAlert
} from 'lucide-react';
import { Button } from '../common/Button/Button';
import { Select } from '../common/Select/Select';
import styles from './CodeWorkspacePanel.module.css';

const MONACO_LANGUAGE_MAP = {
  cpp: 'cpp',
  python: 'python',
  java: 'java',
  javascript: 'javascript'
};

/**
 * Right-pane interactive code workspace encapsulating the Monaco Editor integration boundary,
 * language selector, template reset, sample test inspector, and Judge0 Run/Submit runner drawer.
 */
export function CodeWorkspacePanel({
  editorContainerRef,
  supportedLanguages,
  language,
  onLanguageChange,
  currentCode,
  theme,
  onCodeChange,
  onEditorMount,
  onResetCode,
  drawerTab,
  onDrawerTabChange,
  activeSampleCase,
  onActiveSampleCaseChange,
  sampleTestCases,
  isRunning,
  isSubmitting,
  runResult,
  submissionResult,
  judgeConfigError,
  onRunCode,
  onSubmit
}) {
  return (
    <section
      className={styles.rightPanel}
      ref={editorContainerRef}
      id="coding-workspace"
      aria-label="Coding workspace"
    >
      {/* Editor Header Toolbar */}
      <div className={styles.editorHeader}>
        <div className={styles.editorControls}>
          <Select
            options={supportedLanguages}
            value={language}
            onChange={(e) => onLanguageChange(e.target.value)}
            style={{ height: '28px', fontSize: '0.8125rem' }}
            aria-label="Select programming language"
          />
        </div>

        <Button
          variant="ghost"
          size="sm"
          icon={<RotateCcw size={12} />}
          onClick={onResetCode}
          title="Reset code template"
        >
          Reset
        </Button>
      </div>

      {/* Monaco Editor Canvas with Explicit Placeholder Fallback */}
      <div className={styles.editorBody} data-testid="code-editor-container">
        <Editor
          height="100%"
          onMount={onEditorMount}
          language={MONACO_LANGUAGE_MAP[language] || 'javascript'}
          value={currentCode}
          theme={theme === 'dark' ? 'vs-dark' : 'light'}
          onChange={onCodeChange}
          loading={
            <div className={styles.editorPlaceholder} role="status">
              <Terminal size={18} />
              <span>Initializing code editor ({language})...</span>
            </div>
          }
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            fontFamily: 'var(--font-mono)',
            lineNumbers: 'on',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
            cursorBlinking: 'smooth',
            padding: { top: 12, bottom: 12 }
          }}
        />
      </div>

      {/* Bottom Runner Drawer */}
      <div className={styles.runnerDrawer}>
        <div className={styles.drawerTabList} role="tablist" aria-label="Execution results">
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === 'testcase'}
            className={`${styles.drawerTabItem} ${drawerTab === 'testcase' ? styles.drawerTabItemActive : ''}`}
            onClick={() => onDrawerTabChange('testcase')}
          >
            Sample Testcases
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === 'runResult'}
            className={`${styles.drawerTabItem} ${drawerTab === 'runResult' ? styles.drawerTabItemActive : ''}`}
            onClick={() => onDrawerTabChange('runResult')}
          >
            Run Result {runResult && `(${runResult.status})`}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={drawerTab === 'submissionResult'}
            className={`${styles.drawerTabItem} ${drawerTab === 'submissionResult' ? styles.drawerTabItemActive : ''}`}
            onClick={() => onDrawerTabChange('submissionResult')}
          >
            Submission Result {submissionResult && `(${submissionResult.status})`}
          </button>
        </div>

        <div className={styles.runnerContent}>
          {judgeConfigError && (
            <div className={styles.configErrorBanner} role="alert">
              <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
              <div>
                <strong>External Judging Service Not Configured</strong>
                <div>{judgeConfigError}</div>
              </div>
            </div>
          )}

          {drawerTab === 'testcase' && (
            <div>
              <div className={styles.testcaseTabs}>
                {sampleTestCases.map((_, i) => (
                  <button
                    key={i}
                    type="button"
                    className={`${styles.testcaseTabBtn} ${activeSampleCase === i ? styles.testcaseTabBtnActive : ''}`}
                    onClick={() => onActiveSampleCaseChange(i)}
                  >
                    Case {i + 1}
                  </button>
                ))}
              </div>

              <div>
                <div className={styles.fieldLabel}>Input:</div>
                <div className={styles.codeBox}>
                  {sampleTestCases[activeSampleCase]?.input || ''}
                </div>

                <div className={`${styles.fieldLabel} ${styles.fieldLabelSpaced}`}>
                  Expected Output:
                </div>
                <div className={styles.codeBox}>
                  {sampleTestCases[activeSampleCase]?.expectedOutput || ''}
                </div>
              </div>
            </div>
          )}

          {drawerTab === 'runResult' && (
            <div>
              {isRunning ? (
                <div className={styles.loadingRow}>
                  <Terminal size={16} />
                  <span>Executing code against sample test cases...</span>
                </div>
              ) : !runResult ? (
                <div className={styles.emptyDrawerText}>
                  Click &quot;Run Code&quot; to test your solution against visible test cases.
                </div>
              ) : (
                <div className={styles.resultCard}>
                  <div className={styles.verdictHeader}>
                    <div
                      className={`${styles.verdictStatus} ${
                        runResult.status === 'Accepted'
                          ? styles.statusAccepted
                          : styles.statusFailed
                      }`}
                    >
                      {runResult.status === 'Accepted' ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <XCircle size={18} />
                      )}
                      <span>{runResult.status}</span>
                    </div>

                    <div className={styles.metricChips}>
                      <span className={styles.metricChip}>
                        <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                        {runResult.executionTimeMs} ms
                      </span>
                      <span className={styles.metricChip}>
                        <Cpu size={12} style={{ display: 'inline', marginRight: '4px' }} />
                        {Math.round((runResult.memoryUsageKb || 0) / 1024)} MB
                      </span>
                    </div>
                  </div>

                  {runResult.compileOutput && (
                    <div>
                      <div className={styles.errorHeading}>Compilation Error:</div>
                      <div className={styles.errorBox}>{runResult.compileOutput}</div>
                    </div>
                  )}

                  {runResult.errorDetails && (
                    <div>
                      <div className={styles.errorHeading}>Runtime Error / stderr:</div>
                      <div className={styles.errorBox}>{runResult.errorDetails}</div>
                    </div>
                  )}

                  {runResult.testCases && runResult.testCases.length > 0 && (
                    <div className={styles.caseBreakdown}>
                      <div className={styles.testcaseTabs}>
                        {runResult.testCases.map((tc, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className={`${styles.testcaseTabBtn} ${activeSampleCase === idx ? styles.testcaseTabBtnActive : ''}`}
                            onClick={() => onActiveSampleCaseChange(idx)}
                          >
                            Case {idx + 1} {tc.passed ? '✓' : '✗'}
                          </button>
                        ))}
                      </div>

                      {runResult.testCases[activeSampleCase] && (
                        <div className={styles.diffGrid}>
                          <div>
                            <div className={styles.diffLabel}>Input:</div>
                            <div className={styles.codeBox}>
                              {runResult.testCases[activeSampleCase].input}
                            </div>
                          </div>
                          <div>
                            <div className={styles.diffLabel}>Actual Output:</div>
                            <div className={styles.codeBox}>
                              {runResult.testCases[activeSampleCase].actualOutput}
                            </div>
                          </div>
                          <div>
                            <div className={styles.diffLabel}>Expected Output:</div>
                            <div className={styles.codeBox}>
                              {runResult.testCases[activeSampleCase].expectedOutput}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {drawerTab === 'submissionResult' && (
            <div>
              {isSubmitting ? (
                <div className={styles.loadingRow}>
                  <Terminal size={16} />
                  <span>Judging solution against full test suite...</span>
                </div>
              ) : !submissionResult ? (
                <div className={styles.emptyDrawerText}>
                  Click &quot;Submit&quot; to judge your solution against all hidden and visible test cases.
                </div>
              ) : (
                <div className={styles.resultCard}>
                  <div className={styles.verdictHeader}>
                    <div
                      className={`${styles.verdictStatus} ${
                        submissionResult.status === 'Accepted'
                          ? styles.statusAccepted
                          : styles.statusFailed
                      }`}
                    >
                      {submissionResult.status === 'Accepted' ? (
                        <CheckCircle2 size={18} />
                      ) : (
                        <XCircle size={18} />
                      )}
                      <span>{submissionResult.status}</span>
                    </div>

                    <div className={styles.metricChips}>
                      <span className={styles.metricChip}>
                        {submissionResult.testCaseCounts.passed} /{' '}
                        {submissionResult.testCaseCounts.total} test cases passed
                      </span>
                      <span className={styles.metricChip}>
                        <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                        {submissionResult.executionTimeMs} ms
                      </span>
                      <span className={styles.metricChip}>
                        <Cpu size={12} style={{ display: 'inline', marginRight: '4px' }} />
                        {Math.round((submissionResult.memoryUsageKb || 0) / 1024)} MB
                      </span>
                    </div>
                  </div>

                  {submissionResult.safeErrorDetails && (
                    <div>
                      <div className={styles.detailsLabel}>Details:</div>
                      <div className={styles.errorBox}>{submissionResult.safeErrorDetails}</div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Execution Action Buttons */}
        <div className={styles.runnerActions}>
          <div className={styles.shortcutHint}>
            Press <strong>Ctrl + Enter</strong> to submit
          </div>

          <div className={styles.actionButtons}>
            <Button
              variant="outline"
              size="sm"
              icon={<Play size={13} />}
              loading={isRunning}
              disabled={isRunning || isSubmitting}
              onClick={onRunCode}
            >
              Run Code
            </Button>

            <Button
              variant="primary"
              size="sm"
              icon={<Check size={13} />}
              loading={isSubmitting}
              disabled={isRunning || isSubmitting}
              onClick={onSubmit}
            >
              Submit
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

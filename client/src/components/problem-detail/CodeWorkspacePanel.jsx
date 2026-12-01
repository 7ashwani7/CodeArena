import {
  Play,
  Check,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  Cpu,
  Terminal,
  ShieldAlert
} from 'lucide-react';
import { Button } from '../common/Button/Button';
import {
  MonacoCodeEditor,
  EditorToolbar,
  CustomInputPanel
} from '../editor';
import { formatExecutionTime, formatMemory } from '../../utils/formatters';
import styles from './CodeWorkspacePanel.module.css';

const WARNING_VERDICTS = new Set([
  'Time Limit Exceeded',
  'Memory Limit Exceeded',
  'Internal Error'
]);

function getVerdictPresentation(verdict) {
  if (verdict === 'Accepted') {
    return { className: styles.statusAccepted, Icon: CheckCircle2 };
  }
  if (WARNING_VERDICTS.has(verdict)) {
    return {
      className: styles.statusWarning,
      Icon: verdict === 'Internal Error' ? ShieldAlert : AlertTriangle
    };
  }
  return { className: styles.statusFailed, Icon: XCircle };
}

/**
 * Right-pane interactive code workspace combining EditorToolbar, MonacoCodeEditor,
 * Custom Input panel, sample testcases, and execution drawer prepared for Phase 09.
 */
export function CodeWorkspacePanel({
  editorContainerRef,
  supportedLanguages,
  language,
  onLanguageChange,
  fontSize = 13,
  onFontSizeChange,
  isDirty = false,
  copied = false,
  onFormatCode,
  onCopyCode,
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
  customInput = '',
  useCustomInput = false,
  onUseCustomInputChange,
  onCustomInputChange,
  isRunning,
  isSubmitting,
  runResult,
  submissionResult,
  judgeConfigError,
  onRunCode,
  onSubmit,
  loadTimeoutMs
}) {
  return (
    <section
      className={styles.rightPanel}
      ref={editorContainerRef}
      id="coding-workspace"
      aria-label="Coding workspace"
    >
      {/* Editor Toolbar: Language, Font Size, Format, Copy, Reset */}
      <EditorToolbar
        supportedLanguages={supportedLanguages}
        language={language}
        onLanguageChange={onLanguageChange}
        fontSize={fontSize}
        onFontSizeChange={onFontSizeChange}
        isDirty={isDirty}
        copied={copied}
        onFormatCode={onFormatCode}
        onCopyCode={onCopyCode}
        onResetCode={onResetCode}
      />

      {/* Reusable Monaco Editor with Theme Sync & Failure Fallback */}
      <div className={styles.editorBody}>
        <MonacoCodeEditor
          language={language}
          value={currentCode}
          theme={theme}
          fontSize={fontSize}
          onChange={onCodeChange}
          onMount={onEditorMount}
          loadTimeoutMs={loadTimeoutMs}
        />
      </div>

      {/* Bottom Drawer: Sample Testcases, Custom Input, Run Result, Submission Result */}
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
            aria-selected={drawerTab === 'customInput'}
            className={`${styles.drawerTabItem} ${drawerTab === 'customInput' ? styles.drawerTabItemActive : ''}`}
            onClick={() => onDrawerTabChange('customInput')}
          >
            Custom Input {customInput?.trim() ? '•' : ''}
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
            sampleTestCases.length === 0 ? (
              <div className={styles.emptyDrawerText}>
                No sample test cases configured for this problem. Use Custom Input or Submit directly.
              </div>
            ) : (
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
            )
          )}

          {drawerTab === 'customInput' && (
            <CustomInputPanel
              value={customInput}
              enabled={useCustomInput}
              onEnabledChange={onUseCustomInputChange}
              onChange={onCustomInputChange}
              sampleInput={sampleTestCases[0]?.input || ''}
              onClear={() => onCustomInputChange?.('')}
            />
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
                (() => {
                  const { className: runVerdictClass, Icon: RunVerdictIcon } =
                    getVerdictPresentation(runResult.status);
                  return (
                    <div className={styles.resultCard}>
                      <div className={styles.verdictHeader}>
                        <div className={`${styles.verdictStatus} ${runVerdictClass}`}>
                          <RunVerdictIcon size={18} />
                          <span>{runResult.status}</span>
                        </div>

                        <div className={styles.metricChips}>
                          <span className={styles.metricChip}>
                            <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                            {formatExecutionTime(runResult.executionTimeMs)}
                          </span>
                          <span className={styles.metricChip}>
                            <Cpu size={12} style={{ display: 'inline', marginRight: '4px' }} />
                            {formatMemory(runResult.memoryUsageKb)}
                          </span>
                        </div>
                      </div>

                  {runResult.compileOutput && (
                    <div>
                      <div className={styles.errorHeading}>Compilation Error:</div>
                      <div className={styles.errorBox}>{runResult.compileOutput}</div>
                    </div>
                  )}

                  {(runResult.errorDetails || runResult.stderr) && (
                    <div>
                      <div className={styles.errorHeading}>Runtime Error / stderr:</div>
                      <div className={styles.errorBox}>
                        {runResult.errorDetails || runResult.stderr}
                      </div>
                    </div>
                  )}

                  {runResult.testCases && runResult.testCases.length > 0 ? (
                    <div className={styles.caseBreakdown}>
                      {!runResult.isCustomRun && (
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
                      )}

                      {(() => {
                        const targetCase = runResult.isCustomRun
                          ? runResult.testCases[0]
                          : runResult.testCases[activeSampleCase];
                        if (!targetCase) return null;
                        return (
                          <div className={styles.diffGrid}>
                            <div>
                              <div className={styles.diffLabel}>Input:</div>
                              <div className={styles.codeBox}>{targetCase.input}</div>
                            </div>
                            <div>
                              <div className={styles.diffLabel}>
                                {runResult.isCustomRun ? 'Stdout:' : 'Actual Output:'}
                              </div>
                              <div className={styles.codeBox}>{targetCase.actualOutput}</div>
                            </div>
                            {!runResult.isCustomRun && targetCase.expectedOutput !== null && (
                              <div>
                                <div className={styles.diffLabel}>Expected Output:</div>
                                <div className={styles.codeBox}>{targetCase.expectedOutput}</div>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  ) : runResult.stdout ? (
                    <div className={styles.diffGrid}>
                      <div>
                        <div className={styles.diffLabel}>Stdout:</div>
                        <div className={styles.codeBox}>{runResult.stdout}</div>
                      </div>
                    </div>
                  ) : null}
                </div>
                  );
                })()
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
              ) : (() => {
                const verdict = submissionResult.verdict || submissionResult.status;
                const passedCount =
                  submissionResult.passedTestCases ??
                  submissionResult.testCaseCounts?.passed ??
                  0;
                const totalCount =
                  submissionResult.totalTestCases ?? submissionResult.testCaseCounts?.total ?? 0;
                const { className: verdictClass, Icon: VerdictIcon } =
                  getVerdictPresentation(verdict);

                return (
                  <div className={styles.resultCard}>
                    <div className={styles.verdictHeader}>
                      <div className={`${styles.verdictStatus} ${verdictClass}`}>
                        <VerdictIcon size={18} />
                        <span>{verdict}</span>
                      </div>

                      <div className={styles.metricChips}>
                        <span className={styles.metricChip}>
                          {passedCount} / {totalCount} test cases passed
                        </span>
                        <span className={styles.metricChip}>
                          <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                          {formatExecutionTime(submissionResult.executionTimeMs)}
                        </span>
                        <span className={styles.metricChip}>
                          <Cpu size={12} style={{ display: 'inline', marginRight: '4px' }} />
                          {formatMemory(submissionResult.memoryUsageKb)}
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
                );
              })()}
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

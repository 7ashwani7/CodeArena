import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ChevronLeft,
  FileText,
  History,
  Lightbulb,
  Code2,
  AlertCircle,
  RefreshCw,
  Bookmark,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { Button } from '../../components/common/Button/Button';
import { Badge } from '../../components/common/Badge/Badge';
import { ConfirmationDialog } from '../../components/common/ConfirmationDialog/ConfirmationDialog';
import {
  ProblemSpecification,
  ProblemSubmissionsTab,
  CodeWorkspacePanel
} from '../../components/problem-detail';
import { useToast } from '../../context/ToastContext';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { problemService } from '../../services/problemService';
import { submissionService } from '../../services/submissionService';
import { userService } from '../../services/userService';
import { formatProblemAcceptance } from '../../utils/formatters';
import {
  SUPPORTED_LANGUAGES,
  EDITOR_FONT_MIN,
  EDITOR_FONT_MAX,
  getStarterTemplate,
  getSavedFontSize,
  saveFontSize,
  getSavedCodeDraft,
  saveCodeDraft,
  clearCodeDraft,
  getSavedCustomInput,
  saveCustomInput,
  formatSourceCodeFallback
} from '../../utils/editorStorage';
import styles from './ProblemDetailPage.module.css';

export function ProblemDetailPage({ invalidPath = false }) {
  const { slug, '*': wildcardSlug } = useParams();
  const effectiveSlug = invalidPath ? '' : slug || 'two-sum';
  const toast = useToast();
  const { theme } = useTheme();
  const { user } = useAuth();
  const editorContainerRef = useRef(null);
  const monacoEditorRef = useRef(null);
  const loadedSubmissionsProblemRef = useRef(null);
  const copyTimerRef = useRef(null);

  const [problem, setProblem] = useState(null);
  const [loading, setLoading] = useState(!invalidPath);
  const [error, setError] = useState(
    invalidPath
      ? `The problem URL "/problems/${wildcardSlug || ''}" is invalid.`
      : null
  );

  // Left panel tabs: 'description' | 'submissions' | 'hints'
  const [activeTab, setActiveTab] = useState('description');

  // Editor states
  const [language, setLanguage] = useState('javascript');
  const [customCodes, setCustomCodes] = useState({});
  const [fontSize, setFontSize] = useState(() => getSavedFontSize());
  const [copied, setCopied] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [customInput, setCustomInput] = useState('');
  const [useCustomInput, setUseCustomInput] = useState(false);

  // Runner & judging states
  const [drawerTab, setDrawerTab] = useState('testcase');
  const [activeSampleCase, setActiveSampleCase] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [runResult, setRunResult] = useState(null);
  const [submissionResult, setSubmissionResult] = useState(null);
  const [judgeConfigError, setJudgeConfigError] = useState(null);

  // Submissions history state
  const [mySubmissions, setMySubmissions] = useState([]);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);

  const fetchProblem = useCallback(async (problemSlug) => {
    if (!problemSlug) {
      setLoading(false);
      setProblem(null);
      setError('No problem identifier was specified in the URL.');
      return;
    }

    setLoading(true);
    setError(null);
    setRunResult(null);
    setSubmissionResult(null);
    setJudgeConfigError(null);
    setActiveSampleCase(0);
    setActiveTab('description');
    setMySubmissions([]);
    setResetConfirmOpen(false);
    loadedSubmissionsProblemRef.current = null;

    try {
      const data = await problemService.getProblemBySlug(problemSlug);
      setProblem(data);
      setIsBookmarked(Boolean(data.isBookmarked));
      const storageId = data._id || data.id || data.slug;
      const savedCustom = getSavedCustomInput(storageId);
      setCustomInput(savedCustom);
      setUseCustomInput(Boolean(savedCustom.trim()));
    } catch (err) {
      setError(err.message || 'Failed to load problem');
      setProblem(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadSubmissions = useCallback(async () => {
    if (!user || !problem) return;
    setSubmissionsLoading(true);
    try {
      const result = await submissionService.getMySubmissions({
        problemId: problem._id || problem.id
      });
      setMySubmissions(result?.submissions || []);
    } catch {
      // Submissions history fetch error handled silently
    } finally {
      setSubmissionsLoading(false);
    }
  }, [user, problem]);

  useEffect(() => {
    if (invalidPath) {
      setLoading(false);
      setProblem(null);
      setError(`The problem URL "/problems/${wildcardSlug || ''}" is invalid.`);
      return;
    }
    fetchProblem(effectiveSlug);
  }, [invalidPath, wildcardSlug, effectiveSlug, fetchProblem]);

  useEffect(() => {
    const targetId = problem?._id || problem?.id;
    if (!user || !targetId) return;
    if (loadedSubmissionsProblemRef.current === targetId) return;
    loadedSubmissionsProblemRef.current = targetId;
    loadSubmissions();
  }, [user, problem, loadSubmissions]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleToggleBookmark = async () => {
    if (!user) {
      toast.info('Please sign in to bookmark problems');
      return;
    }
    const problemId = problem?._id || problem?.id;
    if (!problemId) return;

    setIsBookmarked((prev) => !prev);
    try {
      const res = await userService.toggleBookmark(problemId);
      setIsBookmarked(res.bookmarked);
      if (res.bookmarked) {
        toast.success('Problem bookmarked');
      } else {
        toast.info('Bookmark removed');
      }
    } catch {
      setIsBookmarked((prev) => !prev);
      toast.error('Failed to update bookmark');
    }
  };

  // Problem/language starter template, saved draft resolution, and accidental-loss tracking
  const problemStorageId = problem ? problem._id || problem.id || problem.slug : '';
  const codeKey = problemStorageId ? `${problemStorageId}_${language}` : '';
  const starterTemplate = useMemo(
    () => (problem ? getStarterTemplate(problem, language) : ''),
    [problem, language]
  );

  const currentCode = useMemo(() => {
    if (!problem || !codeKey) return '';
    if (Object.hasOwn(customCodes, codeKey)) {
      return customCodes[codeKey];
    }
    const savedDraft = getSavedCodeDraft(problemStorageId, language);
    return savedDraft !== null ? savedDraft : starterTemplate;
  }, [problem, codeKey, customCodes, problemStorageId, language, starterTemplate]);

  const isCurrentDirty = Boolean(problem && currentCode !== starterTemplate);

  // Guard browser refresh/close if any active buffer has unsaved edits relative to starter code
  useEffect(() => {
    if (!isCurrentDirty) return undefined;
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isCurrentDirty]);

  const handleCodeChange = (val) => {
    if (!codeKey || !problemStorageId) return;
    const nextCode = typeof val === 'string' ? val : '';
    setCustomCodes((prev) => ({
      ...prev,
      [codeKey]: nextCode
    }));

    if (nextCode === starterTemplate) {
      clearCodeDraft(problemStorageId, language);
    } else {
      saveCodeDraft(problemStorageId, language, nextCode);
    }
  };

  const handleLanguageChange = (nextLang) => {
    setLanguage(nextLang);
    setRunResult(null);
    setSubmissionResult(null);
    setJudgeConfigError(null);
  };

  const handleFontSizeChange = (nextSize) => {
    const clamped = Math.min(EDITOR_FONT_MAX, Math.max(EDITOR_FONT_MIN, nextSize));
    setFontSize(clamped);
    saveFontSize(clamped);
  };

  const handleFormatCode = async () => {
    if (!problem) return;
    try {
      const formatAction = monacoEditorRef.current?.getAction?.('editor.action.formatDocument');
      if (formatAction && (typeof formatAction.isSupported !== 'function' || formatAction.isSupported())) {
        await formatAction.run();
        toast.success('Code formatted');
        return;
      }
    } catch {
      // Fall back cleanly below
    }

    const formatted = formatSourceCodeFallback(currentCode, language);
    if (formatted !== currentCode) {
      handleCodeChange(formatted);
      toast.success('Code formatted');
    } else {
      toast.info('Formatting is already clean');
    }
  };

  const handleCopyCode = async () => {
    if (!currentCode) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(currentCode);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      toast.success('Code copied to clipboard');
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Unable to copy code in this browser context');
    }
  };

  const confirmResetCode = () => {
    if (!problem || !codeKey || !problemStorageId) return;
    setCustomCodes((prev) => ({
      ...prev,
      [codeKey]: starterTemplate
    }));
    clearCodeDraft(problemStorageId, language);
    setResetConfirmOpen(false);
    toast.info('Starter template restored');
  };

  const handleRequestReset = () => {
    if (!problem) return;
    if (!isCurrentDirty) {
      toast.info('Already using the default starter template');
      return;
    }
    setResetConfirmOpen(true);
  };

  const handleCustomInputChange = (val) => {
    const nextVal = typeof val === 'string' ? val : '';
    setCustomInput(nextVal);
    setUseCustomInput(nextVal.trim().length > 0);
    if (problemStorageId) {
      saveCustomInput(problemStorageId, nextVal);
    }
  };

  const scrollToWorkspace = () => {
    if (editorContainerRef.current) {
      editorContainerRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const sampleTestCases = problem?.examples?.length
    ? problem.examples.map((ex) => ({
        input: ex.input,
        expectedOutput: ex.output
      }))
    : [{ input: 'nums = [2,7,11,15], target = 9', expectedOutput: '[0,1]' }];

  const handleRunCode = async () => {
    if (isRunning || isSubmitting || !problem) return;

    if (!user) {
      toast.error('Authentication is required to run solutions. Please sign in.');
      return;
    }
    setIsRunning(true);
    setJudgeConfigError(null);

    try {
      const payload = {
        problemId: problem._id || problem.id || problem.slug,
        language,
        sourceCode: currentCode
      };
      if (useCustomInput && customInput.trim().length > 0) {
        payload.customInput = customInput;
      }

      const result = await submissionService.runCode(payload);

      setRunResult(result);
      setDrawerTab('runResult');

      if (result.status === 'Accepted') {
        toast.success(
          result.isCustomRun ? 'Custom input executed successfully' : 'Sample test cases passed'
        );
      } else {
        toast.error(
          result.isCustomRun ? `Custom run: ${result.status}` : `Sample run: ${result.status}`
        );
      }
    } catch (err) {
      if (err.code === 'JUDGE_SERVICE_NOT_CONFIGURED') {
        setJudgeConfigError(err.message);
        setDrawerTab('runResult');
        toast.error('Judging service is not configured');
      } else {
        toast.error(err.message || 'Run execution failed');
      }
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = async () => {
    if (isRunning || isSubmitting || !problem) return;

    if (!user) {
      toast.error('Authentication is required to submit solutions. Please sign in.');
      return;
    }

    setIsSubmitting(true);
    setJudgeConfigError(null);

    try {
      const result = await submissionService.submitCode({
        problemId: problem._id || problem.id || problem.slug,
        language,
        sourceCode: currentCode
      });

      const verdict = result.verdict || result.status;
      const passedCount = result.passedTestCases ?? result.testCaseCounts?.passed ?? 0;
      const totalCount = result.totalTestCases ?? result.testCaseCounts?.total ?? 0;

      setSubmissionResult(result);
      setDrawerTab('submissionResult');

      if (verdict === 'Accepted') {
        toast.success(`Verdict: Accepted (${result.executionTimeMs ?? 0}ms)`);
        setProblem((prev) => ({
          ...prev,
          userProgress: { status: 'Solved', solvedAt: new Date() },
          status: 'Solved'
        }));
      } else {
        toast.error(`Verdict: ${verdict} (${passedCount}/${totalCount} passed)`);
        setProblem((prev) => {
          if (!prev || prev.status === 'Solved' || prev.userProgress?.status === 'Solved') {
            return prev;
          }
          return {
            ...prev,
            userProgress: { ...(prev.userProgress || {}), status: 'Attempted' },
            status: 'Attempted'
          };
        });
      }
      loadSubmissions();
    } catch (err) {
      if (err.code === 'JUDGE_SERVICE_NOT_CONFIGURED') {
        setJudgeConfigError(err.message);
        setDrawerTab('submissionResult');
        toast.error('Judging service is not configured');
      } else {
        toast.error(err.message || 'Submission failed');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitRef = useRef(handleSubmit);
  useLayoutEffect(() => {
    handleSubmitRef.current = handleSubmit;
  });

  useLayoutEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmitRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleEditorMount = (editor, monaco) => {
    monacoEditorRef.current = editor;
    if (monaco?.KeyMod?.CtrlCmd && monaco?.KeyCode?.Enter && typeof editor?.addCommand === 'function') {
      editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
        handleSubmitRef.current();
      });
    }
  };

  // Loading State
  if (loading) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.topNav}>
          <div className={styles.titleArea}>
            <Link to="/problems" className={styles.backBtn}>
              <ChevronLeft size={16} />
              <span>Problem List</span>
            </Link>
          </div>
        </div>
        <div className={styles.centerState}>
          <div
            className={styles.skeletonBar}
            style={{ width: '220px', height: '24px', marginBottom: '1rem' }}
          />
          <div
            className={styles.skeletonBar}
            style={{ width: '380px', height: '16px', marginBottom: '0.75rem' }}
          />
          <div
            className={styles.skeletonBar}
            style={{ width: '300px', height: '16px', marginBottom: '2rem' }}
          />
          <p className={styles.mutedMessage}>Loading problem specification...</p>
        </div>
      </div>
    );
  }

  // Error State / Invalid URL / Problem Not Found
  if (error || !problem) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.topNav}>
          <div className={styles.titleArea}>
            <Link to="/problems" className={styles.backBtn}>
              <ChevronLeft size={16} />
              <span>Problem List</span>
            </Link>
          </div>
        </div>
        <div className={styles.centerState}>
          <AlertCircle size={44} color="var(--color-danger)" className={styles.centerIcon} />
          <h2 className={styles.centerTitle}>Problem Not Found</h2>
          <p className={styles.centerText}>
            {error || `Unable to load problem "${slug}". The problem might be unlisted, malformed, or removed.`}
          </p>
          <div className={styles.centerActions}>
            {!invalidPath && (
              <Button
                variant="outline"
                icon={<RefreshCw size={14} />}
                onClick={() => fetchProblem(effectiveSlug)}
              >
                Retry
              </Button>
            )}
            <Link to="/problems">
              <Button variant="primary">Return to Catalogue</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const resolvedStatus =
    problem.userProgress?.status ||
    (problem.userProgress?.solvedAt ? 'Solved' : null) ||
    problem.status ||
    (problem.isSolved ? 'Solved' : 'Unsolved');
  const isSolved = resolvedStatus === 'Solved';
  const isAttempted = resolvedStatus === 'Attempted';
  const acceptanceRateDisplay = formatProblemAcceptance(problem);
  const activeLanguageLabel =
    SUPPORTED_LANGUAGES.find((l) => l.value === language)?.label || language;

  return (
    <div className={styles.pageContainer}>
      {/* Top Workspace Navigation */}
      <div className={styles.topNav}>
        <div className={styles.titleArea}>
          <Link to="/problems" className={styles.backBtn}>
            <ChevronLeft size={16} />
            <span>Problem List</span>
          </Link>
        </div>

        <div className={styles.topRightActions}>
          <button
            type="button"
            className={`${styles.workspaceLinkBtn} ${isBookmarked ? styles.bookmarkedBtn : ''}`}
            onClick={handleToggleBookmark}
            aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
            title={isBookmarked ? 'Remove bookmark' : 'Bookmark problem'}
          >
            <Bookmark size={13} fill={isBookmarked ? 'currentColor' : 'none'} />
            <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
          </button>

          <button
            type="button"
            className={styles.workspaceLinkBtn}
            onClick={scrollToWorkspace}
            title="Jump to coding workspace"
          >
            <Code2 size={13} />
            <span>Open Coding Workspace</span>
          </button>
        </div>
      </div>

      {/* Main Dual-Pane Workspace */}
      <div className={styles.splitWorkspace}>
        {/* Left Pane: Problem Specification */}
        <section className={styles.leftPanel} aria-label="Problem specification">
          <div className={styles.problemHeader}>
            <h1 className={styles.problemTitle}>{problem.title}</h1>
            <div className={styles.problemMetaRow}>
              <Badge variant={problem.difficulty.toLowerCase()}>{problem.difficulty}</Badge>
              {isSolved && (
                <Badge variant="solved" icon={<CheckCircle2 size={12} />}>
                  Solved
                </Badge>
              )}
              {!isSolved && isAttempted && (
                <Badge variant="attempted" icon={<Clock size={12} />}>
                  Attempted
                </Badge>
              )}
              {acceptanceRateDisplay !== '—' && (
                <span className={styles.acceptancePill}>
                  Acceptance: <strong>{acceptanceRateDisplay}</strong>
                </span>
              )}
            </div>
          </div>

          <div className={styles.tabBar} role="tablist" aria-label="Problem details tabs">
            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'description' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('description')}
              role="tab"
              aria-selected={activeTab === 'description'}
            >
              <FileText size={14} />
              <span>Description</span>
            </button>

            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'submissions' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('submissions')}
              role="tab"
              aria-selected={activeTab === 'submissions'}
            >
              <History size={14} />
              <span>Submissions {mySubmissions.length > 0 && `(${mySubmissions.length})`}</span>
            </button>

            <button
              type="button"
              className={`${styles.tabBtn} ${activeTab === 'hints' ? styles.tabBtnActive : ''}`}
              onClick={() => setActiveTab('hints')}
              role="tab"
              aria-selected={activeTab === 'hints'}
            >
              <Lightbulb size={14} />
              <span>Hints</span>
            </button>
          </div>

          <div className={styles.panelScroll}>
            {activeTab === 'description' && <ProblemSpecification problem={problem} />}

            {activeTab === 'submissions' && (
              <ProblemSubmissionsTab
                user={user}
                submissions={mySubmissions}
                loading={submissionsLoading}
                onRefresh={loadSubmissions}
              />
            )}

            {activeTab === 'hints' && (
              <div className={styles.hintsSection}>
                <h3 className={styles.hintsHeading}>Problem Hints</h3>
                <div className={styles.hintCard}>
                  {problem.explanation
                    ? problem.explanation
                    : 'Analyze the input/output formats and constraints to identify edge cases and optimal time complexity.'}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Monaco Code Editor & Workspace */}
        <CodeWorkspacePanel
          editorContainerRef={editorContainerRef}
          supportedLanguages={SUPPORTED_LANGUAGES}
          language={language}
          onLanguageChange={handleLanguageChange}
          fontSize={fontSize}
          onFontSizeChange={handleFontSizeChange}
          isDirty={isCurrentDirty}
          copied={copied}
          onFormatCode={handleFormatCode}
          onCopyCode={handleCopyCode}
          currentCode={currentCode}
          theme={theme}
          onCodeChange={handleCodeChange}
          onEditorMount={handleEditorMount}
          onResetCode={handleRequestReset}
          drawerTab={drawerTab}
          onDrawerTabChange={setDrawerTab}
          activeSampleCase={activeSampleCase}
          onActiveSampleCaseChange={setActiveSampleCase}
          sampleTestCases={sampleTestCases}
          customInput={customInput}
          useCustomInput={useCustomInput}
          onUseCustomInputChange={setUseCustomInput}
          onCustomInputChange={handleCustomInputChange}
          isRunning={isRunning}
          isSubmitting={isSubmitting}
          runResult={runResult}
          submissionResult={submissionResult}
          judgeConfigError={judgeConfigError}
          onRunCode={handleRunCode}
          onSubmit={handleSubmit}
        />
      </div>

      {/* Confirmation Dialog to prevent accidental loss on Reset */}
      <ConfirmationDialog
        isOpen={resetConfirmOpen}
        title="Reset Code Template?"
        message={`This will discard your edited ${activeLanguageLabel} code and restore the starter template for "${problem.title}".`}
        confirmText="Reset Code"
        cancelText="Keep Coding"
        variant="warning"
        onConfirm={confirmResetCode}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
}

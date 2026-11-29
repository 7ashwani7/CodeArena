import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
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
import styles from './ProblemDetailPage.module.css';

const SUPPORTED_LANGUAGES = [
  { value: 'javascript', label: 'JavaScript (Node.js)' },
  { value: 'python', label: 'Python 3' },
  { value: 'cpp', label: 'C++ (g++)' },
  { value: 'java', label: 'Java (OpenJDK)' }
];

export function ProblemDetailPage({ invalidPath = false }) {
  const { slug, '*': wildcardSlug } = useParams();
  const effectiveSlug = invalidPath ? '' : slug || 'two-sum';
  const toast = useToast();
  const { theme } = useTheme();
  const { user } = useAuth();
  const editorContainerRef = useRef(null);
  const loadedSubmissionsProblemRef = useRef(null);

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
    loadedSubmissionsProblemRef.current = null;

    try {
      const data = await problemService.getProblemBySlug(problemSlug);
      setProblem(data);
      setIsBookmarked(Boolean(data.isBookmarked));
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

  // Derived code
  const codeKey = problem ? `${problem._id || problem.id || problem.slug}_${language}` : '';
  const currentCode = problem
    ? customCodes[codeKey] ?? (problem.starterCode?.[language] || '')
    : '';

  const handleCodeChange = (val) => {
    if (!codeKey) return;
    setCustomCodes((prev) => ({
      ...prev,
      [codeKey]: val || ''
    }));
  };

  const handleResetCode = () => {
    if (!problem || !codeKey) return;
    setCustomCodes((prev) => ({
      ...prev,
      [codeKey]: problem.starterCode?.[language] || ''
    }));
    toast.info('Starter template restored');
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
      const result = await submissionService.runCode({
        problemId: problem._id || problem.id || problem.slug,
        language,
        sourceCode: currentCode
      });

      setRunResult(result);
      setDrawerTab('runResult');

      if (result.status === 'Accepted') {
        toast.success('Sample test cases passed');
      } else {
        toast.error(`Sample run: ${result.status}`);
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

      setSubmissionResult(result);
      setDrawerTab('submissionResult');

      if (result.status === 'Accepted') {
        toast.success(`Verdict: Accepted (${result.executionTimeMs}ms)`);
        setProblem((prev) => ({
          ...prev,
          userProgress: { status: 'Solved', solvedAt: new Date() },
          status: 'Solved'
        }));
        loadSubmissions();
      } else {
        toast.error(
          `Verdict: ${result.status} (${result.testCaseCounts.passed}/${result.testCaseCounts.total} passed)`
        );
      }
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
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      handleSubmitRef.current();
    });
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
        {/* Left Pane: Problem Title, Metadata, Description, Formats, Constraints, Examples, Explanation, Related */}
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

        {/* Right Pane: Code Workspace & Judge0 Runner */}
        <CodeWorkspacePanel
          editorContainerRef={editorContainerRef}
          supportedLanguages={SUPPORTED_LANGUAGES}
          language={language}
          onLanguageChange={(nextLang) => {
            setLanguage(nextLang);
            setRunResult(null);
            setSubmissionResult(null);
            setJudgeConfigError(null);
          }}
          currentCode={currentCode}
          theme={theme}
          onCodeChange={handleCodeChange}
          onEditorMount={handleEditorMount}
          onResetCode={handleResetCode}
          drawerTab={drawerTab}
          onDrawerTabChange={setDrawerTab}
          activeSampleCase={activeSampleCase}
          onActiveSampleCaseChange={setActiveSampleCase}
          sampleTestCases={sampleTestCases}
          isRunning={isRunning}
          isSubmitting={isSubmitting}
          runResult={runResult}
          submissionResult={submissionResult}
          judgeConfigError={judgeConfigError}
          onRunCode={handleRunCode}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import {
  FileText,
  Terminal,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Code2
} from 'lucide-react';
import { Card } from '../../common/Card/Card';
import { Badge } from '../../common/Badge/Badge';
import { Button } from '../../common/Button/Button';
import { Skeleton } from '../../common/Skeleton/Skeleton';
import { EmptyState } from '../../common/EmptyState/EmptyState';
import styles from './WorkspacePreview.module.css';

export function WorkspacePreview({
  problems = [],
  loading = false,
  error = null,
  onRetry
}) {
  const navigate = useNavigate();
  const featuredSlug = problems[0]?.slug || 'two-sum';

  return (
    <section className={styles.section} id="preview">
      <div className={styles.header}>
        <div>
          <span className={styles.eyebrow}>Coding Workspace</span>
          <h2 className={styles.title}>Distraction-Free Problem Solving Experience</h2>
          <p className={styles.subtitle}>
            Inspect specifications, write code in a split-pane editor, and review sample test execution results side by side.
          </p>
        </div>
        <Link to="/problems" className={styles.viewAllLink}>
          <span>Explore full catalogue</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {/* Split-Pane Visual Workspace Preview */}
      <Card bordered padding="none" className={styles.splitPreview}>
        {/* Left Specification Pane */}
        <div className={styles.leftPane}>
          <div className={styles.paneHeader}>
            <div className={styles.paneTabActive}>
              <FileText size={14} />
              <span>Description</span>
            </div>
          </div>
          <div className={styles.paneBody}>
            <div className={styles.problemHeader}>
              <h3 className={styles.problemTitle}>1. Two Sum</h3>
              <Badge variant="easy">Easy</Badge>
            </div>
            <p className={styles.problemDesc}>
              Given an array of integers <code>nums</code> and an integer <code>target</code>, return indices of the two numbers such that they add up to <code>target</code>.
            </p>
            <div className={styles.exampleBox}>
              <div className={styles.exampleLabel}>Example 1:</div>
              <div className={styles.exampleContent}>
                <div><strong>Input:</strong> nums = [2,7,11,15], target = 9</div>
                <div><strong>Output:</strong> [0,1]</div>
                <div><strong>Explanation:</strong> Because nums[0] + nums[1] == 9, we return [0, 1].</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Editor & Console Pane */}
        <div className={styles.rightPane}>
          <div className={styles.paneHeader}>
            <div className={styles.paneTabActive}>
              <Code2 size={14} />
              <span>JavaScript (Node.js)</span>
            </div>
            <Link to={`/problems/${featuredSlug}`}>
              <Button variant="primary" size="sm">
                Open in Workspace
              </Button>
            </Link>
          </div>
          <pre className={styles.miniEditor}>
            <code>{`function twoSum(nums, target) {
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const complement = target - nums[i];
    if (map.has(complement)) {
      return [map.get(complement), i];
    }
    map.set(nums[i], i);
  }
  return [];
}`}</code>
          </pre>
          <div className={styles.consoleDrawer}>
            <div className={styles.consoleHeader}>
              <Terminal size={13} />
              <span>Test Result</span>
              <span className={styles.consoleStatus}>
                <CheckCircle2 size={13} />
                Passed (2 / 2 sample cases)
              </span>
            </div>
            <div className={styles.consoleRow}>
              <span className={styles.consoleLabel}>Case 1 Output:</span>
              <code>[0,1]</code>
              <span className={styles.consoleSep}>·</span>
              <span className={styles.consoleLabel}>Expected:</span>
              <code>[0,1]</code>
            </div>
          </div>
        </div>
      </Card>

      {/* Live Fetched Practice Problems Preview */}
      <div className={styles.liveProblemsBlock}>
        <div className={styles.liveHeader}>
          <h3 className={styles.liveTitle}>Ready to Solve</h3>
          <span className={styles.liveSubtitle}>Live problems loaded from the platform catalogue</span>
        </div>

        {loading && (
          <div className={styles.skeletonGrid} aria-label="Loading featured problems">
            {[1, 2, 3].map((i) => (
              <Card key={i} bordered padding="md">
                <div className={styles.skeletonCard}>
                  <Skeleton width="65%" height={18} />
                  <Skeleton width="40%" height={14} />
                  <Skeleton width="100%" height={32} />
                </div>
              </Card>
            ))}
          </div>
        )}

        {!loading && error && (
          <Card bordered padding="md" className={styles.errorCard} role="alert">
            <div className={styles.errorContent}>
              <div className={styles.errorTextGroup}>
                <AlertCircle size={18} className={styles.errorIcon} />
                <div>
                  <strong className={styles.errorTitle}>Unable to load featured problems</strong>
                  <p className={styles.errorMessage}>{error}</p>
                </div>
              </div>
              {onRetry && (
                <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
                  Retry
                </Button>
              )}
            </div>
          </Card>
        )}

        {!loading && !error && problems.length === 0 && (
          <EmptyState
            title="No problems available yet"
            description="The problem bank is currently empty. Check back soon or explore the full catalogue."
            actionLabel="Open Catalogue"
            onAction={() => navigate('/problems')}
          />
        )}

        {!loading && !error && problems.length > 0 && (
          <div className={styles.problemCardsGrid}>
            {problems.map((problem) => (
              <Card key={problem._id || problem.id || problem.slug} hoverable bordered padding="md" className={styles.problemItemCard}>
                <div className={styles.problemCardTop}>
                  <Badge variant={(problem.difficulty || 'Easy').toLowerCase()}>
                    {problem.difficulty}
                  </Badge>
                  {problem.topics && problem.topics[0] && (
                    <span className={styles.topicTag}>{problem.topics[0]}</span>
                  )}
                </div>
                <h4 className={styles.problemCardTitle}>{problem.title}</h4>
                <div className={styles.problemCardFooter}>
                  <Link to={`/problems/${problem.slug}`} style={{ width: '100%' }}>
                    <Button variant="secondary" size="sm" style={{ width: '100%' }} icon={<ArrowRight size={14} />} iconPosition="right">
                      Solve Problem
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

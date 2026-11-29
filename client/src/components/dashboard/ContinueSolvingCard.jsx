import { Link } from 'react-router-dom';
import { Play, Compass, ArrowRight, CheckCircle2 } from 'lucide-react';
import { Card } from '../common/Card/Card';
import { Badge } from '../common/Badge/Badge';
import { Button } from '../common/Button/Button';
import styles from './ContinueSolvingCard.module.css';

/**
 * Continue Solving & Getting Started Recommendations card backed by MongoDB queries.
 */
export function ContinueSolvingCard({
  continueSolving = { attempted: [], recommended: [] },
  isNewUser = false
}) {
  const attempted = continueSolving?.attempted || [];
  const recommended = continueSolving?.recommended || [];
  const hasAttempted = attempted.length > 0;
  const hasRecommended = recommended.length > 0;

  return (
    <Card bordered padding="md" className={styles.panel}>
      <div className={styles.header}>
        <div>
          <div className={styles.titleRow}>
            <Compass size={16} className={styles.headerIcon} />
            <h3 className={styles.title}>
              {hasAttempted ? 'Continue Solving' : 'Recommended Next Challenges'}
            </h3>
          </div>
          <p className={styles.subtitle}>
            {hasAttempted
              ? 'Resume problems you have previously attempted or pick up a fresh challenge.'
              : isNewUser
              ? 'Start with these introductory challenges curated from the platform problem bank.'
              : 'Unsolved problems from the catalogue to expand your coverage.'}
          </p>
        </div>

        <Link to="/problems" className={styles.viewAllLink}>
          <span>Full catalogue</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {isNewUser && (
        <div className={styles.gettingStartedBanner}>
          <div className={styles.guidanceTitle}>Getting Started Guide</div>
          <ol className={styles.guidanceSteps}>
            <li>Open a recommended Easy problem below to inspect examples and constraints.</li>
            <li>Write your solution inside the Monaco editor in JavaScript, Python, C++, or Java.</li>
            <li>Click Run Code for sample checks, then Submit to record an Accepted verdict.</li>
          </ol>
        </div>
      )}

      {hasAttempted && (
        <div className={styles.groupBlock}>
          <div className={styles.groupLabel}>In Progress ({attempted.length})</div>
          <div className={styles.problemList}>
            {attempted.map((prob) => (
              <div key={prob._id || prob.slug} className={styles.problemRow}>
                <div className={styles.problemInfo}>
                  <Link to={`/problems/${prob.slug}`} className={styles.problemTitle}>
                    {prob.title}
                  </Link>
                  <div className={styles.problemMeta}>
                    <Badge variant={(prob.difficulty || 'Easy').toLowerCase()}>
                      {prob.difficulty}
                    </Badge>
                    {prob.topics?.[0] && (
                      <span className={styles.topicText}>{prob.topics[0]}</span>
                    )}
                    <span className={styles.attemptsText}>
                      {prob.attemptsCount} {prob.attemptsCount === 1 ? 'attempt' : 'attempts'}
                    </span>
                  </div>
                </div>
                <Link to={`/problems/${prob.slug}`}>
                  <Button variant="primary" size="sm" icon={<Play size={12} />}>
                    Resume
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {hasRecommended && (
        <div className={styles.groupBlock}>
          {hasAttempted && <div className={styles.groupLabel}>Recommended Problems</div>}
          <div className={styles.problemList}>
            {recommended.map((prob) => (
              <div key={prob._id || prob.slug} className={styles.problemRow}>
                <div className={styles.problemInfo}>
                  <Link to={`/problems/${prob.slug}`} className={styles.problemTitle}>
                    {prob.title}
                  </Link>
                  <div className={styles.problemMeta}>
                    <Badge variant={(prob.difficulty || 'Easy').toLowerCase()}>
                      {prob.difficulty}
                    </Badge>
                    {prob.topics?.[0] && (
                      <span className={styles.topicText}>{prob.topics[0]}</span>
                    )}
                  </div>
                </div>
                <Link to={`/problems/${prob.slug}`}>
                  <Button variant="secondary" size="sm" icon={<ArrowRight size={13} />} iconPosition="right">
                    Solve
                  </Button>
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      {!hasAttempted && !hasRecommended && (
        <div className={styles.emptyNotice}>
          <CheckCircle2 size={24} className={styles.doneIcon} />
          <div className={styles.emptyTitle}>Explore the Problem Bank</div>
          <p className={styles.emptyText}>
            Browse all algorithmic problems by difficulty and topic tags in the catalogue.
          </p>
          <Link to="/problems">
            <Button variant="outline" size="sm">
              Open Problem Catalogue
            </Button>
          </Link>
        </div>
      )}
    </Card>
  );
}

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, BookOpen, Clock, HardDrive } from 'lucide-react';
import { Badge } from '../common/Badge/Badge';
import { RelatedProblemsSection } from './RelatedProblemsSection';
import styles from './ProblemSpecification.module.css';

/**
 * Renders the full left-panel problem specification:
 * Topics, Description, Input/Output Formats, Examples, Constraints,
 * collapsible Approach Explanation, and Related Problems.
 */
export function ProblemSpecification({ problem }) {
  const [explanationOpen, setExplanationOpen] = useState(false);

  if (!problem) return null;

  const topics = Array.isArray(problem.topics) ? problem.topics : [];
  const examples = Array.isArray(problem.examples) ? problem.examples : [];
  const constraints = Array.isArray(problem.constraints) ? problem.constraints : [];
  const relatedProblems = Array.isArray(problem.relatedProblems) ? problem.relatedProblems : [];

  return (
    <div className={styles.wrapper}>
      {/* Topic tags */}
      {topics.length > 0 && (
        <div className={styles.topicsContainer} aria-label="Problem topics">
          {topics.map((topic) => (
            <Link
              key={topic}
              to={`/problems?topic=${encodeURIComponent(topic)}`}
              className={styles.topicLink}
              title={`Browse more ${topic} problems`}
            >
              <Badge variant="tag">{topic}</Badge>
            </Link>
          ))}
        </div>
      )}

      {/* Problem description */}
      <div className={styles.descriptionText}>{problem.description}</div>

      {/* Input & Output Formats */}
      {(problem.inputFormat || problem.outputFormat) && (
        <div className={styles.formatsGrid}>
          {problem.inputFormat && (
            <section className={styles.formatBox} aria-label="Input format">
              <h3 className={styles.sectionHeading}>Input Format</h3>
              <p className={styles.formatText}>{problem.inputFormat}</p>
            </section>
          )}

          {problem.outputFormat && (
            <section className={styles.formatBox} aria-label="Output format">
              <h3 className={styles.sectionHeading}>Output Format</h3>
              <p className={styles.formatText}>{problem.outputFormat}</p>
            </section>
          )}
        </div>
      )}

      {/* Public Examples */}
      {examples.length > 0 && (
        <section className={styles.section} aria-label="Problem examples">
          <h3 className={styles.sectionTitle}>Examples</h3>
          <div className={styles.examplesList}>
            {examples.map((ex, idx) => (
              <div key={idx} className={styles.exampleCard}>
                <div className={styles.exampleHeading}>Example {idx + 1}:</div>
                <div className={styles.exampleRow}>
                  <span className={styles.exampleLabel}>Input: </span>
                  <span className={styles.exampleValue}>{ex.input}</span>
                </div>
                <div className={styles.exampleRow}>
                  <span className={styles.exampleLabel}>Output: </span>
                  <span className={styles.exampleValue}>{ex.output}</span>
                </div>
                {ex.explanation && (
                  <div className={`${styles.exampleRow} ${styles.exampleExplanation}`}>
                    <span className={styles.exampleLabel}>Explanation: </span>
                    <span>{ex.explanation}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Constraints */}
      {constraints.length > 0 && (
        <section className={styles.section} aria-label="Problem constraints">
          <h3 className={styles.sectionTitle}>Constraints</h3>
          <ul className={styles.constraintsList}>
            {constraints.map((c, i) => (
              <li key={i}>
                <code>{c}</code>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Execution Limits */}
      {(problem.timeLimitMs != null || problem.memoryLimitMb != null) && (
        <section className={styles.limitsBar} aria-label="Execution limits">
          <span className={styles.limitItem}>
            <Clock size={13} />
            <span>Time Limit:</span>
            <strong>{problem.timeLimitMs ?? 2000} ms</strong>
          </span>
          <span className={styles.limitItem}>
            <HardDrive size={13} />
            <span>Memory Limit:</span>
            <strong>{problem.memoryLimitMb ?? 128} MB</strong>
          </span>
        </section>
      )}

      {/* Problem-level Explanation / Approach */}
      {problem.explanation && (
        <section className={styles.section} aria-label="Problem explanation">
          <button
            type="button"
            className={styles.explanationToggle}
            onClick={() => setExplanationOpen((prev) => !prev)}
            aria-expanded={explanationOpen}
          >
            <span className={styles.explanationTitle}>
              <BookOpen size={14} />
              <span>Approach &amp; Explanation</span>
            </span>
            {explanationOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>

          {explanationOpen && (
            <div className={styles.explanationBody}>{problem.explanation}</div>
          )}
        </section>
      )}

      {/* Related Problems */}
      <RelatedProblemsSection relatedProblems={relatedProblems} />
    </div>
  );
}

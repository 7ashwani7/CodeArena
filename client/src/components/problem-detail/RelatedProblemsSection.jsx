import { Link } from 'react-router-dom';
import { CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { Badge } from '../common/Badge/Badge';
import { formatProblemAcceptance } from '../../utils/formatters';
import styles from './RelatedProblemsSection.module.css';

/**
 * Displays related practice problems fetched from MongoDB inside the left specification pane.
 */
export function RelatedProblemsSection({ relatedProblems = [] }) {
  if (!Array.isArray(relatedProblems) || relatedProblems.length === 0) {
    return null;
  }

  return (
    <section className={styles.section} aria-label="Related problems">
      <h3 className={styles.title}>Related Problems</h3>
      <div className={styles.list}>
        {relatedProblems.map((rp) => {
          const acceptance = formatProblemAcceptance(rp);
          return (
            <Link
              key={rp._id || rp.slug}
              to={`/problems/${rp.slug}`}
              className={styles.itemLink}
            >
              <div className={styles.itemLeft}>
                {rp.status === 'Solved' ? (
                  <CheckCircle2 size={14} color="var(--color-easy)" aria-label="Solved" />
                ) : rp.status === 'Attempted' ? (
                  <Clock size={14} color="var(--color-medium)" aria-label="Attempted" />
                ) : null}
                <span className={styles.itemTitle}>{rp.title}</span>
              </div>

              <div className={styles.itemRight}>
                {acceptance !== '—' && (
                  <span className={styles.acceptance}>{acceptance}</span>
                )}
                <Badge variant={rp.difficulty?.toLowerCase() || 'tag'}>
                  {rp.difficulty}
                </Badge>
                <ArrowRight size={13} className={styles.arrow} />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

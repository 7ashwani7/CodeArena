import { Link } from 'react-router-dom';
import { ArrowRight, Code2 } from 'lucide-react';
import { Card } from '../../common/Card/Card';
import { Button } from '../../common/Button/Button';
import styles from './CtaSection.module.css';

export function CtaSection() {
  return (
    <section className={styles.section} id="cta">
      <Card bordered padding="lg" className={styles.ctaCard}>
        <div className={styles.content}>
          <div className={styles.badgeRow}>
            <Code2 size={15} className={styles.icon} />
            <span>Start Practicing Now</span>
          </div>
          <h2 className={styles.title}>
            Build Confidence for Your Next Technical Interview
          </h2>
          <p className={styles.description}>
            Create a free account to track solved challenges, save personal problem bookmarks, and review your full submission history.
          </p>
        </div>

        <div className={styles.actions}>
          <Link to="/register">
            <Button variant="primary" size="lg" icon={<ArrowRight size={15} />} iconPosition="right">
              Create Free Account
            </Button>
          </Link>
          <Link to="/problems">
            <Button variant="outline" size="lg">
              Explore Problems
            </Button>
          </Link>
        </div>
      </Card>
    </section>
  );
}

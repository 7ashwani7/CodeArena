import { Link } from 'react-router-dom';
import { Code2, GitBranch } from 'lucide-react';
import styles from './Footer.module.css';

const CURRENT_YEAR = 2026;
const API_BASE = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/+$/, '');

export function Footer({ healthState }) {
  const isHealthy = healthState?.health?.status === 'healthy';
  const isLoading = healthState?.loading;
  const healthHref = `${API_BASE}/health`;

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.row}>
          <Link to="/" className={styles.brand}>
            <span className={styles.brandIcon}>
              <Code2 size={14} strokeWidth={2.5} />
            </span>
            <span>CodeArena</span>
          </Link>

          <nav className={styles.nav} aria-label="Footer Navigation">
            <Link to="/" className={styles.link}>
              Home
            </Link>
            <Link to="/problems" className={styles.link}>
              Problems
            </Link>
            <Link to="/login" className={styles.link}>
              Login
            </Link>
            <Link to="/register" className={styles.link}>
              Sign Up
            </Link>
            <a
              href={healthHref}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.link}
            >
              System Health
            </a>
            <span className={styles.versionTag}>
              <GitBranch size={12} />
              v1.0.0
            </span>
          </nav>
        </div>

        <div className={styles.subRow}>
          <div>
            &copy; {CURRENT_YEAR} CodeArena. Built for algorithmic practice and technical interview preparation.
          </div>
          <div className={styles.statusContainer}>
            <span
              className={`${styles.statusDot} ${
                isLoading
                  ? styles.statusLoading
                  : isHealthy
                  ? styles.statusHealthy
                  : styles.statusDegraded
              }`}
            />
            <span>
              {isLoading
                ? 'Checking API status...'
                : isHealthy
                ? 'Core Services Operational'
                : 'API Standby'}
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}

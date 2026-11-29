import { useState, useEffect, useCallback } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import {
  Hero,
  FeatureGrid,
  HowItWorks,
  LanguagesSection,
  WorkspacePreview,
  CtaSection
} from '../../components/home';
import { StatusBadge } from '../../components/common/StatusBadge/StatusBadge';
import { Button } from '../../components/common/Button/Button';
import { problemService } from '../../services/problemService';
import styles from './HomePage.module.css';

export function HomePage({ healthState }) {
  const { health, loading: healthLoading, error: healthError, latencyMs, refetch: refetchHealth } = healthState || {};

  const [problems, setProblems] = useState([]);
  const [problemsLoading, setProblemsLoading] = useState(true);
  const [problemsError, setProblemsError] = useState(null);

  const loadFeaturedProblems = useCallback(async () => {
    setProblemsLoading(true);
    setProblemsError(null);
    try {
      const res = await problemService.getProblems({ limit: 3, page: 1 });
      setProblems(res.problems || []);
    } catch (err) {
      setProblemsError(err.message || 'Could not retrieve problem catalogue from API.');
      setProblems([]);
    } finally {
      setProblemsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function fetchInitial() {
      setProblemsLoading(true);
      setProblemsError(null);
      try {
        const res = await problemService.getProblems({ limit: 3, page: 1 });
        if (isMounted) {
          setProblems(res.problems || []);
        }
      } catch (err) {
        if (isMounted) {
          setProblemsError(err.message || 'Could not retrieve problem catalogue from API.');
          setProblems([]);
        }
      } finally {
        if (isMounted) {
          setProblemsLoading(false);
        }
      }
    }

    fetchInitial();

    return () => {
      isMounted = false;
    };
  }, []);

  const featuredSlug = problems[0]?.slug || 'two-sum';

  const getHealthBadgeStatus = () => {
    if (healthLoading) return 'loading';
    if (healthError) return 'error';
    if (health?.status === 'healthy') return 'healthy';
    return 'degraded';
  };

  const getHealthLabel = () => {
    if (healthLoading) return 'Checking API...';
    if (healthError) return 'API Offline';
    if (health?.status === 'healthy') return latencyMs ? `API Operational (${latencyMs}ms)` : 'API Operational';
    return 'Database Standby';
  };

  return (
    <div className={styles.container}>
      {/* 1. Hero Section */}
      <Hero featuredSlug={featuredSlug} />

      {/* Live API & Database Diagnostic Strip */}
      <section className={styles.diagnosticsBanner} aria-label="System Status">
        <div className={styles.diagnosticsInfo}>
          <Activity size={16} className={styles.diagnosticsIcon} />
          <div className={styles.diagnosticsText}>
            <strong>Execution & API Status:</strong>{' '}
            {healthError
              ? 'Unable to reach backend REST server.'
              : 'Express REST service & Judge0 integration diagnostics.'}
          </div>
        </div>
        <div className={styles.diagnosticsActions}>
          <StatusBadge status={getHealthBadgeStatus()} label={getHealthLabel()} />
          {refetchHealth && (
            <Button
              variant="ghost"
              size="sm"
              onClick={refetchHealth}
              disabled={healthLoading}
              aria-label="Refresh system status"
              icon={<RefreshCw size={13} className={healthLoading ? styles.spin : ''} />}
            >
              Refresh
            </Button>
          )}
        </div>
      </section>

      {/* 2. Platform Features */}
      <FeatureGrid />

      {/* 3. How CodeArena Works */}
      <HowItWorks />

      {/* 4. Supported Programming Languages */}
      <LanguagesSection />

      {/* 5. Problem-Solving Experience Preview & Live Problems */}
      <WorkspacePreview
        problems={problems}
        loading={problemsLoading}
        error={problemsError}
        onRetry={loadFeaturedProblems}
      />

      {/* 6. Call-to-Action Section */}
      <CtaSection />
    </div>
  );
}

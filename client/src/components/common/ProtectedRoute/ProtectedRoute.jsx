import { useAuth } from '../../../context/AuthContext';
import { useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ClockAlert } from 'lucide-react';
import { Button } from '../Button/Button';
import { Card } from '../Card/Card';
import { Skeleton } from '../Skeleton/Skeleton';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, sessionExpired, loginWithDemoAccount } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div
        style={{
          maxWidth: '460px',
          margin: '5rem auto',
          padding: '0 1.25rem',
          width: '100%'
        }}
      >
        <Card bordered padding="lg">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', alignItems: 'center', textAlign: 'center' }}>
            <Skeleton circle width={40} height={40} />
            <Skeleton width="60%" height={20} />
            <Skeleton width="85%" height={14} />
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', marginTop: '0.25rem' }}>
              Verifying session...
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (sessionExpired) {
    return (
      <div
        style={{
          maxWidth: '460px',
          margin: '5rem auto',
          padding: '0 1.25rem',
          width: '100%'
        }}
      >
        <Card bordered padding="lg" style={{ textAlign: 'center', alignItems: 'center' }}>
          <ClockAlert size={36} color="var(--color-warning)" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
            Session Expired
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Your security session has expired. Please sign in again to access your dashboard and profile.
          </p>

          <Link to={`/login?redirect=${encodeURIComponent(location.pathname)}`} style={{ width: '100%' }}>
            <Button variant="primary" style={{ width: '100%' }}>
              Sign In Again
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div
        style={{
          maxWidth: '460px',
          margin: '5rem auto',
          padding: '0 1.25rem',
          width: '100%'
        }}
      >
        <Card bordered padding="lg" style={{ textAlign: 'center', alignItems: 'center' }}>
          <ShieldAlert size={36} color="var(--color-warning)" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
            Authentication Required
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            This page requires an active user session. Sign in to view your dashboard, submission history, and analytics.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
            <Button
              variant="primary"
              onClick={() => loginWithDemoAccount('user')}
            >
              Quick Sign In with Demo Account
            </Button>

            <Link to={`/login?redirect=${encodeURIComponent(location.pathname)}`} style={{ width: '100%' }}>
              <Button variant="outline" style={{ width: '100%' }}>
                Go to Login Page
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}

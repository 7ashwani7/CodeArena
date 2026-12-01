import { useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { useLocation, Link } from 'react-router-dom';
import { ShieldX, ShieldAlert, AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '../Button/Button';
import { Card } from '../Card/Card';
import { Skeleton } from '../Skeleton/Skeleton';

export function AdminRoute({ children }) {
  const { isAuthenticated, isAdmin, loading, authError, restoreSession, loginWithDemoAccount } =
    useAuth();
  const [actionError, setActionError] = useState(null);
  const location = useLocation();

  const handleDemoAdminLogin = async () => {
    setActionError(null);
    try {
      await loginWithDemoAccount('admin');
    } catch (err) {
      setActionError(err?.message || 'Unable to sign in with the demo administrator account.');
    }
  };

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
            <Skeleton width="65%" height={20} />
            <Skeleton width="85%" height={14} />
            <p style={{ color: 'var(--color-text-muted)', fontSize: 'var(--text-xs)', marginTop: '0.25rem' }}>
              Verifying administrative permissions...
            </p>
          </div>
        </Card>
      </div>
    );
  }

  if (authError && !isAuthenticated) {
    return (
      <div
        style={{
          maxWidth: '460px',
          margin: '5rem auto',
          padding: '0 1.25rem',
          width: '100%'
        }}
      >
        <Card bordered padding="lg" role="alert" style={{ textAlign: 'center', alignItems: 'center' }}>
          <AlertCircle size={36} color="var(--color-danger)" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
            Session Check Failed
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            {authError}
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', width: '100%', justifyContent: 'center' }}>
            <Button variant="primary" icon={<RefreshCw size={14} />} onClick={restoreSession}>
              Retry
            </Button>
            <Link to={`/login?redirect=${encodeURIComponent(location.pathname)}`}>
              <Button variant="outline">Go to Login Page</Button>
            </Link>
          </div>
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
            Admin Sign-In Required
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            This administration section requires elevated administrative credentials.
          </p>

          {actionError && (
            <p role="alert" style={{ color: 'var(--color-danger)', fontSize: 'var(--text-xs)', marginBottom: '1rem' }}>
              {actionError}
            </p>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: '100%' }}>
            <Button variant="primary" onClick={handleDemoAdminLogin}>
              Sign In with Seeded Admin Account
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

  if (!isAdmin) {
    return (
      <div
        style={{
          maxWidth: '460px',
          margin: '5rem auto',
          padding: '0 1.25rem',
          width: '100%'
        }}
      >
        <Card
          bordered
          padding="lg"
          style={{
            textAlign: 'center',
            alignItems: 'center',
            borderColor: 'var(--color-danger-border)'
          }}
        >
          <ShieldX size={36} color="var(--color-danger)" style={{ marginBottom: '0.75rem' }} />
          <h2 style={{ fontSize: 'var(--text-lg)', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-primary)' }}>
            403 — Access Denied
          </h2>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 'var(--text-sm)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
            Your current account does not have administrator privileges to access this area.
          </p>

          <Link to="/dashboard" style={{ width: '100%' }}>
            <Button variant="primary" style={{ width: '100%' }}>
              Return to Dashboard
            </Button>
          </Link>
        </Card>
      </div>
    );
  }

  return children;
}

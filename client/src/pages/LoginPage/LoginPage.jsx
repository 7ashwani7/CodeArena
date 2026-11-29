import { useState } from 'react';
import { Link, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { LogIn, Info, AlertCircle } from 'lucide-react';
import { Input } from '../../components/common/Input/Input';
import { Button } from '../../components/common/Button/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import styles from './LoginPage.module.css';

export function LoginPage() {
  const { isAuthenticated, login, loginWithDemoAccount, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  const redirectPath = new URLSearchParams(location.search).get('redirect') || '/dashboard';

  if (!loading && isAuthenticated) {
    return <Navigate to={redirectPath} replace />;
  }

  const validate = () => {
    const newErrors = {};
    if (!email.trim()) newErrors.email = 'Email address or username is required.';
    if (!password) newErrors.password = 'Password is required.';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    try {
      await login({ email: email.trim(), password, rememberMe });
      toast.success('Signed in successfully');
      navigate(redirectPath, { replace: true });
    } catch (err) {
      const message = err.message || 'Invalid email or password';
      setServerError(message);
      toast.error(message);
    }
  };

  const handleDemoLogin = async (role = 'user') => {
    setServerError('');
    try {
      await loginWithDemoAccount(role);
      toast.success(
        role === 'admin'
          ? 'Signed in as Administrator (admin)'
          : 'Signed in as demo engineer (Alex Chen)'
      );
      navigate(redirectPath, { replace: true });
    } catch (err) {
      const msg = err.message || 'Demo authentication failed';
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Sign in to CodeArena</h1>
          <p className={styles.subtitle}>
            Enter your credentials to access your problems & dashboard.
          </p>
        </div>

        {serverError && (
          <div className={styles.errorAlert} role="alert">
            <AlertCircle size={16} className={styles.errorAlertIcon} />
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className={styles.form} noValidate>
          <Input
            label="Email or Username"
            type="text"
            placeholder="developer@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
            }}
            error={errors.email}
            autoComplete="username"
          />

          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
            }}
            error={errors.password}
            autoComplete="current-password"
          />

          <div className={styles.rowBetween}>
            <label className={styles.checkboxLabel}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              className={styles.forgotLink}
              onClick={() => toast.info('Password recovery connects via verified email reset')}
            >
              Forgot password?
            </button>
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={loading}
            style={{ width: '100%', marginTop: '0.25rem' }}
          >
            Sign In
          </Button>
        </form>

        <div className={styles.divider}>or quick sign-in</div>

        <div className={styles.demoActions}>
          <Button
            type="button"
            variant="secondary"
            icon={<LogIn size={15} />}
            onClick={() => handleDemoLogin('user')}
            disabled={loading}
            style={{ width: '100%' }}
          >
            Sign In as User (Alex Chen)
          </Button>

          <Button
            type="button"
            variant="ghost"
            onClick={() => handleDemoLogin('admin')}
            disabled={loading}
            style={{ width: '100%', fontSize: 'var(--text-xs)' }}
          >
            Sign In as Administrator
          </Button>
        </div>

        <div className={styles.demoBanner}>
          <div className={styles.demoBannerHeader}>
            <Info size={13} />
            <strong>Authentication Security</strong>
          </div>
          <span>
            Sessions are protected with HTTP-only cookies, CSRF token verification, and bcrypt password hashing.
          </span>
        </div>

        <div className={styles.footer}>
          Don&apos;t have an account?{' '}
          <Link to="/register" className={styles.link}>
            Create an account
          </Link>
        </div>
      </div>
    </div>
  );
}

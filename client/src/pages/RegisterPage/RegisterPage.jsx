import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';
import { Input } from '../../components/common/Input/Input';
import { Button } from '../../components/common/Button/Button';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import styles from './RegisterPage.module.css';

export function RegisterPage() {
  const { isAuthenticated, register, loading } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');

  if (!loading && isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const validate = () => {
    const newErrors = {};
    if (!name.trim()) newErrors.name = 'Full name is required.';
    else if (name.trim().length > 60) newErrors.name = 'Name cannot exceed 60 characters.';

    if (!username.trim()) newErrors.username = 'Username is required.';
    else if (!/^[a-zA-Z0-9_]{3,30}$/.test(username.trim())) {
      newErrors.username = 'Username must be 3-30 characters alphanumeric or underscore.';
    }

    if (!email.trim()) newErrors.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please provide a valid email address.';
    }

    if (!password) newErrors.password = 'Password is required.';
    else if (password.length < 8) {
      newErrors.password = 'Password must be at least 8 characters long.';
    } else if (password.length > 128) {
      newErrors.password = 'Password cannot exceed 128 characters.';
    }

    if (password !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match.';
    }

    if (!agreeTerms) {
      newErrors.terms = 'You must agree to the Terms of Service to register.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    try {
      await register({
        name: name.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password
      });
      toast.success('Account created successfully! Welcome to CodeArena.');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err.code === 'DUPLICATE_EMAIL') {
        setErrors((prev) => ({ ...prev, email: 'This email address is already registered.' }));
        setServerError('Email address is already in use.');
      } else if (err.code === 'DUPLICATE_USERNAME') {
        setErrors((prev) => ({ ...prev, username: 'This username is already taken.' }));
        setServerError('Username is already taken. Please choose another.');
      } else if (Array.isArray(err.details)) {
        const fieldErrors = {};
        for (const item of err.details) {
          if (item.field) fieldErrors[item.field] = item.message;
        }
        setErrors((prev) => ({ ...prev, ...fieldErrors }));
        setServerError(err.message || 'Validation failed. Please check form fields.');
      } else {
        setServerError(err.message || 'Registration failed. Please try again.');
      }
      toast.error(err.message || 'Registration failed.');
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1 className={styles.title}>Create your account</h1>
          <p className={styles.subtitle}>
            Start practicing algorithmic challenges and tracking your interview readiness.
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
            label="Full Name"
            type="text"
            placeholder="Ada Lovelace"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
            }}
            error={errors.name}
            autoComplete="name"
          />

          <Input
            label="Username"
            type="text"
            placeholder="adalovelace"
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
            }}
            error={errors.username}
            helperText="3-30 characters, letters, numbers, and underscores only"
            autoComplete="username"
          />

          <Input
            label="Email Address"
            type="email"
            placeholder="ada@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
            }}
            error={errors.email}
            autoComplete="email"
          />

          <Input
            label="Password"
            type="password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
            }}
            error={errors.password}
            helperText="Minimum 8 characters"
            autoComplete="new-password"
          />

          <Input
            label="Confirm Password"
            type="password"
            placeholder="Re-enter password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
            }}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />

          <div className={styles.termsWrapper}>
            <label className={styles.termsLabel}>
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => {
                  setAgreeTerms(e.target.checked);
                  if (errors.terms) setErrors((prev) => ({ ...prev, terms: '' }));
                }}
              />
              <span>
                I agree to the CodeArena Terms of Service and Privacy Policy.
              </span>
            </label>
            {errors.terms && (
              <span className={styles.termsError} role="alert">
                {errors.terms}
              </span>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={loading}
            style={{ width: '100%', marginTop: '0.25rem' }}
          >
            Create Account
          </Button>
        </form>

        <div className={styles.footer}>
          Already have an account?{' '}
          <Link to="/login" className={styles.link}>
            Sign in
          </Link>
        </div>
      </div>
    </div>
  );
}

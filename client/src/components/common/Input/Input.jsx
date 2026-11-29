import { forwardRef, useState } from 'react';
import { X, Eye, EyeOff } from 'lucide-react';
import styles from './Input.module.css';

export const Input = forwardRef(function Input(
  {
    label,
    error,
    helperText,
    icon,
    clearable,
    onClear,
    value,
    id,
    type = 'text',
    showPasswordToggle = true,
    className = '',
    ...rest
  },
  ref
) {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

  const isPasswordField = type === 'password' && showPasswordToggle;
  const effectiveType = isPasswordField && showPassword ? 'text' : type;
  const hasRightAction = (clearable && value) || isPasswordField;

  return (
    <div className={`${styles.wrapper} ${error ? styles.hasError : ''} ${className}`}>
      {label && (
        <label htmlFor={inputId} className={styles.label}>
          {label}
        </label>
      )}

      <div className={styles.inputContainer}>
        {icon && <span className={styles.iconLeft}>{icon}</span>}

        <input
          id={inputId}
          ref={ref}
          type={effectiveType}
          value={value}
          className={`${styles.input} ${icon ? styles.hasIconLeft : ''} ${hasRightAction ? styles.hasIconRight : ''}`}
          {...rest}
        />

        {clearable && value && (
          <button
            type="button"
            className={styles.iconRight}
            onClick={onClear}
            aria-label="Clear input"
          >
            <X size={14} />
          </button>
        )}

        {isPasswordField && !(clearable && value) && (
          <button
            type="button"
            className={styles.iconRight}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide secret value' : 'Reveal secret value'}
            aria-pressed={showPassword}
          >
            {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
        )}
      </div>

      {error && <span className={styles.errorText} role="alert">{error}</span>}
      {!error && helperText && <span className={styles.helperText}>{helperText}</span>}
    </div>
  );
});

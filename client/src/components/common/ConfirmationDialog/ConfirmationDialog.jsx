import { AlertTriangle, AlertCircle, Info } from 'lucide-react';
import { Modal } from '../Modal/Modal';
import { Button } from '../Button/Button';
import styles from './ConfirmationDialog.module.css';

/**
 * Confirmation dialog for critical or destructive user actions.
 */
export function ConfirmationDialog({
  isOpen,
  title = 'Confirm Action',
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  variant = 'danger', // 'danger' | 'warning' | 'default'
  loading = false,
  onConfirm,
  onCancel,
  children
}) {
  const getIcon = () => {
    switch (variant) {
      case 'danger':
        return <AlertCircle className={styles.iconDanger} size={22} />;
      case 'warning':
        return <AlertTriangle className={styles.iconWarning} size={22} />;
      default:
        return <Info className={styles.iconDefault} size={22} />;
    }
  };

  const footer = (
    <div className={styles.footerButtons}>
      <Button
        variant="secondary"
        size="md"
        onClick={onCancel}
        disabled={loading}
      >
        {cancelText}
      </Button>
      <Button
        variant={variant === 'danger' ? 'danger' : 'primary'}
        size="md"
        onClick={onConfirm}
        loading={loading}
      >
        {confirmText}
      </Button>
    </div>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onCancel}
      title={title}
      footer={footer}
      maxWidth="460px"
    >
      <div className={styles.dialogBody}>
        <div className={styles.iconContainer}>{getIcon()}</div>
        <div className={styles.textContainer}>
          {message && <p className={styles.message}>{message}</p>}
          {children}
        </div>
      </div>
    </Modal>
  );
}

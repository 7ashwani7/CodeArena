import { useState, useRef, useEffect } from 'react';
import styles from './Dropdown.module.css';

/**
 * Accessible Dropdown Popover Menu.
 */
export function Dropdown({
  trigger,
  align = 'right', // 'left' | 'right'
  className = '',
  children
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const alignClass = align === 'left' ? styles.alignLeft : styles.alignRight;

  return (
    <div className={`${styles.dropdownWrapper} ${className}`} ref={dropdownRef}>
      <div
        className={styles.triggerWrapper}
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="true"
        aria-expanded={isOpen}
      >
        {trigger}
      </div>

      {isOpen && (
        <div
          className={`${styles.menu} ${alignClass}`}
          role="menu"
          onClick={() => setIsOpen(false)}
        >
          {children}
        </div>
      )}
    </div>
  );
}

export function DropdownItem({
  icon,
  children,
  onClick,
  danger = false,
  disabled = false,
  shortcut,
  className = ''
}) {
  const dangerClass = danger ? styles.itemDanger : '';
  const disabledClass = disabled ? styles.itemDisabled : '';

  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={disabled ? undefined : onClick}
      className={`${styles.item} ${dangerClass} ${disabledClass} ${className}`}
    >
      {icon && <span className={styles.itemIcon}>{icon}</span>}
      <span className={styles.itemLabel}>{children}</span>
      {shortcut && <span className={styles.itemShortcut}>{shortcut}</span>}
    </button>
  );
}

export function DropdownDivider() {
  return <div className={styles.divider} role="separator" />;
}

export function DropdownHeader({ children }) {
  return <div className={styles.header}>{children}</div>;
}
